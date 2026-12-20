import { SABOTAGE_EFFECTS } from '../data/sabotages';

export const getSabotageEffect = (cardId) => SABOTAGE_EFFECTS[cardId] || null;

export const applyEffectToPerformer = (myPerf, oppPerf, cardId, pid, state) => {
  const effect = SABOTAGE_EFFECTS[cardId];
  if (!effect) return;

  switch (effect.type) {
    case 'STAT_MODIFIER': {
      const target = effect.stats.f > 0 || effect.stats.c > 0 || effect.stats.i > 0 || effect.stats.t > 0 ? myPerf : oppPerf;
      if (!target) return;
      const s = effect.stats;
      target._fxF = (target._fxF || 0) + (s.f || 0);
      target._fxC = (target._fxC || 0) + (s.c || 0);
      target._fxI = (target._fxI || 0) + (s.i || 0);
      target._fxT = (target._fxT || 0) + (s.t || 0);
      target._fA = (target.f || 4) + (target._audF || 0) + target._fxF;
      target._cA = (target.c || 4) + (target._audC || 0) + target._fxC;
      target._iA = (target.i || 4) + (target._audI || 0) + target._fxI;
      target._tA = (target.t || 4) + (target._audT || 0) + target._fxT;
      break;
    }
    case 'BOO': {
      const targetP = pid === 'a' ? state?.opp : state?.me;
      if (targetP) targetP.boo = (targetP.boo || 0) + 1;
      break;
    }
    case 'APPLAUSE': {
      const targetP = pid === 'a' ? state?.me : state?.opp;
      if (targetP) targetP.app = (targetP.app || 0) + 1;
      break;
    }
    case 'EXTRA_DRAW': {
      const targetP = pid === 'a' ? state?.me : state?.opp;
      if (targetP) targetP._extraDraw = true;
      break;
    }
    case 'DRAW_AUD': {
      const targetP = pid === 'a' ? state?.me : state?.opp;
      if (targetP && targetP.hand && state?.cardMap) {
        const available = Object.values(state.cardMap).filter(c => c._type === 'Public' && !targetP.hand.includes(c.id));
        if (available.length > 0) {
          const drawn = available[Math.floor(Math.random() * available.length)];
          targetP.hand.push(drawn.id);
        }
      }
      break;
    }
    case 'WIN_APP':
      break;
    case 'NEGATE':
      break;
    case 'REROLL':
      if (myPerf) { myPerf._rerollPending = true; myPerf._rerollFrom = pid; }
      break;
    case 'SWAP_TI':
      if (myPerf) { const tmp = myPerf._iA; myPerf._iA = myPerf._tA; myPerf._tA = tmp; }
      break;
     case 'RM_AUD':
     case 'PICK_AUD':
       break;
      case 'SWAP_AUD': {
        if (myPerf) { myPerf._swapAudRequested = true; myPerf._swapAudFrom = pid; }
        break;
      }
  }
};

export const clearConfrontoEffects = (performer) => {
  if (!performer) return;
  performer._fxF = 0;
  performer._fxC = 0;
  performer._fxI = 0;
  performer._fxT = 0;
   performer._rerollPending = false;
    performer._rerollFrom = null;
    performer._swapAudRequested = false;
    performer._swapAudFrom = null;
    performer._deactivateAudRequested = false;
    performer._deactivateAudFrom = null;
   performer._fA = (performer.f || 4) + (performer._audF || 0);
  performer._cA = (performer.c || 4) + (performer._audC || 0);
  performer._iA = (performer.i || 4) + (performer._audI || 0);
  performer._tA = (performer.t || 4) + (performer._audT || 0);
};

export const isStatModifier = (cardId) => {
  const effect = SABOTAGE_EFFECTS[cardId];
  return effect?.type === 'STAT_MODIFIER';
};

export const getStatDelta = (cardId) => {
  const effect = SABOTAGE_EFFECTS[cardId];
  return effect?.stats || null;
};

export default SABOTAGE_EFFECTS;
