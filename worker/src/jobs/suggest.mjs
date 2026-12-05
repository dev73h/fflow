// Job "suggest": o sistema sugere pautas para um canal (o que está em alta na web e no YouTube).
import { getOne, insert, sb, log } from "../lib/core.mjs";
import { askJson } from "../lib/llm.mjs";
import { webSearch, youtubeSearch } from "../lib/search.mjs";
import { typeOf, suggestPrompt } from "../lib/prompts.mjs";

export async function suggestJob(job) {
  const { profile_id } = job.payload ?? {};
  const profile = await getOne("channel_profiles", profile_id);
  if (!profile) throw new Error("perfil do canal não encontrado");
  const t = typeOf(profile);
  const subject = profile.niche || profile.name;

  const articles = [];
  for (const [q, lang] of [[`${subject} notícias`, "pt"], [`${subject} news`, "en"]]) {
    try {
      const { results } = await webSearch(q, { news: true, days: t.news ? 3 : 14, maxResults: 8, lang, read: false });
      articles.push(...results);
    } catch (e) {
      log("sugestão busca:", e.message);
    }
  }
  let videos = [];
  if (profile.use_youtube) {
    try {
      videos = (await youtubeSearch(subject, { recentDays: 7, maxDurationMin: 90 })).slice(0, 10);
    } catch (e) {
      log("sugestão youtube:", e.message);
    }
  }
  const recent = await sb(`projects?profile_id=eq.${profile_id}&select=topic&order=created_at.desc&limit=30`);
  const out = await askJson({
    ...suggestPrompt(profile, articles.slice(0, 16), videos, (recent ?? []).map((r) => r.topic)),
    temperature: 0.8,
  });
  const rows = (out.pautas ?? []).slice(0, 8).map((p) => ({
    profile_id,
    title: String(p.titulo ?? "").slice(0, 300),
    reason: p.motivo ?? null,
    refs: Array.isArray(p.refs) ? p.refs : [],
  })).filter((r) => r.title);
  if (!rows.length) throw new Error("a IA não devolveu pautas");
  await insert("topic_suggestions", rows);
  return {};
}
