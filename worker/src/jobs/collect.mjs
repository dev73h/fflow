// Job "collect": roteiro aprovado → colhe os materiais de cada cena e guarda no R2.
// - manchete: print da manchete da matéria (Chromium/Playwright) + a imagem principal dela (og:image)
// - imagem: og:image da matéria citada ou foto livre do Wikimedia Commons
// - grafico: fica registrado como pendente (será gerado na etapa de montagem)
import { getOne, patch, insert, sb, log, isCanceled, Canceled, r2Put } from "../lib/core.mjs";
import { askJson } from "../lib/llm.mjs";
import { domainOf } from "../lib/search.mjs";
import { googleImages, serperEnabled } from "../lib/serper.mjs";

const MAX_ASSETS = 25;
const UA = "fflow/1.0 (coleta de materiais para vídeos; contato: painel fflow)";
const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const extOf = (ct = "") => (ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg");
const stripHtml = (s = "") => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function pool(items, n, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}

async function download(url) {
  const res = await fetch(url, { headers: { "User-Agent": BROWSER_UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.startsWith("image/")) throw new Error(`não é imagem (${ct})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000 || buf.length > 15e6) throw new Error(`tamanho estranho (${buf.length})`);
  return { buf, ct };
}

async function ogImageOf(url) {
  const res = await fetch(url, { headers: { "User-Agent": BROWSER_UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  const html = (await res.text()).slice(0, 300000);
  const m =
    html.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ??
    html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
  return m ? new URL(m[1].replace(/&amp;/g, "&"), url).href : null;
}

async function commonsImage(query) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime|size",
    iiurlwidth: "1920",
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return null;
  const pages = Object.values((await res.json()).query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/jpe?g|png/.test(ii.mime) || ii.width < 800) continue;
    const md = ii.extmetadata ?? {};
    return {
      url: ii.thumburl || ii.url,
      page: ii.descriptionurl,
      credit: `${stripHtml(md.Artist?.value) || "Autor desconhecido"} / Wikimedia Commons (${md.LicenseShortName?.value ?? "licença livre"})`,
    };
  }
  return null;
}

// ---------- Chromium (prints de manchete) ----------
let browserPromise;
async function browser() {
  browserPromise ??= import("playwright").then(({ chromium }) =>
    chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] }),
  );
  return browserPromise;
}

const CONSENT = /^(aceitar|aceito|aceitar todos|aceitar tudo|concordo|accept|accept all|i agree|agree|ok|entendi|got it|allow all|permitir todos)$/i;

async function screenshotHeadline(url) {
  const b = await browser();
  const ctx = await b.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1.5,
    userAgent: BROWSER_UA,
    locale: "pt-BR",
  });
  try {
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2500);
    // fecha banner de cookies, se houver
    for (const frame of page.frames()) {
      const btns = await frame.$$("button, a[role=button], [role=button]").catch(() => []);
      for (const el of btns.slice(0, 200)) {
        const txt = ((await el.innerText().catch(() => "")) || "").trim();
        if (CONSENT.test(txt)) {
          await el.click({ timeout: 2000 }).catch(() => {});
          break;
        }
      }
    }
    await page.waitForTimeout(800);
    const og = await page
      .$eval('meta[property="og:image"]', (m) => m.content)
      .catch(() => null);
    // some com barras fixas, popups e paywalls que cobrem a manchete
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("body *")) {
        const pos = getComputedStyle(el).position;
        if (pos === "fixed" || pos === "sticky") el.style.setProperty("display", "none", "important");
      }
      document.documentElement.style.overflow = "auto";
      document.body.style.overflow = "auto";
    });
    const h1 = await page.$("article h1, main h1, h1");
    let clip = { x: 0, y: 0, width: 1280, height: 720 };
    if (h1) {
      await h1.scrollIntoViewIfNeeded().catch(() => {});
      const box = await h1.boundingBox();
      if (box) {
        const scrollY = await page.evaluate(() => window.scrollY);
        const top = Math.max(0, box.y + scrollY - 80);
        const x = Math.max(0, Math.min(box.x - 40, 1280 - 900));
        clip = { x, y: top, width: Math.min(1280 - x, Math.max(900, box.width + 80)), height: 720 };
      }
    }
    const buf = await page.screenshot({ clip, fullPage: true, type: "png" });
    const title = await page.title();
    return { buf, og: og ? new URL(og, url).href : null, title };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function collectJob(job) {
  const { project_id } = job.payload ?? {};
  const project = await getOne("projects", project_id);
  if (!project?.script) throw new Error("projeto sem roteiro");
  const cenas = project.script.cenas ?? [];

  const progress = async (text) => {
    if (await isCanceled(job.id)) throw new Canceled();
    await patch("projects", project_id, { status: "coletando", progress: text, error: null });
  };

  try {
    await progress("Organizando a lista de materiais");
    // limpa coleta anterior (se o roteiro foi aprovado de novo)
    await sb(`assets?project_id=eq.${project_id}`, { method: "DELETE", prefer: "return=minimal" });

    const tasks = [];
    const seenUrls = new Set();
    for (const c of cenas) {
      for (const m of c.materiais ?? []) {
        const tipo = m.tipo;
        const url = typeof m.url === "string" && m.url.startsWith("http") ? m.url : null;
        if (tipo === "manchete" && url) {
          if (seenUrls.has(`m:${url}`)) continue;
          seenUrls.add(`m:${url}`);
        }
        tasks.push({ scene: c.n, tipo, url, descricao: m.descricao ?? "" });
      }
    }
    const work = tasks.filter((t) => t.tipo !== "grafico").slice(0, MAX_ASSETS);
    const graficos = tasks.filter((t) => t.tipo === "grafico");

    // termos em inglês pra buscar fotos livres no Wikimedia Commons
    const needSearch = work.filter((t) => t.tipo === "imagem" && !t.url);
    let terms = {};
    if (needSearch.length) {
      const out = await askJson({
        system: "Você transforma descrições de imagens em termos curtos de busca em inglês para o Wikimedia Commons. Responda só JSON.",
        user: `Para cada item, 2 a 4 palavras em inglês (nomes próprios, lugares, objetos). JSON: {"termos": ["...", ...]} na mesma ordem.\n${needSearch
          .map((t, i) => `${i + 1}. ${t.descricao}`)
          .join("\n")}`,
        temperature: 0,
      }).catch(() => ({ termos: [] }));
      needSearch.forEach((t, i) => (terms[tasks.indexOf(t)] = out.termos?.[i] || t.descricao));
    }

    let done = 0;
    let ok = 0;
    const save = async (row, buf, ct) => {
      const key = `projects/${project_id}/assets/${String(row.scene ?? 0).padStart(2, "0")}-${row.kind}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}.${extOf(ct)}`;
      await r2Put(key, buf, ct);
      await insert("assets", [{ project_id, ...row, r2_key: key }]);
      ok++;
    };

    await pool(work, 3, async (t) => {
      try {
        if (t.tipo === "manchete") {
          const shot = await screenshotHeadline(t.url);
          await save(
            {
              scene: t.scene,
              kind: "manchete",
              source_url: t.url,
              credit: domainOf(t.url),
              license: "editorial",
              description: shot.title || t.descricao,
            },
            shot.buf,
            "image/png",
          );
          if (shot.og) {
            const img = await download(shot.og).catch(() => null);
            if (img)
              await save(
                {
                  scene: t.scene,
                  kind: "imagem",
                  source_url: t.url,
                  credit: domainOf(t.url),
                  license: "editorial",
                  description: `Imagem da matéria: ${shot.title || t.descricao}`,
                  meta: { image_url: shot.og },
                },
                img.buf,
                img.ct,
              );
          }
        } else if (t.tipo === "imagem" && t.url) {
          const og = await ogImageOf(t.url);
          if (!og) throw new Error("matéria sem imagem principal");
          const img = await download(og);
          await save(
            {
              scene: t.scene,
              kind: "imagem",
              source_url: t.url,
              credit: domainOf(t.url),
              license: "editorial",
              description: t.descricao,
              meta: { image_url: og },
            },
            img.buf,
            img.ct,
          );
        } else if (t.tipo === "imagem") {
          // 1º foto livre (Wikimedia Commons); 2º Google Imagens via Serper (marcada "verificar direitos")
          const q = terms[tasks.indexOf(t)] || t.descricao;
          let got = 0;
          const c = await commonsImage(q).catch(() => null);
          if (c) {
            const img = await download(c.url).catch(() => null);
            if (img) {
              await save(
                {
                  scene: t.scene,
                  kind: "imagem",
                  source_url: c.page,
                  credit: c.credit,
                  license: "livre",
                  description: t.descricao,
                  meta: { image_url: c.url, busca: q, fonte: "wikimedia" },
                },
                img.buf,
                img.ct,
              );
              got++;
            }
          }
          if (serperEnabled()) {
            const gq = t.descricao.slice(0, 120);
            const results = await googleImages(gq).catch((e) => {
              log("Google Imagens:", e.message.slice(0, 160));
              return [];
            });
            for (const r of results.slice(0, 4)) {
              const img = await download(r.url).catch(() => null);
              if (!img) continue;
              await save(
                {
                  scene: t.scene,
                  kind: "imagem",
                  source_url: r.page ?? r.url,
                  credit: r.domain ?? domainOf(r.page ?? r.url),
                  license: "editorial",
                  description: t.descricao,
                  meta: { image_url: r.url, busca: gq, fonte: "google", verificar_direitos: true, titulo: r.title },
                },
                img.buf,
                img.ct,
              );
              got++;
              break;
            }
          }
          if (!got) throw new Error(`nenhuma imagem encontrada para "${q}"`);
        }
      } catch (e) {
        if (e instanceof Canceled) throw e;
        log("material falhou:", t.tipo, t.url ?? t.descricao, e.message.slice(0, 160));
        await insert("assets", [
          {
            project_id,
            scene: t.scene,
            kind: t.tipo === "manchete" ? "manchete" : "imagem",
            source_url: t.url,
            license: "editorial",
            description: t.descricao,
            meta: { falhou: true, erro: e.message.slice(0, 300) },
          },
        ]).catch(() => {});
      }
      done++;
      await progress(`Coletando materiais ${done}/${work.length}`);
    });

    if (graficos.length)
      await insert(
        "assets",
        graficos.map((g) => ({
          project_id,
          scene: g.scene,
          kind: "grafico",
          license: "livre",
          description: g.descricao,
          meta: { pendente: true },
        })),
      );

    await patch("projects", project_id, {
      status: "materiais_prontos",
      progress: `${ok} materiais coletados${graficos.length ? `, ${graficos.length} gráficos para gerar` : ""}`,
    });
    return {};
  } catch (e) {
    if (e instanceof Canceled) {
      await patch("projects", project_id, { status: "cancelado", progress: "Cancelado" }).catch(() => {});
    } else {
      await patch("projects", project_id, { status: "erro", error: String(e.message).slice(0, 1000) }).catch(() => {});
    }
    throw e;
  } finally {
    if (browserPromise) {
      const b = await browserPromise.catch(() => null);
      browserPromise = undefined;
      await b?.close().catch(() => {});
    }
  }
}
