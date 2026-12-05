-- Etapa 2b: cada canal aprende com vídeos de inspiração (análise frame a frame)
-- e guarda uma biblioteca + skill que guiam roteiro, imagens, animação e edição.

alter table public.channel_profiles
  add column if not exists description text not null default '',
  add column if not exists library jsonb,
  add column if not exists skill_md text not null default '',
  add column if not exists study_status text not null default 'sem_estudo',
  add column if not exists study_progress text,
  add column if not exists study_error text;

alter table public.channel_profiles drop constraint if exists channel_profiles_study_status_check;
alter table public.channel_profiles add constraint channel_profiles_study_status_check
  check (study_status in ('sem_estudo', 'estudando', 'pronto', 'erro'));

-- Vídeos de inspiração: link do YouTube + arquivo MP4 (necessário para medir todos os frames)
create table if not exists public.inspiration_videos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.channel_profiles (id) on delete cascade,
  youtube_url text not null default '',
  title text,
  r2_key text,
  file_name text,
  file_size bigint,
  status text not null default 'aguardando_upload'
    check (status in ('aguardando_upload', 'enviado', 'analisando', 'pronto', 'erro')),
  progress text,
  duration_s numeric,
  fps numeric,
  frames int,
  metrics jsonb,   -- medição frame a frame (cortes, câmera, movimento, cor) por plano
  visual jsonb,    -- descrição do Gemini por plano
  script jsonb,    -- roteiro destrinchado + técnicas de retenção
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inspiration_profile_idx on public.inspiration_videos (profile_id, created_at);

alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check
  check (kind in ('test', 'research', 'collect', 'suggest', 'study'));

grant select on public.inspiration_videos to anon, authenticated;
grant all on public.inspiration_videos to service_role;
alter table public.inspiration_videos enable row level security;
drop policy if exists "leitura inspiracao" on public.inspiration_videos;
create policy "leitura inspiracao" on public.inspiration_videos for select to anon, authenticated using (true);

do $$ begin
  alter publication supabase_realtime add table public.inspiration_videos;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.channel_profiles;
exception when duplicate_object then null; end $$;
