import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { deleteObject } from "@/lib/server/r2";
import { ok, fail } from "@/lib/server/http";
import type { Shot } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/** Marca o upload do MP4 como concluído. */
export async function PATCH(_req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  const { data, error } = await supabaseAdmin
    .from("inspiration_videos")
    .update({ status: "enviado", progress: "MP4 enviado — pronto para estudar", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "aguardando_upload")
    .select()
    .maybeSingle();
  if (error) return fail(error.message, 500);
  return ok(data);
}

/** Apaga o vídeo de inspiração, o MP4 e as miniaturas dos planos. */
export async function DELETE(_req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  const { data: v } = await supabaseAdmin.from("inspiration_videos").select("status, r2_key, metrics").eq("id", id).maybeSingle();
  if (!v) return ok();
  if (v.status === "analisando") return fail("esse vídeo está sendo analisado agora", 409);
  try {
    const keys = [v.r2_key, ...((v.metrics?.shots ?? []) as Shot[]).map((s) => s.thumb_key)].filter(Boolean) as string[];
    for (let i = 0; i < keys.length; i += 10) await Promise.all(keys.slice(i, i + 10).map(deleteObject));
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  await supabaseAdmin.from("inspiration_videos").delete().eq("id", id);
  return ok();
}
