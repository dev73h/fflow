import { Suspense } from "react";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ProfilesManager } from "@/components/profiles-manager";
import type { Profile } from "@/lib/types";

async function Data() {
  await connection();
  const { data } = await supabaseAdmin.from("channel_profiles").select("*").order("name");
  return <ProfilesManager initial={(data as Profile[]) ?? []} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <Data />
    </Suspense>
  );
}
