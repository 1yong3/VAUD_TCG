// ============================================================
// VAUDEVILLA TCG · Motor de regras (porte do GameEngineService C#)
// Puro TypeScript · sem dependências · roda em Deno (Edge Function) e Node (testes)
// ============================================================

export type Pid = 'a' | 'b';

export type Phase =
  | 'Init'
  | 'Prep1A' | 'Prep1B'
  | 'Prep2A' | 'Prep2B'
  | 'Sabotage'
  | 'PickA' | 'PickB'
  | 'Chain'
  | 'GameOver';

const ATTR_MAP: { key: string; name: string }[] = [
  { key: 'fA', name: 'Fama' },
  { key: 'cA', name: 'Carisma' },
  { key: 'iA', name: 'Improviso' },
  { key: 'tA', name: 'Técnica' },
];

export interface AudienceAttach {
  id: string;
  name: string;
  bonusF: number; bonusC: number; bonusI: number; bonusT: number;
  inactive: boolean;
}

export interface PerformerState {
  id: string; name: string; cls: string; clss: string;
  f: number; c: number; i: number; t: number;
  aud: AudienceAttach[];
  bAudCount: number; bFBonus: number;
  contrato: number; confrontos: number;
}

export interface PlayerState {
  pid: Pid;
  name: string;
  deck: string[];
  hand: string[];
  discard: string[];
  stage: (PerformerState | null)[];
  app: number; boo: number;
  maxDraw: number; maxAud: number; maxEv: number;
  sabotagensSent: number; bastidoresDraws: number;
  sab: string | null;
  isReady: boolean;
}

export interface ConfrontoPerformer {
  pid: Pid;
  id: string; name: string; clss: string;
  f: number; c: number; i: number; t: number;
  aud: AudienceAttach[];
  audF: number; audC: number; audI: number; audT: number;
  fxF: number; fxC: number; fxI: number; fxT: number;
  fA: number; cA: number; iA: number; tA: number;
  sab: string | null;
}

export interface PendingSabotage {
  id: string; name: string; desc: string; fx: string;
  target: Pid; from: Pid; negated: boolean;
}

export interface AudAction { target: Pid; from: Pid; evName: string; }
export interface SwapAudLog { from: Pid; target: Pid; fromIdx: number; toIdx: number; }
export interface PickAudLog { pid: Pid; idx: number; }
export interface CopyAudLog { from: Pid; target: Pid; fromIdx: number; toIdx: number; }

export type ChoiceType = 'rmAud' | 'pickAud' | 'swapAudFrom' | 'swapAudTo' | 'copyAudFrom' | 'copyAudTo' | 'deactivateAud';

export interface PendingChoice {
  type: ChoiceType;
  targetPid: Pid;
  fromPid: Pid;
  title: string;
  heroName: string;
  ownerName: string;
  options: AudienceAttach[];
  isSecondStep?: boolean;
  firstChoiceIdx?: number;
}

export interface ConfrontoState {
  a: ConfrontoPerformer | null;
  b: ConfrontoPerformer | null;
  queue: PendingSabotage[];
  queueIndex: number;
  rmAudQueue: AudAction[];
  pickAudQueue: AudAction[];
  swapAudQueue: AudAction[];
  copyAudQueue: AudAction[];
  deactivateAudQueue: AudAction[];
  swapAudLog: SwapAudLog[];
  pickAudLog: PickAudLog[];
  copyAudLog: CopyAudLog[];
  hasSwapTI: boolean;
  hasSwapCI: boolean;
  d4Value: number;
  attrKey: string | null;
  attrName: string | null;
  rerollPending: boolean;
  rerollFrom: Pid | null;
  rerollName: string | null;
  diceResolved: boolean;
  wasRerolled: boolean;
  tie: boolean;
}

export interface AppliedEffect {
  type: string; target: Pid; from: Pid; name: string;
  cardId?: string; winApp?: boolean;
  f?: number; c?: number; i?: number; t?: number;
  swapTI?: boolean; swapCI?: boolean;
}

export interface GameState {
  matchId: string;
  phase: Phase;
  turn: Pid;
  currentCycle: number;
  sharedSabotageDeck: string[];
  p: { a: PlayerState; b: PlayerState };
  confronto: ConfrontoState | null;
  pendingChoice: PendingChoice | null;
  appliedEffects: AppliedEffect[];
  winner: Pid | null;
  gameOver: boolean;
  logs: string[];
}

// ── Catálogo de cartas (injetado: vd_cards no Supabase / cards.json nos testes) ──
export interface CardCatalog {
  getHero(id: string): { id: string; name: string; cls: string; clss: string; f: number; c: number; i: number; t: number; contrato: number } | null;
  getAudience(id: string): { id: string; name: string; f: number; c: number; i: number; t: number } | null;
  getSabotage(id: string): { id: string; name: string; desc: string; fx: string } | null;
  getCardType(id: string): 'hero' | 'audience' | 'sabotage' | 'unknown';
  resolveId(id: string): string;
  allAudienceIds(): string[];
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const makePlayer = (pid: Pid, name: string): PlayerState => ({
  pid, name,
  deck: [], hand: [], discard: [],
  stage: [null, null],
  app: 0, boo: 0,
  maxDraw: 0, maxAud: 0, maxEv: 0,
  sabotagensSent: 0, bastidoresDraws: 0,
  sab: null,
  isReady: false,
});

export const makeConfronto = (): ConfrontoState => ({
  a: null, b: null,
  queue: [], queueIndex: 0,
  rmAudQueue: [], pickAudQueue: [], swapAudQueue: [], copyAudQueue: [], deactivateAudQueue: [],
  swapAudLog: [], pickAudLog: [], copyAudLog: [],
  hasSwapTI: false, hasSwapCI: false,
  d4Value: 0, attrKey: null, attrName: null,
  rerollPending: false, rerollFrom: null, rerollName: null,
  diceResolved: false, wasRerolled: false, tie: false,
});

export const makeState = (matchId: string): GameState => ({
  matchId,
  phase: 'Init',
  turn: 'a',
  currentCycle: 1,
  sharedSabotageDeck: [],
  p: { a: makePlayer('a', 'Artista'), b: makePlayer('b', 'Jogador B') },
  confronto: null,
  pendingChoice: null,
  appliedEffects: [],
  winner: null,
  gameOver: false,
  logs: [],
});

const isPrep = (p: Phase) => p === 'Prep1A' || p === 'Prep1B' || p === 'Prep2A' || p === 'Prep2B';

export class GameEngine {
  catalog: CardCatalog;
  rng: () => number;

