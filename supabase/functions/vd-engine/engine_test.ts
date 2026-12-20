// Testes do motor portado (rodam no Deno: `deno test` e no Node 22:
// `node --experimental-strip-types engine_test.ts`)
import { readFileSync } from 'node:fs';
import { GameEngine, makeState, type CardCatalog } from './engine.ts';

const assert = (cond: unknown, msg: string) => {
  if (!cond) throw new Error('FALHOU: ' + msg);
};

// Catálogo a partir do cards.json da API.
const cardsJson = JSON.parse(readFileSync(new URL('../../../vaudevilla.api/Data/cards.json', import.meta.url), 'utf-8'));
const byId = new Map<string, any>();
for (const h of cardsJson.heroes) byId.set(h.id, { id: h.id, kind: 'hero', name: h.name, data: h });
for (const a of cardsJson.publics) byId.set(a.id, { id: a.id, kind: 'public', name: a.name, data: a });
for (const e of cardsJson.sabotages) byId.set(e.id, { id: e.id, kind: 'sabotage', name: e.name, data: e });

const catalog: CardCatalog = {
  getHero: (id) => {
    const c = byId.get(id);
    if (!c || c.kind !== 'hero') return null;
    const d = c.data;
    return { id: c.id, name: c.name, cls: d.class, clss: d.classDisplay, f: d.fame, c: d.charisma, i: d.improv, t: d.technique, contrato: d.contract ?? 2 };
  },
  getAudience: (id) => {
    const c = byId.get(id);
    if (!c || c.kind !== 'public') return null;
    const d = c.data;
    return { id: c.id, name: c.name, f: d.f, c: d.c, i: d.i, t: d.t };
  },
  getSabotage: (id) => {
    const c = byId.get(id);
    if (!c || c.kind !== 'sabotage') return null;
    const d = c.data;
    return { id: c.id, name: c.name, desc: d.description ?? '', fx: d.fx ?? '' };
  },
  getCardType: (id) => {
    const c = byId.get(id);
    return !c ? 'unknown' : c.kind === 'hero' ? 'hero' : c.kind === 'public' ? 'audience' : 'sabotage';
  },
  resolveId: (id) => id,
  allAudienceIds: () => [...byId.values()].filter((c) => c.kind === 'public').map((c) => c.id),
};

const engine = new GameEngine(catalog);

// ── 1. Início de partida: mãos iniciais ──────────────────────
{
  const m = makeState('t1');
  const deckA = ['h1', 'h2', 'h3', 'a1', 'a2', 'a3', 'e1', 'e2'];
  const deckB = ['h4', 'h5', 'h6', 'a4', 'a5', 'a6', 'e3', 'e4'];
  engine.startMatch(m, 'Ana', 'Beto', deckA, deckB);
  assert(m.phase === 'Prep1A', 'fase inicial Prep1A');
  assert(m.p.a.hand.length === 6, 'A começa com 4 + autoDraw (1 deck + 1 sabotagem) = 6');
  assert(m.p.b.hand.length === 4, 'B começa com 4');
  assert(m.sharedSabotageDeck.length === 4 - 1, 'pilha de sabotagens: 4 - 1 do autoDraw');
}

// ── 2. Jogar herói e anexar público ──────────────────────────
{
  const m = makeState('t2');
  engine.startMatch(m, 'Ana', 'Beto', ['h1', 'a1', 'e1', 'h2', 'a2'], ['h3', 'a3', 'e2', 'h4', 'a4']);
  const heroId = m.p.a.hand.find((id) => catalog.getCardType(id) === 'hero')!;
  assert(engine.playHero(m, 'a', 0, heroId) === null, 'herói entra no palco');
  assert(m.p.a.stage[0]?.id === heroId, 'slot 0 preenchido');

  const audId = m.p.a.hand.find((id) => catalog.getCardType(id) === 'audience');
  if (audId) {
    assert(engine.attachAudience(m, 'a', 0, audId) === null, 'público anexado');
    assert(m.p.a.stage[0]!.aud.length === 1, '1 público no herói');
  }
}

