import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ChannelView } from "@/components/channel-view";
import type { InspirationVideo, Profile } from "@/lib/types";

async function Data({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [{ data: profile }, { data: videos }] = await Promise.all([
    supabaseAdmin.from("channel_profiles").select("*").eq("id", id).maybeSingle(),
    supabaseAdmin.from("inspiration_videos").select("*").eq("profile_id", id).order("created_at"),
  ]);
  if (!profile) notFound();
  return <ChannelView key={id} initial={profile as Profile} initialVideos={(videos as InspirationVideo[]) ?? []} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <Data params={params} />
    </Suspense>
  );
}
