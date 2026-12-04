import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { createJob } from "@/lib/server/jobs";
import { ok, fail, readJson } from "@/lib/server/http";

export const maxDuration = 90;

/** Refaz pesquisa + roteiro, opcionalmente com um pedido de ajuste. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { feedback } = await readJson<{ feedback?: string }>(req);
  const { data: p } = await supabaseAdmin.from("projects").select("status").eq("id", id).maybeSingle();
  if (!p) return fail("vídeo não encontrado", 404);
  if (["pesquisando", "coletando"].includes(p.status)) return fail("já tem uma tarefa rodando", 409);
  await supabaseAdmin
    .from("projects")
    .update({ status: "pesquisando", progress: "Na fila", error: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  try {
    const { vmError } = await createJob("research", {
      project_id: id,
      ...(feedback?.trim() ? { feedback: feedback.trim().slice(0, 2000) } : {}),
    });
    return ok({ vmError });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}