// ── 3. Bastidores: carta sai + compra 1 do deck (máx 3) ──────
{
  const m = makeState('t3');
  engine.startMatch(m, 'Ana', 'Beto', ['h1', 'h2', 'h3', 'h4', 'a1', 'a2'], ['h5', 'h6', 'a3', 'a4', 'e1', 'e2']);
  const deckBefore = m.p.a.deck.length;
  const handBefore = m.p.a.hand.length;
  const card = m.p.a.hand[0];
  assert(engine.sendToSabotagens(m, 'a', card) === null, 'envio ok');
  assert(m.p.a.discard.includes(card), 'carta foi para os bastidores');
  assert(m.p.a.deck.length === deckBefore - 1, 'comprou 1 do deck');
  assert(m.p.a.hand.length === handBefore, 'mão mantém o tamanho (saiu 1, entrou 1)');
}

// ── 4. Fluxo de fases até o confronto e dado ─────────────────
{
  const m = makeState('t4');
  engine.startMatch(m, 'Ana', 'Beto', ['h1', 'h2', 'a1', 'a2', 'e1', 'e2'], ['h3', 'h4', 'a3', 'a4', 'e3', 'e4']);
  const heroA = m.p.a.hand.find((id) => catalog.getCardType(id) === 'hero') ?? 'h1';
  m.p.a.hand.push(heroA);
  engine.playHero(m, 'a', 0, heroA);
  assert(engine.advancePhase(m, 'a') === null, 'A passa');
  assert(m.phase === 'Prep1B', 'vez do B');
  const heroB = catalog.allAudienceIds().length >= 0 ? 'h3' : 'h3';
  m.p.b.hand.push(heroB);
  engine.playHero(m, 'b', 0, heroB);
  assert(engine.advancePhase(m, 'b') === null, 'B passa');
  assert(m.phase === 'Prep2A', 'Prep2A');
  engine.advancePhase(m, 'a');
  engine.advancePhase(m, 'b');
  assert(m.phase === 'Sabotage', 'fase de sabotagem');
  engine.passSabotage(m, 'a');
  engine.passSabotage(m, 'b');
  assert(engine.advancePhase(m, 'a') === null, 'A fecha sabotagem');
  assert(m.phase === 'PickA', 'PickA');
  engine.pickPerformer(m, 'a', 0);
  engine.advancePickPhase(m);
  assert(m.phase === 'PickB', 'PickB');
  engine.pickPerformer(m, 'b', 0);
  engine.advancePickPhase(m);
  assert(m.phase === 'Chain', 'Chain');
  assert(m.confronto?.a && m.confronto?.b, 'dois performers');

  const d4 = engine.rollD4();
  engine.setDiceResult(m, d4);
  assert(m.confronto!.diceResolved, 'dado resolvido');
  assert(['Fama', 'Carisma', 'Improviso', 'Técnica'].includes(m.confronto!.attrName!), 'atributo sorteado válido');

  const res = engine.resolveConfronto(m);
  assert(res !== null, 'resultado calculado');
  engine.closeConfronto(m);
  assert(m.phase === 'Prep1A', 'novo ciclo começa');
  assert(m.currentCycle === 2, 'ciclo 2');
}

console.log('✅ Motor: todos os testes passaram');

// ── 5. Validação: turno, posse de carta e alternância ────────
{
  const m = makeState('t5');
  engine.startMatch(m, 'Ana', 'Beto', ['h1', 'h2', 'a1', 'a2', 'e1', 'e2'], ['h3', 'h4', 'a3', 'a4', 'e3', 'e4']);

  // fora do turno: B não passa quando é a vez de A
  assert(engine.advancePhase(m, 'b') === 'Não é seu turno', 'B não age no turno de A');

  // posse: herói que não está na mão é recusado
  assert(engine.playHero(m, 'a', 0, 'h99') === 'Carta não encontrada na mão', 'carta fora da mão recusada');

  // alternância A → B → A
  const heroA = m.p.a.hand.find((id) => catalog.getCardType(id) === 'hero')!;
  assert(engine.playHero(m, 'a', 0, heroA) === null, 'A joga');
  assert(engine.advancePhase(m, 'a') === null, 'A passa');
  assert(m.turn === 'b', 'vez do B');
  const heroB = m.p.b.hand.find((id) => catalog.getCardType(id) === 'hero')!;
  assert(engine.playHero(m, 'b', 0, heroB) === null, 'B joga');
  assert(engine.advancePhase(m, 'b') === null, 'B passa');
  assert(m.turn === 'a', 'vez do A de novo');
}

