import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/server/supabase";
import { ProjectView } from "@/components/project-view";
import type { Asset, Profile, Project, Source } from "@/lib/types";

async function Data({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { data: project } = await supabaseAdmin.from("projects").select("*").eq("id", id).maybeSingle();
  if (!project) notFound();
  const [{ data: profile }, { data: sources }, { data: assets }] = await Promise.all([
    supabaseAdmin.from("channel_profiles").select("*").eq("id", project.profile_id).maybeSingle(),
    supabaseAdmin.from("sources").select("*").eq("project_id", id).order("kind"),
    supabaseAdmin.from("assets").select("*").eq("project_id", id).order("scene").order("created_at"),
  ]);
  return (
    <ProjectView
      key={id}
      initial={project as Project}
      profile={(profile as Profile) ?? null}
      initialSources={(sources as Source[]) ?? []}
      initialAssets={(assets as Asset[]) ?? []}
    />
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Carregando…</p>}>
      <Data params={params} />
    </Suspense>
  );
}
