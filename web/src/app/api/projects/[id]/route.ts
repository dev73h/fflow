import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { deleteObject } from "@/lib/server/r2";
import { cancelProjectJobs } from "@/lib/server/jobs";
import { ok, fail, readJson } from "@/lib/server/http";
import type { Script } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/** Salva o roteiro editado no painel (só antes de aprovar). */
export async function PATCH(req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  const b = await readJson<{ script?: Script }>(req);
  if (!b.script || !Array.isArray(b.script.cenas)) return fail("roteiro inválido");
  const { data: p } = await supabaseAdmin.from("projects").select("status").eq("id", id).maybeSingle();
  if (!p) return fail("vídeo não encontrado", 404);
  if (!["aguardando_aprovacao", "materiais_prontos", "erro"].includes(p.status)) {
    return fail("o roteiro só pode ser editado quando não há tarefa rodando", 409);
  }
  const script = { ...b.script };
  script.palavras = script.cenas.reduce((n, c) => n + String(c.narracao ?? "").split(/\s+/).filter(Boolean).length, 0);
  script.duracao_estimada_s = Math.round((script.palavras / 150) * 60);
  const { data, error } = await supabaseAdmin
    .from("projects")
    .update({ script, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) return fail(error.message, 500);
  return ok(data);
}

/** Apaga o vídeo, as fontes e os materiais (inclusive os arquivos no R2). */
export async function DELETE(_req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  await cancelProjectJobs(id);
  const { data: assets } = await supabaseAdmin.from("assets").select("r2_key").eq("project_id", id);
  try {
    for (const a of assets ?? []) if (a.r2_key) await deleteObject(a.r2_key);
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  const { error } = await supabaseAdmin.from("projects").delete().eq("id", id);
  if (error) return fail(error.message, 500);
  return ok();
}
