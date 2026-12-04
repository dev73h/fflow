import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { createJob } from "@/lib/server/jobs";
import { ok, fail, readJson } from "@/lib/server/http";

export const maxDuration = 90;

export async function GET() {
  await connection();
  const { data, error } = await supabaseAdmin
    .from("projects")
    .select("id, profile_id, topic, status, progress, error, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return fail(error.message, 500);
  return ok(data);
}

/** Novo vídeo: cria o projeto e coloca a pesquisa na fila. */
export async function POST(req: Request) {
  await connection();
  const b = await readJson<{ profile_id?: string; topic?: string; suggestion_id?: string }>(req);
  const topic = String(b.topic ?? "").trim();
  if (!b.profile_id) return fail("escolha o canal");
  if (topic.length < 3) return fail("escreva o tema do vídeo");
  const { data: project, error } = await supabaseAdmin
    .from("projects")
    .insert({ profile_id: b.profile_id, topic: topic.slice(0, 500), progress: "Na fila" })
    .select()
    .single();
  if (error) return fail(error.message, 500);
  if (b.suggestion_id) await supabaseAdmin.from("topic_suggestions").update({ used: true }).eq("id", b.suggestion_id);
  try {
    const { vmError } = await createJob("research", { project_id: project.id });
    return ok({ project, vmError }, 201);
  } catch (e) {
    await supabaseAdmin.from("projects").update({ status: "erro", error: (e as Error).message }).eq("id", project.id);
    return fail((e as Error).message, 500);
  }
}
