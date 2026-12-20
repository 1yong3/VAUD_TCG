// ─────────────────────────────────────────────────────────────────────────────
// ANIMAÇÕES · Ponto de entrada do território
//
// Uso no jogo:
//   import { AnimationLayer, emitAnimation, ANIM_EVENTS } from '../animations';
//
//   <AnimationLayer enabled={isLocalFlow} />
//   emitAnimation(ANIM_EVENTS.DICE_RESULT, { value: 4, winner: 'a' });
// ─────────────────────────────────────────────────────────────────────────────

export { default as animationBus, emitAnimation } from './animationBus';
export { ANIM_EVENTS, ANIM_LAYERS, PHASE_LABELS } from './events';
export {
  registerAnimation,
  unregisterAnimation,
  getAnimationsFor,
  listAnimations,
  clearRegistry,
  DEFAULT_ANIMATION_DURATION,
} from './registry';
export { default as AnimationLayer } from './AnimationLayer';
export { useAnimationDone } from './useAnimationDone';

// Sequência cinematográfica de combate (controlada pelo StageScreen).
export { default as CombatArena } from './combat/CombatArena';
export { default as CombatPanel } from './combat/CombatPanel';
export { default as ConfettiBurst } from './combat/ConfettiBurst';
