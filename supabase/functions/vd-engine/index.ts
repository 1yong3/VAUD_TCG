// ============================================================
// VAUDEVILLA TCG · Edge Function autoritativa (Supabase)
// POST { matchId, action, payload?, expectedVersion? }
//
// Schema real:
//   salas(id, codigo, status, estado, host_id, criada_em)
//   jogadores_sala(id, sala_id, jogador_id)
//   partida_jogadores(sala_id, jogador_id, deck, mao, baralho, descarte, pronto, atualizado_em)
//   partida_privada(sala_id, estado_privado, versao, atualizado_em)  ← criada na migration 0005
//
// O cliente NUNCA envia o estado: apenas a ação. O servidor valida,
// aplica no motor e grava com trava otimista de versão.
// ============================================================

import { createClient } from 'npm:@supabase/supabase-js@2';
import { GameEngine, makeState, type GameState, type CardCatalog, type Pid } from './engine.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

// ── Catálogo a partir da tabela real "Cards" ───────────────
const catalogCache = new Map<string, CardCatalog>();

const buildCatalog = (rows: any[]): CardCatalog => {
  const byId = new Map(rows.map((c) => [c.Id, c]));
  return {
    getHero: (id) => {
      const c = byId.get(id);
      if (!c || c.Type !== 0) return null;
      return { id: c.Id, name: c.Name, cls: c.Class ?? 'palhaco', clss: c.ClassDisplay ?? '', f: c.Fame ?? 0, c: c.Charisma ?? 0, i: c.Improv ?? 0, t: c.Technique ?? 0, contrato: 2 };
    },
    getAudience: (id) => {
      const c = byId.get(id);
      if (!c || c.Type !== 1) return null;
      return { id: c.Id, name: c.Name, f: c.BonusF ?? 0, c: c.BonusC ?? 0, i: c.BonusI ?? 0, t: c.BonusT ?? 0 };
    },
    getSabotage: (id) => {
      const c = byId.get(id);
      if (!c || c.Type !== 2) return null;
      return { id: c.Id, name: c.Name, desc: c.Description ?? '', fx: c.Fx ?? '' };
    },
    getCardType: (id) => {
      const c = byId.get(id);
      if (!c) return 'unknown';
      return c.Type === 0 ? 'hero' : c.Type === 1 ? 'audience' : 'sabotage';
    },
    resolveId: (id) => id,
    allAudienceIds: () => rows.filter((c) => c.Type === 1).map((c) => c.Id),
  };
};

const getCatalog = async (admin: any): Promise<CardCatalog> => {
  const cached = catalogCache.get('main');
  if (cached) return cached;
  const { data, error } = await admin
    .from('Cards')
    .select('Id, Name, Type, Description, Fx, Class, ClassDisplay, Fame, Charisma, Improv, Technique, BonusF, BonusC, BonusI, BonusT');
  if (error) throw error;
  const catalog = buildCatalog(data ?? []);
  catalogCache.set('main', catalog);
  return catalog;
};

// ── Reconstrução do estado completo a partir do banco ─────
const buildFullState = (sala: any, rows: any[], priv: any): GameState => {
  const pub = sala.estado || {};
  const state = makeState(sala.id);
  state.phase = pub.phase || 'Init';
  state.turn = pub.turn || 'a';
  state.currentCycle = pub.currentCycle || 1;
  state.sharedSabotageDeck = priv?.estado_privado?.sharedSabotageDeck || [];
  state.confronto = pub.confronto || null;
  state.appliedEffects = pub.appliedEffects || [];
  state.winner = pub.winner || null;
  state.gameOver = !!pub.gameOver;
  state.logs = (pub.logEntries || []).map((e: any) => e?.msg || '');

  for (const pid of ['a', 'b'] as Pid[]) {
    // Assento: o anfitrião é A; o outro participante é B.
    const seatRow = rows.find((r) => (pid === 'a' ? r.jogador_id === sala.host_id : r.jogador_id !== sala.host_id));
    const pubP = pub.p?.[pid] || {};
    const p = pid === 'a' ? state.p.a : state.p.b;
    p.name = pubP.name || (pid === 'a' ? 'Artista A' : 'Artista B');
    p.hand = seatRow?.mao || [];
    p.deck = seatRow?.baralho || [];
    p.discard = seatRow?.descarte || [];
    p.stage = pubP.stage || [null, null];
    p.app = pubP.app || 0;
    p.boo = pubP.boo || 0;
    p.maxDraw = pubP.maxDraw || 0;
    p.maxAud = pubP.maxAud || 0;
    p.maxEv = pubP.maxEv || 0;
    p.sabotagensSent = pubP._bastidoresSent || 0;
    p.bastidoresDraws = pubP._bastidoresDraws || 0;
    p.sab = pubP.sab || null;
    p.isReady = !!pubP.isReady;
  }
  return state;
};

