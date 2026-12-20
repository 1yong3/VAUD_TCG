import { supabase } from '../../lib/supabase';

export const createRoom = async () => {
  const { data, error } = await supabase.rpc('vd_create_room');
  if (error) throw error;
  return data;
};

export const joinRoomByCode = async (code) => {
  const { data, error } = await supabase.rpc('vd_join_room', {
    p_code: String(code).trim().toUpperCase(),
  });
  if (error) throw error;
  return data;
};

export const leaveRoom = async (matchId) => {
  const { data, error } = await supabase.rpc('vd_leave_room', {
    p_match_id: matchId,
  });
  if (error) throw error;
  return data;
};

export const startMatch = async (matchId) => {
  const { data, error } = await supabase.rpc('vd_start_match', {
    p_match_id: matchId,
  });
  if (error) throw error;
  return data;
};

export const getRoomByCode = async (code) => {
  const { data, error } = await supabase
    .from('salas')
    .select('*')
    .eq('codigo', String(code).trim().toUpperCase())
    .eq('status', 'aguardando')
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const getRoomPlayers = async (matchId) => {
  const { data, error } = await supabase
    .from('jogadores_sala')
    .select('jogador_id, apelido, entrou_em')
    .eq('sala_id', matchId)
    .order('entrou_em', { ascending: true });

  if (error) throw error;
  return data;
};

export const subscribeRoom = async (matchId, handlers = {}) => {
  const channel = supabase
    .channel(`room:${matchId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'salas',
        filter: `id=eq.${matchId}`,
      },
      (payload) => handlers.onRoom?.(payload.new)
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'jogadores_sala',
        filter: `sala_id=eq.${matchId}`,
      },
      async () => {
        const players = await getRoomPlayers(matchId);
        handlers.onPlayers?.(players);
      }
    )
    .subscribe((status) => handlers.onStatus?.(status));

  return {
    channel,
    unsubscribe: () => supabase.removeChannel(channel),
  };
};
export const submitDeck = async (matchId, mainDeck, sabotageDeck) => {
  const { data, error } = await supabase.rpc('vd_submit_deck', {
    p_match_id: matchId,
    p_main_deck: mainDeck,
    p_sabotage_deck: sabotageDeck,
  });

  if (error) throw error;
  return data;
};
export const getReadyStatus = async (matchId) => {
  const { data, error } = await supabase.rpc('vd_get_ready_status', {
    p_match_id: matchId,
  });

  if (error) throw error;
  return data;
};

// Inicializa a partida no servidor (distribui as mãos) - idempotente.
export const initializeMatch = async (matchId) => {
  const { data, error } = await supabase.rpc('vd_initialize_match', { p_match_id: matchId });
  if (error) throw error;
  return data;
};
