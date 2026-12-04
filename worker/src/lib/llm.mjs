// Modelos de IA: OpenRouter (planejar, sintetizar, escrever) e Gemini (assistir vídeos do YouTube).
import { env, log, sleep } from "./core.mjs";

const DEFAULT_FAST = () => env.OPENROUTER_MODEL_FAST || "deepseek/deepseek-v4-flash";
const DEFAULT_WRITER = () => env.OPENROUTER_MODEL_WRITER || "google/gemini-2.5-flash";
const GEMINI_MODEL = () => env.GEMINI_MODEL || "gemini-flash-latest";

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
export async function askJson({ system, user, model, writer = false, temperature = 0.4 }) {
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
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenRouter ${m}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    return parseJson(data.choices?.[0]?.message?.content);
  }, `OpenRouter ${m}`);
}

/** Gemini assiste um vídeo público do YouTube pelo link (sem baixar nada na VM) e devolve JSON. */
export async function watchYoutube(url, prompt) {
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
