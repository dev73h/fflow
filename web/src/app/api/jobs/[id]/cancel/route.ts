import { NextResponse, connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";

/** Cancela um job que ainda não terminou. O worker nunca sobrescreve um job cancelado. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .update({ status: "canceled", finished_at: new Date().toISOString() })
    .eq("id", id)
    .in("status", ["queued", "rendering", "uploading"])
    .select()
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "job já terminou ou não existe" }, { status: 409 });
  return NextResponse.json(data);
}
