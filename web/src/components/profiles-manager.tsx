"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import type { ContentType, Profile } from "@/lib/types";
import { CONTENT_TYPES, contentLabel } from "@/lib/content-types";
import { api } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/field";

type Form = {
  name: string;
  content_type: ContentType;
  niche: string;
  tone: string;
  target_minutes: number;
  rules: string;
  preferred_sources: string;
  blocked_sources: string;
  use_youtube: boolean;
  writer_model: string;
};

const EMPTY: Form = {
  name: "",
  content_type: "explicativo",
  niche: "",
  tone: "",
  target_minutes: 10,
  rules: "",
  preferred_sources: "",
  blocked_sources: "",
  use_youtube: true,
  writer_model: "",
};

const toForm = (p: Profile): Form => ({
  ...p,
  preferred_sources: p.preferred_sources.join("\n"),
  blocked_sources: p.blocked_sources.join("\n"),
});

export function ProfilesManager({ initial }: { initial: Profile[] }) {
  const [profiles, setProfiles] = useState(initial);
  const [editing, setEditing] = useState<string | "new" | null>(initial.length ? null : "new");
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const hint = CONTENT_TYPES.find((c) => c.value === form.content_type)?.hint;

  function open(p?: Profile) {
    setMsg(null);
    setForm(p ? toForm(p) : EMPTY);
    setEditing(p ? p.id : "new");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      if (editing === "new") {
        const p = await api<Profile>("/api/profiles", { method: "POST", json: form });
        setProfiles((prev) => [...prev, p].sort((a, b) => a.name.localeCompare(b.name)));
      } else {
        const p = await api<Profile>(`/api/profiles/${editing}`, { method: "PATCH", json: form });
        setProfiles((prev) => prev.map((x) => (x.id === p.id ? p : x)));
      }
      setEditing(null);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (confirmDel !== id) return setConfirmDel(id);
    setConfirmDel(null);
    try {
      await api(`/api/profiles/${id}`, { method: "DELETE" });
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      if (editing === id) setEditing(null);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pb-10 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Canais</h1>
        {editing === null && (
          <Button onClick={() => open()}>
            <Plus /> Novo canal
          </Button>
        )}
      </div>

      {editing !== null && (
        <Card className="space-y-4">
          <p className="text-sm font-semibold">{editing === "new" ? "Novo canal" : "Editar canal"}</p>
          <label className="block">
            <Label>Nome</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Mundo em 10 Minutos" />
          </label>
          <label className="block">
            <Label>Tipo de conteúdo</Label>
            <Select value={form.content_type} onChange={(e) => set("content_type", e.target.value as ContentType)}>
              {CONTENT_TYPES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
            {hint && <p className="mt-1.5 text-xs text-neutral-500">{hint}</p>}
          </label>
          <label className="block">
            <Label hint="o assunto do canal">Nicho</Label>
            <Input value={form.niche} onChange={(e) => set("niche", e.target.value)} placeholder="Ex.: geopolítica internacional, NBA, terror, física" />
          </label>
          <label className="block">
            <Label>Tom de voz</Label>
            <Input value={form.tone} onChange={(e) => set("tone", e.target.value)} placeholder="Ex.: sério e direto, sem sensacionalismo" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <Label>Duração (min)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={form.target_minutes}
                onChange={(e) => set("target_minutes", Number(e.target.value))}
              />
            </label>
            <label className="flex items-end gap-2 pb-3 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-[#84CC16]"
                checked={form.use_youtube}
                onChange={(e) => set("use_youtube", e.target.checked)}
              />
              Analisar vídeos do YouTube
            </label>
          </div>
          <label className="block">
            <Label hint="somam às regras do tipo">Regras extras</Label>
            <Textarea
              value={form.rules}
              onChange={(e) => set("rules", e.target.value)}
              placeholder="Ex.: sempre terminar com uma pergunta para os comentários; não usar gírias"
            />
          </label>
          <label className="block">
            <Label hint="um domínio por linha">Fontes preferidas</Label>
            <Textarea value={form.preferred_sources} onChange={(e) => set("preferred_sources", e.target.value)} placeholder={"reuters.com\nbbc.com"} />
          </label>
          <label className="block">
            <Label hint="nunca usar">Fontes bloqueadas</Label>
            <Textarea value={form.blocked_sources} onChange={(e) => set("blocked_sources", e.target.value)} className="min-h-16" />
          </label>
          <label className="block">
            <Label hint="vazio = padrão">Modelo do roteirista (OpenRouter)</Label>
            <Input
              value={form.writer_model}
              onChange={(e) => set("writer_model", e.target.value)}
              placeholder="ex.: anthropic/claude-sonnet-4.5"
            />
          </label>
          {msg && <p className="text-sm text-rose-300">{msg}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy || !form.name.trim()} onClick={save}>
              {busy && <Loader2 className="animate-spin" />} Salvar
            </Button>
            {profiles.length > 0 && (
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
            )}
          </div>
        </Card>
      )}

      {editing === null && msg && <p className="text-sm text-rose-300">{msg}</p>}

      {profiles.map((p) => (
        <Card key={p.id} className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold">{p.name}</p>
              <p className="text-xs text-neutral-400">
                {contentLabel(p.content_type)} · {p.niche || "sem nicho"} · ~{p.target_minutes} min
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <button aria-label="Editar" className="rounded-lg p-2 text-neutral-400" onClick={() => open(p)}>
                <Pencil className="size-4" />
              </button>
              <button
                aria-label="Apagar"
                className={`rounded-lg p-2 ${confirmDel === p.id ? "bg-rose-500/20 text-rose-300" : "text-neutral-500"}`}
                onClick={() => remove(p.id)}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
          {confirmDel === p.id && <p className="text-xs text-rose-300">Toque de novo pra apagar</p>}
          <Link href={`/novo?canal=${p.id}`} className="inline-block text-sm font-semibold text-[#84CC16]">
            + Novo vídeo neste canal
          </Link>
        </Card>
      ))}
    </main>
  );
}
