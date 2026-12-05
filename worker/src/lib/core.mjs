// Núcleo compartilhado: ambiente, segredos do SSM, Supabase (REST) e R2.
import { webcrypto } from "node:crypto";
import { AwsClient } from "aws4fetch";

// Node 18 não expõe o WebCrypto global que o aws4fetch usa para assinar
if (!globalThis.crypto) globalThis.crypto = webcrypto;

export const env = process.env;
export const log = (...a) => console.log(new Date().toISOString(), "[worker]", ...a);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => new Date().toISOString();

/**
 * Na VM, as chaves secretas ficam no AWS SSM Parameter Store (ex.: /fflow/TAVILY_API_KEY).
 * A VM lê com o papel IAM dela — nenhum segredo fica no disco nem no script de instalação.
 */
export async function loadSecretsFromSsm() {
  const prefix = env.SSM_PREFIX;
  if (!prefix) return;
  const md = "http://169.254.169.254/latest";
  const token = await (
    await fetch(`${md}/api/token`, { method: "PUT", headers: { "X-aws-ec2-metadata-token-ttl-seconds": "300" } })
  ).text();
  const h = { "X-aws-ec2-metadata-token": token };
  const role = (await (await fetch(`${md}/meta-data/iam/security-credentials/`, { headers: h })).text()).trim();
  const creds = await (await fetch(`${md}/meta-data/iam/security-credentials/${role}`, { headers: h })).json();
  const region = env.AWS_REGION || "us-east-2";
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

// ---------- Supabase (PostgREST com service_role) ----------
export async function sb(path, { method = "GET", body, prefer = "return=representation" } = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Supabase ${method} ${path.split("?")[0]}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const getOne = async (table, id) => (await sb(`${table}?id=eq.${id}&select=*`))?.[0] ?? null;
export const patch = (table, id, fields) =>
  sb(`${table}?id=eq.${id}`, { method: "PATCH", body: { ...fields, ...(table === "jobs" ? {} : { updated_at: now() }) } });
export const insert = (table, rows) => sb(table, { method: "POST", body: rows });

/** true se o job foi cancelado pelo painel (as etapas longas checam isso entre passos). */
export async function isCanceled(jobId) {
  const job = await getOne("jobs", jobId);
  return !job || job.status === "canceled";
}

// ---------- Cloudflare R2 ----------
let r2client;
function r2() {
  r2client ??= new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
  return r2client;
}
const r2Base = () => `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;

export async function r2Put(key, body, contentType) {
  const res = await r2().fetch(`${r2Base()}/${key}`, { method: "PUT", body, headers: { "Content-Type": contentType } });
  if (!res.ok) throw new Error(`R2 PUT ${key}: ${res.status} ${await res.text()}`);
}

/** Lançado quando o job é cancelado no meio; o loop principal não marca como erro. */
export class Canceled extends Error {
  constructor() {
    super("cancelado");
  }
}

/** Baixa um arquivo do R2 direto para o disco (sem carregar na memória). */
export async function r2Download(key, path) {
  const { createWriteStream } = await import("node:fs");
  const { Readable } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const res = await r2().fetch(`${r2Base()}/${key}`);
  if (!res.ok) throw new Error(`R2 GET ${key}: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(path));
}
