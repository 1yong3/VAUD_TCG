// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Efeitos registrados
//
// Para adicionar uma animação:
//   1. Crie o componente em src/animations/effects/MinhaAnimacao.js
//   2. Importe aqui e chame registerAnimation({...})
//   3. Publique o evento com emitAnimation(ANIM_EVENTS.X, payload)
//
// Os efeitos abaixo são exemplos mínimos e podem ser trocados/removidos.
// ─────────────────────────────────────────────────────────────────────────────

import { registerAnimation } from '../registry';
import { ANIM_EVENTS, ANIM_LAYERS, PHASE_LABELS } from '../events';
import FloatingText from './FloatingText';
import ScreenFlash from './ScreenFlash';

// Fase mudou → etiqueta pequena no topo.
registerAnimation({
  id: 'phase-label',
  event: ANIM_EVENTS.PHASE_CHANGE,
  layer: ANIM_LAYERS.BANNER,
  duration: 1500,
  Component: FloatingText,
  mapPayload: ({ phase, label } = {}) => ({
    text: `FASE · ${label || PHASE_LABELS[phase] || phase || ''}`,
    color: '#ffd166',
    fontSize: 13,
    top: '12%',
  }),
});

// Resultado do dado → número grande flutuando.
registerAnimation({
  id: 'dice-result',
  event: ANIM_EVENTS.DICE_RESULT,
  layer: ANIM_LAYERS.OVER_BOARD,
  duration: 1300,
  Component: FloatingText,
  mapPayload: ({ value, winner } = {}) => ({
    text: value ? `🎲 ${value}` : '🎲',
    color: winner ? '#7CFC9B' : '#ffe9a8',
    fontSize: 26,
    top: '34%',
  }),
});

// Confronto abriu → clarão suave.
registerAnimation({
  id: 'confronto-flash',
  event: ANIM_EVENTS.CONFRONTO_OPENED,
  layer: ANIM_LAYERS.BACKDROP,
  duration: 420,
  Component: ScreenFlash,
  mapPayload: () => ({ color: '#ffd98a', intensity: 0.22 }),
});

export { FloatingText, ScreenFlash };