  constructor(catalog: CardCatalog, rng: () => number = Math.random) {
    this.catalog = catalog;
    this.rng = rng;
  }

  private log(m: GameState, msg: string) {
    m.logs.push(msg);
    if (m.logs.length > 200) m.logs.shift();
  }

  private d4(): number {
    return Math.floor(this.rng() * 4) + 1;
  }

  // ── Match setup ─────────────────────────────────────────────
  startMatch(m: GameState, p1Name: string, p2Name: string, p1DeckIds: string[], p2DeckIds: string[], sharedSabotages: string[] = []) {
    m.p.a.name = p1Name;
    m.p.b.name = p2Name;

    const resolve = (ids: string[]) => {
      const deck: string[] = [];
      const sab: string[] = [];
      for (const id of ids) (this.catalog.getCardType(id) === 'sabotage' ? sab : deck).push(id);
      return { deck, sab };
    };
    const r1 = resolve(p1DeckIds);
    const r2 = resolve(p2DeckIds);
    shuffle(r1.deck, this.rng);
    shuffle(r2.deck, this.rng);
    m.p.a.deck = r1.deck;
    m.p.b.deck = r2.deck;

    const allSab = [...r1.sab, ...r2.sab, ...sharedSabotages];
    if (allSab.length === 0) allSab.push(...this.catalog.allAudienceIds().slice(0, 0)); // vazio
    m.sharedSabotageDeck = shuffle(allSab, this.rng);

    for (let i = 0; i < 4 && m.p.a.deck.length > 0; i++) m.p.a.hand.push(m.p.a.deck.pop()!);
    for (let i = 0; i < 4 && m.p.b.deck.length > 0; i++) m.p.b.hand.push(m.p.b.deck.pop()!);

    m.phase = 'Prep1A';
    m.turn = 'a';
    m.currentCycle = 1;
    this.autoDraw(m);
  }

  player(m: GameState, pid: Pid): PlayerState {
    return pid === 'a' ? m.p.a : m.p.b;
  }

  opponent(m: GameState, pid: Pid): PlayerState {
    return pid === 'a' ? m.p.b : m.p.a;
  }

  // ── Compras ────────────────────────────────────────────────
  autoDraw(m: GameState): void {
    const p = this.player(m, m.turn);
    if (m.phase === 'Sabotage' || m.phase === 'PickA' || m.phase === 'PickB' || m.phase === 'Chain') return;
    if (p.deck.length > 0) {
      p.hand.push(p.deck.pop()!);
      p.maxDraw++;
      this.log(m, `${p.name} comprou 1 carta do deck.`);
    }
    if (m.sharedSabotageDeck.length > 0) {
      p.hand.push(m.sharedSabotageDeck.pop()!);
      p.maxEv++;
      this.log(m, `${p.name} comprou uma sabotagem do baralho compartilhado.`);
    }
  }

  drawCard(m: GameState, pid: Pid): string | null {
    const p = this.player(m, pid);
    if (p.maxDraw >= 1) return 'Já comprou 1 carta neste turno!';
    if (p.deck.length === 0) return 'Deck vazio!';
    p.hand.push(p.deck.pop()!);
    p.maxDraw++;
    return null;
  }

  drawSabotage(m: GameState, pid: Pid): string | null {
    const p = this.player(m, pid);
    if (p.maxEv >= 1) return 'Já comprou 1 sabotagem neste turno!';
    if (m.sharedSabotageDeck.length === 0) return 'Deck de sabotagens vazio!';
    p.hand.push(m.sharedSabotageDeck.pop()!);
    p.maxEv++;
    return null;
  }

  // ── Ações de preparação ──────────────────────────────────
  playHero(m: GameState, pid: Pid, stageIdx: number, cardId: string): string | null {
    const p = this.player(m, pid);
    if (stageIdx < 0 || stageIdx > 1) return 'Slot inválido';
    const resolved = this.catalog.resolveId(cardId);
    const idx = p.hand.findIndex((id) => this.catalog.resolveId(id) === resolved);
    if (idx === -1) return 'Carta não encontrada na mão';
    if (this.catalog.getCardType(resolved) !== 'hero') return 'Não é uma carta de herói';
    const hero = this.catalog.getHero(resolved);
    if (!hero) return 'Herói não encontrado';

    const old = p.stage[stageIdx];
    if (old) {
      p.discard.push(old.id);
      for (const aud of old.aud) p.discard.push(aud.id);
      this.log(m, `${p.name} substituiu ${old.name} por ${hero.name}.`);
    }
    p.hand.splice(idx, 1);
    p.stage[stageIdx] = {
      id: resolved, name: hero.name, cls: hero.cls, clss: hero.clss,
      f: hero.f, c: hero.c, i: hero.i, t: hero.t,
      aud: [], bAudCount: 0, bFBonus: 0,
      contrato: hero.contrato, confrontos: 0,
    };
    return null;
  }

  attachAudience(m: GameState, pid: Pid, heroIdx: number, cardId: string): string | null {
    const p = this.player(m, pid);
    if (p.maxAud >= 2) return 'Máximo de 2 anexos por fase';
    if (heroIdx < 0 || heroIdx > 1) return 'Slot inválido';
    const hero = p.stage[heroIdx];
    if (!hero) return 'Nenhum herói neste slot';
    const idx = p.hand.findIndex((id) => this.catalog.resolveId(id) === this.catalog.resolveId(cardId));
    if (idx === -1) return 'Carta não encontrada na mão';

    const actual = p.hand[idx];
    const canonical = this.catalog.resolveId(actual);
    const aud = this.catalog.getAudience(canonical) ?? { id: canonical, name: canonical, f: 0, c: 0, i: 0, t: 0 };
    p.hand.splice(idx, 1);

    if (hero.aud.length >= 5) {
      const replaced = hero.aud.shift()!;
      p.discard.push(replaced.id);
    }
    hero.aud.push({ id: canonical, name: aud.name, bonusF: aud.f, bonusC: aud.c, bonusI: aud.i, bonusT: aud.t, inactive: false });
    p.maxAud++;

    // Passiva do Bingo: a cada 2 públicos ganha +1 Fama bônus (contadores como no C#).
    if (hero.id === 'hb1' || hero.name.toLowerCase() === 'bingo') {
      hero.bAudCount++;
      if (hero.bAudCount % 2 === 0) {
        hero.bFBonus++;
        this.log(m, `${hero.name} ganhou +1 Fama (Bingo)!`);
      }
    }

    this.log(m, `${p.name} equipou "${aud.name}" em ${hero.name}.`);
    return null;
  }

