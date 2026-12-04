// Worker de render: pega jobs da fila no Supabase, gera o vídeo com FFmpeg,
// sobe no Cloudflare R2 e desliga a VM depois de IDLE_MINUTES sem trabalho.
import { spawn } from "node:child_process";
import { readFile, writeFile, rm } from "node:fs/promises";
import { webcrypto } from "node:crypto";
import { AwsClient } from "aws4fetch";

// Node 18 (Ubuntu 24.04) não expõe o WebCrypto global que o aws4fetch usa para assinar
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const env = process.env;
const required = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
];

/**
 * Na VM, as chaves secretas ficam no AWS SSM Parameter Store (ex.: /fflow/R2_SECRET_ACCESS_KEY).
 * A VM lê com o papel IAM dela — nenhum segredo fica no disco nem no script de instalação.
 */
async function loadSecretsFromSsm() {
  const prefix = env.SSM_PREFIX;
  if (!prefix) return;
  const md = "http://169.254.169.254/latest";
  const token = await (
    await fetch(`${md}/api/token`, { method: "PUT", headers: { "X-aws-ec2-metadata-token-ttl-seconds": "300" } })
  ).text();
  const h = { "X-aws-ec2-metadata-token": token };
  const role = (await (await fetch(`${md}/meta-data/iam/security-credentials/`, { headers: h })).text()).trim();
  const creds = await (await fetch(`${md}/meta-data/iam/security-credentials/${role}`, { headers: h })).json();
  const region = env.AWS_REGION || "us-east-1";
  const ssm = new AwsClient({
    accessKeyId: creds.AccessKeyId,
    secretAccessKey: creds.SecretAccessKey,
    sessionToken: creds.Token,
    service: "ssm",
    region,
  });
  let nextToken;
  do {
    const res = await ssm.fetch(`https://ssm.${region}.amazonaws.com/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-amz-json-1.1", "X-Amz-Target": "AmazonSSM.GetParametersByPath" },
      body: JSON.stringify({ Path: prefix, WithDecryption: true, NextToken: nextToken }),
    });
    if (!res.ok) throw new Error(`SSM ${res.status}: ${await res.text()}`);
    const data = await res.json();
    for (const p of data.Parameters ?? []) env[p.Name.split("/").pop()] ??= p.Value;
    nextToken = data.NextToken;
  } while (nextToken);
}

const IDLE_MS = Number(env.IDLE_MINUTES || 5) * 60_000;
const POLL_MS = 5_000;
const SHUTDOWN = env.DISABLE_SHUTDOWN !== "1";
const FONT = env.FONT_FILE || "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

let r2;
let R2_BASE;

const log = (...a) => console.log(new Date().toISOString(), "[worker]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sb(path, { method = "GET", body } = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Supabase ${method} ${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const now = () => new Date().toISOString();
const setWorker = (status) =>
  sb("worker_state?id=eq.1", { method: "PATCH", body: { status, last_seen: now(), updated_at: now() } });
// nunca sobrescreve um job que foi cancelado pelo painel
const updateJob = (id, fields) => sb(`jobs?id=eq.${id}&status=neq.canceled`, { method: "PATCH", body: fields });
const claimJob = async () => (await sb("rpc/claim_next_job", { method: "POST", body: {} }))?.[0] ?? null;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} saiu com ${code}: ${err}`))));
  });
}

async function renderTest(job) {
  const out = `/tmp/${job.id}.mp4`;
  const txt = `/tmp/${job.id}.txt`;
  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  await writeFile(txt, `Gerado na VM\n${stamp}`);
  const vf = [
    `drawtext=fontfile=${FONT}:text='TESTE OK':fontcolor=white:fontsize=110:x=(w-text_w)/2:y=h*0.30`,
    `drawtext=fontfile=${FONT}:textfile=${txt}:fontcolor=0xd4d4d4:fontsize=54:line_spacing=18:x=(w-text_w)/2:y=h*0.45`,
    `drawtext=fontfile=${FONT}:text='%{eif\\:10-t\\:d}':fontcolor=0x84CC16:fontsize=220:x=(w-text_w)/2:y=h*0.62`,
  ].join(",");
  await run("ffmpeg", [
    "-y",
    "-f", "lavfi", "-i", "color=c=0x111111:s=1080x1920:d=10:r=30",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
    "-vf", vf,
    "-t", "10",
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-shortest", "-movflags", "+faststart",
    out,
  ]);
  await rm(txt, { force: true });
  return out;
}

async function upload(file, key) {
  const body = await readFile(file);
  const res = await r2.fetch(`${R2_BASE}/${key}`, {
    method: "PUT",
    body,
    headers: { "Content-Type": "video/mp4" },
  });
  if (!res.ok) throw new Error(`R2 PUT ${key}: ${res.status} ${await res.text()}`);
}

async function processJob(job) {
  log("job", job.id, job.kind);
  try {
    const file = await renderTest(job);
    await updateJob(job.id, { status: "uploading" });
    const key = `jobs/${job.id}.mp4`;
    await upload(file, key);
    await rm(file, { force: true });
    await updateJob(job.id, { status: "done", output_key: key, finished_at: now() });
    log("ok", job.id);
  } catch (e) {
    log("erro", job.id, e.message);
    await updateJob(job.id, { status: "error", error: String(e.message).slice(0, 1000), finished_at: now() }).catch(() => {});
  }
}

async function shutdown() {
  log(`ocioso há ${IDLE_MS / 60000} min — desligando`);
  await setWorker("offline").catch(() => {});
  if (SHUTDOWN) spawn("shutdown", ["-h", "now"], { stdio: "ignore", detached: true });
  process.exit(0);
}

async function main() {
  log("iniciando");
  await loadSecretsFromSsm();
  for (const k of required) {
    if (!env[k]) throw new Error(`variável ausente: ${k}`);
  }
  r2 = new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
  R2_BASE = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
  // jobs que ficaram no meio por queda da VM voltam pra fila
  await sb("jobs?status=in.(rendering,uploading)", { method: "PATCH", body: { status: "queued" } }).catch((e) => log(e.message));
  await setWorker("online");
  const hb = setInterval(() => setWorker("online").catch((e) => log("heartbeat", e.message)), 30_000);

  let lastWork = Date.now();
  for (;;) {
    try {
      const job = await claimJob();
      if (job) {
        await processJob(job);
        lastWork = Date.now();
        continue;
      }
    } catch (e) {
      log("loop", e.message);
    }
    if (Date.now() - lastWork > IDLE_MS) {
      clearInterval(hb);
      return shutdown();
    }
    await sleep(POLL_MS);
  }
}

process.on("SIGTERM", async () => {
  await setWorker("offline").catch(() => {});
  process.exit(0);
});

main().catch(async (e) => {
  log("fatal", e.message);
  // Não deixa a VM ligada à toa se o worker não consegue subir: espera 2 min (pra dar tempo de ver o log) e desliga.
  await setWorker("offline").catch(() => {});
  if (SHUTDOWN) {
    await sleep(120_000);
    spawn("shutdown", ["-h", "now"], { stdio: "ignore", detached: true });
  }
  process.exit(0);
});