// ── Projeções ─────────────────────────────────────────────
const publicView = (s: GameState) => ({
  matchId: s.matchId,
  phase: s.phase,
  turn: s.turn,
  currentCycle: s.currentCycle,
  winner: s.winner,
  gameOver: s.gameOver,
  sharedSabotageCount: s.sharedSabotageDeck.length,
  p: {
    a: {
      name: s.p.a.name, app: s.p.a.app, boo: s.p.a.boo, stage: s.p.a.stage,
      handCount: s.p.a.hand.length, deckCount: s.p.a.deck.length,
      maxDraw: s.p.a.maxDraw, maxAud: s.p.a.maxAud, maxEv: s.p.a.maxEv,
      _bastidoresSent: s.p.a.sabotagensSent, _bastidoresDraws: s.p.a.bastidoresDraws,
      sab: s.p.a.sab, isReady: s.p.a.isReady,
    },
    b: {
      name: s.p.b.name, app: s.p.b.app, boo: s.p.b.boo, stage: s.p.b.stage,
      handCount: s.p.b.hand.length, deckCount: s.p.b.deck.length,
      maxDraw: s.p.b.maxDraw, maxAud: s.p.b.maxAud, maxEv: s.p.b.maxEv,
      _bastidoresSent: s.p.b.sabotagensSent, _bastidoresDraws: s.p.b.bastidoresDraws,
      sab: s.p.b.sab, isReady: s.p.b.isReady,
    },
  },
  confronto: s.confronto,
  pendingChoice: null,
  appliedEffects: s.appliedEffects,
  logEntries: s.logs.slice(-40).map((msg) => ({ msg })),
});

// ── Dispatcher ────────────────────────────────────────────
// Ações que exigem ser o jogador do turno.
const TURN_ACTIONS = new Set([
  'playHero', 'attachAudience', 'sendToBastidores', 'drawCard', 'drawSabotage',
  'pass', 'selectSabotage', 'passSabotage', 'pickPerformer', 'pickNone', 'rollDice',
]);

