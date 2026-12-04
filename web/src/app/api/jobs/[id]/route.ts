import { NextResponse, connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { deleteObject } from "@/lib/server/r2";

/** Apaga um job finalizado (pronto, erro ou cancelado) e o vídeo dele no R2. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data: job, error } = await supabaseAdmin
    .from("jobs")
    .select("id, status, output_key")
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!job) return NextResponse.json({ ok: true });
  if (["queued", "rendering", "uploading"].includes(job.status)) {
    return NextResponse.json({ error: "cancele o job antes de apagar" }, { status: 409 });
  }
  try {
    // apaga pelo caminho padrão também: um job cancelado no meio do envio pode ter subido o arquivo sem output_key
    const keys = new Set([`jobs/${id}.mp4`, ...(job.output_key ? [job.output_key] : [])]);
    for (const key of keys) await deleteObject(key);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
  const { error: delError } = await supabaseAdmin.from("jobs").delete().eq("id", id);
  if (delError) return NextResponse.json({ error: delError.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
