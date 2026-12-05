import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { createJob } from "@/lib/server/jobs";
import { ok, fail, readJson } from "@/lib/server/http";

export const maxDuration = 90;

/** Coloca o estudo dos vídeos de inspiração na fila (force = reanalisa os que já estavam prontos). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { force } = await readJson<{ force?: boolean }>(req);
  const { data: p } = await supabaseAdmin.from("channel_profiles").select("study_status").eq("id", id).maybeSingle();
  if (!p) return fail("canal não encontrado", 404);
  if (p.study_status === "estudando") return fail("o estudo já está rodando", 409);
  const { count } = await supabaseAdmin
    .from("inspiration_videos")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", id)
    .neq("status", "aguardando_upload");
  if (!count) return fail("suba pelo menos 1 vídeo (MP4) antes de estudar");
  await supabaseAdmin
    .from("channel_profiles")
    .update({ study_status: "estudando", study_progress: "Na fila — ligando a VM", study_error: null })
    .eq("id", id);
  try {
    const { vmError } = await createJob("study", { profile_id: id, ...(force ? { force: true } : {}) });
    return ok({ vmError });
  } catch (e) {
    await supabaseAdmin.from("channel_profiles").update({ study_status: "erro", study_error: (e as Error).message }).eq("id", id);
    return fail((e as Error).message, 500);
  }
}

/** Para o estudo em andamento. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  await supabaseAdmin
    .from("jobs")
    .update({ status: "canceled", finished_at: new Date().toISOString() })
    .in("status", ["queued", "rendering", "uploading"])
    .eq("kind", "study")
    .eq("payload->>profile_id", id);
  await supabaseAdmin
    .from("channel_profiles")
    .update({ study_status: "erro", study_progress: "Cancelado", study_error: "cancelado" })
    .eq("id", id)
    .eq("study_status", "estudando");
  return ok();
}