// ── 6. Sabotagem: cada confronto exige nova escolha ──────────
{
  const m = makeState('t6');
  engine.startMatch(m, 'Ana', 'Beto', ['h1', 'h2', 'a1', 'a2', 'e1', 'e2'], ['h3', 'h4', 'a3', 'a4', 'e3', 'e4']);
  m.phase = 'Sabotage';
  m.turn = 'a';
  const sabA = m.p.a.hand.find((id) => catalog.getCardType(id) === 'sabotage')!;
  assert(engine.selectSabotage(m, 'a', sabA) === null, 'A escolhe sabotagem');
  assert(m.p.a.sab === sabA, 'sabotagem marcada');
  assert(m.p.a.discard.includes(sabA), 'saiu da mão para o descarte');
}

console.log('✅ Validações (turno/posse/alternância/sabotagem): ok');

// ── 7. Efeitos da cadeia de sabotagem ────────────────────────
const mkArena = (): any => {
  const m = makeState('fx');
  m.phase = 'Chain';
  m.confronto = {
    a: { pid: 'a', id: 'h1', name: 'A', clss: '', f: 4, c: 4, i: 4, t: 4, aud: [{ id: 'a1', name: 'P1', bonusF: 2, bonusC: 0, bonusI: 0, bonusT: 0, inactive: false }], audF: 2, audC: 0, audI: 0, audT: 0, fxF: 0, fxC: 0, fxI: 0, fxT: 0, fA: 6, cA: 4, iA: 4, tA: 4, sab: null },
    b: { pid: 'b', id: 'h3', name: 'B', clss: '', f: 3, c: 3, i: 3, t: 3, aud: [{ id: 'a2', name: 'P2', bonusF: 0, bonusC: 2, bonusI: 0, bonusT: 0, inactive: false }], audF: 0, audC: 2, audI: 0, audT: 0, fxF: 0, fxC: 0, fxI: 0, fxT: 0, fA: 3, cA: 5, iA: 3, tA: 3, sab: null },
    queue: [], queueIndex: 0,
    rmAudQueue: [], pickAudQueue: [], swapAudQueue: [], copyAudQueue: [], deactivateAudQueue: [],
    swapAudLog: [], pickAudLog: [], copyAudLog: [],
    hasSwapTI: false, hasSwapCI: false,
    d4Value: 0, attrKey: null, attrName: null,
    rerollPending: false, rerollFrom: null, rerollName: null,
    diceResolved: false, wasRerolled: false, tie: false,
  };
  return m;
};

// 7.1 nerf direto
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'e1', name: 'Nerf', desc: '', fx: 'nerfF', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.confronto!.b!.fxF === -3, 'nerfF -3 no alvo');
}

// 7.2 negate anula a sabotagem seguinte do oponente
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'n', name: 'Anular', desc: '', fx: 'negate', target: 'b', from: 'a', negated: false });
  m.confronto!.queue.push({ id: 'e1', name: 'Nerf', desc: '', fx: 'nerfF', target: 'a', from: 'b', negated: false });
  engine.processNextSabotage(m);
  assert(m.confronto!.a!.fxF === 0, 'nerf do oponente anulado');
}

// 7.3 rmAud cria a escolha e remove o público escolhido
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'r', name: 'Remover', desc: '', fx: 'rmAud', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.pendingChoice?.type === 'rmAud', 'escolha rmAud pendente');
  const antes = m.confronto!.b!.aud.length;
  assert(engine.handleRmAudChoice(m, 'b', 0) === 'não é a sua escolha', 'só quem usou escolhe');
  assert(engine.handleRmAudChoice(m, 'a', 99) === 'escolha inválida', 'índice inválido recusado');
  assert(engine.handleRmAudChoice(m, 'a', 0) === null, 'escolha válida');
  assert(m.confronto!.b!.aud.length === antes - 1, 'público removido');
  assert(m.p.b.discard.length === 1, 'foi para o descarte');
}

// 7.4 pickAud inativa o público
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'pk', name: 'Desaparecimento', desc: '', fx: 'pickAud', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.pendingChoice?.type === 'pickAud', 'escolha pickAud pendente');
  assert(engine.handlePickAudChoice(m, 'a', 0) === null, 'escolha pickAud aplicada');
  assert(m.confronto!.b!.aud[0].inactive === true, 'público inativado');
}