  sendToSabotagens(m: GameState, pid: Pid, cardId: string): string | null {
    const p = this.player(m, pid);
    if (!isPrep(m.phase)) return 'Ação permitida apenas nas fases de preparação!';
    if (p.sabotagensSent >= 2) return 'Você já enviou 2 cartas para os bastidores!';
    if (!cardId || !p.hand.includes(cardId)) return 'Carta não encontrada na mão!';
    p.hand = p.hand.filter((id) => id !== cardId);
    p.discard.push(cardId);
    p.sabotagensSent++;
    if (p.bastidoresDraws < 3 && p.deck.length > 0) {
      p.hand.push(p.deck.pop()!);
      p.bastidoresDraws++;
    }
    return null;
  }

  // ── Fluxo de fases ────────────────────────────────────────
  advancePhase(m: GameState, pid: Pid): string | null {
    if (m.turn !== pid) return 'Não é seu turno';
    const p = this.player(m, pid);
    p.isReady = true;

    if (m.phase === 'Sabotage') {
      const other = this.opponent(m, pid);
      if (!other.isReady) return 'WAITING';
    }
    if (m.phase === 'PickA' || m.phase === 'PickB') return 'use PickPerformer';

    this.doAdvancePhase(m);
    return null;
  }

  doAdvancePhase(m: GameState) {
    m.p.a.isReady = false;
    m.p.b.isReady = false;

    switch (m.phase) {
      case 'Prep1A':
        m.phase = 'Prep1B'; m.turn = 'b';
        m.p.a.maxAud = 0; m.p.b.maxAud = 0;
        this.autoDraw(m);
        break;
      case 'Prep1B':
        m.phase = 'Prep2A'; m.turn = 'a';
        m.p.a.maxAud = 0; m.p.b.maxAud = 0;
        this.autoDraw(m);
        break;
      case 'Prep2A':
        m.phase = 'Prep2B'; m.turn = 'b';
        m.p.a.maxAud = 0; m.p.b.maxAud = 0;
        this.autoDraw(m);
        break;
      case 'Prep2B':
        m.phase = 'Sabotage'; m.turn = 'a';
        m.p.a.isReady = false; m.p.b.isReady = false;
        break;
      case 'Sabotage':
        this.applySabotage(m);
        m.phase = 'PickA'; m.turn = 'a';
        break;
      case 'PickA':
        m.phase = 'PickB'; m.turn = 'b';
        break;
      case 'PickB':
        m.phase = 'Chain';
        this.startConfronto(m);
        break;
      case 'Chain':
        break;
    }
  }

  applySabotage(m: GameState) {
    const process = (p: PlayerState) => {
      if (!p.sab) return;
      const target = p.pid === 'a' ? 'b' : 'a';
      const ev = this.catalog.getSabotage(p.sab);
      if (!ev) return;
      const targetP = this.player(m, target);
      switch (ev.fx) {
        case 'boo': targetP.boo++; this.log(m, `${targetP.name} +1 Vaia!`); break;
        case 'applause': p.app++; this.log(m, `${p.name} +1 Aplauso!`); break;
        case 'extraDraw': p.maxDraw--; this.log(m, `${p.name}: comprará 1 carta extra na próxima preparação.`); break;
        case 'winApp':
          this.log(m, `${p.name}: se vencer ganha +1 Aplauso.`);
          m.appliedEffects.push({ type: 'winApp', target, from: p.pid, name: ev.name, winApp: true });
          break;
      }
      const needsQueue =
        ['rmAud', 'pickAud', 'swapAud', 'copyAud', 'negate', 'swapTI', 'swapCI', 'reroll', 'winApp', 'deactivateAud'].includes(ev.fx) ||
        ev.fx.startsWith('buff') || ev.fx.startsWith('nerf');
      if (needsQueue) {
        if (!m.confronto) m.confronto = makeConfronto();
        m.confronto.queue.push({ id: ev.id, name: ev.name, desc: ev.desc, fx: ev.fx, target, from: p.pid, negated: false });
      }
    };
    process(m.p.a);
    process(m.p.b);
  }

  selectSabotage(m: GameState, pid: Pid, cardId: string): string | null {
    if (m.phase !== 'Sabotage') return 'Não está na fase de sabotagem';
    const p = this.player(m, pid);
    const idx = p.hand.indexOf(cardId);
    if (idx === -1) return 'Carta não encontrada';
    if (this.catalog.getCardType(cardId) !== 'sabotage') return 'Não é uma sabotagem';
    p.hand.splice(idx, 1);
    p.discard.push(cardId);
    p.sab = cardId;
    p.isReady = true;
    this.log(m, `${p.name} escolheu sabotagem.`);
    return null;
  }

  passSabotage(m: GameState, pid: Pid): string | null {
    const p = this.player(m, pid);
    p.isReady = true;
    this.log(m, `${p.name} passou a sabotagem.`);
    return null;
  }

  // ── Escolha do performer ─────────────────────────────────
  pickPerformer(m: GameState, pid: Pid, heroIdx: number): string | null {
    if (m.turn !== pid) return 'Não é seu turno';
    const expected: Phase = pid === 'a' ? 'PickA' : 'PickB';
    if (m.phase !== expected) return 'Fase errada';
    const p = this.player(m, pid);
    if (heroIdx < 0 || heroIdx > 1) return 'Slot inválido';
    const hero = p.stage[heroIdx];
    if (!hero) return 'Nenhum herói neste slot';
    if (!m.confronto) m.confronto = makeConfronto();
    const cp: ConfrontoPerformer = {
      pid, id: hero.id, name: hero.name, clss: hero.clss,
      f: hero.f, c: hero.c, i: hero.i, t: hero.t,
      aud: clone(hero.aud),
      audF: 0, audC: 0, audI: 0, audT: 0,
      fxF: 0, fxC: 0, fxI: 0, fxT: 0,
      fA: 0, cA: 0, iA: 0, tA: 0,
      sab: null,
    };
    this.recalc(cp);
    if (pid === 'a') m.confronto.a = cp; else m.confronto.b = cp;
    p.isReady = true;
    this.log(m, `${p.name} escolheu "${hero.name}".`);
    return null;
  }

  pickNone(m: GameState, pid: Pid): string | null {
    if (!m.confronto) m.confronto = makeConfronto();
    const cp: ConfrontoPerformer = {
      pid, id: 'none', name: '-', clss: 'Sem Performer',
      f: 0, c: 0, i: 0, t: 0,
      aud: [], audF: 0, audC: 0, audI: 0, audT: 0,
      fxF: 0, fxC: 0, fxI: 0, fxT: 0,
      fA: 0, cA: 0, iA: 0, tA: 0,
      sab: null,
    };
    this.recalc(cp);
    if (pid === 'a') m.confronto.a = cp; else m.confronto.b = cp;
    this.player(m, pid).isReady = true;
    this.log(m, `${this.player(m, pid).name} não tem performer. Placeholder (0 atributos).`);
    return null;
  }

