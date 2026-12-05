"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ExternalLink,
  ImageOff,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  PlaySquare,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { Asset, Profile, Project, Script, Source } from "@/lib/types";
import { PROJECT_STATUS, PROJECT_BUSY, contentLabel } from "@/lib/content-types";
import { api, hostOf, mmss } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Tab = "roteiro" | "dossie" | "fontes" | "materiais";

export function ProjectView({
  initial,
  profile,
  initialSources,
  initialAssets,
}: {
  initial: Project;
  profile: Profile | null;
  initialSources: Source[];
  initialAssets: Asset[];
}) {
  const router = useRouter();
  const [project, setProject] = useState(initial);
  const [sources, setSources] = useState(initialSources);
  const [assets, setAssets] = useState(initialAssets);
  const [script, setScript] = useState<Script | null>(initial.script);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>(initialAssets.length ? "materiais" : "roteiro");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const id = project.id;
  const dirtyRef = useRef(dirty);
  const statusRef = useRef(project.status);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);
  const running = PROJECT_BUSY.includes(project.status);
  const editable = !running && !!script;
  const st = PROJECT_STATUS[project.status];

  const reloadChildren = useCallback(async () => {
    const [s, a] = await Promise.all([
      supabaseBrowser.from("sources").select("*").eq("project_id", id).order("kind"),
      supabaseBrowser.from("assets").select("*").eq("project_id", id).order("scene").order("created_at"),
    ]);
    setSources((s.data as Source[]) ?? []);
    setAssets((a.data as Asset[]) ?? []);
  }, [id]);

  useEffect(() => {
    const ch = supabaseBrowser
      .channel(`project-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "projects", filter: `id=eq.${id}` }, (p) => {
        if (p.eventType === "DELETE") return;
        const n = p.new as Project;
        if (statusRef.current !== n.status) {
          statusRef.current = n.status;
          reloadChildren();
        }
        setProject(n);
        if (!dirtyRef.current) setScript(n.script);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "assets", filter: `project_id=eq.${id}` }, (p) => {
        setAssets((prev) => [...prev.filter((a) => a.id !== (p.new as Asset).id), p.new as Asset]);
      })
      .subscribe();
    return () => {
      supabaseBrowser.removeChannel(ch);
    };
  }, [id, reloadChildren]);

  async function action(name: string, fn: () => Promise<{ vmError?: string } | unknown>) {
    setBusy(name);
    setMsg(null);
    try {
      const r = (await fn()) as { vmError?: string } | undefined;
      if (r?.vmError) setMsg(r.vmError);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    action("save", async () => {
      const p = await api<Project>(`/api/projects/${id}`, { method: "PATCH", json: { script } });
      setProject(p);
      setScript(p.script);
      setDirty(false);
    });

  const approve = () =>
    action("approve", async () => {
      if (dirty) {
        const p = await api<Project>(`/api/projects/${id}`, { method: "PATCH", json: { script } });
        setScript(p.script);
        setDirty(false);
      }
      const r = await api<{ vmError?: string }>(`/api/projects/${id}/approve`, { method: "POST" });
      setTab("materiais");
      return r;
    });

  const regenerate = () =>
    action("regen", async () => {
      const r = await api<{ vmError?: string }>(`/api/projects/${id}/regenerate`, { method: "POST", json: { feedback } });
      setShowFeedback(false);
      setFeedback("");
      setDirty(false);
      return r;
    });

  const cancel = () => action("cancel", () => api(`/api/projects/${id}/cancel`, { method: "POST" }));

  const remove = () => {
    if (!confirmDel) return setConfirmDel(true);
    action("delete", async () => {
      await api(`/api/projects/${id}`, { method: "DELETE" });
      router.push("/");
    });
  };

  const editScene = (i: number, narracao: string) => {
    if (!script) return;
    const cenas = script.cenas.map((c, j) => (j === i ? { ...c, narracao } : c));
    setScript({ ...script, cenas });
    setDirty(true);
  };

  const words = script?.cenas.reduce((n, c) => n + c.narracao.split(/\s+/).filter(Boolean).length, 0) ?? 0;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-28 pt-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={st.tone}>
            {running && <Loader2 className="animate-spin" />}
            {st.text}
          </Badge>
          {profile && (
            <span className="text-xs text-neutral-500">
              {profile.name} · {contentLabel(profile.content_type)}
            </span>
          )}
        </div>
        <h1 className="text-lg font-bold leading-snug">{project.topic}</h1>
        {project.progress && (running || project.status === "materiais_prontos" || project.status === "aguardando_aprovacao") && (
          <p className={cn("text-sm", running ? "text-lime-300" : "text-neutral-400")}>{project.progress}</p>
        )}
        {project.status === "erro" && project.error && (
          <Card className="border-rose-900/60 bg-rose-950/30 text-sm text-rose-200">{project.error}</Card>
        )}
        {running && (
          <Button variant="outline" disabled={busy === "cancel"} onClick={cancel}>
            {busy === "cancel" ? <Loader2 className="animate-spin" /> : <Ban />} Parar
          </Button>
        )}
      </div>

      {!script && running && (
        <Card className="space-y-2 text-sm text-neutral-400">
          <p>A VM está pesquisando. Isso leva de 2 a 6 minutos: buscas na web, leitura das matérias, análise dos vídeos do YouTube, dossiê e roteiro.</p>
          <p>Pode fechar esta tela — o progresso continua e aparece aqui.</p>
        </Card>
      )}

      {script && (
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#1a1a1a] p-1">
          {(
            [
              ["roteiro", "Roteiro"],
              ["dossie", "Dossiê"],
              ["fontes", `Fontes (${sources.length})`],
              ["materiais", `Materiais (${assets.filter((a) => a.r2_key).length})`],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-neutral-400",
                tab === t && "bg-[#84CC16] text-[#111111]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {script && tab === "roteiro" && (
        <div className="space-y-3">
          <Card className="space-y-3">
            <Input
              value={script.titulo}
              disabled={!editable}
              onChange={(e) => {
                setScript({ ...script, titulo: e.target.value });
                setDirty(true);
              }}
              className="font-semibold"
            />
            <p className="text-xs text-neutral-500">
              {script.cenas.length} cenas · {words} palavras · ~{mmss(Math.round((words / 150) * 60))} de narração
            </p>
            {script.aviso_editor && (
              <div className="flex gap-2 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{script.aviso_editor}</span>
              </div>
            )}
          </Card>
          {script.cenas.map((c, i) => (
            <Card key={i} className="space-y-2">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="font-semibold text-[#84CC16]">Cena {c.n}</span>
                <span>~{c.duracao_s}s</span>
              </div>
              <Textarea
                value={c.narracao}
                disabled={!editable}
                onChange={(e) => editScene(i, e.target.value)}
                className="min-h-28 text-[15px]"
              />
              {c.visual && <p className="text-xs text-neutral-400">🎬 {c.visual}</p>}
              {!!c.materiais?.length && (
                <div className="flex flex-wrap gap-1.5">
                  {c.materiais.map((m, k) => (
                    <span key={k} className="rounded-md bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-300">
                      {m.tipo}: {m.url ? hostOf(m.url) : m.descricao.slice(0, 40)}
                    </span>
                  ))}
                </div>
              )}
              {!!c.fontes?.length && (
                <p className="text-[11px] text-neutral-600">Fontes: {c.fontes.map(hostOf).filter(Boolean).join(", ")}</p>
              )}
            </Card>
          ))}
          {(script.descricao_youtube || script.tags?.length) && (
            <Card className="space-y-2 text-sm">
              <p className="text-xs font-semibold text-neutral-400">Descrição do YouTube</p>
              <p className="whitespace-pre-wrap text-neutral-300">{script.descricao_youtube}</p>
              {script.tags?.length ? <p className="text-xs text-neutral-500">{script.tags.join(" · ")}</p> : null}
            </Card>
          )}
        </div>
      )}

      {script && tab === "dossie" && <DossierView project={project} />}

      {script && tab === "fontes" && (
        <div className="space-y-2">
          {sources.map((s) => (
            <a key={s.id} href={s.url} target="_blank" rel="noreferrer">
              <Card className="mb-2 space-y-1">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  {s.kind === "youtube" ? <PlaySquare className="size-3.5 text-rose-400" /> : <ExternalLink className="size-3.5" />}
                  <span className="truncate">{s.outlet ?? hostOf(s.url)}</span>
                  {s.kind === "youtube" && typeof s.data.views === "number" && (
                    <span>· {(s.data.views as number).toLocaleString("pt-BR")} views</span>
                  )}
                </div>
                <p className="text-sm font-semibold">{s.title}</p>
                {s.angle && <p className="text-xs text-lime-300/80">Ângulo: {s.angle}</p>}
                {s.summary && <p className="line-clamp-3 text-xs text-neutral-400">{s.summary}</p>}
              </Card>
            </a>
          ))}
          {!sources.length && <p className="py-6 text-center text-sm text-neutral-500">Sem fontes salvas.</p>}
        </div>
      )}

      {script && tab === "materiais" && <AssetsView assets={assets} collecting={project.status === "coletando"} />}

      {msg && <p className="text-sm text-rose-300">{msg}</p>}

      {showFeedback && (
        <Card className="space-y-3">
          <Textarea
            autoFocus
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="O que mudar? Ex.: mais curto, foque no lado econômico, traga fontes europeias, gancho mais forte…"
          />
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy === "regen"} onClick={regenerate}>
              {busy === "regen" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Refazer pesquisa e roteiro
            </Button>
            <Button variant="outline" onClick={() => setShowFeedback(false)}>
              Fechar
            </Button>
          </div>
        </Card>
      )}

      {!running && (
        <div className="space-y-2 pt-2">
          {!script && (
            <Button variant="outline" className="w-full" onClick={() => setShowFeedback(true)}>
              <RefreshCw /> Tentar de novo
            </Button>
          )}
          <button
            onClick={remove}
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm",
              confirmDel ? "bg-rose-500/20 text-rose-300" : "text-neutral-500",
            )}
          >
            <Trash2 className="size-4" /> {confirmDel ? "Toque de novo pra apagar o vídeo e os materiais" : "Apagar vídeo"}
          </button>
        </div>
      )}

      {editable && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-900 bg-[#111111]/95 backdrop-blur">
          <div className="mx-auto flex max-w-2xl gap-2 px-4 py-3">
            {dirty ? (
              <Button className="flex-1" variant="outline" disabled={!!busy} onClick={save}>
                {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} Salvar
              </Button>
            ) : (
              <Button className="flex-1" variant="outline" disabled={!!busy} onClick={() => setShowFeedback(true)}>
                <RefreshCw /> Regenerar
              </Button>
            )}
            <Button className="flex-[1.4]" disabled={!!busy} onClick={approve}>
              {busy === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {project.status === "aguardando_aprovacao" ? "Aprovar" : "Coletar de novo"}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</p>
      {children}
    </Card>
  );
}

function DossierView({ project }: { project: Project }) {
  const d = project.dossier ?? {};
  return (
    <div className="space-y-3 text-sm">
      {d.angulo_proposto && (
        <Card className="border-[#84CC16]/40 bg-[#84CC16]/5">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#84CC16]">Nosso ângulo</p>
          <p className="text-neutral-200">{d.angulo_proposto}</p>
        </Card>
      )}
      {d.resumo && (
        <Section title="Resumo">
          <p className="text-neutral-300">{d.resumo}</p>
        </Section>
      )}
      {!!d.fatos?.length && (
        <Section title={`Fatos (${d.fatos.length})`}>
          {d.fatos.map((f, i) => (
            <div key={i} className="border-t border-neutral-800 pt-2 first:border-0 first:pt-0">
              <p className="text-neutral-200">
                {f.confirmado ? (
                  <CheckCircle2 className="mr-1 inline size-3.5 text-[#84CC16]" />
                ) : (
                  <AlertTriangle className="mr-1 inline size-3.5 text-amber-400" />
                )}
                {f.fato}
              </p>
              <p className="text-[11px] text-neutral-600">{f.fontes?.map(hostOf).join(", ")}</p>
            </div>
          ))}
        </Section>
      )}
      {!!d.contradicoes?.length && (
        <Section title="Contradições entre fontes">
          {d.contradicoes.map((c, i) => (
            <div key={i}>
              <p className="font-medium text-neutral-200">{c.ponto}</p>
              <ul className="ml-4 list-disc text-xs text-neutral-400">
                {c.versoes.map((v, k) => (
                  <li key={k}>{v}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}
      {!!d.angulos_existentes?.length && (
        <Section title="Como os outros estão contando">
          {d.angulos_existentes.map((a, i) => (
            <p key={i} className="text-neutral-300">
              <span className="font-medium text-neutral-100">{a.quem}:</span> {a.angulo}
            </p>
          ))}
        </Section>
      )}
      {!!d.lacunas?.length && (
        <Section title="O que ninguém explica bem">
          <ul className="ml-4 list-disc text-neutral-300">
            {d.lacunas.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </Section>
      )}
      {!!d.o_que_o_publico_pergunta?.length && (
        <Section title="O que o público pergunta">
          <ul className="ml-4 list-disc text-neutral-300">
            {d.o_que_o_publico_pergunta.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </Section>
      )}
      {!!d.titulos?.length && (
        <Section title="Títulos sugeridos">
          <ul className="ml-4 list-disc text-neutral-300">
            {d.titulos.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function AssetsView({ assets, collecting }: { assets: Asset[]; collecting: boolean }) {
  if (!assets.length) {
    return (
      <p className="py-8 text-center text-sm text-neutral-500">
        {collecting ? "Coletando… os materiais aparecem aqui conforme chegam." : "Aprove o roteiro para colher os materiais."}
      </p>
    );
  }
  const scenes = [...new Set(assets.map((a) => a.scene ?? 0))].sort((a, b) => a - b);
  return (
    <div className="space-y-4">
      {scenes.map((n) => (
        <div key={n} className="space-y-2">
          <p className="text-xs font-semibold text-[#84CC16]">Cena {n}</p>
          <div className="grid grid-cols-2 gap-2">
            {assets
              .filter((a) => (a.scene ?? 0) === n)
              .map((a) => (
                <div key={a.id} className="overflow-hidden rounded-xl border border-neutral-800 bg-[#1a1a1a]">
                  {a.r2_key ? (
                    <a href={`/api/assets/${a.id}`} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/assets/${a.id}`} alt={a.description ?? ""} loading="lazy" className="aspect-video w-full object-cover" />
                    </a>
                  ) : (
                    <div className="flex aspect-video items-center justify-center bg-neutral-900 p-2 text-center text-[11px] text-neutral-500">
                      {a.kind === "grafico" ? (
                        "📊 gráfico — gerado na montagem"
                      ) : (
                        <span className="flex flex-col items-center gap-1">
                          <ImageOff className="size-4" /> não consegui pegar
                        </span>
                      )}
                    </div>
                  )}
                  <div className="space-y-1 p-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300">{a.kind}</span>
                      {a.r2_key && (
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px]",
                            a.license === "livre"
                              ? "bg-lime-500/15 text-lime-300"
                              : a.meta?.verificar_direitos
                                ? "bg-rose-500/15 text-rose-300"
                                : "bg-amber-500/15 text-amber-300",
                          )}
                        >
                          {a.license === "livre" ? "uso livre" : a.meta?.verificar_direitos ? "Google · verificar direitos" : "editorial · com crédito"}
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-[11px] text-neutral-300">{a.description}</p>
                    {a.credit && <p className="truncate text-[10px] text-neutral-500">© {a.credit}</p>}
                    {a.meta?.falhou && a.meta.erro && <p className="line-clamp-2 text-[10px] text-rose-300/80">{a.meta.erro}</p>}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
