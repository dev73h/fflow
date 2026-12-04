-- Etapa 2: perfis de canal, vídeos (projetos), fontes, materiais e sugestões de pauta

-- Perfis de canal: o fflow é multi-nicho; cada canal define tipo de conteúdo e regras
create table if not exists public.channel_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  content_type text not null default 'explicativo'
    check (content_type in ('noticias', 'explicativo', 'analise', 'narrativa', 'lista', 'tutorial')),
  niche text not null default '',
  language text not null default 'pt-BR',
  tone text not null default '',
  target_minutes int not null default 10 check (target_minutes between 1 and 60),
  rules text not null default '',
  preferred_sources text[] not null default '{}',
  blocked_sources text[] not null default '{}',
  use_youtube boolean not null default true,
  writer_model text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vídeos (projetos): do tema até o roteiro aprovado e os materiais coletados
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.channel_profiles (id) on delete cascade,
  topic text not null,
  status text not null default 'pesquisando'
    check (status in ('pesquisando', 'aguardando_aprovacao', 'coletando', 'materiais_prontos', 'erro', 'cancelado')),
  progress text,
  dossier jsonb,
  script jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_profile_idx on public.projects (profile_id, created_at desc);

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('artigo', 'youtube')),
  url text not null,
  title text,
  outlet text,
  published_at text,
  summary text,
  angle text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists sources_project_idx on public.sources (project_id);

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  scene int,
  kind text not null check (kind in ('manchete', 'imagem', 'grafico', 'outro')),
  r2_key text,
  source_url text,
  credit text,
  license text not null default 'editorial' check (license in ('livre', 'editorial')),
  description text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists assets_project_idx on public.assets (project_id, scene);

create table if not exists public.topic_suggestions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.channel_profiles (id) on delete cascade,
  title text not null,
  reason text,
  refs jsonb not null default '[]'::jsonb,
  used boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists suggestions_profile_idx on public.topic_suggestions (profile_id, created_at desc);

-- Jobs agora têm tipos: test, research, collect, suggest
alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check
  check (kind in ('test', 'research', 'collect', 'suggest'));

-- Acesso: navegador só lê; escrita pelo servidor (service_role)
grant select on public.channel_profiles, public.projects, public.sources, public.assets, public.topic_suggestions
  to anon, authenticated;
grant all on public.channel_profiles, public.projects, public.sources, public.assets, public.topic_suggestions
  to service_role;

alter table public.channel_profiles enable row level security;
alter table public.projects enable row level security;
alter table public.sources enable row level security;
alter table public.assets enable row level security;
alter table public.topic_suggestions enable row level security;

drop policy if exists "leitura perfis" on public.channel_profiles;
create policy "leitura perfis" on public.channel_profiles for select to anon, authenticated using (true);
drop policy if exists "leitura projetos" on public.projects;
create policy "leitura projetos" on public.projects for select to anon, authenticated using (true);
drop policy if exists "leitura fontes" on public.sources;
create policy "leitura fontes" on public.sources for select to anon, authenticated using (true);
drop policy if exists "leitura materiais" on public.assets;
create policy "leitura materiais" on public.assets for select to anon, authenticated using (true);
drop policy if exists "leitura sugestoes" on public.topic_suggestions;
create policy "leitura sugestoes" on public.topic_suggestions for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.projects;
alter publication supabase_realtime add table public.assets;
alter publication supabase_realtime add table public.topic_suggestions;