  advancePickPhase(m: GameState) {
    if (m.phase === 'PickA') {
      m.phase = 'PickB';
      m.turn = 'b';
      m.p.a.isReady = false;
      m.p.b.isReady = false;
    } else if (m.phase === 'PickB') {
      m.phase = 'Chain';
      m.p.a.isReady = false;
      m.p.b.isReady = false;
      this.startConfronto(m);
    }
  }

  startConfronto(m: GameState) {
    const c = m.confronto;
    if (!c) return;
    if (!c.a && !c.b) {
      m.p.a.sab = null; m.p.b.sab = null;
      this.log(m, 'Nenhum performer! Ciclo cancelado.');
      this.endCycle(m);
      return;
    }
    if (!c.a || !c.b) {
      const winner: Pid = c.a ? 'a' : 'b';
      const loser: Pid = winner === 'a' ? 'b' : 'a';
      m.p.a.sab = null; m.p.b.sab = null;
      this.player(m, winner).app++;
      this.player(m, loser).boo++;
      this.log(m, `${this.player(m, winner).name} venceu por WO! +1 Aplauso.`);
      this.endCycle(m);
      return;
    }
    if (c.a) { c.a.sab = m.p.a.sab; m.p.a.sab = null; }
    if (c.b) { c.b.sab = m.p.b.sab; m.p.b.sab = null; }
    this.recalc(c.a);
    this.recalc(c.b);
    m.phase = 'Chain';
    this.processNextSabotage(m);
  }