// 7.5 swapAud (2 etapas)
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'sw', name: 'Mãos Invisíveis', desc: '', fx: 'swapAud', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.pendingChoice?.type === 'swapAudFrom', 'etapa 1 do swap');
  assert(engine.handleSwapAudChoice(m, 'a', 0, false) === null, 'etapa 1 ok');
  assert(m.pendingChoice?.type === 'swapAudTo', 'etapa 2 do swap');
  assert(engine.handleSwapAudChoice(m, 'a', 0, true) === null, 'etapa 2 ok');
  assert(m.confronto!.swapAudLog.length === 1, 'swap registrado para reverter');
}

// 7.6 copyAud (2 etapas)
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'cp', name: 'Espelhos', desc: '', fx: 'copyAud', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.pendingChoice?.type === 'copyAudFrom', 'etapa 1 do copy');
  assert(engine.handleCopyAudChoice(m, 'a', 0, false) === null, 'etapa 1 ok');
  assert(m.pendingChoice?.type === 'copyAudTo', 'etapa 2 do copy');
  assert(engine.handleCopyAudChoice(m, 'a', 0, true) === null, 'etapa 2 ok');
  assert(m.confronto!.copyAudLog.length === 1, 'copy registrado');
}

// 7.7 deactivateAud
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'da', name: 'Grande Ilusão', desc: '', fx: 'deactivateAud', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.pendingChoice?.type === 'deactivateAud', 'escolha deactivate pendente');
  assert(engine.handleDeactivateAudChoice(m, 'a', 0) === null, 'desativou');
  assert(m.confronto!.b!.aud[0].inactive === true, 'público desativado');
}

// 7.8 reroll
{
  const m = mkArena();
  m.confronto!.queue.push({ id: 'rr', name: 'Rerrolar', desc: '', fx: 'reroll', target: 'b', from: 'a', negated: false });
  engine.processNextSabotage(m);
  assert(m.confronto!.rerollPending === true, 'reroll pendente');
  assert(engine.rerollDice(m) === null, 'rerrolou');
  assert(m.confronto!.d4Value >= 1 && m.confronto!.d4Value <= 4, 'novo d4 válido');
  assert(m.confronto!.wasRerolled === true, 'marcado como rerrolado');
  assert(engine.acceptReroll(m) === null, 'manteve');
  assert(m.confronto!.diceResolved === true, 'dado resolvido');
}

// 7.9 Passiva do Bingo
{
  const m = makeState('bingo');
  m.p.a.stage[0] = { id: 'hb1', name: 'Bingo', cls: 'palhaco', clss: 'Palhaço', f: 2, c: 5, i: 5, t: 3, aud: [], bAudCount: 0, bFBonus: 0, contrato: 2, confrontos: 0 };
  m.p.a.hand.push('a1', 'a2');
  engine.attachAudience(m, 'a', 0, 'a1');
  engine.attachAudience(m, 'a', 0, 'a2');
  assert(m.p.a.stage[0]!.bAudCount === 2, 'contou 2 públicos');
  assert(m.p.a.stage[0]!.bFBonus === 1, 'ganhou +1 Fama (Bingo)');
}

// 7.10 Passiva do Mandrake
{
  const m = mkArena();
  m.confronto!.a!.id = 'mandrake';
  m.confronto!.a!.name = 'Mandrake';
  m.confronto!.a!.tA = 10;
  m.confronto!.b!.tA = 1;
  m.confronto!.b!.aud = [{ id: 'a2', name: 'P2', bonusF: 0, bonusC: 2, bonusI: 0, bonusT: 0, inactive: false }];
  engine.setDiceResult(m, 4);
  const res = engine.resolveConfronto(m);
  assert(res?.winner === 'a', 'Mandrake venceu em Técnica');
  assert(m.confronto!.b!.aud.length === 0, 'roubou o público');
  assert(m.p.a.discard.length === 1, 'público roubado foi para o descarte do A');
}

console.log('✅ Efeitos (rmAud, pickAud, swapAud, copyAud, deactivateAud, negate, reroll, Bingo, Mandrake): ok');
