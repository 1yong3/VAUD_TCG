-- ============================================================
-- VAUDEVILLA TCG · Supabase · Migration 0005
-- vd_initialize_match(p_match_id): inicializa a partida de forma
-- atômica e segura, distribuindo as mãos privadas.
--
-- Usa o schema REAL já existente:
--   salas(id, codigo, status, estado, host_id, criada_em)
--   jogadores_sala(id, sala_id, jogador_id)
--   partida_jogadores(sala_id, jogador_id, deck, mao, baralho, descarte, pronto, atualizado_em)
--
-- Estado público  → salas.estado (só o que todos podem ver)
-- Estado privado  → partida_jogadores (mão/baralho/descarte de cada um)
--                  partida_privada (pilha compartilhada de sabotagens)
-- ============================================================

begin;

-- ── Tabela privada da partida (inacessível a clientes) ──────
create table if not exists public.partida_privada (
  sala_id uuid primary key references public.salas(id) on delete cascade,
  estado_privado jsonb not null default '{}'::jsonb,
  versao int not null default 0,
  atualizado_em timestamptz not null default now()
);

alter table public.partida_privada enable row level security;
revoke all on public.partida_privada from anon, authenticated;

-- ── Inicialização atômica ───────────────────────────────────
create or replace function public.vd_initialize_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sala public.salas%rowtype;
  v_host uuid;
  v_p_count int;
  v_ready int;
  v_id_a uuid;
  v_id_b uuid;
  v_pj record;
  v_main jsonb;
  v_sab jsonb;
  v_main_a jsonb := '[]'::jsonb;
  v_main_b jsonb := '[]'::jsonb;
  v_sab_a jsonb := '[]'::jsonb;
  v_sab_b jsonb := '[]'::jsonb;
  v_ids_a text[];
  v_ids_b text[];
  v_pile text[];
  v_hand_a jsonb;
  v_hand_b jsonb;
  v_baralho_a jsonb;
  v_baralho_b jsonb;
  v_pub jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select * into v_sala from public.salas where id = p_match_id for update;
  if v_sala.id is null then
    raise exception 'sala não encontrada';
  end if;

  if not exists (
    select 1 from public.jogadores_sala js
    where js.sala_id = p_match_id and js.jogador_id = v_uid
  ) then
    raise exception 'jogador não pertence à sala';
  end if;

  -- Idempotente: nunca inicializa duas vezes.
  if v_sala.estado is not null and v_sala.estado ? 'phase' then
    return jsonb_build_object('ok', true, 'already', true, 'phase', v_sala.estado->>'phase');
  end if;

  if lower(coalesce(v_sala.status, '')) <> 'em_andamento' then
    raise exception 'partida não iniciada (status=%)', v_sala.status;
  end if;

  select count(*) into v_p_count from public.jogadores_sala where sala_id = p_match_id;
  if v_p_count <> 2 then
    raise exception 'são necessários exatamente 2 jogadores';
  end if;

  select count(*) into v_ready
  from public.partida_jogadores pj
  where pj.sala_id = p_match_id and pj.pronto;
  if v_ready <> 2 then
    raise exception 'os dois jogadores precisam enviar seus baralhos';
  end if;

  -- Assentos: o anfitrião é o jogador A.
  v_host := v_sala.host_id;
  select js.jogador_id into v_id_b
  from public.jogadores_sala js
  where js.sala_id = p_match_id and js.jogador_id <> v_host
  limit 1;
  v_id_a := v_host;
  if v_id_b is null then
    raise exception 'segundo jogador não encontrado';
  end if;

  -- Lê os baralhos enviados (aceita array direto ou objeto {main, sabotage}).
  for v_pj in select * from public.partida_jogadores where sala_id = p_match_id loop
    v_main := case jsonb_typeof(v_pj.deck)
      when 'array' then v_pj.deck
      when 'object' then coalesce(v_pj.deck->'main', v_pj.deck->'mainDeck', v_pj.deck->'herois', v_pj.deck->'deck', '[]'::jsonb)
      else '[]'::jsonb end;
    v_sab := case jsonb_typeof(v_pj.deck)
      when 'object' then coalesce(v_pj.deck->'sabotage', v_pj.deck->'sabotages', v_pj.deck->'sabotageDeck', '[]'::jsonb)
      else '[]'::jsonb end;
    if v_pj.jogador_id = v_id_a then
      v_main_a := v_main; v_sab_a := v_sab;
    else
      v_main_b := v_main; v_sab_b := v_sab;
    end if;
  end loop;

  -- Embaralha no servidor (Fisher-Yates via ordenação aleatória).
  select array_agg(x order by random()) into v_ids_a from jsonb_array_elements_text(v_main_a) x;
  select array_agg(x order by random()) into v_ids_b from jsonb_array_elements_text(v_main_b) x;
  select array_agg(x order by random()) into v_pile
  from (
    select jsonb_array_elements_text(v_sab_a) as x
    union all
    select jsonb_array_elements_text(v_sab_b) as x
  ) t;

  -- Distribuição: 5 cartas principais + 1 sabotagem para cada jogador.
  v_hand_a := to_jsonb(coalesce(v_ids_a[1:5], array[]::text[]));
  v_baralho_a := to_jsonb(coalesce(v_ids_a[6:], array[]::text[]));
  v_hand_b := to_jsonb(coalesce(v_ids_b[1:5], array[]::text[]));
  v_baralho_b := to_jsonb(coalesce(v_ids_b[6:], array[]::text[]));

  if v_pile is not null and array_length(v_pile, 1) >= 1 then
    v_hand_a := v_hand_a || to_jsonb(v_pile[1]);
    v_pile := case when array_length(v_pile, 1) > 1 then v_pile[2:] else array[]::text[] end;
  end if;
  if v_pile is not null and array_length(v_pile, 1) >= 1 then
    v_hand_b := v_hand_b || to_jsonb(v_pile[1]);
    v_pile := case when array_length(v_pile, 1) > 1 then v_pile[2:] else array[]::text[] end;
  end if;

  -- Estado público (sem mãos e sem a ordem da pilha de sabotagens).
  v_pub := jsonb_build_object(
    'matchId', p_match_id::text,
    'phase', 'Prep1A',
    'turn', 'a',
    'currentCycle', 1,
    'sharedSabotageCount', coalesce(array_length(v_pile, 1), 0),
    'p', jsonb_build_object(
      'a', jsonb_build_object('name', 'Artista A', 'handCount', jsonb_array_length(v_hand_a), 'stage', jsonb_build_array(null, null), 'deckCount', jsonb_array_length(v_baralho_a), 'discard', '[]'::jsonb, 'app', 0, 'boo', 0, 'maxDraw', 0, 'maxAud', 0, 'maxEv', 0, '_bastidoresSent', 0),
      'b', jsonb_build_object('name', 'Artista B', 'handCount', jsonb_array_length(v_hand_b), 'stage', jsonb_build_array(null, null), 'deckCount', jsonb_array_length(v_baralho_b), 'discard', '[]'::jsonb, 'app', 0, 'boo', 0, 'maxDraw', 0, 'maxAud', 0, 'maxEv', 0, '_bastidoresSent', 0)
    ),
    'confronto', null,
    'pendingChoice', null,
    'appliedEffects', '[]'::jsonb,
    'logEntries', jsonb_build_array(jsonb_build_object('msg', 'A partida começou!')),
    'version', 1
  );

  update public.salas set estado = v_pub where id = p_match_id;

  update public.partida_jogadores
  set mao = v_hand_a, baralho = v_baralho_a, descarte = '[]'::jsonb, atualizado_em = now()
  where sala_id = p_match_id and jogador_id = v_id_a;

  update public.partida_jogadores
  set mao = v_hand_b, baralho = v_baralho_b, descarte = '[]'::jsonb, atualizado_em = now()
  where sala_id = p_match_id and jogador_id = v_id_b;

  insert into public.partida_privada (sala_id, estado_privado, versao, atualizado_em)
  values (
    p_match_id,
    jsonb_build_object('sharedSabotageDeck', to_jsonb(coalesce(v_pile, array[]::text[]))),
    1,
    now()
  )
  on conflict (sala_id) do update
  set estado_privado = excluded.estado_privado,
      versao = public.partida_privada.versao + 1,
      atualizado_em = now();

  return jsonb_build_object('ok', true, 'already', false, 'phase', 'Prep1A');
end;
$$;

revoke all on function public.vd_initialize_match(uuid) from public, anon;
grant execute on function public.vd_initialize_match(uuid) to authenticated;

commit;
