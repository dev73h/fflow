import { NextResponse, connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { presignedGetUrl } from "@/lib/server/r2";

/** Abre um material do R2 por link temporário. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data } = await supabaseAdmin.from("assets").select("r2_key").eq("id", id).maybeSingle();
  if (!data?.r2_key) return NextResponse.json({ error: "sem arquivo" }, { status: 404 });
  return NextResponse.redirect(await presignedGetUrl(data.r2_key), 302);
}
