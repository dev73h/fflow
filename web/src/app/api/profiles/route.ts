import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ok, fail, readJson, profileFields } from "@/lib/server/http";

export async function GET() {
  await connection();
  const { data, error } = await supabaseAdmin.from("channel_profiles").select("*").order("name");
  if (error) return fail(error.message, 500);
  return ok(data);
}

export async function POST(req: Request) {
  await connection();
  let fields;
  try {
    fields = profileFields(await readJson(req));
  } catch (e) {
    return fail((e as Error).message);
  }
  const { data, error } = await supabaseAdmin.from("channel_profiles").insert(fields).select().single();
  if (error) return fail(error.message, 500);
  return ok(data, 201);
}
