// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Barramento de eventos
//
// A camada de animação é 100% passiva: ela escuta eventos e desenha por cima.
// Nunca altera o estado do jogo, nunca bloqueia toques e nunca chama dispatch.
// ─────────────────────────────────────────────────────────────────────────────

const listeners = new Set();
let sequence = 0;

/**
 * Publica um evento de animação.
 * @param {string} event  Nome do evento (use ANIM_EVENTS).
 * @param {object} payload Dados livres para a animação (layer, herói, valor...).
 * @returns {{ id:number, event:string, payload:object } | null}
 */
export const emitAnimation = (event, payload = {}) => {
  if (!event) return null;
  const detail = { id: ++sequence, event, payload };
  listeners.forEach((listener) => {
    try {
      listener(detail);
    } catch (e) {
      // Uma animação com erro nunca pode derrubar o jogo.
      console.warn('[animations] listener error:', e);
    }
  });
  return detail;
};

export const animationBus = {
  /** @returns {() => void} unsubscribe */
  on(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  off(listener) {
    listeners.delete(listener);
  },
  emit: emitAnimation,
  clear() {
    listeners.clear();
  },
  get listenerCount() {
    return listeners.size;
  },
};

export default animationBus;
