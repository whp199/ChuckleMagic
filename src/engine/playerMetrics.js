import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { liveSeats, isEliminated, seatsOf, zoneKey } from './seats';

// CR 800.4h: effects asking about a specific departed player use information
// from immediately before departure. Keep counts, not hidden card identities.
export const currentPlayerMetrics = (state, controller) => {
  const statics = computeStatics(state);
  return { controller,
    hand: (state[zoneKey(controller, 'Hand')] || []).length,
    lands: (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics))).length,
    life: Number(state[zoneKey(controller, 'Life')]) || 0 };
};

export const playerHasMost = (state, side, metric) => {
  if (!state || !seatsOf(state).includes(side) || !['hand', 'lands', 'life'].includes(metric)) return false;
  const metrics = isEliminated(state, side)
    ? state.departedPlayerMetrics?.find(record => record.controller === side) : currentPlayerMetrics(state, side);
  if (!metrics || !Number.isFinite(metrics[metric])) return false;
  return liveSeats(state).filter(seat => seat !== side).every(seat => metrics[metric] > currentPlayerMetrics(state, seat)[metric]);
};
