import { NextResponse, connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { presignedGetUrl } from "@/lib/server/r2";


/** Redireciona pra um link temporário do vídeo no R2. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select("output_key")
    .eq("id", id)
    .single();
  if (!job?.output_key) return NextResponse.json({ error: "vídeo não encontrado" }, { status: 404 });
  return NextResponse.redirect(await presignedGetUrl(job.output_key), 302);
}
