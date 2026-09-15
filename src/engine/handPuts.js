// EDHREC cluster 59 — hand-to-battlefield puts (Sneak Attack, Elvish Piper,
// Quicksilver Amulet, Through the Breach).
//
// "You may put a creature card from your hand onto the battlefield." Which
// card is the controller's decision (CR 603.3c "may"): the human is asked
// through the hand pick, the practice seat answers by the policy below. The
// riders Sneak Attack prints — "That creature gains haste. Sacrifice the
// creature at the beginning of the next end step." — ride the put onto the
// ENTRY path (mutations.js enterBattlefield's `putRiders` override), which
// stamps `putHaste` (read by hasKeyword, the dash stamp's twin) and a
// delayed-departure record keyed by `putId`, so the departure names THIS
// object and a creature that left and came back is not the one it means
// (CR 400.7). Elvish Piper's put carries neither rider.
import { getStats } from '../services/rules';
import { zoneKey } from './seats';

/** The hand cards a put shape may choose from: any of the printed types. */
export const putCandidates = (state, controller, shape) => {
  const types = (shape?.types || []).map(t => String(t).toLowerCase());
  return (state[zoneKey(controller, 'Hand')] || [])
    .filter(c => types.some(t => (c.typeLine || '').toLowerCase().includes(t)));
};

/** The riders a put shape stamps on the entering card, or null when it prints none. */
export const putRidersOf = (shape, sourceName) => (shape?.haste || shape?.departure)
  ? { ...(shape.haste ? { haste: true } : {}), ...(shape.departure ? { departure: shape.departure } : {}), sourceName }
  : null;

/**
 * The practice seat's pick: the costliest card, then the hardest hitter — a
 * put cheats mana, so the card that costs most is the one worth cheating.
 */
export const aiPutPick = (cards) => [...(cards || [])].sort((a, b) =>
  ((b.cmc || 0) - (a.cmc || 0)) || (getStats(b).power - getStats(a).power))[0] || null;
