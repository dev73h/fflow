import "server-only";
import { supabaseAdmin } from "./supabase";
import { ensureVmRunning } from "./aws";

/** Coloca um job na fila e liga a VM do worker. A VM falhar não desfaz o job (ele roda quando ela ligar). */
export async function createJob(kind: "test" | "research" | "collect" | "suggest" | "study", payload: Record<string, unknown>) {
  const { data: job, error } = await supabaseAdmin.from("jobs").insert({ kind, payload }).select().single();
  if (error) throw new Error(error.message);
  let vmError: string | null = null;
  try {
    const vm = await ensureVmRunning();
    if (vm.started) {
      await supabaseAdmin
        .from("worker_state")
        .update({ status: "starting", updated_at: new Date().toISOString() })
        .eq("id", 1);
    }
  } catch (e) {
    vmError = `Falhou ao ligar a VM: ${(e as Error).message}`;
  }
  return { job, vmError };
}

/** Cancela os jobs ainda ativos de um projeto. */
export async function cancelProjectJobs(projectId: string) {
  await supabaseAdmin
    .from("jobs")
    .update({ status: "canceled", finished_at: new Date().toISOString() })
    .in("status", ["queued", "rendering", "uploading"])
    .eq("payload->>project_id", projectId);
}
