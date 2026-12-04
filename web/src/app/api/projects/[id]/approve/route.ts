import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { createJob } from "@/lib/server/jobs";
import { ok, fail } from "@/lib/server/http";

export const maxDuration = 90;

/** Aprova o roteiro e coloca a coleta de materiais na fila. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data: p } = await supabaseAdmin.from("projects").select("status, script").eq("id", id).maybeSingle();
  if (!p) return fail("vídeo não encontrado", 404);
  if (!p.script) return fail("ainda não há roteiro");
  if (["pesquisando", "coletando"].includes(p.status)) return fail("já tem uma tarefa rodando", 409);
  await supabaseAdmin
    .from("projects")
    .update({ status: "coletando", progress: "Na fila para coletar materiais", error: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  try {
    const { vmError } = await createJob("collect", { project_id: id });
    return ok({ vmError });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}
