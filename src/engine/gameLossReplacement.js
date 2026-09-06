import { computeStatics, hasLostAllAbilities } from './statics';
import { zoneKey, labelFor, isEliminated } from './seats';
import { applyMutations } from './mutations';

import { hasGameLossReplacement } from './replacements';

/** Replace one loss event, before departure or the final standings are written. */
export const replaceGameLoss = (state, seat, ctx = {}) => {
  if (!state || state.gameOver || isEliminated(state, seat)) return state;
  const statics = computeStatics(state);
  const source = (state[zoneKey(seat, 'Battlefield')] || []).find(card =>
    !card.phasedOut && !hasLostAllAbilities(statics, card) && hasGameLossReplacement(card));
  if (!source) return state;
  // The failed draw is a past event. Commander damage remains and can cause
  // another loss at the next check. Exile and life adjustment form a single
  // replacement; no nested mutation may run an SBA between those instructions.
  return applyMutations({ ...state, [zoneKey(seat, 'DeckedOut')]: false,
    logHistory: [...(state.logHistory || []),
      `[Replacement] "${source.name}" replaces ${labelFor(seat)} losing the game.`]
  }, [
    { type: 'MOVE_CARD', cardId: source.instanceId, to: 'exile' },
    { type: 'CHANGE_LIFE', target: seat, amount: 1 - (state[zoneKey(seat, 'Life')] || 0) }
  ], seat, { ...ctx, resolvingCard: null, deferStateBasedActions: true });
};
