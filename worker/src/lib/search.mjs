// Fontes: busca na web (Tavily) e no YouTube (YouTube Data API v3).
import { env, log } from "./core.mjs";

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

/** Busca na web com conteúdo completo das páginas (1 crédito Tavily por busca). */
export async function webSearch(query, { news = false, days = 7, maxResults = 5 } = {}) {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.TAVILY_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      topic: news ? "news" : "general",
      ...(news ? { days } : {}),
      max_results: maxResults,
      include_raw_content: true,
      include_images: true,
      include_answer: false,
    }),
  });
  if (!res.ok) throw new Error(`Tavily: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return {
    results: (data.results ?? []).map((r) => ({
      url: r.url,
      title: r.title,
      outlet: domainOf(r.url),
      published_at: r.published_date ?? null,
      snippet: r.content ?? "",
      content: (r.raw_content || r.content || "").slice(0, 7000),
      score: r.score ?? 0,
    })),
    images: data.images ?? [],
  };
}

/** Roda várias buscas, junta, tira duplicados e aplica fontes preferidas/bloqueadas do perfil. */
export async function gatherArticles(queries, profile, { news, limit = 12 }) {
  const seen = new Set();
  const all = [];
  const images = [];
  for (const q of queries) {
    try {
      const { results, images: imgs } = await webSearch(q.q ?? q, { news });
      images.push(...imgs.map((u) => (typeof u === "string" ? u : u.url)).filter(Boolean));
      for (const r of results) {
        if (seen.has(r.url) || matchesDomain(r.url, profile.blocked_sources ?? [])) continue;
        if (!r.content || r.content.length < 400) continue;
        seen.add(r.url);
        all.push({ ...r, preferred: matchesDomain(r.url, profile.preferred_sources ?? []) });
      }
    } catch (e) {
      log("busca falhou:", q.q ?? q, e.message);
    }
  }
  // preferidas primeiro, depois relevância; no máximo 3 matérias do mesmo veículo
  all.sort((a, b) => Number(b.preferred) - Number(a.preferred) || b.score - a.score);
  const perOutlet = {};
  const picked = all.filter((r) => (perOutlet[r.outlet] = (perOutlet[r.outlet] ?? 0) + 1) <= 3).slice(0, limit);
  return { articles: picked, images: [...new Set(images)].slice(0, 30) };
}

const isoDuration = (d = "") => {
  const m = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
};

/** Vídeos mais relevantes do tema (com views e duração). Custa ~100 unidades da cota diária de 10.000. */
export async function youtubeSearch(query, { recentDays, maxDurationMin = 45, order = "relevance", lang = "pt" } = {}) {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    q: query,
    maxResults: "10",
    order,
    relevanceLanguage: lang,
    key: env.GEMINI_API_KEY,
  });
  if (recentDays) params.set("publishedAfter", new Date(Date.now() - recentDays * 86400e3).toISOString());
  const s = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!s.ok) throw new Error(`YouTube search: ${s.status} ${(await s.text()).slice(0, 200)}`);
  const items = (await s.json()).items ?? [];
  const ids = items.map((i) => i.id.videoId).filter(Boolean);
  if (!ids.length) return [];
  const v = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails,snippet&id=${ids.join(",")}&key=${env.GEMINI_API_KEY}`,
  );
  if (!v.ok) throw new Error(`YouTube videos: ${v.status}`);
  return ((await v.json()).items ?? [])
    .map((it) => ({
      id: it.id,
      url: `https://www.youtube.com/watch?v=${it.id}`,
      title: it.snippet.title,
      channel: it.snippet.channelTitle,
      published_at: it.snippet.publishedAt,
      views: Number(it.statistics?.viewCount ?? 0),
      duration_s: isoDuration(it.contentDetails?.duration),
    }))
    .filter((x) => x.duration_s >= 60 && x.duration_s <= maxDurationMin * 60);
}

/** Comentários mais relevantes (mostram o que o público pensa e pergunta). */
export async function youtubeComments(videoId, max = 20) {
  const params = new URLSearchParams({
    part: "snippet",
    videoId,
    maxResults: String(max),
    order: "relevance",
    textFormat: "plainText",
    key: env.GEMINI_API_KEY,
  });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?${params}`);
  if (!r.ok) return [];
  return ((await r.json()).items ?? []).map((c) => ({
    text: c.snippet.topLevelComment.snippet.textDisplay.slice(0, 300),
    likes: c.snippet.topLevelComment.snippet.likeCount,
  }));
}
