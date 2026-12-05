"use client";

import { useCallback, useEffect, useState } from "react";
import { Ban, CheckCircle2, CircleAlert, Clapperboard, Loader2, Power, PowerOff, Server, Trash2, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import type { Job, JobStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const VM_LABEL: Record<string, { text: string; tone: "neutral" | "info" | "warn" | "ok" | "bad" }> = {
  stopped: { text: "Desligada", tone: "neutral" },
  pending: { text: "Ligando…", tone: "warn" },
  running: { text: "Ligada", tone: "ok" },
  stopping: { text: "Desligando…", tone: "warn" },
  "shutting-down": { text: "Encerrando…", tone: "warn" },
  terminated: { text: "Encerrada", tone: "bad" },
  unknown: { text: "Sem conexão", tone: "bad" },
};

const JOB_LABEL: Record<JobStatus, { text: string; tone: "neutral" | "info" | "warn" | "ok" | "bad" }> = {
  queued: { text: "Na fila", tone: "neutral" },
  rendering: { text: "Rodando", tone: "info" },
  uploading: { text: "Enviando", tone: "info" },
  done: { text: "Pronto", tone: "ok" },
  error: { text: "Erro", tone: "bad" },
  canceled: { text: "Cancelado", tone: "neutral" },
};

const KIND_LABEL: Record<string, string> = {
  test: "teste",
  research: "pesquisa",
  collect: "coleta",
  suggest: "pautas",
  study: "estudo",
};

const ACTIVE: JobStatus[] = ["queued", "rendering", "uploading"];

const WORKER_LABEL: Record<string, string> = {
  offline: "worker parado",
  starting: "aguardando worker",
  online: "worker ativo",
  stopping: "worker encerrando",
};

function secs(a?: string | null, b?: string | null) {
  if (!a || !b) return null;
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000);
}

function time(s: string) {
  return new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function Dashboard({ initialJobs }: { initialJobs: Job[] }) {
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [vm, setVm] = useState<string>("unknown");
  const [worker, setWorker] = useState<string>("offline");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [canceling, setCanceling] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refreshVm = useCallback(async () => {
    try {
      const r = await fetch("/api/vm", { cache: "no-store" });
      setVm((await r.json()).state ?? "unknown");
    } catch {
      setVm("unknown");
    }
  }, []);

  useEffect(() => {
    refreshVm();
    const t = setInterval(refreshVm, 5000);
    return () => clearInterval(t);
  }, [refreshVm]);

  useEffect(() => {
    supabaseBrowser
      .from("worker_state")
      .select("status")
      .eq("id", 1)
      .single()
      .then(({ data }) => data && setWorker(data.status));

    const ch = supabaseBrowser
      .channel("painel")
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, (p) => {
        if (p.eventType === "DELETE") {
          const oldId = (p.old as { id?: string }).id;
          setJobs((prev) => prev.filter((j) => j.id !== oldId));
          return;
        }
        const row = p.new as Job;
        setJobs((prev) => {
          const rest = prev.filter((j) => j.id !== row.id);
          return [row, ...rest].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20);
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "worker_state" }, (p) => {
        setWorker((p.new as { status: string }).status);
      })
      .subscribe();
    return () => {
      supabaseBrowser.removeChannel(ch);
    };
  }, []);

  async function createTest() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/jobs", { method: "POST" });
      const data = await r.json();
      if (data.job) setJobs((prev) => [data.job, ...prev.filter((j) => j.id !== data.job.id)]);
      if (!r.ok) setMsg(data.error ?? "Falhou");
      else if (data.vm?.started) setMsg("VM ligando — leva ~1 min pra começar.");
      refreshVm();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelJob(id: string) {
    setCanceling(id);
    try {
      const r = await fetch(`/api/jobs/${id}/cancel`, { method: "POST" });
      const data = await r.json();
      if (r.ok) setJobs((prev) => prev.map((j) => (j.id === id ? data : j)));
      else setMsg(data.error ?? "Não deu pra cancelar");
    } finally {
      setCanceling(null);
    }
  }

  async function cancelAll() {
    for (const j of jobs.filter((j) => ACTIVE.includes(j.status))) await cancelJob(j.id);
  }

  async function deleteJob(id: string) {
    setDeleting(id);
    try {
      const r = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
      if (r.ok) setJobs((prev) => prev.filter((j) => j.id !== id));
      else setMsg((await r.json()).error ?? "Não deu pra apagar");
    } finally {
      setDeleting(null);
      setConfirming(null);
    }
  }

  async function deleteFinished() {
    for (const j of jobs.filter((j) => !ACTIVE.includes(j.status))) await deleteJob(j.id);
  }

  const finishedCount = jobs.filter((j) => !ACTIVE.includes(j.status)).length;
  const activeCount = jobs.filter((j) => ACTIVE.includes(j.status)).length;
  const vmInfo = VM_LABEL[vm] ?? VM_LABEL.unknown;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-10 pt-5">
      <div>
        <h1 className="text-xl font-bold">Sistema</h1>
        <p className="text-sm text-neutral-400">VM, fila de tarefas e vídeo de teste.</p>
      </div>

      <Card className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Server className="size-5 text-neutral-400" />
          <div>
            <p className="text-sm font-semibold">VM de render</p>
            <p className="text-xs text-neutral-400">{WORKER_LABEL[worker] ?? worker}</p>
          </div>
        </div>
        <Badge tone={vmInfo.tone}>
          {vm === "running" ? <Power /> : vm === "stopped" ? <PowerOff /> : <Loader2 className="animate-spin" />}
          {vmInfo.text}
        </Badge>
      </Card>

      <Button size="lg" onClick={createTest} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <Clapperboard />}
        Criar vídeo de teste
      </Button>
      {msg && <p className="text-center text-sm text-neutral-300">{msg}</p>}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-400">Jobs</h2>
          <div className="flex gap-2">
            {activeCount > 1 && (
              <Button variant="outline" className="h-8 px-3 text-xs" onClick={cancelAll} disabled={!!canceling}>
                <Ban /> Cancelar todos ({activeCount})
              </Button>
            )}
            {finishedCount > 1 &&
              (confirming === "__all__" ? (
                <Button
                  variant="outline"
                  className="h-8 border-rose-500/60 px-3 text-xs text-rose-300"
                  onClick={deleteFinished}
                  disabled={!!deleting}
                >
                  {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />} Confirmar ({finishedCount})
                </Button>
              ) : (
                <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setConfirming("__all__")}>
                  <Trash2 /> Limpar finalizados
                </Button>
              ))}
          </div>
        </div>
        {jobs.length === 0 && <p className="text-sm text-neutral-500">Nenhum job ainda.</p>}
        {jobs.map((job) => {
          const s = JOB_LABEL[job.status];
          const wait = secs(job.created_at, job.started_at);
          const work = secs(job.started_at, job.finished_at);
          return (
            <Card key={job.id} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-neutral-400">{KIND_LABEL[job.kind] ?? job.kind} · #{job.id.slice(0, 6)} · {time(job.created_at)}</span>
                <Badge tone={s.tone}>
                  {job.status === "done" ? (
                    <CheckCircle2 />
                  ) : job.status === "error" ? (
                    <CircleAlert />
                  ) : job.status === "canceled" ? (
                    <Ban />
                  ) : (
                    <Loader2 className="animate-spin" />
                  )}
                  {s.text}
                </Badge>
              </div>
              {!ACTIVE.includes(job.status) && (
                <Button
                  variant="outline"
                  className={
                    confirming === job.id
                      ? "h-9 self-start border-rose-500/60 px-3 text-xs text-rose-300"
                      : "h-9 self-start px-3 text-xs"
                  }
                  onClick={() => (confirming === job.id ? deleteJob(job.id) : setConfirming(job.id))}
                  disabled={deleting === job.id}
                >
                  {deleting === job.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  {confirming === job.id ? "Toque de novo pra apagar" : "Apagar"}
                </Button>
              )}
              {ACTIVE.includes(job.status) && (
                <Button
                  variant="outline"
                  className="h-9 self-start px-3 text-xs"
                  onClick={() => cancelJob(job.id)}
                  disabled={canceling === job.id}
                >
                  {canceling === job.id ? <Loader2 className="animate-spin" /> : <X />}
                  Cancelar
                </Button>
              )}
              {(wait !== null || work !== null) && (
                <p className="text-xs text-neutral-400">
                  {wait !== null && <>Espera (inclui ligar VM): {wait}s</>}
                  {work !== null && <> · Render + envio: {work}s</>}
                </p>
              )}
              {job.error && <p className="break-words text-xs text-rose-300">{job.error}</p>}
              {job.status === "done" && job.output_key && (
                <video
                  src={`/api/jobs/${job.id}/video`}
                  controls
                  playsInline
                  preload="metadata"
                  className="mx-auto max-h-[60dvh] rounded-xl bg-black"
                />
              )}
            </Card>
          );
        })}
      </section>
    </main>
  );
}
