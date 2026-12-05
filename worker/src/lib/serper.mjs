// Serper.dev (resultados do Google) com rotação de chaves.
// As chaves ficam no SSM em /fflow/SERPER_API_KEYS, separadas por vírgula.
// Cada chamada usa a próxima chave (rodízio). Chave sem crédito ou inválida sai do rodízio até a VM reiniciar.
import { env, log } from "./core.mjs";

let keys;
let next = 0;
const dead = new Set();

function pool() {
  keys ??= String(env.SERPER_API_KEYS || env.SERPER_API_KEY || "")
    .split(/[,\s]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  return keys;
}

export const serperEnabled = () => pool().length > 0;

const tail = (k) => `…${k.slice(-4)}`;

export async function serperCall(endpoint, body, host = "google.serper.dev") {
  const all = pool();
  if (!all.length) throw new Error("nenhuma chave do Serper configurada");
  for (let tries = 0; tries < all.length; tries++) {
    const i = next++ % all.length;
    const key = all[i];
    if (dead.has(key)) continue;
    const res = await fetch(`https://${host}/${endpoint}`, {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    if (res.ok) return res.json();
    const text = (await res.text()).slice(0, 200);
    // 400 "Not enough credits", 401/403 chave inválida: tira do rodízio e tenta a próxima
    if (res.status === 401 || res.status === 403 || /credit|quota|unauthori|invalid api key/i.test(text)) {
      dead.add(key);
      log(`Serper: chave ${tail(key)} fora do rodízio (${res.status} ${text})`);
      continue;
    }
    if (res.status === 429) {
      log(`Serper: chave ${tail(key)} limitada (429), tentando a próxima`);
      continue;
    }
    throw new Error(`Serper ${endpoint}: ${res.status} ${text}`);
  }
  throw new Error(`todas as ${all.length} chaves do Serper estão sem crédito ou inválidas`);
}

/** Busca no Google Imagens. Devolve as melhores imagens grandes. */
export async function googleImages(q, { num = 10, gl = "br", hl = "pt-br", minWidth = 800 } = {}) {
  const data = await serperCall("images", { q, num, gl, hl });
  return (data.images ?? [])
    .filter((im) => im.imageUrl && (!im.imageWidth || im.imageWidth >= minWidth))
    .map((im) => ({
      url: im.imageUrl,
      width: im.imageWidth,
      height: im.imageHeight,
      title: im.title,
      page: im.link,
      domain: im.domain || im.source,
    }));
}

export const serperStatus = () => ({ total: pool().length, fora_do_rodizio: dead.size });
