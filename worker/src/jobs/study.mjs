// Job "study": o canal aprende com os vídeos de inspiração.
// 1) mede TODOS os frames (FFmpeg/OpenCV): cortes, câmera, movimento, cor, miniatura de cada plano
// 2) Gemini vê todos os frames, trecho a trecho, na taxa de frames original, e descreve cada plano
// 3) Gemini destrincha o roteiro e as técnicas de retenção (vídeo inteiro, com áudio)
// 4) junta tudo numa biblioteca + skill (manual) do canal
import { spawn } from "node:child_process";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { env, getOne, patch, sb, log, isCanceled, Canceled, r2Put, r2Download } from "../lib/core.mjs";
import { visionJson, part, askJson, VISION_MODEL } from "../lib/llm.mjs";
import { run } from "../lib/run.mjs";
import { visualChunkPrompt, scriptPrompt, synthesisPrompt } from "../study/prompts.mjs";
import MEASURE_PY from "../study/measure.py";

// Cada trecho vira um vídeo "esticado": cada frame original dura 1 segundo. Como o Gemini amostra
// 1 frame por segundo, ele recebe TODOS os frames do trecho (funciona pelo OpenRouter, sem parâmetro de fps).
const MAX_CHUNK_FRAMES = Number(env.STUDY_CHUNK_FRAMES || 300); // ~77k tokens por trecho
const CONCURRENCY = Number(env.STUDY_CONCURRENCY || 3);
const STUDY_MODEL = () => env.OPENROUTER_MODEL_STUDY || VISION_MODEL();
const SYNTH_MODEL = () => env.OPENROUTER_MODEL_SYNTH || env.OPENROUTER_MODEL_STUDY || VISION_MODEL();

const median = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (a, p) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const r3 = (n) => Math.round(n * 1000) / 1000;

async function pool(items, n, fn) {
  const queue = items.map((it, i) => [it, i]);
  const out = [];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (queue.length) {
        const [it, i] = queue.shift();
        out[i] = await fn(it, i);
      }
    }),
  );
  return out;
}

function runMeasure(script, video, outJson, thumbsDir, onProgress) {
  return new Promise((resolve, reject) => {
    const p = spawn("python3", [script, video, outJson, thumbsDir], { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    let buf = "";
    p.stdout.on("data", (d) => {
      buf += d;
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const l of lines) if (l.startsWith("PROGRESS")) onProgress(l.split(" ").slice(1));
    });
    p.stderr.on("data", (d) => (err = (err + d).slice(-3000)));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`medição falhou (${code}): ${err}`))));
  });
}

/** Agrupa planos em trechos de até MAX_CHUNK_FRAMES; um plano longo vira vários trechos. */
export function buildChunks(shots, fps) {
  const chunks = [];
  let cur = null;
  const flush = () => cur && chunks.push(cur) && (cur = null);
  for (const s of shots) {
    if (s.frames > MAX_CHUNK_FRAMES) {
      flush();
      for (let f = 0; f < s.frames; f += MAX_CHUNK_FRAMES) {
        const a = s.start_s + f / fps;
        const b = s.start_s + Math.min(s.frames, f + MAX_CHUNK_FRAMES) / fps;
        chunks.push({ start_s: a, end_s: b, start_frame: s.start_frame + f, frames: Math.min(MAX_CHUNK_FRAMES, s.frames - f), shots: [s] });
      }
      continue;
    }
    if (cur && cur.frames + s.frames > MAX_CHUNK_FRAMES) flush();
    cur ??= { start_s: s.start_s, end_s: s.start_s, start_frame: s.start_frame, frames: 0, shots: [] };
    cur.shots.push(s);
    cur.frames += s.frames;
    cur.end_s = s.start_s + s.dur_s;
  }
  flush();
  return chunks;
}

