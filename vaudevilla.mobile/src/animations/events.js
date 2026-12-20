// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Catálogo de eventos e camadas
//
// Este arquivo é o "vocabulário" do território de animações. O jogo publica
// eventos; a camada de animação escuta e desenha. Nada aqui altera regras.
// ─────────────────────────────────────────────────────────────────────────────

export const ANIM_EVENTS = {
  /** Troca de fase (Preparação, Sabotagem, Pick, Confronto, Fim). */
  PHASE_CHANGE: 'phase:change',
  /** Confronto aberto (performers A x B já definidos). */
  CONFRONTO_OPENED: 'confronto:opened',
  /** Banner das sabotagens terminou e os efeitos foram aplicados. */
  SABOTAGE_APPLIED: 'sabotage:applied',
  /** Dado começou a rolar. */
  DICE_ROLLED: 'dice:rolled',
  /** Resultado do dado disponível (valor e vencedor). */
  DICE_RESULT: 'dice:result',
  /** Carta comprada / entrou na mão. */
  CARD_DRAWN: 'card:drawn',
  /** Herói destruído / removido do palco. */
  CARD_DESTROYED: 'card:destroyed',
  /** Público anexado a um herói. */
  AUDIENCE_ATTACHED: 'audience:attached',
  /** Evento livre para efeitos próprios. */
  CUSTOM: 'custom',
};

/** Camadas (zIndex) para empilhar efeitos sem cobrir modais nativos. */
export const ANIM_LAYERS = {
  BACKDROP: 10,
  BOARD: 40,
  OVER_BOARD: 80,
  BANNER: 160,
  TOP: 240,
};

/** Nomes legíveis das fases, usados pelos efeitos de exemplo. */
export const PHASE_LABELS = {
  Prep1A: 'Preparação 1',
  Prep1B: 'Preparação 1',
  Prep2A: 'Preparação 2',
  Prep2B: 'Preparação 2',
  Sabotage: 'Sabotagem',
  PickA: 'Pick',
  PickB: 'Pick',
  Chain: 'Corrente',
  Confronto: 'Confronto',
  GameOver: 'Fim de jogo',
};

export default ANIM_EVENTS;
