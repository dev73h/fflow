"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ban, BookOpen, Film, Loader2, Plus, Save, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { InspirationVideo, Profile, Shot } from "@/lib/types";
import { contentLabel } from "@/lib/content-types";
import { api, mmss } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Tab = "visual" | "roteiro" | "skill" | "videos";

const VIDEO_STATUS: Record<InspirationVideo["status"], { text: string; tone: "neutral" | "info" | "warn" | "ok" | "bad" }> = {
  aguardando_upload: { text: "Enviando…", tone: "warn" },
  enviado: { text: "Pronto p/ estudar", tone: "neutral" },
  analisando: { text: "Analisando", tone: "info" },
  pronto: { text: "Analisado", tone: "ok" },
  erro: { text: "Erro", tone: "bad" },
};

const fileUrl = (key?: string) => (key ? `/api/files?key=${encodeURIComponent(key)}` : "");
const fmtBytes = (n?: number | null) => (n ? `${(n / 1e6).toFixed(n > 1e9 ? 0 : 1)} MB` : "");

export function ChannelView({ initial, initialVideos }: { initial: Profile; initialVideos: InspirationVideo[] }) {
  const [profile, setProfile] = useState(initial);
  const [videos, setVideos] = useState(initialVideos);
  const [tab, setTab] = useState<Tab>("visual");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const id = profile.id;
  const studying = profile.study_status === "estudando";
  const lib = profile.library;

  useEffect(() => {
    const ch = supabaseBrowser
      .channel(`channel-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "channel_profiles", filter: `id=eq.${id}` }, (p) =>
        setProfile((prev) => ({ ...prev, ...(p.new as Profile) })),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "inspiration_videos", filter: `profile_id=eq.${id}` }, (p) => {
        if (p.eventType === "DELETE") return setVideos((prev) => prev.filter((v) => v.id !== (p.old as { id: string }).id));
        const n = p.new as InspirationVideo;
        setVideos((prev) => {
          const i = prev.findIndex((v) => v.id === n.id);
          if (i < 0) return [...prev, n];
          const copy = [...prev];
          copy[i] = { ...copy[i], ...n };
          return copy;
        });
      })
      .subscribe();
    return () => {
      supabaseBrowser.removeChannel(ch);
    };
  }, [id]);

  async function study(force = false) {
    setBusy("study");
    setMsg(null);
    try {
      const r = await api<{ vmError?: string }>(`/api/profiles/${id}/study`, { method: "POST", json: { force } });
      setProfile((p) => ({ ...p, study_status: "estudando", study_progress: "Na fila — ligando a VM", study_error: null }));
      if (r.vmError) setMsg(r.vmError);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function stopStudy() {
    setBusy("stop");
    await api(`/api/profiles/${id}/study`, { method: "DELETE" }).catch((e) => setMsg(e.message));
    setBusy(null);
  }

  const ready = videos.filter((v) => v.status !== "aguardando_upload").length;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-16 pt-5">
      <div className="space-y-1">
        <Link href="/canais" className="text-xs text-neutral-500">
          ← Canais
        </Link>
        <h1 className="text-xl font-bold">{profile.name}</h1>
        <p className="text-xs text-neutral-500">
          {contentLabel(profile.content_type)} · {profile.niche || "sem nicho"} · ~{profile.target_minutes} min
        </p>
        {profile.description && <p className="pt-1 text-sm text-neutral-300">{profile.description}</p>}
      </div>

      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Vídeos de inspiração</p>
            <p className="text-xs text-neutral-500">
              De 3 a 5 vídeos do canal de referência. Precisa do arquivo MP4 pra analisar todos os frames; o link do YouTube é opcional.
            </p>
          </div>
          <Badge tone={videos.length >= 3 ? "ok" : "warn"}>{videos.length}/5</Badge>
        </div>
        {videos.map((v) => (
          <VideoRow key={v.id} v={v} onError={setMsg} />
        ))}
        {videos.length < 10 && <AddVideo profileId={id} onAdded={(v) => setVideos((p) => [...p, v])} onError={setMsg} />}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-[#84CC16]" />
          <p className="text-sm font-semibold">Biblioteca do canal</p>
          <Badge
            className="ml-auto"
            tone={profile.study_status === "pronto" ? "ok" : studying ? "info" : profile.study_status === "erro" ? "bad" : "neutral"}
          >
            {studying && <Loader2 className="animate-spin" />}
            {{ sem_estudo: "Sem estudo", estudando: "Estudando", pronto: "Pronta", erro: "Erro" }[profile.study_status]}
          </Badge>
        </div>
        {profile.study_progress && <p className={cn("text-sm", studying ? "text-lime-300" : "text-neutral-400")}>{profile.study_progress}</p>}
        {profile.study_status === "erro" && profile.study_error && profile.study_error !== "cancelado" && (
          <p className="text-sm text-rose-300">{profile.study_error}</p>
        )}
        {studying ? (
          <Button variant="outline" disabled={busy === "stop"} onClick={stopStudy}>
            {busy === "stop" ? <Loader2 className="animate-spin" /> : <Ban />} Parar estudo
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button className="flex-1" disabled={!ready || !!busy} onClick={() => study(false)}>
              {busy === "study" ? <Loader2 className="animate-spin" /> : <Wand2 />}
              {lib ? "Atualizar biblioteca" : "Estudar canal"}
            </Button>
            {lib && (
              <Button variant="outline" disabled={!!busy} onClick={() => study(true)}>
                Refazer tudo
              </Button>
            )}
          </div>
        )}
        {!lib && !studying && (
          <p className="text-xs text-neutral-500">
            O estudo mede todos os frames de cada vídeo (cortes, câmera, movimento, cores), o Gemini vê tudo frame a frame e destrincha o
            roteiro. Leva mais ou menos o tempo do vídeo.
          </p>
        )}
      </Card>

      {msg && <p className="text-sm text-rose-300">{msg}</p>}

      {(lib || profile.skill_md) && (
        <>
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-[#1a1a1a] p-1">
            {(
              [
                ["visual", "Visual"],
                ["roteiro", "Roteiro"],
                ["skill", "Skill"],
                ["videos", "Planos"],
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
          {lib?.resumo && tab !== "skill" && (
            <Card className="border-[#84CC16]/40 bg-[#84CC16]/5 text-sm text-neutral-200">{lib.resumo}</Card>
          )}
          {tab === "visual" && <VisualTab lib={lib} />}
          {tab === "roteiro" && <ScriptTab lib={lib} />}
          {tab === "skill" && <SkillTab profile={profile} onSaved={(skill_md) => setProfile((p) => ({ ...p, skill_md }))} />}
          {tab === "videos" && <ShotsTab videos={videos.filter((v) => v.metrics)} />}
        </>
      )}
    </main>
  );
}

// ---------------------------------------------------------------- vídeos de inspiração

function VideoRow({ v, onError }: { v: InspirationVideo; onError: (m: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  const st = VIDEO_STATUS[v.status];
  async function remove() {
    if (!confirm) return setConfirm(true);
    await api(`/api/inspiration/${v.id}`, { method: "DELETE" }).catch((e) => onError(e.message));
  }
  return (
    <div className="space-y-1 rounded-xl border border-neutral-800 p-3">
      <div className="flex items-center gap-2">
        <Film className="size-4 shrink-0 text-neutral-500" />
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{v.title || v.file_name || "vídeo"}</p>
        <Badge tone={st.tone}>
          {v.status === "analisando" && <Loader2 className="animate-spin" />}
          {st.text}
        </Badge>
        <button
          aria-label="Apagar"
          onClick={remove}
          className={cn("rounded-lg p-1.5", confirm ? "bg-rose-500/20 text-rose-300" : "text-neutral-500")}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      <p className="text-[11px] text-neutral-500">
        {[fmtBytes(v.file_size), v.duration_s ? mmss(Number(v.duration_s)) : "", v.frames ? `${v.frames.toLocaleString("pt-BR")} frames` : "", v.fps ? `${Math.round(Number(v.fps))} fps` : ""]
          .filter(Boolean)
          .join(" · ")}
        {v.youtube_url && (
          <>
            {" · "}
            <a href={v.youtube_url} target="_blank" rel="noreferrer" className="text-neutral-400 underline">
              YouTube
            </a>
          </>
        )}
      </p>
      {v.progress && v.status !== "aguardando_upload" && (
        <p className={cn("text-xs", v.status === "analisando" ? "text-lime-300" : "text-neutral-400")}>{v.progress}</p>
      )}
      {v.error && <p className="text-xs text-rose-300">{v.error}</p>}
      {confirm && <p className="text-xs text-rose-300">Toque de novo pra apagar</p>}
    </div>
  );
}

function AddVideo({
  profileId,
  onAdded,
  onError,
}: {
  profileId: string;
  onAdded: (v: InspirationVideo) => void;
  onError: (m: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function add() {
    if (!file) return;
    try {
      setPct(0);
      const { video, upload_url } = await api<{ video: InspirationVideo; upload_url: string }>(`/api/profiles/${profileId}/videos`, {
        method: "POST",
        json: { youtube_url: url, file_name: file.name, file_size: file.size },
      });
      onAdded(video);
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", upload_url);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
        xhr.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`falha no envio (${xhr.status})`)));
        xhr.onerror = () => reject(new Error("falha no envio — verifique a conexão (ou o CORS do R2)"));
        xhr.send(file);
      });
      await api(`/api/inspiration/${video.id}`, { method: "PATCH" });
      setUrl("");
      setFile(null);
      if (input.current) input.current.value = "";
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setPct(null);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-neutral-700 p-3">
      <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link do YouTube (opcional)" disabled={pct !== null} />
      <input
        ref={input}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*"
        className="hidden"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      <div className="flex gap-2">
        <Button variant="outline" className="min-w-0 flex-1" disabled={pct !== null} onClick={() => input.current?.click()}>
          <Upload /> <span className="truncate">{file ? `${file.name} (${fmtBytes(file.size)})` : "Escolher MP4"}</span>
        </Button>
        <Button disabled={!file || pct !== null} onClick={add}>
          {pct !== null ? <Loader2 className="animate-spin" /> : <Plus />}
          {pct !== null ? `${pct}%` : "Adicionar"}
        </Button>
      </div>
      {pct !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
          <div className="h-full bg-[#84CC16] transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- abas da biblioteca

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-2 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</p>
      {children}
    </Card>
  );
}

const Txt = ({ children }: { children: React.ReactNode }) => (children ? <p className="text-neutral-300">{children}</p> : null);
const Kv = ({ k, v }: { k: string; v: React.ReactNode }) =>
  v || v === 0 ? (
    <p className="text-neutral-300">
      <span className="text-neutral-500">{k}: </span>
      {v}
    </p>
  ) : null;

function Bar({ label, pct, sub }: { label: string; pct: number; sub?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-neutral-200">{label}</span>
        <span className="text-neutral-500">{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
        <div className="h-full bg-[#84CC16]" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      {sub && <p className="text-[11px] text-neutral-500">{sub}</p>}
    </div>
  );
}

function VisualTab({ lib }: { lib: Profile["library"] }) {
  const v: any = lib?.visual ?? {};
  const st: any = lib?.estatisticas ?? {};
  const r = v.ritmo_de_cortes ?? {};
  return (
    <div className="space-y-3">
      <Section title="Ritmo de cortes (medido em todos os frames)">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            ["Plano mediano", `${st.duracao_plano_s?.mediana ?? r.duracao_plano_s?.mediana ?? "–"}s`],
            ["Cortes/min", st.cortes_por_minuto ?? r.cortes_por_minuto ?? "–"],
            ["Planos", st.total_planos ?? "–"],
          ].map(([k, val]) => (
            <div key={k} className="rounded-xl bg-[#111111] p-2">
              <p className="text-lg font-bold text-[#84CC16]">{val}</p>
              <p className="text-[11px] text-neutral-500">{k}</p>
            </div>
          ))}
        </div>
        {st.duracao_plano_s && (
          <p className="text-xs text-neutral-500">
            80% dos planos duram entre {st.duracao_plano_s.p10}s e {st.duracao_plano_s.p90}s · {st.total_frames_medidos?.toLocaleString("pt-BR")} frames medidos
          </p>
        )}
        <Txt>{r.regra}</Txt>
        <Kv k="Variação" v={r.variacao} />
      </Section>

      <Section title="Câmera">
        <Txt>{v.camera?.regra}</Txt>
        {(v.camera?.movimentos ?? []).map((m: any, i: number) => (
          <Bar key={i} label={m.tipo} pct={Number(m.frequencia_pct) || 0} sub={[m.intensidade, m.easing, m.quando_usar].filter(Boolean).join(" · ")} />
        ))}
        {st.zoom_tipico_pct ? <p className="text-xs text-neutral-500">Zoom típico medido: {st.zoom_tipico_pct}% por plano</p> : null}
      </Section>

      {!!v.transicoes?.length && (
        <Section title="Transições">
          {v.transicoes.map((t: any, i: number) => (
            <Bar key={i} label={t.tipo} pct={Number(t.frequencia_pct) || 0} sub={t.quando_usar} />
          ))}
        </Section>
      )}

      <Section title="Cores">
        <div className="flex flex-wrap gap-2">
          {(v.cores?.paleta ?? st.paleta_global ?? []).map((c: any, i: number) => (
            <div key={i} className="flex items-center gap-2 rounded-lg bg-[#111111] p-1.5 pr-2.5">
              <span className="size-7 rounded-md border border-neutral-700" style={{ background: c.hex }} />
              <span className="text-[11px] text-neutral-300">
                {c.hex}
                {c.uso ? <span className="block text-neutral-500">{c.uso}</span> : null}
              </span>
            </div>
          ))}
        </div>
        <Txt>{v.cores?.regra}</Txt>
      </Section>

      <Section title="Animação, textura e profundidade">
        <Kv k="Estilo" v={v.animacao?.estilo} />
        <Kv k="Timing" v={v.animacao?.timing} />
        <Kv k="Personagens" v={v.animacao?.como_personagens_se_movem} />
        <Kv k="Entradas/saídas" v={v.animacao?.entradas_saidas} />
        <Kv k="Textura" v={v.textura_e_acabamento} />
        <Kv k="Profundidade" v={v.profundidade} />
      </Section>

      {v.texto_na_tela && (
        <Section title="Texto na tela">
          <Kv k="Quando" v={v.texto_na_tela.quando} />
          <Kv k="Estilo" v={v.texto_na_tela.estilo} />
          <Kv k="Animação" v={v.texto_na_tela.animacao} />
        </Section>
      )}

      {!!v.tipos_de_cena?.length && (
        <Section title="Tipos de cena">
          {v.tipos_de_cena.map((c: any, i: number) => (
            <div key={i} className="border-t border-neutral-800 pt-2 first:border-0 first:pt-0">
              <p className="font-semibold text-neutral-100">{c.nome}</p>
              <Txt>{c.descricao}</Txt>
              {c.quando_usar && <p className="text-xs text-lime-300/80">Quando: {c.quando_usar}</p>}
              {!!c.elementos?.length && <p className="text-xs text-neutral-500">{c.elementos.join(" · ")}</p>}
            </div>
          ))}
        </Section>
      )}

      {!!v.proibido?.length && (
        <Section title="Não combina com o canal">
          <ul className="ml-4 list-disc text-rose-200/90">
            {v.proibido.map((x: string, i: number) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function ScriptTab({ lib }: { lib: Profile["library"] }) {
  const r: any = lib?.roteiro ?? {};
  const colors = ["#84CC16", "#65a30d", "#a3e635", "#4d7c0f", "#bef264", "#3f6212"];
  return (
    <div className="space-y-3">
      {!!r.estrutura?.length && (
        <Section title="Estrutura">
          <div className="flex h-3 overflow-hidden rounded-full">
            {r.estrutura.map((e: any, i: number) => (
              <div key={i} style={{ width: `${Number(e.duracao_pct) || 0}%`, background: colors[i % colors.length] }} title={e.parte} />
            ))}
          </div>
          {r.estrutura.map((e: any, i: number) => (
            <div key={i} className="flex gap-2">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: colors[i % colors.length] }} />
              <p className="text-neutral-300">
                <span className="font-semibold text-neutral-100">
                  {e.parte} · {e.duracao_pct}%
                </span>{" "}
                — {e.objetivo} {e.como && <span className="text-neutral-500">({e.como})</span>}
              </p>
            </div>
          ))}
        </Section>
      )}
      {r.intro && (
        <Section title="Intro">
          <Kv k="Duração" v={r.intro.duracao_s ? `${r.intro.duracao_s}s` : null} />
          <Txt>{r.intro.formula}</Txt>
          {(r.intro.exemplos_de_padrao ?? []).map((x: string, i: number) => (
            <p key={i} className="text-xs italic text-neutral-400">“{x}”</p>
          ))}
        </Section>
      )}
      {r.ganchos && (
        <Section title="Ganchos">
          <Kv k="Frequência" v={r.ganchos.frequencia} />
          {(r.ganchos.tipos ?? []).map((g: any, i: number) => (
            <Kv key={i} k={g.tipo} v={g.como} />
          ))}
        </Section>
      )}
      {(r.loops_de_curiosidade || r.potes_de_ouro || r.grande_recompensa) && (
        <Section title="Curiosidade e recompensa">
          <Kv k="Loops de curiosidade" v={r.loops_de_curiosidade?.regra} />
          <Kv k="Exemplo de padrão" v={r.loops_de_curiosidade?.exemplo_de_padrao} />
          <Kv k="Potes de ouro" v={[r.potes_de_ouro?.frequencia, r.potes_de_ouro?.regra].filter(Boolean).join(" — ")} />
          <Kv k="Grande recompensa" v={[r.grande_recompensa?.posicao, r.grande_recompensa?.como_preparar].filter(Boolean).join(" — ")} />
        </Section>
      )}
      {!!r.chamadas?.length && (
        <Section title="Chamadas (CTA)">
          {r.chamadas.map((c: any, i: number) => (
            <Kv key={i} k={c.tipo} v={[c.momento, c.como].filter(Boolean).join(" — ")} />
          ))}
        </Section>
      )}
      {r.narracao && (
        <Section title="Narração">
          <Kv k="Palavras/min" v={r.narracao.palavras_por_minuto} />
          <Kv k="Tom" v={r.narracao.tom} />
          <Kv k="Pessoa" v={r.narracao.pessoa} />
          <Kv k="Frases" v={r.narracao.frases} />
          <Kv k="Recursos" v={(r.narracao.recursos ?? []).join(", ")} />
          <Kv k="Fala × imagem" v={r.relacao_fala_imagem} />
        </Section>
      )}
    </div>
  );
}

function SkillTab({ profile, onSaved }: { profile: Profile; onSaved: (s: string) => void }) {
  const [text, setText] = useState(profile.skill_md);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dirty = text !== profile.skill_md;
  async function save() {
    setSaving(true);
    setErr(null);
    try {
      await api(`/api/profiles/${profile.id}`, { method: "PATCH", json: { skill_md: text } });
      onSaved(text);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        <Sparkles className="size-4 text-[#84CC16]" />O manual que roteiro, imagens, animação e edição seguem. Pode editar.
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-[60vh] font-mono text-[13px]" />
      {err && <p className="text-sm text-rose-300">{err}</p>}
      <Button className="w-full" disabled={!dirty || saving} onClick={save}>
        {saving ? <Loader2 className="animate-spin" /> : <Save />} {dirty ? "Salvar skill" : "Salvo"}
      </Button>
    </Card>
  );
}

function ShotsTab({ videos }: { videos: InspirationVideo[] }) {
  const [vid, setVid] = useState(videos[0]?.id);
  const [open, setOpen] = useState<number | null>(null);
  const v = videos.find((x) => x.id === vid) ?? videos[0];
  if (!v) return <p className="py-6 text-center text-sm text-neutral-500">Nenhum vídeo analisado ainda.</p>;
  const shots = v.metrics?.shots ?? [];
  const desc = new Map((v.visual?.planos ?? []).map((p: any) => [p.n, p]));
  const sel = shots.find((s) => s.n === open);
  const d: any = sel ? desc.get(sel.n) : null;
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto">
        {videos.map((x, i) => (
          <button
            key={x.id}
            onClick={() => {
              setVid(x.id);
              setOpen(null);
            }}
            className={cn(
              "whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs",
              x.id === v.id ? "border-[#84CC16] text-[#84CC16]" : "border-neutral-800 text-neutral-400",
            )}
          >
            {x.title?.slice(0, 28) || `Vídeo ${i + 1}`}
          </button>
        ))}
      </div>
      <p className="text-xs text-neutral-500">
        {shots.length} planos · {v.frames?.toLocaleString("pt-BR")} frames · Gemini a {v.visual?.fps_usado ?? "?"} fps. Toque num plano.
      </p>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
        {shots.map((s) => (
          <button
            key={s.n}
            onClick={() => setOpen(open === s.n ? null : s.n)}
            className={cn("overflow-hidden rounded-lg border text-left", open === s.n ? "border-[#84CC16]" : "border-neutral-800")}
          >
            {s.thumb_key ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fileUrl(s.thumb_key)} alt="" loading="lazy" className="aspect-video w-full bg-neutral-900 object-cover" />
            ) : (
              <div className="aspect-video bg-neutral-900" />
            )}
            <div className="px-1.5 py-1 text-[10px] leading-tight text-neutral-400">
              <span className="text-neutral-200">{mmss(s.start_s)}</span> · {s.dur_s.toFixed(1)}s
              <br />
              {s.camera.movimentos.join("+")}
            </div>
          </button>
        ))}
      </div>
      {sel && <ShotDetail s={sel} d={d} />}
    </div>
  );
}

function ShotDetail({ s, d }: { s: Shot; d: any }) {
  return (
    <Card className="sticky bottom-3 max-h-[55vh] space-y-1.5 overflow-y-auto border-[#84CC16]/50 text-sm shadow-2xl">
      <p className="font-semibold">
        Plano {s.n} · {mmss(s.start_s)} · {s.dur_s.toFixed(2)}s ({s.frames} frames)
      </p>
      <p className="text-xs text-lime-300/90">
        Medido: {s.camera.movimentos.join(" + ")}
        {s.camera.movimentos[0] !== "parado" &&
          ` · zoom ${((s.camera.zoom_total - 1) * 100).toFixed(1)}% · pan ${(s.camera.pan_x * 100).toFixed(1)}% / ${(s.camera.pan_y * 100).toFixed(1)}% · ${s.camera.easing}`}{" "}
        · movimento dos elementos {s.movimento_elementos}
      </p>
      {!!s.camera.curva?.length && (
        <svg viewBox="0 0 100 30" className="h-8 w-full">
          <polyline
            fill="none"
            stroke="#84CC16"
            strokeWidth="1.5"
            points={s.camera.curva.map((y, i) => `${(i / (s.camera.curva.length - 1)) * 100},${30 - y * 28}`).join(" ")}
          />
        </svg>
      )}
      {!!s.paleta?.length && (
        <div className="flex h-3 overflow-hidden rounded">
          {s.paleta.map((c, i) => (
            <div key={i} style={{ width: `${c.peso * 100}%`, background: c.hex }} />
          ))}
        </div>
      )}
      {d ? (
        <>
          <Kv k="Enquadramento" v={d.enquadramento} />
          <Kv k="Câmera" v={d.camera} />
          <Kv k="Animação" v={d.animacao} />
          <Kv k="Textura" v={d.textura} />
          <Kv k="Profundidade" v={d.profundidade} />
          <Kv k="Elementos" v={(d.elementos ?? []).join(", ")} />
          <Kv k="Texto na tela" v={d.texto_na_tela} />
          <Kv k="Transição" v={d.transicao_entrada} />
          <Kv k="Cores" v={d.cores} />
          <Kv k="Função" v={d.funcao} />
        </>
      ) : (
        <p className="text-xs text-neutral-500">Sem descrição do Gemini para este plano.</p>
      )}
    </Card>
  );
}
