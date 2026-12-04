import { connection } from "next/server";
import { createJob } from "@/lib/server/jobs";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ok, fail, readJson } from "@/lib/server/http";

export const maxDuration = 90;

/** Pede ao sistema sugestões de pauta para um canal (o resultado chega em tempo real em topic_suggestions). */
export async function POST(req: Request) {
  await connection();
  const { profile_id } = await readJson<{ profile_id?: string }>(req);
  if (!profile_id) return fail("escolha o canal");
  try {
    const { job, vmError } = await createJob("suggest", { profile_id });
    return ok({ job, vmError });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}

/** Descarta uma sugestão. */
export async function DELETE(req: Request) {
  await connection();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("id ausente");
  await supabaseAdmin.from("topic_suggestions").update({ used: true }).eq("id", id);
  return ok();
}
