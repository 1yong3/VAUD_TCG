// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Registro central
//
// Cada efeito se registra uma vez, informando:
//   id        → identificador único dentro do evento
//   event     → ANIM_EVENTS.* que dispara o efeito
//   Component → componente que desenha a animação
//   layer     → ANIM_LAYERS.* (opcional; padrão OVER_BOARD)
//   duration  → duração em ms (opcional; padrão 1600)
//   mapPayload→ (opcional) transforma o payload do evento em props do efeito
//
// O componente recebe SEMPRE: { payload, duration, onDone }.
// Ele deve chamar onDone quando terminar (useAnimationDone ajuda nisso).
// ─────────────────────────────────────────────────────────────────────────────

import { ANIM_LAYERS } from './events';

export const DEFAULT_ANIMATION_DURATION = 1600;

const registry = new Map();

/**
 * Registra (ou substitui) uma animação para um evento.
 * @returns {boolean} true se registrou.
 */
export const registerAnimation = (definition) => {
  if (!definition || !definition.id || !definition.event || !definition.Component) {
    console.warn('[animations] registro inválido: precisa de id, event e Component');
    return false;
  }

  const def = {
    layer: ANIM_LAYERS.OVER_BOARD,
    duration: DEFAULT_ANIMATION_DURATION,
    ...definition,
  };

  const list = registry.get(def.event) || [];
  const existingIndex = list.findIndex((item) => item.id === def.id);
  if (existingIndex >= 0) {
    const next = [...list];
    next[existingIndex] = def;
    registry.set(def.event, next);
  } else {
    registry.set(def.event, [...list, def]);
  }
  return true;
};

/** Remove uma animação registrada. */
export const unregisterAnimation = (event, id) => {
  const list = registry.get(event);
  if (!list) return false;
  const next = list.filter((item) => item.id !== id);
  if (next.length === list.length) return false;
  if (next.length === 0) registry.delete(event);
  else registry.set(event, next);
  return true;
};

/** Lista de animações registradas para um evento. */
export const getAnimationsFor = (event) => registry.get(event) || [];

/** Snapshot de tudo que está registrado (útil para debug). */
export const listAnimations = () => {
  const all = [];
  registry.forEach((list, event) => {
    list.forEach((def) => all.push({ event, ...def }));
  });
  return all;
};

/** Limpa o registro (usado em testes/hot reload). */
export const clearRegistry = () => registry.clear();