export function mergeVisual(results) {
  const byN = new Map();
  for (const r of results) {
    for (const p of r?.planos ?? []) {
      const prev = byN.get(p.n);
      if (!prev) byN.set(p.n, { ...p });
      else
        for (const [k, v] of Object.entries(p)) {
          if (k === "n" || !v) continue;
          if (Array.isArray(v)) prev[k] = [...new Set([...(prev[k] ?? []), ...v])];
          else if (String(prev[k] ?? "") !== String(v)) prev[k] = prev[k] ? `${prev[k]} | ${v}` : v;
        }
    }
  }
  return [...byN.values()].sort((a, b) => a.n - b.n);
}

async function analyzeVideo(job, profile, video, scriptPath, setProgress) {
  const dir = `/tmp/study/${video.id}`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(`${dir}/thumbs`, { recursive: true });
  const src = `${dir}/source.mp4`;
  try {
    await setProgress("baixando o vídeo");
    await r2Download(video.r2_key, src);

    // 1. medição de todos os frames
    let last = 0;
    await runMeasure(scriptPath, src, `${dir}/metrics.json`, `${dir}/thumbs`, ([a, b]) => {
      if (Date.now() - last < 8000) return;
      last = Date.now();
      setProgress(a === "thumbs" ? "salvando miniaturas dos planos" : `medindo frames ${a}/${b}`).catch(() => {});
    });
    const metrics = JSON.parse(await readFile(`${dir}/metrics.json`, "utf8"));
    if (await isCanceled(job.id)) throw new Canceled();

    await setProgress(`subindo ${metrics.shots.length} miniaturas`);
    const base = `channels/${profile.id}/videos/${video.id}/shots`;
    const files = new Set(await readdir(`${dir}/thumbs`));
    await pool(metrics.shots.filter((s) => s.thumb && files.has(s.thumb)), 6, async (s) => {
      await r2Put(`${base}/${s.thumb}`, await readFile(`${dir}/thumbs/${s.thumb}`), "image/jpeg");
      s.thumb_key = `${base}/${s.thumb}`;
    });
    await patch("inspiration_videos", video.id, {
      metrics,
      duration_s: metrics.duration_s,
      fps: metrics.fps,
      frames: metrics.frames,
      progress: `${metrics.frames} frames medidos, ${metrics.shots.length} planos`,
    });

    // 2. Gemini vê todos os frames, trecho a trecho (vídeo esticado: 1 frame original = 1 segundo)
    const chunks = buildChunks(metrics.shots, metrics.fps);
    let done = 0;
    let tokens = 0;
    const results = await pool(chunks, CONCURRENCY, async (c, idx) => {
      if (await isCanceled(job.id)) throw new Canceled();
      const clip = `${dir}/chunk-${idx}.mp4`;
      try {
        await run("ffmpeg", [
          "-y", "-ss", (c.start_frame / metrics.fps).toFixed(4), "-i", src,
          "-frames:v", String(c.frames), "-an",
          "-vf", "scale=-2:'min(480,ih)',setpts=N/TB", "-r", "1",
          "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-pix_fmt", "yuv420p", clip,
        ]);
        const b64 = (await readFile(clip)).toString("base64");
        const json = await visionJson(
          [part.text(visualChunkPrompt(profile, c, metrics.fps)), part.video(`data:video/mp4;base64,${b64}`)],
          { model: STUDY_MODEL(), label: "Gemini visual" },
        );
        tokens += json.__usage?.prompt_tokens ?? 0;
        return json;
      } catch (e) {
        if (e instanceof Canceled) throw e;
        log("trecho falhou:", c.start_s, e.message.slice(0, 200));
        return { planos: [], erro: e.message.slice(0, 200) };
      } finally {
        await rm(clip, { force: true });
        done++;
        await setProgress(`Gemini vendo frame a frame: trecho ${done}/${chunks.length}`).catch(() => {});
      }
    });
    const planos = mergeVisual(results);
    const falhas = results.filter((r) => r.erro).length;
    const visual = { todos_os_frames: true, fps_original: metrics.fps, trechos: chunks.length, trechos_com_falha: falhas, tokens, modelo: STUDY_MODEL(), planos };
    if (planos.length === 0) throw new Error(`o Gemini não conseguiu analisar os frames (${results.find((r) => r.erro)?.erro ?? "?"})`);
    await patch("inspiration_videos", video.id, { visual });

    // 3. roteiro + retenção: pelo link do YouTube (vídeo inteiro com áudio) ou pelo áudio do MP4
    await setProgress("destrinchando o roteiro e as técnicas de retenção");
    let media;
    if (video.youtube_url) media = part.video(video.youtube_url);
    else {
      const mp3 = `${dir}/audio.mp3`;
      const rate = metrics.duration_s > 2400 ? "16k" : "32k";
      await run("ffmpeg", ["-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-b:a", rate, mp3]);
      media = part.audio((await readFile(mp3)).toString("base64"), "mp3");
    }
    const script = await visionJson([part.text(scriptPrompt(profile)), media], { model: STUDY_MODEL(), label: "Gemini roteiro" });
    await patch("inspiration_videos", video.id, {
      script,
      title: video.title || script.titulo_percebido || null,
      status: "pronto",
      error: null,
      progress: `${metrics.frames} frames · ${metrics.shots.length} planos · todos os frames vistos pelo Gemini${falhas ? ` (${falhas} trechos falharam)` : ""}`,
    });
    return { ...video, metrics, visual, script };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Estatísticas calculadas em código (números exatos) a partir das medições de todos os vídeos. */
export function computeStats(videos) {
  const shots = videos.flatMap((v) => v.metrics?.shots ?? []);
  const totalS = videos.reduce((n, v) => n + Number(v.metrics?.duration_s ?? 0), 0);
  const durs = shots.map((s) => s.dur_s);
  const count = (arr) => arr.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
  const pctMap = (m, n) => Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round((v / n) * 100)]));
  const moves = count(shots.flatMap((s) => s.camera.movimentos));
  const moving = shots.filter((s) => s.camera.movimentos[0] !== "parado");
  const zooms = shots.filter((s) => s.camera.movimentos.some((m) => m.startsWith("zoom")));
  const transitions = count(
    videos.flatMap((v) => (v.visual?.planos ?? []).map((p) => String(p.transicao_entrada ?? "").toLowerCase().split(/[,.(;|]/)[0].trim()).filter(Boolean)),
  );
  // paleta global ponderada pela duração dos planos
  const buckets = {};
  for (const s of shots)
    for (const c of s.paleta ?? []) {
      const n = parseInt(c.hex.slice(1), 16);
      const q = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.min(255, Math.round(x / 24) * 24));
      const k = `#${q.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
      buckets[k] = (buckets[k] ?? 0) + c.peso * s.dur_s;
    }
  const sumB = Object.values(buckets).reduce((a, b) => a + b, 0) || 1;
  return {
    videos: videos.map((v) => ({
      titulo: v.title,
      duracao_s: v.metrics?.duration_s,
      fps: v.metrics?.fps,
      frames: v.metrics?.frames,
      planos: v.metrics?.shots?.length,
      mediana_plano_s: r3(median((v.metrics?.shots ?? []).map((s) => s.dur_s))),
    })),
    total_frames_medidos: videos.reduce((n, v) => n + Number(v.metrics?.frames ?? 0), 0),
    total_planos: shots.length,
    duracao_plano_s: { mediana: r3(median(durs)), p10: r3(pct(durs, 10)), p25: r3(pct(durs, 25)), p75: r3(pct(durs, 75)), p90: r3(pct(durs, 90)) },
    cortes_por_minuto: r3(totalS ? (shots.length / totalS) * 60 : 0),
    camera_pct_dos_planos: pctMap(moves, shots.length || 1),
    zoom_tipico_pct: r3(median(zooms.map((s) => Math.abs(s.camera.zoom_total - 1) * 100))),
    easing_pct_dos_movimentos: pctMap(count(moving.map((s) => s.camera.easing)), moving.length || 1),
    movimento_elementos_mediana: r3(median(shots.map((s) => s.movimento_elementos))),
    brilho_medio: r3(shots.reduce((n, s) => n + s.brilho * s.dur_s, 0) / (totalS || 1)),
    saturacao_media: r3(shots.reduce((n, s) => n + s.saturacao * s.dur_s, 0) / (totalS || 1)),
    transicoes_pct: pctMap(transitions, Object.values(transitions).reduce((a, b) => a + b, 0) || 1),
    paleta_global: Object.entries(buckets)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([hex, w]) => ({ hex, peso: r3(w / sumB) })),
  };
}

/** Amostra de planos (com números medidos) para caber no prompt da síntese. */
function sampleVisuals(videos, max = 160) {
  const all = videos.flatMap((v) => {
    const byN = new Map((v.metrics?.shots ?? []).map((s) => [s.n, s]));
    return (v.visual?.planos ?? []).map((p) => {
      const m = byN.get(p.n);
      return {
        video: v.title?.slice(0, 40),
        t: m?.start_s,
        dur_s: m?.dur_s,
        camera_medida: m ? `${m.camera.movimentos.join("+")} z${m.camera.zoom_total} ${m.camera.easing}` : undefined,
        ...p,
      };
    });
  });
  if (all.length <= max) return all;
  const step = all.length / max;
  return Array.from({ length: max }, (_, i) => all[Math.floor(i * step)]);
}

export async function studyJob(job) {
  const { profile_id } = job.payload ?? {};
  const profile = await getOne("channel_profiles", profile_id);
  if (!profile) throw new Error("canal não encontrado");
  const setProfile = (fields) => patch("channel_profiles", profile_id, fields);

  try {
    let videos = await sb(`inspiration_videos?profile_id=eq.${profile_id}&r2_key=not.is.null&status=neq.aguardando_upload&order=created_at`);
    if (!videos.length) throw new Error("suba pelo menos 1 vídeo de inspiração (MP4) antes de estudar");
    const scriptPath = "/tmp/fflow-measure.py";
    await writeFile(scriptPath, MEASURE_PY);

    const analyzed = [];
    for (const [i, v] of videos.entries()) {
      if (await isCanceled(job.id)) throw new Canceled();
      const label = `Vídeo ${i + 1}/${videos.length}`;
      if (v.status === "pronto" && v.metrics && v.visual && v.script && !job.payload?.force) {
        analyzed.push(v);
        continue;
      }
      const setProgress = async (t) => {
        await patch("inspiration_videos", v.id, { status: "analisando", progress: t, error: null });
        await setProfile({ study_status: "estudando", study_progress: `${label} · ${t}`, study_error: null });
      };
      try {
        analyzed.push(await analyzeVideo(job, profile, v, scriptPath, setProgress));
      } catch (e) {
        if (e instanceof Canceled) throw e;
        log("vídeo falhou:", v.id, e.message);
        await patch("inspiration_videos", v.id, { status: "erro", error: String(e.message).slice(0, 800) });
      }
    }
    if (!analyzed.length) throw new Error("nenhum vídeo pôde ser analisado — veja o erro em cada vídeo");

    await setProfile({ study_status: "estudando", study_progress: "Montando a biblioteca e a skill do canal" });
    const stats = computeStats(analyzed);
    const lib = await askJson({
      ...synthesisPrompt(profile, stats, sampleVisuals(analyzed), analyzed.map((v) => v.script)),
      model: SYNTH_MODEL(),
      label: "síntese da biblioteca",
      temperature: 0.4,
    });
    const { skill_md, ...library } = lib;
    library.estatisticas = stats;
    library.gerado_em = new Date().toISOString();
    library.videos_usados = analyzed.map((v) => v.id);
    await setProfile({
      library,
      skill_md: String(skill_md ?? ""),
      study_status: "pronto",
      study_progress: `Biblioteca pronta · ${stats.total_frames_medidos.toLocaleString("pt-BR")} frames e ${stats.total_planos} planos analisados`,
      study_error: null,
    });
    return {};
  } catch (e) {
    if (e instanceof Canceled) await setProfile({ study_status: "erro", study_progress: "Cancelado", study_error: "cancelado" }).catch(() => {});
    else await setProfile({ study_status: "erro", study_error: String(e.message).slice(0, 1000) }).catch(() => {});
    throw e;
  }
}
