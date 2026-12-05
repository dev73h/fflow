import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { presignedPutUrl } from "@/lib/server/r2";
import { ok, fail, readJson } from "@/lib/server/http";

/** Registra um vídeo de inspiração e devolve o link para o navegador subir o MP4 direto no R2. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const b = await readJson<{ youtube_url?: string; file_name?: string; file_size?: number }>(req);
  const url = String(b.youtube_url ?? "").trim();
  if (url && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(url)) return fail("link do YouTube inválido");
  if (!b.file_name) return fail("escolha o arquivo MP4 do vídeo");
  const { count } = await supabaseAdmin
    .from("inspiration_videos")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", id);
  if ((count ?? 0) >= 10) return fail("máximo de 10 vídeos de inspiração por canal");
  const { data: video, error } = await supabaseAdmin
    .from("inspiration_videos")
    .insert({ profile_id: id, youtube_url: url, file_name: String(b.file_name).slice(0, 200), file_size: b.file_size ?? null })
    .select()
    .single();
  if (error) return fail(error.message, 500);
  const key = `channels/${id}/videos/${video.id}/source.mp4`;
  await supabaseAdmin.from("inspiration_videos").update({ r2_key: key }).eq("id", video.id);
  return ok({ video: { ...video, r2_key: key }, upload_url: await presignedPutUrl(key) }, 201);
}
