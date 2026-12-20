-- ============================================================
-- VAUDEVILLA TCG · Supabase · Migration 0006
-- Performance do multiplayer:
--   vd_load_match  → carrega tudo o que uma ação precisa em 1 ida ao banco
--   vd_persist_action → grava TUDO em UMA transação (CAS + salas + jogadores)
-- Acesso restrito a service_role (a Edge Function usa o cliente admin).
-- ============================================================

begin;

-- ── Leitura única da partida ───────────────────────────────
create or replace function public.vd_load_match(p_match_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'sala', (
      select jsonb_build_object('id', s.id, 'codigo', s.codigo, 'status', s.status, 'estado', s.estado, 'host_id', s.host_id)
      from public.salas s where s.id = p_match_id
    ),
    'jogadores', (
      select coalesce(jsonb_agg(js.jogador_id), '[]'::jsonb)
      from public.jogadores_sala js where js.sala_id = p_match_id
    ),
    'privada', (
      select jsonb_build_object('estado_privado', pp.estado_privado, 'versao', pp.versao)
      from public.partida_privada pp where pp.sala_id = p_match_id
    ),
    'partida_jogadores', (
      select coalesce(jsonb_agg(to_jsonb(pj)), '[]'::jsonb)
      from public.partida_jogadores pj where pj.sala_id = p_match_id
    )
  );
$$;

revoke all on function public.vd_load_match(uuid) from public, anon, authenticated;
grant execute on function public.vd_load_match(uuid) to service_role;

-- ── Gravação atômica ──────────────────────────────────────
-- p_players: [{ "jogador_id": "...", "mao": [...], "baralho": [...], "descarte": [...] }]
create or replace function public.vd_persist_action(
  p_match_id uuid,
  p_expected_version int,
  p_shared_sabotage_deck jsonb,
  p_public_state jsonb,
  p_players jsonb,
  p_finished boolean default false,
  p_winner text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new int;
  v_item jsonb;
begin
  -- Trava otimista: só uma ação concorrente vence.
  update public.partida_privada
  set estado_privado = jsonb_build_object('sharedSabotageDeck', p_shared_sabotage_deck),
      versao = versao + 1,
      atualizado_em = now()
  where sala_id = p_match_id and versao = p_expected_version
  returning versao into v_new;

  if v_new is null then
    return jsonb_build_object('ok', false, 'error', 'version_conflict');
  end if;

  -- Estado público (+ versão) e encerramento.
  update public.salas
  set estado = p_public_state || jsonb_build_object('version', v_new, 'winner', p_winner),
      status = case when p_finished then 'finalizada' else status end
  where id = p_match_id;

  -- Dados privados dos jogadores.
  for v_item in select * from jsonb_array_elements(coalesce(p_players, '[]'::jsonb)) loop
    update public.partida_jogadores
    set mao = coalesce(v_item->'mao', '[]'::jsonb),
        baralho = coalesce(v_item->'baralho', '[]'::jsonb),
        descarte = coalesce(v_item->'descarte', '[]'::jsonb),
        atualizado_em = now()
    where sala_id = p_match_id and jogador_id = (v_item->>'jogador_id')::uuid;
  end loop;

  return jsonb_build_object('ok', true, 'version', v_new);
end;
$$;

revoke all on function public.vd_persist_action(uuid, int, jsonb, jsonb, jsonb, boolean, text) from public, anon, authenticated;
grant execute on function public.vd_persist_action(uuid, int, jsonb, jsonb, jsonb, boolean, text) to service_role;

commit;