const dispatch = (engine: GameEngine, state: GameState, seat: Pid, action: string, payload: any): string | null => {
  if (TURN_ACTIONS.has(action) && state.turn !== seat) return 'não é o seu turno';
  if (state.gameOver) return 'a partida terminou';

  switch (action) {
    case 'playHero': return engine.playHero(state, seat, payload.stageIdx, payload.cardId);
    case 'attachAudience': return engine.attachAudience(state, seat, payload.heroIdx, payload.cardId);
    case 'sendToBastidores': return engine.sendToSabotagens(state, seat, payload.cardId);
    case 'drawCard': return engine.drawCard(state, seat);
    case 'drawSabotage': return engine.drawSabotage(state, seat);
    case 'pass': return engine.advancePhase(state, seat);
    case 'selectSabotage': return engine.selectSabotage(state, seat, payload.cardId);
    case 'passSabotage': return engine.passSabotage(state, seat);
    case 'pickPerformer': {
      const err = engine.pickPerformer(state, seat, payload.heroIdx);
      if (!err) engine.advancePickPhase(state);
      return err;
    }
    case 'pickNone': {
      const err = engine.pickNone(state, seat);
      if (!err) engine.advancePickPhase(state);
      return err;
    }
    case 'rollDice': {
      if (!state.confronto) return 'sem confronto';
      if (state.confronto.diceResolved) return 'dado já rolado';
      engine.setDiceResult(state, engine.rollD4());
      engine.processNextSabotage(state);
      return null;
    }
    case 'closeConfronto': {
      engine.resolveConfronto(state);
      engine.closeConfronto(state);
      return null;
    }
    case 'rerollDice': return engine.rerollDice(state);
    case 'acceptReroll': return engine.acceptReroll(state);
    case 'skipModal': return engine.skipPendingChoice(state, seat);
    case 'modalChoice': {
      const pc = state.pendingChoice;
      if (!pc) return 'nenhuma escolha pendente';
      const idx = Number(payload.choiceIdx);
      const second = !!payload.isSecondStep;
      switch (pc.type) {
        case 'rmAud': return engine.handleRmAudChoice(state, seat, idx);
        case 'pickAud': return engine.handlePickAudChoice(state, seat, idx);
        case 'deactivateAud': return engine.handleDeactivateAudChoice(state, seat, idx);
        case 'swapAudFrom':
        case 'swapAudTo': return engine.handleSwapAudChoice(state, seat, idx, pc.type === 'swapAudTo' || second);
        case 'copyAudFrom':
        case 'copyAudTo': return engine.handleCopyAudChoice(state, seat, idx, pc.type === 'copyAudTo' || second);
        default: return 'tipo de escolha desconhecido';
      }
    }
    default:
      return `ação ainda não suportada no servidor: ${action}`;
  }
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const t0 = Date.now();
  // O gateway do Supabase já valida o JWT (verify_jwt=true): decodificar
  // localmente evita uma ida à rede ao Auth a cada ação.
  let uid: string | null = null;
  try {
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const payload = JSON.parse(atob(token.split('.')[1] || ''));
    uid = payload.sub || null;
  } catch (e) {}
  if (!uid) return json({ error: 'unauthorized' }, 401);
  const tAuth = Date.now();

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }
  const { matchId, action, payload = {}, expectedVersion } = body ?? {};
  if (!matchId || !action) return json({ error: 'matchId e action são obrigatórios' }, 400);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // Uma única ida ao banco carrega sala + jogadores + estado privado + mãos.
  const { data: loaded, error: loadError } = await admin.rpc('vd_load_match', { p_match_id: matchId });
  if (loadError) {
    console.error('[vd-engine] load', loadError.message);
    return json({ error: loadError.message, stage: 'load' }, 500);
  }

  const sala = loaded?.sala;
  if (!sala) return json({ error: 'sala não encontrada' }, 404);
  if (String(sala.status).toLowerCase() === 'finalizada') return json({ error: 'a partida terminou' }, 409);

  const memberIds: string[] = loaded.jogadores ?? [];
  if (!memberIds.includes(uid)) return json({ error: 'jogador não pertence à sala' }, 403);
  const seat: Pid = sala.host_id === uid ? 'a' : 'b';

  const priv = loaded.privada;
  if (!priv) return json({ error: 'partida não inicializada' }, 409);
  if (expectedVersion != null && Number(expectedVersion) !== priv.versao) {
    return json({ error: 'version_conflict', version: priv.versao }, 409);
  }

  const rows = loaded.partida_jogadores ?? [];
  const tLoad = Date.now();

  const state = buildFullState(sala, rows ?? [], priv);
  const engine = new GameEngine(await getCatalog(admin));

  let err: string | null;
  try {
    err = dispatch(engine, state, seat, action, payload);
  } catch (e) {
    console.error('[vd-engine] engine', (e as Error).stack ?? (e as Error).message);
    return json({ error: `engine error: ${(e as Error).message}`, stage: 'engine' }, 500);
  }
  if (err) {
    console.warn('[vd-engine] rejected', action, err);
    return json({ error: err, stage: 'validate' }, 400);
  }
  const tEngine = Date.now();

  // ── Gravação atômica (uma transação no banco) ──
  const pub = publicView(state);
  const oppId = memberIds.find((id: string) => id !== sala.host_id);
  const players = [
    { jogador_id: sala.host_id, mao: state.p.a.hand, baralho: state.p.a.deck, descarte: state.p.a.discard },
    ...(oppId ? [{ jogador_id: oppId, mao: state.p.b.hand, baralho: state.p.b.deck, descarte: state.p.b.discard }] : []),
  ];

  const { data: persisted, error: persistError } = await admin.rpc('vd_persist_action', {
    p_match_id: matchId,
    p_expected_version: priv.versao,
    p_shared_sabotage_deck: state.sharedSabotageDeck,
    p_public_state: pub,
    p_players: players,
    p_finished: !!state.gameOver,
    p_winner: state.winner,
  });
  if (persistError) {
    console.error('[vd-engine] persist', persistError.message);
    return json({ error: persistError.message, stage: 'persist' }, 500);
  }
  if (!persisted?.ok) {
    console.warn('[vd-engine] conflict', action, priv.versao);
    return json({ error: persisted?.error || 'version_conflict', version: priv.versao, stage: 'persist' }, 409);
  }

  const newVersion = persisted.version as number;
  const tEnd = Date.now();

  return json({
    ok: true,
    version: newVersion,
    seat,
    timing: {
      auth: tAuth - t0,
      load: tLoad - tAuth,
      engine: tEngine - tLoad,
      persist: tEnd - tEngine,
      total: tEnd - t0,
    },
    state: {
      ...pub,
      you: {
        seat,
        hand: seat === 'a' ? state.p.a.hand : state.p.b.hand,
        deckCount: seat === 'a' ? state.p.a.deck.length : state.p.b.deck.length,
        discard: seat === 'a' ? state.p.a.discard : state.p.b.discard,
      },
    },
  });
});
