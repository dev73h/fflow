// Job "research": tema → pesquisa na web + YouTube → dossiê → roteiro (aguarda aprovação no painel).
import { getOne, patch, insert, sb, log, isCanceled, Canceled } from "../lib/core.mjs";
import { askJson, watchYoutube } from "../lib/llm.mjs";
import { gatherArticles, youtubeSearch, youtubeComments } from "../lib/search.mjs";
import { typeOf, planPrompt, videoPrompt, dossierPrompt, scriptPrompt } from "../lib/prompts.mjs";

export async function researchJob(job) {
  const { project_id, feedback } = job.payload ?? {};
  const project = await getOne("projects", project_id);
  if (!project) throw new Error("projeto não encontrado");
  const profile = await getOne("channel_profiles", project.profile_id);
  if (!profile) throw new Error("perfil do canal não encontrado");
  const t = typeOf(profile);

  const step = async (progress) => {
    if (await isCanceled(job.id)) throw new Canceled();
    log(project_id, progress);
    await patch("projects", project_id, { status: "pesquisando", progress, error: null });
  };

  try {
    // 1. plano de buscas
    await step("Planejando a pesquisa");
    const plan = await askJson(planPrompt(profile, project.topic, feedback));
    const webQueries = (plan.web ?? []).slice(0, 7);
    const ytQueries = (plan.youtube ?? []).slice(0, 2);

    // 2. matérias da web
    await step(`Lendo matérias (${webQueries.length} buscas)`);
    const { articles, images } = await gatherArticles(webQueries.length ? webQueries : [project.topic], profile, {
      news: t.news,
      limit: 12,
    });
    if (!articles.length) throw new Error("nenhuma matéria encontrada para o tema — tente reformular");

    // 3. vídeos do YouTube assistidos pelo Gemini
    const videos = [];
    if (profile.use_youtube && ytQueries.length) {
      await step("Procurando vídeos no YouTube");
      const found = new Map();
      for (const q of ytQueries) {
        try {
          const yq = typeof q === "string" ? { q } : q;
          for (const v of await youtubeSearch(yq.q, { recentDays: t.news ? 30 : undefined, lang: yq.lang })) if (!found.has(v.id)) found.set(v.id, v);
        } catch (e) {
          log("youtube busca:", e.message);
        }
      }
      const top = [...found.values()].sort((a, b) => (b.views ?? 0) - (a.views ?? 0) || a.rank - b.rank).slice(0, 3);
      for (const [i, v] of top.entries()) {
        await step(`Assistindo vídeo ${i + 1}/${top.length}: ${v.title.slice(0, 60)}`);
        try {
          const [analysis, comments] = await Promise.all([
            watchYoutube(v.url, videoPrompt(project.topic)),
            youtubeComments(v.id),
          ]);
          videos.push({ ...v, analysis, comments });
        } catch (e) {
          log("vídeo falhou:", v.url, e.message);
        }
      }
    }

    // 4. dossiê
    await step("Cruzando fontes e montando o dossiê");
    const dossier = await askJson({
      ...dossierPrompt(profile, project.topic, articles, videos, feedback),
      writer: true,
      temperature: 0.2,
    });
    dossier.imagens_encontradas = images;

    // 5. roteiro
    await step("Escrevendo o roteiro");
    const script = await askJson({
      ...scriptPrompt(profile, project.topic, dossier, feedback),
      writer: true,
      model: profile.writer_model || undefined,
      temperature: 0.7,
    });
    script.palavras = (script.cenas ?? []).reduce((n, c) => n + String(c.narracao ?? "").split(/\s+/).length, 0);
    script.duracao_estimada_s = Math.round((script.palavras / 150) * 60);

    // 6. salvar
    if (await isCanceled(job.id)) throw new Canceled();
    await sb(`sources?project_id=eq.${project_id}`, { method: "DELETE", prefer: "return=minimal" });
    const angleOf = (url) => (dossier.angulos_existentes ?? []).find((a) => a.url === url)?.angulo ?? null;
    const rows = [
      ...articles.map((a) => ({
        project_id,
        kind: "artigo",
        url: a.url,
        title: a.title,
        outlet: a.outlet,
        published_at: a.published_at,
        summary: a.snippet?.slice(0, 600) ?? null,
        angle: angleOf(a.url),
        data: { preferred: a.preferred },
      })),
      ...videos.map((v) => ({
        project_id,
        kind: "youtube",
        url: v.url,
        title: v.title,
        outlet: v.channel,
        published_at: v.published_at,
        summary: v.analysis?.resumo ?? null,
        angle: v.analysis?.lado_abordado ?? null,
        data: { views: v.views, duration_s: v.duration_s, analysis: v.analysis, comments: v.comments.slice(0, 10) },
      })),
    ];
    if (rows.length) await insert("sources", rows);
    await patch("projects", project_id, {
      status: "aguardando_aprovacao",
      progress: `Roteiro pronto — ${articles.length} matérias e ${videos.length} vídeos analisados`,
      dossier,
      script,
    });
    return {};
  } catch (e) {
    if (e instanceof Canceled) {
      await patch("projects", project_id, { status: "cancelado", progress: "Cancelado" }).catch(() => {});
    } else {
      await patch("projects", project_id, { status: "erro", error: String(e.message).slice(0, 1000) }).catch(() => {});
    }
    throw e;
  }
}
