-- Permite cancelar jobs pelo painel
alter table public.jobs drop constraint if exists jobs_status_check;
alter table public.jobs add constraint jobs_status_check
  check (status in ('queued', 'rendering', 'uploading', 'done', 'error', 'canceled'));
