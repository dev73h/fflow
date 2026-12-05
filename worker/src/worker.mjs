// Worker do fflow: pega jobs da fila no Supabase, executa conforme o tipo
// (test, research, suggest, collect) e desliga a VM depois de IDLE_MINUTES sem trabalho.
import { spawn } from "node:child_process";
import { env, log, sleep, now, sb, loadSecretsFromSsm, Canceled } from "./lib/core.mjs";
import { testJob } from "./jobs/test.mjs";
import { researchJob } from "./jobs/research.mjs";
import { suggestJob } from "./jobs/suggest.mjs";
import { collectJob } from "./jobs/collect.mjs";
import { studyJob } from "./jobs/study.mjs";
import { writeFile } from "node:fs/promises";

const required = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
];
// chaves da etapa 2 (OpenRouter para todas as IAs, Serper para Google): sem elas só os jobs de teste funcionam
const AI_KEYS = ["OPENROUTER_API_KEY"];

const HANDLERS = { test: testJob, research: researchJob, suggest: suggestJob, collect: collectJob, study: studyJob };

// Enquanto há job rodando, o worker "carimba" este arquivo; a trava de tempo máximo da VM respeita isso
// (um estudo de vídeo longo pode passar de 2 h). Limite absoluto continua valendo.
const BUSY_FILE = env.BUSY_FILE || "/opt/worker/busy";
const touchBusy = () => writeFile(BUSY_FILE, now()).catch(() => {});

const IDLE_MS = Number(env.IDLE_MINUTES || 5) * 60_000;
const POLL_MS = 5_000;
const SHUTDOWN = env.DISABLE_SHUTDOWN !== "1";

const setWorker = (status) =>
  sb("worker_state?id=eq.1", { method: "PATCH", body: { status, last_seen: now(), updated_at: now() } });
// nunca sobrescreve um job que foi cancelado pelo painel
const updateJob = (id, fields) => sb(`jobs?id=eq.${id}&status=neq.canceled`, { method: "PATCH", body: fields });
const claimJob = async () => (await sb("rpc/claim_next_job", { method: "POST", body: {} }))?.[0] ?? null;

async function processJob(job) {
  log("job", job.id, job.kind);
  const handler = HANDLERS[job.kind];
  touchBusy();
  const busy = setInterval(touchBusy, 60_000);
  try {
    if (!handler) throw new Error(`tipo de job desconhecido: ${job.kind}`);
    if (job.kind !== "test") {
      const missing = AI_KEYS.filter((k) => !env[k]);
      if (job.kind !== "study" && !env.SERPER_API_KEYS && !env.SERPER_API_KEY) missing.push("SERPER_API_KEYS");
      if (missing.length) throw new Error(`chaves ausentes na VM: ${missing.join(", ")}`);
    }
    const result = (await handler(job, { setStatus: (status) => updateJob(job.id, { status }) })) ?? {};
    await updateJob(job.id, { status: "done", finished_at: now(), ...result });
    log("ok", job.id);
  } catch (e) {
    if (e instanceof Canceled) return log("cancelado", job.id);
    log("erro", job.id, e.message);
    await updateJob(job.id, { status: "error", error: String(e.message).slice(0, 1000), finished_at: now() }).catch(() => {});
  } finally {
    clearInterval(busy);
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
