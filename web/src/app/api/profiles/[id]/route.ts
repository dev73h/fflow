import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ok, fail, readJson, profileFields } from "@/lib/server/http";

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
  const { error } = await supabaseAdmin.from("channel_profiles").delete().eq("id", id);
  if (error) return fail(error.message, 500);
  return ok();
}
