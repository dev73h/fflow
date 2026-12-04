import { NextResponse, connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ensureVmRunning } from "@/lib/server/aws";

export const maxDuration = 90;

export async function GET() {
  await connection();
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

/** Cria um job de teste e liga a VM do worker. */
export async function POST() {
  await connection();
  const { data: job, error } = await supabaseAdmin
    .from("jobs")
    .insert({ kind: "test", payload: {} })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  try {
    const vm = await ensureVmRunning();
    if (vm.started) {
      await supabaseAdmin
        .from("worker_state")
        .update({ status: "starting", updated_at: new Date().toISOString() })
        .eq("id", 1);
    }
    return NextResponse.json({ job, vm });
  } catch (e) {
    return NextResponse.json(
      { job, error: `Job criado, mas falhou ao ligar a VM: ${(e as Error).message}` },
      { status: 502 },
    );
  }
}
