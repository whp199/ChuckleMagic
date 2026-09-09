import { zoneKey, seatIsHuman, isEliminated } from './seats';
import { effectiveStats, computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';
import { reboundsOnResolution } from './rebound';

const poolFor = (state, side) => {
  if (isEliminated(state, side)) return [];
  const statics = computeStatics(state);
  return (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
};
const finish = (state, item, ids, ctx) => {
  const pool = poolFor(state, item.targetCardId);
  const creature = ids.length === 1 ? pool.find(c => c.instanceId === ids[0]) : null;
  if (pool.length && !creature) return resolveSacrificeGain(state, item, ctx);
  const toughness = creature ? Math.max(0, effectiveStats(state, creature).toughness) : 0;
  const muts = creature ? [{ type: 'MOVE_CARD', cardId: creature.instanceId, to: 'graveyard', sacrifice:true },
    { type: 'CHANGE_LIFE', target: item.controller, amount: toughness }] : [];
  return applyMutations({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) },
    muts, item.controller, { ...ctx, resolvingCard: item.card,
      rebound: reboundsOnResolution(item), exileOnResolve: item.exileOnResolve });
};

registerResumer('sacrificeGainToughness', (request, ctx) => ({
  decide: () => [],
  settle: (state, answers) => finish(state, request.payload.item, answers.flatMap(a => a.answer || []), ctx)
}));

export const resolveSacrificeGain = (state, item, ctx = {}) => {
  const pool = poolFor(state, item.targetCardId);
  if (!pool.length) return finish(state, item, [], ctx);
  if (!seatIsHuman(state, item.targetCardId)) {
    const weakest = [...pool].sort((a, b) => effectiveStats(state, a).power - effectiveStats(state, b).power)[0];
    return finish(state, item, [weakest.instanceId], ctx);
  }
  return { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    pendingKeepSacrifice: { type: 'keepSacrifice', sourceCardName: item.card.name,
      filter: 'creature', sacrifice: 1, keep: null, controller: item.controller,
      side: item.targetCardId, audience: item.targetCardId, remainingSeats: [], answers: [],
      resumeKey: 'sacrificeGainToughness', payload: { item } }
  };
};
