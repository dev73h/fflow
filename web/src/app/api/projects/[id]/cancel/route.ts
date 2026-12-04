import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { cancelProjectJobs } from "@/lib/server/jobs";
import { ok } from "@/lib/server/http";

/** Para a pesquisa ou a coleta em andamento (o worker percebe entre uma etapa e outra). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  await cancelProjectJobs(id);
  await supabaseAdmin
    .from("projects")
    .update({ status: "cancelado", progress: "Cancelado", updated_at: new Date().toISOString() })
    .eq("id", id)
    .in("status", ["pesquisando", "coletando"]);
  return ok();
}
