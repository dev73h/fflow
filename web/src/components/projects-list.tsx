"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Loader2, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { Profile, Project } from "@/lib/types";
import { PROJECT_STATUS, PROJECT_BUSY } from "@/lib/content-types";
import { ago } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Row = Pick<Project, "id" | "profile_id" | "topic" | "status" | "progress" | "error" | "created_at" | "updated_at">;

export function ProjectsList({ initial, profiles }: { initial: Row[]; profiles: Profile[] }) {
  const [rows, setRows] = useState<Row[]>(initial);
  const names = Object.fromEntries(profiles.map((p) => [p.id, p.name]));

  useEffect(() => {
    const ch = supabaseBrowser
      .channel("projects-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, (p) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as { id: string }).id;
          setRows((prev) => prev.filter((r) => r.id !== id));
          return;
        }
        const n = p.new as Row;
        setRows((prev) => {
          const rest = prev.filter((r) => r.id !== n.id);
          return [n, ...rest].sort((a, b) => b.created_at.localeCompare(a.created_at));
        });
      })
      .subscribe();
    return () => {
      supabaseBrowser.removeChannel(ch);
    };
  }, []);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pb-10 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Vídeos</h1>
        <Link
          href="/novo"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#84CC16] px-3.5 text-sm font-semibold text-[#111111]"
        >
          <Plus className="size-4" /> Novo vídeo
        </Link>
      </div>

      {!profiles.length && (
        <Card className="text-sm text-neutral-300">
          Comece criando um <Link href="/canais" className="font-semibold text-[#84CC16]">canal</Link>: ele diz o tipo de
          conteúdo, o nicho, o tom e as regras que a pesquisa e o roteiro seguem.
        </Card>
      )}
      {profiles.length > 0 && !rows.length && (
        <p className="py-10 text-center text-sm text-neutral-500">Nenhum vídeo ainda.</p>
      )}

      {rows.map((r) => {
        const s = PROJECT_STATUS[r.status];
        const busy = PROJECT_BUSY.includes(r.status);
        return (
          <Link key={r.id} href={`/videos/${r.id}`}>
            <Card className="flex items-center gap-3 active:bg-neutral-900">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Badge tone={s.tone}>
                    {busy && <Loader2 className="animate-spin" />}
                    {s.text}
                  </Badge>
                  <span className="truncate text-xs text-neutral-500">
                    {names[r.profile_id] ?? "canal"} · {ago(r.created_at)}
                  </span>
                </div>
                <p className="line-clamp-2 text-sm font-semibold">{r.topic}</p>
                {busy && r.progress && <p className="truncate text-xs text-lime-300/80">{r.progress}</p>}
                {r.status === "erro" && r.error && <p className="line-clamp-2 text-xs text-rose-300">{r.error}</p>}
              </div>
              <ChevronRight className="size-4 shrink-0 text-neutral-600" />
            </Card>
          </Link>
        );
      })}
    </main>
  );
}
