import { Suspense } from "react";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { NewVideo } from "@/components/new-video";
import type { Profile } from "@/lib/types";

async function Data({ searchParams }: { searchParams: Promise<{ canal?: string }> }) {
  await connection();
  const { canal } = await searchParams;
  const { data } = await supabaseAdmin.from("channel_profiles").select("*").order("name");
  return <NewVideo profiles={(data as Profile[]) ?? []} initialProfile={canal} />;
}

export default function Page({ searchParams }: { searchParams: Promise<{ canal?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <Data searchParams={searchParams} />
    </Suspense>
  );
}
