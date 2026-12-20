-- ============================================================
-- VAUDEVILLA TCG · Supabase · Migration 0003
-- Salas multiplayer: criar, entrar por código, sair, iniciar.
-- Funções SECURITY DEFINER com validação de auth.uid().
-- Não altera "salas" / "salas_jogadores".
-- ============================================================

begin;

-- Código curto único (6 caracteres, sem letras ambíguas)
create or replace function public.vd_new_room_code()
returns text
language plpgsql
as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  ja_existe boolean;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    select exists(select 1 from public.vd_matches m where m.code = code) into ja_existe;
    exit when not ja_existe;
  end loop;
  return code;
end;
$$;

-- Cria a sala e coloca o criador no assento "a"
create or replace function public.vd_create_room()
returns public.vd_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.vd_matches;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into public.vd_matches (code, host_id)
  values (public.vd_new_room_code(), uid)
  returning * into m;

  insert into public.vd_match_players (match_id, user_id, seat)
  values (m.id, uid, 'a')
  on conflict do nothing;

  return m;
end;
$$;

-- Entra por código no primeiro assento livre ("b" se "a" já está ocupado)
create or replace function public.vd_join_room(p_code text)
returns public.vd_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.vd_matches;
  ja_dentro boolean;
  assento text;
begin
  if uid is null then raise exception 'not authenticated'; end if;

  select * into m
  from public.vd_matches
  where code = upper(trim(p_code)) and status = 'waiting'
  limit 1;
  if m.id is null then raise exception 'room not found'; end if;

  select exists(select 1 from public.vd_match_players where match_id = m.id and user_id = uid) into ja_dentro;
  if not ja_dentro then
    select case when exists(select 1 from public.vd_match_players where match_id = m.id and seat = 'a') then 'b' else 'a' end into assento;
    insert into public.vd_match_players (match_id, user_id, seat)
    values (m.id, uid, assento)
    on conflict do nothing;
  end if;

  return m;
end;
$$;

-- Sai da sala; se ninguém sobrou (ou o host saiu), encerra
create or replace function public.vd_leave_room(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  host uuid;
  restantes int;
begin
  if uid is null then raise exception 'not authenticated'; end if;

  select host_id into host from public.vd_matches where id = p_match_id;
  delete from public.vd_match_players where match_id = p_match_id and user_id = uid;

  select count(*) into restantes from public.vd_match_players where match_id = p_match_id;
  if restantes = 0 or host = uid then
    update public.vd_matches set status = 'abandoned', updated_at = now()
    where id = p_match_id and status = 'waiting';
  end if;
end;
$$;

-- Inicia a partida (somente o anfitrião, com 2 jogadores)
create or replace function public.vd_start_match(p_match_id uuid)
returns public.vd_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.vd_matches;
  jogadores int;
begin
  if uid is null then raise exception 'not authenticated'; end if;

  select * into m from public.vd_matches where id = p_match_id for update;
  if m.id is null then raise exception 'room not found'; end if;
  if m.host_id <> uid then raise exception 'only host can start'; end if;
  if m.status <> 'waiting' then raise exception 'match already started'; end if;

  select count(*) into jogadores from public.vd_match_players where match_id = p_match_id;
  if jogadores < 2 then raise exception 'need 2 players'; end if;

  update public.vd_matches
  set status = 'playing', version = version + 1, updated_at = now()
  where id = p_match_id
  returning * into m;

  return m;
end;
$$;

grant execute on function public.vd_create_room() to authenticated;
grant execute on function public.vd_join_room(text) to authenticated;
grant execute on function public.vd_leave_room(uuid) to authenticated;
grant execute on function public.vd_start_match(uuid) to authenticated;

commit;
