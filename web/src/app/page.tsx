import { Suspense } from "react";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ProjectsList } from "@/components/projects-list";
import type { Profile } from "@/lib/types";

async function Data() {
  await connection();
  const [{ data: projects }, { data: profiles }] = await Promise.all([
    supabaseAdmin
      .from("projects")
      .select("id, profile_id, topic, status, progress, error, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabaseAdmin.from("channel_profiles").select("*").order("name"),
  ]);
  return <ProjectsList initial={projects ?? []} profiles={(profiles as Profile[]) ?? []} />;
}

export default function Home() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <Data />
    </Suspense>
  );
}
