-- ============================================================
-- VAUDEVILLA TCG · Supabase · Migration 0004
-- Estado privado autoritativo da partida (somente Edge Function/service_role).
-- Nenhum cliente lê esta tabela: mãos privadas protegidas.
-- ============================================================

begin;

create table if not exists public.vd_match_private (
  match_id uuid primary key references public.vd_matches(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  version int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.vd_match_private enable row level security;

-- Sem nenhuma policy: anon/authenticated não acessam. Somente service_role.
revoke all on public.vd_match_private from anon, authenticated;

-- Cria a linha privada junto com a sala.
create or replace function public.vd_init_match_private()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.vd_match_private (match_id)
  values (new.id)
  on conflict (match_id) do nothing;
  return new;
end;
$$;

drop trigger if exists vd_on_match_created on public.vd_matches;
create trigger vd_on_match_created
after insert on public.vd_matches
for each row execute function public.vd_init_match_private();

commit;
