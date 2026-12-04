-- Etapa 1: fila de jobs + estado do worker
-- Rodar inteiro no SQL Editor do Supabase.

create extension if not exists pgcrypto;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'test',
  status text not null default 'queued'
    check (status in ('queued', 'rendering', 'uploading', 'done', 'error', 'canceled')),
  payload jsonb not null default '{}'::jsonb,
  output_key text,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists jobs_status_created_idx on public.jobs (status, created_at);

create table if not exists public.worker_state (
  id int primary key default 1 check (id = 1),
  status text not null default 'offline'
    check (status in ('offline', 'starting', 'online', 'stopping')),
  last_seen timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.worker_state (id) values (1) on conflict (id) do nothing;

-- O worker pega o próximo job de forma atômica (dois workers nunca pegam o mesmo)
create or replace function public.claim_next_job()
returns setof public.jobs
language sql
security definer
set search_path = public
as $$
  update public.jobs
     set status = 'rendering', started_at = now()
   where id = (
     select id from public.jobs
      where status = 'queued'
      order by created_at
      for update skip locked
      limit 1
   )
  returning *;
$$;

revoke execute on function public.claim_next_job() from public, anon, authenticated;
grant execute on function public.claim_next_job() to service_role;

-- Acesso pela API (o projeto não expõe tabelas novas automaticamente)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.jobs, public.worker_state to anon, authenticated;
grant all on public.jobs, public.worker_state to service_role;

-- Segurança: o navegador só LÊ (pra mostrar status ao vivo). Escrita só pelo servidor.
alter table public.jobs enable row level security;
alter table public.worker_state enable row level security;

drop policy if exists "leitura jobs" on public.jobs;
create policy "leitura jobs" on public.jobs for select to anon, authenticated using (true);

drop policy if exists "leitura worker" on public.worker_state;
create policy "leitura worker" on public.worker_state for select to anon, authenticated using (true);

-- Tempo real no painel
alter publication supabase_realtime add table public.jobs;
alter publication supabase_realtime add table public.worker_state;
