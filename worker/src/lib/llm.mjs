// Modelos de IA: OpenRouter (planejar, sintetizar, escrever) e Gemini (assistir vídeos do YouTube).
import { env, log, sleep } from "./core.mjs";

const DEFAULT_FAST = () => env.OPENROUTER_MODEL_FAST || "deepseek/deepseek-v4-flash";
const DEFAULT_WRITER = () => env.OPENROUTER_MODEL_WRITER || "google/gemini-2.5-flash";
const GEMINI_MODEL = () => env.GEMINI_MODEL || "gemini-flash-latest";
// Gemini pelo OpenRouter (vídeo, áudio, YouTube) — uma chave só para tudo
export const VISION_MODEL = () => env.OPENROUTER_MODEL_VISION || "google/gemini-2.5-flash";

/** Extrai o primeiro objeto JSON de uma resposta (tolera ```json ... ``` e texto em volta). */
export function parseJson(text) {
  if (!text) throw new Error("resposta vazia da IA");
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error(`JSON inválido da IA: ${cleaned.slice(0, 200)}`);
  }
}

async function withRetry(fn, label, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      log(`${label} falhou (tentativa ${i + 1}):`, e.message.slice(0, 200));
      await sleep(2000 * (i + 1));
    }
  }
  throw last;
}

/** Chama um modelo via OpenRouter e devolve JSON. */
export async function askJson({ system, user, model, writer = false, temperature = 0.4, label, tries = 3 }) {
  const m = model || (writer ? DEFAULT_WRITER() : DEFAULT_FAST());
  return withRetry(async () => {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "X-Title": "fflow",
      },
      body: JSON.stringify({
        model: m,
        temperature,
        response_format: { type: "json_object" },
        messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(15 * 60_000),
    });
    if (!res.ok) throw new Error(`OpenRouter ${m}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    if (data.error) throw new Error(`OpenRouter ${m}: ${JSON.stringify(data.error).slice(0, 300)}`);
    const out = parseJson(data.choices?.[0]?.message?.content);
    Object.defineProperty(out, "__usage", { value: data.usage ?? {}, enumerable: false });
    return out;
  }, label ?? `OpenRouter ${m}`, tries);
}

/** Partes multimodais no formato do OpenRouter. */
export const part = {
  text: (text) => ({ type: "text", text }),
  video: (url) => ({ type: "video_url", video_url: { url } }), // YouTube ou data:video/mp4;base64,...
  audio: (b64, format = "mp3") => ({ type: "input_audio", input_audio: { data: b64, format } }),
  image: (url) => ({ type: "image_url", image_url: { url } }),
};

/** Gemini (via OpenRouter) com vídeo/áudio/imagens → JSON. */
export const visionJson = (content, { model, temperature = 0.3, label = "Gemini", tries = 3 } = {}) =>
  askJson({ user: content, model: model || VISION_MODEL(), temperature, label, tries });

/** Chamada genérica ao Gemini que devolve JSON. parts = [{text}, {fileData}, ...]. */
export async function geminiJson(parts, { model, mediaResolution, temperature = 0.3, tries = 3, label = "Gemini" } = {}) {
  const m = model || GEMINI_MODEL();
  return withRetry(async () => {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature,
          ...(mediaResolution ? { mediaResolution } : {}),
        },
      }),
      signal: AbortSignal.timeout(15 * 60_000),
    });
    if (!res.ok) throw new Error(`${label} ${m}: ${res.status} ${(await res.text()).slice(0, 400)}`);
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
    if (!text) throw new Error(`${label}: resposta vazia (${data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason ?? "?"})`);
    return { json: parseJson(text), usage: data.usageMetadata ?? {} };
  }, label, tries);
}

/** Sobe um arquivo local para a Files API do Gemini e espera ficar pronto (ACTIVE). */
export async function geminiUpload(path, mimeType, displayName) {
  const { stat } = await import("node:fs/promises");
  const { createReadStream } = await import("node:fs");
  const { Readable } = await import("node:stream");
  const size = (await stat(path)).size;
  const start = await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files", {
    method: "POST",
    headers: {
      "x-goog-api-key": env.GEMINI_API_KEY,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(size),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
  });
  const url = start.headers.get("x-goog-upload-url");
  if (!start.ok || !url) throw new Error(`Gemini upload start: ${start.status} ${(await start.text()).slice(0, 300)}`);
  const up = await fetch(url, {
    method: "POST",
    headers: { "Content-Length": String(size), "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: Readable.toWeb(createReadStream(path)),
    duplex: "half",
  });
  if (!up.ok) throw new Error(`Gemini upload: ${up.status} ${(await up.text()).slice(0, 300)}`);
  let file = (await up.json()).file;
  for (let i = 0; i < 360 && file.state === "PROCESSING"; i++) {
    await sleep(5000);
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/${file.name}`, {
      headers: { "x-goog-api-key": env.GEMINI_API_KEY },
    });
    if (r.ok) file = await r.json();
  }
  if (file.state !== "ACTIVE") throw new Error(`Gemini não processou o vídeo (estado ${file.state})`);
  return file; // { name, uri, mimeType, ... }
}

export async function geminiDeleteFile(name) {
  await fetch(`https://generativelanguage.googleapis.com/v1beta/${name}`, {
    method: "DELETE",
    headers: { "x-goog-api-key": env.GEMINI_API_KEY },
  }).catch(() => {});
}

/** Gemini assiste um vídeo público do YouTube pelo link (sem baixar nada na VM) e devolve JSON. */
export async function watchYoutube(url, prompt) {
  if (!env.GEMINI_API_KEY) return visionJson([part.video(url), part.text(prompt)], { label: "Gemini YouTube", tries: 2 });
  return withRetry(async () => {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL()}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ file_data: { file_uri: url } }, { text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", mediaResolution: "MEDIA_RESOLUTION_LOW" },
        }),
      },
    );
    if (!res.ok) throw new Error(`Gemini: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
    return parseJson(text);
  }, "Gemini vídeo", 2);
}
