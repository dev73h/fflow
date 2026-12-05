import { NextResponse, connection } from "next/server";
import { presignedGetUrl } from "@/lib/server/r2";

/** Abre um arquivo de canal no R2 (miniaturas dos planos, vídeos de inspiração) por link temporário. */
export async function GET(req: Request) {
  await connection();
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!/^channels\/[0-9a-f-]{36}\/videos\/[0-9a-f-]{36}\/[\w./-]+$/.test(key) || key.includes("..")) {
    return NextResponse.json({ error: "caminho inválido" }, { status: 400 });
  }
  const res = NextResponse.redirect(await presignedGetUrl(key), 302);
  res.headers.set("Cache-Control", "private, max-age=3000");
  return res;
}
