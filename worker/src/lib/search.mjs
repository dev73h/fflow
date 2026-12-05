// Fontes: busca no Google (Serper) para matérias e vídeos do YouTube; o texto das matérias
// é lido direto da página (e, se a página bloquear, pelo leitor do Serper).
import { env, log } from "./core.mjs";
import { serperCall } from "./serper.mjs";

export const domainOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

const matchesDomain = (url, list) => {
  const d = domainOf(url);
  return list.some((x) => {
    const t = x.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    return t && (d === t || d.endsWith(`.${t}`));
  });
};

const LANG = {
  pt: { gl: "br", hl: "pt-br" },
  en: { gl: "us", hl: "en" },
  es: { gl: "es", hl: "es" },
  fr: { gl: "fr", hl: "fr" },
  de: { gl: "de", hl: "de" },
  it: { gl: "it", hl: "it" },
};
const loc = (lang) => LANG[String(lang || "pt").slice(0, 2)] ?? { hl: String(lang).slice(0, 2) };

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const decode = (s) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/** Extrai o texto principal de uma página de notícia (parágrafos do <article>, ou da página toda). */
export function extractText(html) {
  let h = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|header|footer|aside|form|figure|noscript)[\s\S]*?<\/\1>/gi, " ");
  const art = h.match(/<article[\s\S]*?<\/article>/i)?.[0];
  if (art && art.length > 1500) h = art;
  const paras = [...h.matchAll(/<(p|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
    .filter((t) => t.length > 40);
  return paras.join("\n");
}

async function readPage(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok && (res.headers.get("content-type") ?? "").includes("html")) {
      const text = extractText((await res.text()).slice(0, 2_000_000));
      if (text.length >= 600) return text;
    }
  } catch {
    /* tenta o leitor do Serper */
  }
  try {
    const data = await serperCall("", { url }, "scrape.serper.dev");
    return String(data.text ?? data.markdown ?? "");
  } catch (e) {
    log("não consegui ler", url, e.message.slice(0, 120));
    return "";
  }
}

/** Busca no Google (notícias ou web) e lê o texto das páginas. */
export async function webSearch(query, { news = false, days = 7, maxResults = 6, lang = "pt", read = true } = {}) {
  const body = { q: query, num: maxResults, ...loc(lang) };
  if (news && days) body.tbs = days <= 1 ? "qdr:d" : days <= 7 ? "qdr:w" : days <= 31 ? "qdr:m" : "qdr:y";
  const data = await serperCall(news ? "news" : "search", body);
  const items = (news ? data.news : data.organic) ?? [];
  const results = await Promise.all(
    items.slice(0, maxResults).map(async (r, i) => {
      const url = r.link;
      const content = read ? await readPage(url) : "";
      return {
        url,
        title: r.title,
        outlet: r.source || domainOf(url),
        published_at: r.date ?? null,
        snippet: r.snippet ?? "",
        content: (content || r.snippet || "").slice(0, 7000),
        score: 1 - i / 20,
        image: r.imageUrl ?? null,
      };
    }),
  );
  return { results, images: results.map((r) => r.image).filter(Boolean) };
}

/** Roda várias buscas, junta, tira duplicados e aplica fontes preferidas/bloqueadas do perfil. */
export async function gatherArticles(queries, profile, { news, limit = 12 }) {
  const seen = new Set();
  const all = [];
  const images = [];
  for (const q of queries) {
    const query = q.q ?? q;
    try {
      const { results, images: imgs } = await webSearch(query, { news, lang: q.lang });
      images.push(...imgs);
      for (const r of results) {
        if (seen.has(r.url) || matchesDomain(r.url, profile.blocked_sources ?? [])) continue;
        if (!r.content || r.content.length < 400) continue;
        seen.add(r.url);
        all.push({ ...r, preferred: matchesDomain(r.url, profile.preferred_sources ?? []) });
      }
    } catch (e) {
      log("busca falhou:", query, e.message);
    }
  }
  // preferidas primeiro, depois relevância; no máximo 3 matérias do mesmo veículo
  all.sort((a, b) => Number(b.preferred) - Number(a.preferred) || b.score - a.score);
  const perOutlet = {};
  const picked = all.filter((r) => (perOutlet[r.outlet] = (perOutlet[r.outlet] ?? 0) + 1) <= 3).slice(0, limit);
  return { articles: picked, images: [...new Set(images)].slice(0, 30) };
}

const durS = (d = "") => {
  const p = String(d).split(":").map(Number);
  if (p.some(Number.isNaN)) return 0;
  return p.reduce((acc, n) => acc * 60 + n, 0);
};

/** Vídeos do YouTube sobre o tema (Google Vídeos via Serper). */
export async function youtubeSearch(query, { recentDays, maxDurationMin = 45, lang = "pt" } = {}) {
  const body = { q: `${query} site:youtube.com`, num: 10, ...loc(lang) };
  if (recentDays) body.tbs = recentDays <= 7 ? "qdr:w" : recentDays <= 31 ? "qdr:m" : "qdr:y";
  const data = await serperCall("videos", body);
  return (data.videos ?? [])
    .filter((v) => /youtube\.com\/watch|youtu\.be\//.test(v.link ?? ""))
    .map((v, i) => {
      const id = v.link.match(/[?&]v=([\w-]{11})/)?.[1] ?? v.link.match(/youtu\.be\/([\w-]{11})/)?.[1];
      return {
        id,
        url: `https://www.youtube.com/watch?v=${id}`,
        title: v.title,
        channel: v.channel || v.source || "YouTube",
        published_at: v.date ?? null,
        views: null,
        rank: i,
        duration_s: durS(v.duration),
      };
    })
    .filter((x) => x.id && (!x.duration_s || (x.duration_s >= 60 && x.duration_s <= maxDurationMin * 60)));
}

/** Comentários do vídeo — só se houver chave da YouTube Data API (opcional). */
export async function youtubeComments(videoId, max = 20) {
  const key = env.YOUTUBE_API_KEY || env.GEMINI_API_KEY;
  if (!key) return [];
  const params = new URLSearchParams({ part: "snippet", videoId, maxResults: String(max), order: "relevance", textFormat: "plainText", key });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?${params}`).catch(() => null);
  if (!r?.ok) return [];
  return ((await r.json()).items ?? []).map((c) => ({
    text: c.snippet.topLevelComment.snippet.textDisplay.slice(0, 300),
    likes: c.snippet.topLevelComment.snippet.likeCount,
  }));
}
