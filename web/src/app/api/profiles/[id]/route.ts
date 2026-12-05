import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ok, fail, readJson, profileFields } from "@/lib/server/http";
import { deleteObject } from "@/lib/server/r2";
import type { Shot } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  let fields;
  try {
    fields = profileFields(await readJson(req), true);
  } catch (e) {
    return fail((e as Error).message);
  }
  const { data, error } = await supabaseAdmin
    .from("channel_profiles")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) return fail(error.message, 500);
  return ok(data);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  await connection();
  const { id } = await params;
  const { count } = await supabaseAdmin
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", id);
  if (count) return fail(`esse canal tem ${count} vídeo(s); apague os vídeos antes`, 409);
  const { data: vids } = await supabaseAdmin.from("inspiration_videos").select("r2_key, metrics").eq("profile_id", id);
  try {
    const keys = (vids ?? []).flatMap((v) => [v.r2_key, ...((v.metrics?.shots ?? []) as Shot[]).map((s) => s.thumb_key)]).filter(Boolean) as string[];
    for (let i = 0; i < keys.length; i += 10) await Promise.all(keys.slice(i, i + 10).map(deleteObject));
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  const { error } = await supabaseAdmin.from("channel_profiles").delete().eq("id", id);
  if (error) return fail(error.message, 500);
  return ok();
}
