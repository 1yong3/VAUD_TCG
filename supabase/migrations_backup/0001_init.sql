-- ============================================================
-- VAUDEVILLA TCG · Supabase · Migration 0001
-- Cria as tabelas novas (prefixo vd_). NÃO altera nem apaga
-- as tabelas existentes "salas" / "salas_jogadores".
-- Rodar no SQL Editor do Supabase (ou via supabase db push).
-- ============================================================

begin;

-- ── Perfis de jogadores (espelham auth.users) ───────────────
create table if not exists public.vd_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists vd_profiles_username_uidx on public.vd_profiles (lower(username));

-- ── Catálogo de cartas (fonte única: Data/cards.json) ───────
create table if not exists public.vd_cards (
  id text primary key,
  kind text not null check (kind in ('hero', 'public', 'sabotage')),
  name text not null,
  data jsonb not null default '{}'::jsonb
);

-- ── Decks ──────────────────────────────────────────────────
create table if not exists public.vd_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Meu Espetáculo',
  equipped boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists vd_decks_user_idx on public.vd_decks (user_id);

create table if not exists public.vd_deck_cards (
  deck_id uuid not null references public.vd_decks(id) on delete cascade,
  card_id text not null references public.vd_cards(id),
  quantity int not null default 1 check (quantity between 1 and 2),
  primary key (deck_id, card_id)
);

-- ── Salas / partidas (em tabelas novas; "salas" fica intacta) ──
create table if not exists public.vd_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users(id),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished', 'abandoned')),
  state jsonb not null default '{}'::jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vd_match_players (
  match_id uuid not null references public.vd_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat text not null check (seat in ('a', 'b')),
  joined_at timestamptz not null default now(),
  primary key (match_id, user_id),
  unique (match_id, seat)
);

-- Estado PRIVADO de cada jogador (mão). O adversário nunca enxerga.
create table if not exists public.vd_player_state (
  match_id uuid not null references public.vd_matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  private_state jsonb not null default '{}'::jsonb,
  primary key (match_id, user_id)
);

-- Histórico de jogadas (auditoria / reconexão)
create table if not exists public.vd_moves (
  id bigserial primary key,
  match_id uuid not null references public.vd_matches(id) on delete cascade,
  user_id uuid references auth.users(id),
  action jsonb not null,
  state_version int not null,
  created_at timestamptz not null default now()
);
create index if not exists vd_moves_match_idx on public.vd_moves (match_id, id);

-- ── Trigger: cria o perfil ao registrar no Auth ────────────
create or replace function public.vd_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.vd_profiles (id, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email, 'artista'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists vd_on_auth_user_created on auth.users;
create trigger vd_on_auth_user_created
after insert on auth.users
for each row execute function public.vd_handle_new_user();

-- ── RLS ────────────────────────────────────────────────────
alter table public.vd_profiles      enable row level security;
alter table public.vd_cards         enable row level security;
alter table public.vd_decks         enable row level security;
alter table public.vd_deck_cards    enable row level security;
alter table public.vd_matches       enable row level security;
alter table public.vd_match_players enable row level security;
alter table public.vd_player_state  enable row level security;
alter table public.vd_moves         enable row level security;

-- Perfis: todos leem o nome; só o dono edita o seu.
drop policy if exists vd_profiles_select on public.vd_profiles;
create policy vd_profiles_select on public.vd_profiles
  for select using (true);

drop policy if exists vd_profiles_update on public.vd_profiles;
create policy vd_profiles_update on public.vd_profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Catálogo: leitura livre; escrita apenas service_role (sem policy).
drop policy if exists vd_cards_select on public.vd_cards;
create policy vd_cards_select on public.vd_cards
  for select using (true);

-- Decks: somente o dono.
drop policy if exists vd_decks_all on public.vd_decks;
create policy vd_decks_all on public.vd_decks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists vd_deck_cards_all on public.vd_deck_cards;
create policy vd_deck_cards_all on public.vd_deck_cards
  for all using (
    exists (select 1 from public.vd_decks d where d.id = deck_id and d.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.vd_decks d where d.id = deck_id and d.user_id = auth.uid())
  );

-- Partidas: membros (ou sala de espera) podem ler; o anfitrião cria.
drop policy if exists vd_matches_select on public.vd_matches;
create policy vd_matches_select on public.vd_matches
  for select using (
    status = 'waiting'
    or exists (select 1 from public.vd_match_players mp where mp.match_id = id and mp.user_id = auth.uid())
  );

drop policy if exists vd_matches_insert on public.vd_matches;
create policy vd_matches_insert on public.vd_matches
  for insert with check (host_id = auth.uid());

drop policy if exists vd_matches_update on public.vd_matches;
create policy vd_matches_update on public.vd_matches
  for update using (host_id = auth.uid()) with check (host_id = auth.uid());

-- Participantes: membros leem; qualquer um entra com o próprio id.
drop policy if exists vd_mp_select on public.vd_match_players;
create policy vd_mp_select on public.vd_match_players
  for select using (
    exists (select 1 from public.vd_match_players x where x.match_id = match_id and x.user_id = auth.uid())
  );

drop policy if exists vd_mp_insert on public.vd_match_players;
create policy vd_mp_insert on public.vd_match_players
  for insert with check (user_id = auth.uid());

-- Estado privado: cada jogador vê APENAS o seu.
drop policy if exists vd_ps_own on public.vd_player_state;
create policy vd_ps_own on public.vd_player_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Histórico: membros leem; escrita apenas service_role/edge function.
drop policy if exists vd_moves_select on public.vd_moves;
create policy vd_moves_select on public.vd_moves
  for select using (
    exists (select 1 from public.vd_match_players mp where mp.match_id = match_id and mp.user_id = auth.uid())
  );

commit;