  // ── Fila de sabotagens do confronto (porte fiel do C#) ──
  processNextSabotage(m: GameState): void {
    const c = m.confronto;
    if (!c) return;

    if (c.queueIndex >= c.queue.length) {
      // Todas as sabotagens processadas: resolve filas adiadas.
      if (c.rmAudQueue.length || c.pickAudQueue.length || c.swapAudQueue.length || c.copyAudQueue.length || c.deactivateAudQueue.length) {
        this.processDeferredQueues(m);
        return;
      }
      // Finaliza trocas (TI / CI).
      if (c.hasSwapTI && c.a && c.b) {
        [c.a.iA, c.a.tA] = [c.a.tA, c.a.iA];
        [c.b.iA, c.b.tA] = [c.b.tA, c.b.iA];
      }
      if (c.hasSwapCI && c.a && c.b) {
        [c.a.iA, c.a.cA] = [c.a.cA, c.a.iA];
        [c.b.iA, c.b.cA] = [c.b.cA, c.b.iA];
      }
      c.diceResolved = false;
      return;
    }

    const ev = c.queue[c.queueIndex];
    c.queueIndex++;

    if (ev.negated) {
      this.log(m, `"${ev.name}" foi anulado!`);
      this.processNextSabotage(m);
      return;
    }

    const target = this.player(m, ev.target);
    const from = this.player(m, ev.from);
    const targetP = c.a?.pid === ev.target ? c.a : c.b;
    const fromP = c.a?.pid === ev.from ? c.a : c.b;
    const statTarget = ev.fx.startsWith('buff') ? fromP : targetP;
    const statOwnerPid: Pid = ev.fx.startsWith('buff') ? ev.from : ev.target;

    switch (ev.fx) {
      case 'boo':
        target.boo++;
        m.appliedEffects.push({ type: 'boo', target: ev.target, from: ev.from, name: ev.name });
        this.log(m, `${target.name} +1 Vaia!`);
        break;
      case 'applause':
        from.app++;
        m.appliedEffects.push({ type: 'applause', target: ev.target, from: ev.from, name: ev.name });
        this.log(m, `${from.name} +1 Aplauso!`);
        break;
      case 'rmAud':
        c.rmAudQueue.push({ target: ev.target, from: ev.from, evName: ev.name });
        m.appliedEffects.push({ type: 'rmAud', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'pickAud':
        c.pickAudQueue.push({ target: ev.target, from: ev.from, evName: ev.name });
        m.appliedEffects.push({ type: 'pickAud', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'swapAud':
        c.swapAudQueue.push({ target: ev.target, from: ev.from, evName: ev.name });
        m.appliedEffects.push({ type: 'swapAud', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'copyAud':
        c.copyAudQueue.push({ target: ev.target, from: ev.from, evName: ev.name });
        m.appliedEffects.push({ type: 'copyAud', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'deactivateAud':
        c.deactivateAudQueue.push({ target: ev.target, from: ev.from, evName: ev.name });
        m.appliedEffects.push({ type: 'deactivateAud', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'drawAud': {
        const available = this.catalog.allAudienceIds()
          .filter((id) => !from.hand.includes(id))
          .filter((id) => !from.stage.filter(Boolean).some((h) => h!.aud.some((a) => a.id === id)));
        if (available.length > 0) {
          const chosen = available[Math.floor(this.rng() * available.length)];
          from.hand.push(chosen);
          m.appliedEffects.push({ type: 'drawAud', target: ev.target, from: ev.from, name: ev.name, cardId: chosen });
          this.log(m, `${from.name} comprou público "${chosen}".`);
        }
        break;
      }
      case 'winApp':
        m.appliedEffects.push({ type: 'winApp', target: ev.target, from: ev.from, name: ev.name, winApp: true });
        this.log(m, `${from.name}: se vencer ganha +1 Aplauso.`);
        break;
      case 'negate': {
        const otherIdx = c.queue.findIndex((e, idx) => idx >= c.queueIndex && e.from !== ev.from && !e.negated);
        if (otherIdx >= 0) {
          c.queue[otherIdx].negated = true;
          this.log(m, `💫 ${from.name} anulou "${c.queue[otherIdx].name}"!`);
        } else {
          const lastOther = [...m.appliedEffects].reverse().find((e) => e.from !== ev.from && e.type !== 'reroll');
          if (lastOther) {
            this.revertEffect(m, lastOther);
            this.log(m, `💫 ${from.name} desfez "${lastOther.name}"!`);
          } else {
            this.log(m, `${from.name} usou negação mas nada foi encontrado.`);
          }
        }
        break;
      }
      case 'reroll':
        c.rerollPending = true;
        c.rerollFrom = ev.from;
        c.rerollName = ev.name;
        m.appliedEffects.push({ type: 'reroll', target: ev.target, from: ev.from, name: ev.name });
        break;
      case 'extraDraw':
        from.maxDraw--;
        m.appliedEffects.push({ type: 'extraDraw', target: ev.target, from: ev.from, name: ev.name });
        this.log(m, `${from.name}: comprará 1 carta extra na próxima preparação.`);
        break;
      case 'swapTI':
        c.hasSwapTI = true;
        m.appliedEffects.push({ type: 'fx', target: ev.target, from: ev.from, name: ev.name, swapTI: true });
        this.log(m, 'Improviso e Técnica serão trocados!');
        break;
      case 'swapCI':
        c.hasSwapCI = true;
        m.appliedEffects.push({ type: 'fx', target: ev.target, from: ev.from, name: ev.name, swapCI: true });
        this.log(m, 'Carisma e Improviso serão trocados!');
        break;
      default: {
        // Modificadores de atributo (buff/nerf)
        let f = 0, ci = 0, ii = 0, t = 0;
        switch (ev.fx) {
          case 'buffAll': f = 2; ci = 2; ii = 2; t = 2; break;
          case 'nerfAll': f = -1; ci = -1; ii = -1; t = -1; break;
          case 'buffF': f = 3; break;
          case 'buffC': ci = 2; break;
          case 'buffI': ii = 3; break;
          case 'buffT': t = 2; break;
          case 'buffIC': ci = 2; ii = 1; break;
          case 'nerfF': f = -3; break;
          case 'nerfF2': f = -2; break;
          case 'nerfC': ci = -2; break;
          case 'nerfI': ii = -3; break;
          case 'nerfI2': ii = -2; break;
          case 'nerfT': t = -3; break;
          case 'nerfFC': f = -2; ci = -1; break;
        }
        if (statTarget) {
          statTarget.fxF += f;
          statTarget.fxC += ci;
          statTarget.fxI += ii;
          statTarget.fxT += t;
          this.recalc(statTarget);
        }
        m.appliedEffects.push({ type: 'fx', target: statOwnerPid, from: ev.from, name: ev.name, f, c: ci, i: ii, t });
        this.log(m, `${this.player(m, statOwnerPid).name}: "${ev.name}" aplicado.`);
        break;
      }
    }

    this.processNextSabotage(m);
  }

  revertEffect(m: GameState, ef: AppliedEffect): void {
    const targetP = this.player(m, ef.target);
    const c = m.confronto;
    switch (ef.type) {
      case 'boo': targetP.boo--; this.log(m, `${targetP.name}: Vaia revertida!`); break;
      case 'applause': targetP.app--; this.log(m, `${targetP.name}: Aplauso revertido!`); break;
      case 'extraDraw': targetP.maxDraw++; this.log(m, `${targetP.name}: Compra extra revertida.`); break;
      case 'drawAud':
        if (ef.cardId) {
          const idx = targetP.hand.indexOf(ef.cardId);
          if (idx >= 0) { targetP.hand.splice(idx, 1); targetP.discard.push(ef.cardId); }
          this.log(m, `${targetP.name}: Público removido (negado).`);
        }
        break;
      case 'winApp': this.log(m, `${targetP.name}: Efeito vencer=+1 aplauso removido.`); break;
      case 'fx': {
        if (c) {
          const cp = c.a?.pid === ef.target ? c.a : c.b;
          if (cp) {
            cp.fxF -= ef.f || 0; cp.fxC -= ef.c || 0; cp.fxI -= ef.i || 0; cp.fxT -= ef.t || 0;
            this.recalc(cp);
            this.log(m, `${targetP.name}: Efeito "${ef.name}" revertido.`);
          }
        }
        break;
      }
      case 'reroll':
        if (c) { c.rerollPending = false; c.rerollFrom = null; }
        this.log(m, 'Reroll cancelado.');
        break;
      case 'rmAud':
        if (c) {
          const idx = c.rmAudQueue.findIndex((a) => a.from === ef.from && a.target === ef.target);
          if (idx >= 0) c.rmAudQueue.splice(idx, 1);
          this.log(m, `${targetP.name}: Remoção de público cancelada!`);
        }
        break;
      case 'pickAud':
        if (c) {
          const idx = c.pickAudQueue.findIndex((a) => a.from === ef.from && a.target === ef.target);
          if (idx >= 0) { c.pickAudQueue.splice(idx, 1); this.log(m, `${targetP.name}: Remoção de público cancelada!`); }
          else {
            const li = c.pickAudLog.findIndex((e) => e.pid === ef.target);
            if (li >= 0) {
              const entry = c.pickAudLog[li];
              const cp = c.a?.pid === entry.pid ? c.a : c.b;
              if (cp && entry.idx < cp.aud.length) cp.aud[entry.idx].inactive = false;
              c.pickAudLog.splice(li, 1);
              this.log(m, `${targetP.name}: Público restaurado!`);
            }
          }
        }
        break;
      case 'swapAud':
        if (c) {
          const li = c.swapAudLog.findIndex((e) => e.from === ef.from && e.target === ef.target);
          if (li >= 0) {
            const sw = c.swapAudLog[li];
            const fp = c.a?.pid === ef.from ? c.a : c.b;
            const tp = c.a?.pid === ef.target ? c.a : c.b;
            if (fp && tp && sw.fromIdx < fp.aud.length && sw.toIdx < tp.aud.length) {
              const fc = fp.aud[sw.fromIdx];
              const tc = tp.aud[sw.toIdx];
              fp.aud[sw.fromIdx] = tc;
              tp.aud[sw.toIdx] = fc;
              this.recalc(fp); this.recalc(tp);
            }
            c.swapAudLog.splice(li, 1);
            this.log(m, `${targetP.name}: Troca de público revertida!`);
          }
        }
        break;
      case 'copyAud':
        if (c) {
          const li = c.copyAudLog.findIndex((e) => e.from === ef.from && e.target === ef.target);
          if (li >= 0) {
            const sw = c.copyAudLog[li];
            const fp = c.a?.pid === ef.from ? c.a : c.b;
            const tp = c.a?.pid === ef.target ? c.a : c.b;
            if (fp && tp && sw.fromIdx < fp.aud.length && sw.toIdx < tp.aud.length) {
              const fb = fp.aud[sw.fromIdx];
              const tb = tp.aud[sw.toIdx];
              [fb.bonusF, tb.bonusF] = [tb.bonusF, fb.bonusF];
              [fb.bonusC, tb.bonusC] = [tb.bonusC, fb.bonusC];
              [fb.bonusI, tb.bonusI] = [tb.bonusI, fb.bonusI];
              [fb.bonusT, tb.bonusT] = [tb.bonusT, fb.bonusT];
              this.recalc(fp); this.recalc(tp);
            }
            c.copyAudLog.splice(li, 1);
            this.log(m, `${targetP.name}: Troca de atributos revertida!`);
          }
        }
        break;
    }
  }

  // ── Filas adiadas (escolhas em modal) ─────────────────────
  processDeferredQueues(m: GameState): void {
    const c = m.confronto;
    if (!c) return;
    const cp = (pid: Pid) => (c.a?.pid === pid ? c.a : c.b);
    const mk = (type: ChoiceType, item: AudAction, title: string, heroName: string, ownerName: string, options: AudienceAttach[], extra: Partial<PendingChoice> = {}): PendingChoice =>
      ({ type, targetPid: item.target, fromPid: item.from, title, heroName, ownerName, options, ...extra });

    if (c.rmAudQueue.length > 0) {
      const item = c.rmAudQueue[0];
      const perf = cp(item.target);
      if (!perf || perf.aud.length === 0) { c.rmAudQueue.shift(); this.processDeferredQueues(m); return; }
      m.pendingChoice = mk('rmAud', item, '🎯 Remover Público', perf.name, this.player(m, item.target).name, clone(perf.aud));
      return;
    }
    if (c.pickAudQueue.length > 0) {
      const item = c.pickAudQueue[0];
      const perf = cp(item.target);
      if (!perf || perf.aud.length === 0) { c.pickAudQueue.shift(); this.processDeferredQueues(m); return; }
      m.pendingChoice = mk('pickAud', item, '🎯 Desaparecimento', perf.name, this.player(m, item.target).name, clone(perf.aud));
      return;
    }
    if (c.swapAudQueue.length > 0) {
      const item = c.swapAudQueue[0];
      const fromP = cp(item.from);
      const targetP = cp(item.target);
      if (!fromP || !targetP || fromP.aud.length === 0 || targetP.aud.length === 0) { c.swapAudQueue.shift(); this.processDeferredQueues(m); return; }
      m.pendingChoice = mk('swapAudFrom', item, '🔄 Mãos Invisíveis', fromP.name, this.player(m, item.from).name, clone(fromP.aud));
      return;
    }
    if (c.copyAudQueue.length > 0) {
      const item = c.copyAudQueue[0];
      const targetP = cp(item.target);
      const fromP = cp(item.from);
      if (!fromP || !targetP || targetP.aud.length === 0 || fromP.aud.length === 0) { c.copyAudQueue.shift(); this.processDeferredQueues(m); return; }
      m.pendingChoice = mk('copyAudFrom', item, '🔮 Espelhos Místicos', targetP.name, this.player(m, item.target).name, clone(targetP.aud));
      return;
    }
    if (c.deactivateAudQueue.length > 0) {
      const item = c.deactivateAudQueue[0];
      const perf = cp(item.target);
      if (!perf || perf.aud.length === 0) { c.deactivateAudQueue.shift(); this.processDeferredQueues(m); return; }
      m.pendingChoice = mk('deactivateAud', item, '🗑 Grande Ilusão', perf.name, this.player(m, item.target).name, clone(perf.aud));
      return;
    }

    // Todas as filas resolvidas → finaliza.
    if (c.hasSwapTI && c.a && c.b) {
      [c.a.iA, c.a.tA] = [c.a.tA, c.a.iA];
      [c.b.iA, c.b.tA] = [c.b.tA, c.b.iA];
    }
    if (c.hasSwapCI && c.a && c.b) {
      [c.a.iA, c.a.cA] = [c.a.cA, c.a.iA];
      [c.b.iA, c.b.cA] = [c.b.cA, c.b.iA];
    }
    c.diceResolved = false;
    m.pendingChoice = null;
  }

  // ── Escolhas dos modais ──────────────────────────────────
  handleRmAudChoice(m: GameState, seat: Pid, choiceIdx: number): string | null {
    const c = m.confronto;
    const pc = m.pendingChoice;
    if (!c || pc?.type !== 'rmAud') return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    if (c.rmAudQueue.length === 0) return 'sem rmAud pendente';
    const item = c.rmAudQueue[0];
    const cp = c.a?.pid === item.target ? c.a : c.b;
    if (!cp || choiceIdx < 0 || choiceIdx >= cp.aud.length) return 'escolha inválida';
    const removed = cp.aud.splice(choiceIdx, 1)[0];
    this.player(m, item.target).discard.push(removed.id);
    this.recalc(cp);
    c.rmAudQueue.shift();
    this.log(m, `${this.player(m, item.from).name} removeu "${removed.name}".`);
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  handlePickAudChoice(m: GameState, seat: Pid, choiceIdx: number): string | null {
    const c = m.confronto;
    const pc = m.pendingChoice;
    if (!c || pc?.type !== 'pickAud') return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    if (c.pickAudQueue.length === 0) return 'sem pickAud pendente';
    const item = c.pickAudQueue[0];
    const cp = c.a?.pid === item.target ? c.a : c.b;
    if (!cp || choiceIdx < 0 || choiceIdx >= cp.aud.length) return 'escolha inválida';
    cp.aud[choiceIdx].inactive = true;
    c.pickAudLog.push({ pid: item.target, idx: choiceIdx });
    this.recalc(cp);
    c.pickAudQueue.shift();
    this.log(m, `${this.player(m, item.from).name} inativou "${cp.aud[choiceIdx].name}".`);
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  handleDeactivateAudChoice(m: GameState, seat: Pid, choiceIdx: number): string | null {
    const c = m.confronto;
    const pc = m.pendingChoice;
    if (!c || pc?.type !== 'deactivateAud') return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    if (c.deactivateAudQueue.length === 0) return 'sem deactivateAud pendente';
    const item = c.deactivateAudQueue[0];
    const perf = c.a?.pid === item.target ? c.a : c.b;
    if (!perf || choiceIdx < 0 || choiceIdx >= perf.aud.length) return 'escolha inválida';
    perf.aud[choiceIdx].inactive = true;
    this.recalc(perf);
    c.deactivateAudQueue.shift();
    this.log(m, `${this.player(m, item.from).name} desativou "${perf.aud[choiceIdx].name}" com Grande Ilusão.`);
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  handleSwapAudChoice(m: GameState, seat: Pid, choiceIdx: number, isSecondStep: boolean): string | null {
    const c = m.confronto;
    const pc = m.pendingChoice;
    if (!c || !pc) return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    if (c.swapAudQueue.length === 0) return 'sem swapAud pendente';
    const item = c.swapAudQueue[0];

    if (!isSecondStep) {
      const fromP = c.a?.pid === item.from ? c.a : c.b;
      if (!fromP || choiceIdx < 0 || choiceIdx >= fromP.aud.length) return 'escolha inválida';
      const targetP = c.a?.pid === item.target ? c.a : c.b;
      m.pendingChoice = {
        type: 'swapAudTo', targetPid: item.target, fromPid: item.from,
        title: '🔄 Mãos Invisíveis — Escolha o público alvo',
        heroName: targetP?.name ?? '', ownerName: this.player(m, item.target).name,
        options: targetP ? clone(targetP.aud) : [],
        isSecondStep: true, firstChoiceIdx: choiceIdx,
      };
      return null;
    }
    const fromP = c.a?.pid === item.from ? c.a : c.b;
    const targetP = c.a?.pid === item.target ? c.a : c.b;
    if (!fromP || !targetP) return 'estado inválido';
    const fromIdx = pc.firstChoiceIdx ?? 0;
    if (fromIdx >= fromP.aud.length || choiceIdx >= targetP.aud.length) return 'escolha inválida';
    const fc = fromP.aud[fromIdx];
    const tc = targetP.aud[choiceIdx];
    fromP.aud[fromIdx] = tc;
    targetP.aud[choiceIdx] = fc;
    c.swapAudLog.push({ from: item.from, target: item.target, fromIdx, toIdx: choiceIdx });
    this.recalc(fromP); this.recalc(targetP);
    c.swapAudQueue.shift();
    this.log(m, `${this.player(m, item.from).name} trocou "${fc.name}" com "${tc.name}".`);
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  handleCopyAudChoice(m: GameState, seat: Pid, choiceIdx: number, isSecondStep: boolean): string | null {
    const c = m.confronto;
    const pc = m.pendingChoice;
    if (!c || !pc) return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    if (c.copyAudQueue.length === 0) return 'sem copyAud pendente';
    const item = c.copyAudQueue[0];

    if (!isSecondStep) {
      const targetP = c.a?.pid === item.target ? c.a : c.b;
      if (!targetP || choiceIdx < 0 || choiceIdx >= targetP.aud.length) return 'escolha inválida';
      const fromP = c.a?.pid === item.from ? c.a : c.b;
      m.pendingChoice = {
        type: 'copyAudTo', targetPid: item.target, fromPid: item.from,
        title: '🔮 Espelhos Místicos — Escolha seu público',
        heroName: fromP?.name ?? '', ownerName: this.player(m, item.from).name,
        options: fromP ? clone(fromP.aud) : [],
        isSecondStep: true, firstChoiceIdx: choiceIdx,
      };
      return null;
    }
    const fromP = c.a?.pid === item.from ? c.a : c.b;
    const targetP = c.a?.pid === item.target ? c.a : c.b;
    if (!fromP || !targetP) return 'estado inválido';
    const targetIdx = pc.firstChoiceIdx ?? 0;
    if (targetIdx >= targetP.aud.length || choiceIdx >= fromP.aud.length) return 'escolha inválida';
    const fb = fromP.aud[choiceIdx];
    const tb = targetP.aud[targetIdx];
    [fb.bonusF, tb.bonusF] = [tb.bonusF, fb.bonusF];
    [fb.bonusC, tb.bonusC] = [tb.bonusC, fb.bonusC];
    [fb.bonusI, tb.bonusI] = [tb.bonusI, fb.bonusI];
    [fb.bonusT, tb.bonusT] = [tb.bonusT, fb.bonusT];
    c.copyAudLog.push({ from: item.from, target: item.target, fromIdx: choiceIdx, toIdx: targetIdx });
    this.recalc(fromP); this.recalc(targetP);
    c.copyAudQueue.shift();
    this.log(m, `${this.player(m, item.from).name} trocou atributos de "${fb.name}" com "${tb.name}".`);
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  skipPendingChoice(m: GameState, seat: Pid): string | null {
    const pc = m.pendingChoice;
    const c = m.confronto;
    if (!pc || !c) return 'estado inválido';
    if (pc.fromPid !== seat) return 'não é a sua escolha';
    switch (pc.type) {
      case 'rmAud': if (c.rmAudQueue.length) c.rmAudQueue.shift(); break;
      case 'pickAud': if (c.pickAudQueue.length) c.pickAudQueue.shift(); break;
      case 'swapAudFrom':
      case 'swapAudTo': if (c.swapAudQueue.length) c.swapAudQueue.shift(); break;
      case 'copyAudFrom':
      case 'copyAudTo': if (c.copyAudQueue.length) c.copyAudQueue.shift(); break;
      case 'deactivateAud': if (c.deactivateAudQueue.length) c.deactivateAudQueue.shift(); break;
    }
    m.pendingChoice = null;
    this.processDeferredQueues(m);
    return null;
  }

  // ── Rerrolagem do dado ──────────────────────────────────
  rerollDice(m: GameState): string | null {
    const c = m.confronto;
    if (!c) return 'sem confronto';
    if (!c.rerollPending) return 'rerrolagem indisponível';
    c.d4Value = this.d4();
    const attr = ATTR_MAP[c.d4Value - 1];
    c.attrKey = attr.key;
    c.attrName = attr.name;
    c.diceResolved = false;
    c.wasRerolled = true;
    c.rerollPending = false;
    return null;
  }

  acceptReroll(m: GameState): string | null {
    const c = m.confronto;
    if (!c) return 'sem confronto';
    c.rerollPending = false;
    c.wasRerolled = false;
    c.diceResolved = true;
    return null;
  }

  recalc(cp: ConfrontoPerformer) {
    let af = 0, ac = 0, ai = 0, at = 0;
    for (const a of cp.aud) if (!a.inactive) { af += a.bonusF; ac += a.bonusC; ai += a.bonusI; at += a.bonusT; }
    cp.audF = af; cp.audC = ac; cp.audI = ai; cp.audT = at;
    cp.fA = cp.f + cp.audF + cp.fxF;
    cp.cA = cp.c + cp.audC + cp.fxC;
    cp.iA = cp.i + cp.audI + cp.fxI;
    cp.tA = cp.t + cp.audT + cp.fxT;
  }

  getAttr(cp: ConfrontoPerformer, key: string): number {
    switch (key) {
      case 'fA': return cp.fA;
      case 'cA': return cp.cA;
      case 'iA': return cp.iA;
      case 'tA': return cp.tA;
      default: return 0;
    }
  }

  // ── Dado e resultado ────────────────────────────────────
  rollD4(): number {
    return this.d4();
  }

  setDiceResult(m: GameState, d4: number) {
    const c = m.confronto;
    if (!c) return;
    c.d4Value = d4;
    const attr = ATTR_MAP[d4 - 1];
    c.attrKey = attr.key;
    c.attrName = attr.name;
    c.diceResolved = true;
  }

  resolveConfronto(m: GameState): { attrName: string; attrKey: string; vA: number; vB: number; winner: Pid | null; loser: Pid | null; tie: boolean; log: string[] } | null {
    const c = m.confronto;
    if (!c || !c.a || !c.b || !c.diceResolved || !c.attrKey) return null;
    const vA = this.getAttr(c.a, c.attrKey);
    const vB = this.getAttr(c.b, c.attrKey);
    const result = { attrName: c.attrName!, attrKey: c.attrKey, vA, vB, winner: null as Pid | null, loser: null as Pid | null, tie: false, log: [] as string[] };

    const isMandrake = (id?: string, name?: string) =>
      ['hm1', 'mandrake'].includes(String(id)) || String(name || '').toLowerCase().includes('mandrake');

    if (vA > vB) {
      result.winner = 'a'; result.loser = 'b';
      m.p.a.app++; m.p.b.boo++;
      result.log.push(`${m.p.a.name} VENCEU! +1 Aplauso.`);
      result.log.push(`${m.p.b.name} perdeu! +1 Vaia.`);
      // Passiva do Mandrake: em Técnica (d4=4) rouba um público do adversário.
      if (isMandrake(c.a.id, c.a.name) && c.d4Value === 4 && c.b.aud.length > 0) {
        const stolen = c.b.aud.pop()!;
        m.p.a.discard.push(stolen.id);
        result.log.push(`Mandrake roubou "${stolen.name}"!`);
      }
    } else if (vB > vA) {
      result.winner = 'b'; result.loser = 'a';
      m.p.b.app++; m.p.a.boo++;
      result.log.push(`${m.p.b.name} VENCEU! +1 Aplauso.`);
      result.log.push(`${m.p.a.name} perdeu! +1 Vaia.`);
      if (isMandrake(c.b.id, c.b.name) && c.d4Value === 4 && c.a.aud.length > 0) {
        const stolen = c.a.aud.pop()!;
        m.p.b.discard.push(stolen.id);
        result.log.push(`Mandrake roubou "${stolen.name}"!`);
      }
    } else {
      result.tie = true;
      m.p.a.boo++; m.p.b.boo++;
      result.log.push('Empate! Ambos +1 Vaia.');
    }
    for (const ef of m.appliedEffects) {
      if (ef.winApp && ef.target === result.winner) {
        this.player(m, result.winner!).app++;
        result.log.push(`${this.player(m, result.winner!).name} +1 Aplauso (sabotagem)!`);
      }
    }
    return result;
  }

  closeConfronto(m: GameState) {
    const c = m.confronto;
    if (!c) return;

    // Cada combatente perde 1 público aleatório.
    for (const pid of ['a', 'b'] as Pid[]) {
      const cp = c.a?.pid === pid ? c.a : c.b;
      if (cp && cp.aud.length > 0) {
        const idx = Math.floor(this.rng() * cp.aud.length);
        const lost = cp.aud.splice(idx, 1)[0];
        this.player(m, pid).discard.push(lost.id);
        this.log(m, `${this.player(m, pid).name} perdeu "${lost.name}" (público).`);
      }
    }

    // Reverte trocas temporárias feitas durante o confronto.
    for (const sw of c.swapAudLog) {
      const fp = c.a?.pid === sw.from ? c.a : c.b;
      const tp = c.a?.pid === sw.target ? c.a : c.b;
      if (fp && tp && sw.fromIdx < fp.aud.length && sw.toIdx < tp.aud.length) {
        const fc = fp.aud[sw.fromIdx];
        const tc = tp.aud[sw.toIdx];
        fp.aud[sw.fromIdx] = tc;
        tp.aud[sw.toIdx] = fc;
      }
    }
    for (const pk of c.pickAudLog) {
      const cp = c.a?.pid === pk.pid ? c.a : c.b;
      if (cp && pk.idx < cp.aud.length) cp.aud[pk.idx].inactive = false;
    }
    for (const cpLog of c.copyAudLog) {
      const fp = c.a?.pid === cpLog.from ? c.a : c.b;
      const tp = c.a?.pid === cpLog.target ? c.a : c.b;
      if (fp && tp && cpLog.fromIdx < fp.aud.length && cpLog.toIdx < tp.aud.length) {
        const fb = fp.aud[cpLog.fromIdx];
        const tb = tp.aud[cpLog.toIdx];
        [fb.bonusF, tb.bonusF] = [tb.bonusF, fb.bonusF];
        [fb.bonusC, tb.bonusC] = [tb.bonusC, fb.bonusC];
        [fb.bonusI, tb.bonusI] = [tb.bonusI, fb.bonusI];
        [fb.bonusT, tb.bonusT] = [tb.bonusT, fb.bonusT];
      }
    }

    // Sincroniza públicos restantes e cumpre contratos.
    for (const pid of ['a', 'b'] as Pid[]) {
      const p = this.player(m, pid);
      const cp = c.a?.pid === pid ? c.a : c.b;
      if (!cp) continue;
      const stageIdx = p.stage.findIndex((h) => h && h.id === cp.id && h.name === cp.name);
      if (stageIdx < 0) continue;
      const hero = p.stage[stageIdx]!;
      hero.aud = clone(cp.aud);
      hero.confrontos++;
      if (hero.confrontos >= hero.contrato) {
        p.discard.push(hero.id);
        for (const aud of hero.aud) p.discard.push(aud.id);
        p.stage[stageIdx] = null;
        this.log(m, `${hero.name} cumpriu seu contrato e saiu de cena.`);
      }
    }

    m.confronto = null;
    m.appliedEffects = [];
    this.checkGameOver(m);
    if (m.phase !== 'GameOver') this.endCycle(m);
  }

  endCycle(m: GameState) {
    m.currentCycle++;
    for (const p of [m.p.a, m.p.b]) {
      p.maxDraw = 0; p.maxAud = 0; p.maxEv = 0;
      p.sabotagensSent = 0; p.bastidoresDraws = 0;
      p.isReady = false;
      for (const h of p.stage) if (h) { h.bAudCount = 0; h.bFBonus = 0; }
    }
    m.phase = 'Prep1A';
    m.turn = 'a';
    this.autoDraw(m);
  }

  checkGameOver(m: GameState) {
    if (m.p.a.boo >= 5) { m.phase = 'GameOver'; m.winner = 'b'; m.gameOver = true; }
    else if (m.p.b.boo >= 5) { m.phase = 'GameOver'; m.winner = 'a'; m.gameOver = true; }
  }
}
