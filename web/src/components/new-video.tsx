"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Sparkles, Wand2, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { Profile, Suggestion } from "@/lib/types";
import { contentLabel } from "@/lib/content-types";
import { api, ago, hostOf } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label, Select, Textarea } from "@/components/ui/field";

export function NewVideo({ profiles, initialProfile }: { profiles: Profile[]; initialProfile?: string }) {
  const router = useRouter();
  const [profileId, setProfileId] = useState(initialProfile ?? profiles[0]?.id ?? "");
  const [topic, setTopic] = useState("");
  const [suggestionId, setSuggestionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [waiting, setWaiting] = useState(false);
  const profile = profiles.find((p) => p.id === profileId);


  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    supabaseBrowser
      .from("topic_suggestions")
      .select("*")
      .eq("profile_id", profileId)
      .eq("used", false)
      .order("created_at", { ascending: false })
      .limit(12)
      .then(({ data }) => alive && setSuggestions((data as Suggestion[]) ?? []));
    const ch = supabaseBrowser
      .channel(`sug-${profileId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "topic_suggestions", filter: `profile_id=eq.${profileId}` },
        (p) => {
          setWaiting(false);
          setSuggestions((prev) => [p.new as Suggestion, ...prev.filter((s) => s.id !== (p.new as Suggestion).id)]);
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabaseBrowser.removeChannel(ch);
    };
  }, [profileId]);

  async function suggest() {
    setMsg(null);
    setWaiting(true);
    try {
      const r = await api<{ vmError?: string }>("/api/suggestions", { method: "POST", json: { profile_id: profileId } });
      if (r.vmError) setMsg(r.vmError);
    } catch (e) {
      setWaiting(false);
      setMsg((e as Error).message);
    }
  }

  async function discard(id: string) {
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
    await api(`/api/suggestions?id=${id}`, { method: "DELETE" }).catch(() => {});
  }

  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ project: { id: string }; vmError?: string }>("/api/projects", {
        method: "POST",
        json: { profile_id: profileId, topic, suggestion_id: suggestionId },
      });
      router.push(`/videos/${r.project.id}`);
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  }

  if (!profiles.length) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-5">
        <Card className="text-sm text-neutral-300">
          Crie um <Link href="/canais" className="font-semibold text-[#84CC16]">canal</Link> primeiro.
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-10 pt-5">
      <h1 className="text-xl font-bold">Novo vídeo</h1>

      <Card className="space-y-4">
        <label className="block">
          <Label>Canal</Label>
          <Select value={profileId} onChange={(e) => setProfileId(e.target.value)}>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {contentLabel(p.content_type)}
              </option>
            ))}
          </Select>
          {profile && (
            <p className="mt-1.5 text-xs text-neutral-500">
              {profile.niche || "sem nicho"} · ~{profile.target_minutes} min · {profile.use_youtube ? "analisa YouTube" : "sem YouTube"}
            </p>
          )}
        </label>
        <label className="block">
          <Label>Tema</Label>
          <Textarea
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setSuggestionId(null);
            }}
            placeholder="Ex.: O que muda com o novo acordo entre EUA e China"
          />
        </label>
        <Button size="lg" className="w-full" disabled={busy || topic.trim().length < 3} onClick={create}>
          {busy ? <Loader2 className="animate-spin" /> : <Wand2 />}
          Pesquisar e escrever roteiro
        </Button>
        <p className="text-xs text-neutral-500">
          A VM liga, pesquisa na web e no YouTube, monta o dossiê e escreve o roteiro. Você aprova antes de colher os materiais.
        </p>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Sem ideia? O sistema sugere</p>
            <p className="text-xs text-neutral-500">Baseado no que está em alta na web e no YouTube.</p>
          </div>
          <Button variant="outline" disabled={waiting} onClick={suggest}>
            {waiting ? <Loader2 className="animate-spin" /> : <Sparkles />}
            Sugerir
          </Button>
        </div>
        {waiting && <p className="text-xs text-lime-300/80">Ligando a VM e pesquisando pautas (1–3 min)…</p>}
        {suggestions.map((s) => (
          <div
            key={s.id}
            className={`rounded-xl border p-3 ${suggestionId === s.id ? "border-[#84CC16] bg-[#84CC16]/10" : "border-neutral-800"}`}
          >
            <div className="flex items-start gap-2">
              <button
                className="flex-1 text-left"
                onClick={() => {
                  setTopic(s.title);
                  setSuggestionId(s.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <p className="text-sm font-semibold">{s.title}</p>
                {s.reason && <p className="mt-1 text-xs text-neutral-400">{s.reason}</p>}
                <p className="mt-1 text-[11px] text-neutral-600">
                  {ago(s.created_at)}
                  {s.refs?.slice(0, 3).map((u) => ` · ${hostOf(u)}`)}
                </p>
              </button>
              <button aria-label="Descartar" onClick={() => discard(s.id)} className="p-1 text-neutral-500">
                <X className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </Card>

      {msg && <p className="text-sm text-rose-300">{msg}</p>}
    </main>
  );
}
