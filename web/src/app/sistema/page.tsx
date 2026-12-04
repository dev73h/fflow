import { Suspense } from "react";
import { connection } from "next/server";
import { Dashboard } from "@/components/dashboard";
import { supabaseAdmin } from "@/lib/server/supabase";
import type { Job } from "@/lib/types";

async function DashboardWithData() {
  await connection();
  const { data } = await supabaseAdmin
    .from("jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);
  return <Dashboard initialJobs={(data as Job[]) ?? []} />;
}

export default function Sistema() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <DashboardWithData />
    </Suspense>
  );
}
