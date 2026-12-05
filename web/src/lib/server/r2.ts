import "server-only";
import { AwsClient } from "aws4fetch";

const r2 = new AwsClient({
  accessKeyId: process.env.R2_ACCESS_KEY_ID!,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  service: "s3",
  region: "auto",
});

/** Link temporário (1h) pra assistir um arquivo do R2 sem deixar o bucket público. */
export async function presignedGetUrl(key: string, expiresSec = 3600): Promise<string> {
  const url = new URL(
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${key}`,
  );
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  const signed = await r2.sign(url.toString(), { method: "GET", aws: { signQuery: true } });
  return signed.url;
}

/** Apaga um arquivo do R2 (ignora se já não existir). */
export async function deleteObject(key: string): Promise<void> {
  const url = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${key}`;
  const res = await r2.fetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE ${key}: ${res.status}`);
}

/** Link temporário para o navegador enviar um arquivo direto ao R2 (sem passar pela Vercel). */
export async function presignedPutUrl(key: string, expiresSec = 6 * 3600): Promise<string> {
  const url = new URL(
    `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${process.env.R2_BUCKET}/${key}`,
  );
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  const signed = await r2.sign(url.toString(), { method: "PUT", aws: { signQuery: true } });
  return signed.url;
}
