import "server-only";
import { NextResponse } from "next/server";

export const ok = (data: unknown = { ok: true }, status = 200) => NextResponse.json(data, { status });
export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

const list = (v: unknown) =>
  (Array.isArray(v) ? v : String(v ?? "").split(/[\n,]/))
    .map((s) => String(s).trim())
    .filter(Boolean);

const TYPES = ["noticias", "explicativo", "analise", "narrativa", "lista", "tutorial"];

/** Valida e normaliza os campos de um perfil de canal vindos do formulário. */
export function profileFields(b: Record<string, unknown>, partial = false) {
  const out: Record<string, unknown> = {};
  const has = (k: string) => b[k] !== undefined;
  if (!partial || has("name")) {
    const name = String(b.name ?? "").trim();
    if (!name) throw new Error("nome do canal é obrigatório");
    out.name = name.slice(0, 120);
  }
  if (has("content_type")) {
    if (!TYPES.includes(String(b.content_type))) throw new Error("tipo de conteúdo inválido");
    out.content_type = b.content_type;
  }
  if (has("description")) out.description = String(b.description).slice(0, 4000);
  if (has("skill_md")) out.skill_md = String(b.skill_md).slice(0, 60000);
  if (has("niche")) out.niche = String(b.niche).slice(0, 300);
  if (has("tone")) out.tone = String(b.tone).slice(0, 500);
  if (has("rules")) out.rules = String(b.rules).slice(0, 4000);
  if (has("writer_model")) out.writer_model = String(b.writer_model).trim().slice(0, 120);
  if (has("target_minutes")) out.target_minutes = Math.min(60, Math.max(1, Math.round(Number(b.target_minutes) || 10)));
  if (has("use_youtube")) out.use_youtube = Boolean(b.use_youtube);
  if (has("preferred_sources")) out.preferred_sources = list(b.preferred_sources);
  if (has("blocked_sources")) out.blocked_sources = list(b.blocked_sources);
  return out;
}
