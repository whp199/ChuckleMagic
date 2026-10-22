// Deck D — who can't gain life right now, read off the board. The sentence
// shapes live in lifeGainShape.js; this module answers the STATE question the
// three life-gain writers ask before they add: the CHANGE_LIFE applier and the
// lifelink hit writer in mutations.js, and the combat ledger in
// services/combatResolve.js (which writes life totals directly). Every writer
// asks here rather than re-reading sentences, so a new printing of the
// prohibition is served everywhere in one place.
//
// A permanent that has lost all abilities (a transform Aura on it) or is
// phased out has no static to enforce; a departed seat's permanents are gone
// with it (CR 800.4a), so nothing here reads eliminated flags.
import { seatsOf, zoneKey } from './seats';
import { computeStatics, staticClauses, hasLostAllAbilities } from './statics';
import { lifeGainProhibitionOf, lifeGainDoublerOf, lifeLossDoublerOf } from './lifeGainShape';
import { labelFor } from './seats';

const appliesTo = (prohibition, controller, side, card = null) =>
  prohibition.audience === 'all' ||
  (prohibition.audience === 'enchanted' && !!card?.attachedToPlayer && card.attachedToPlayer === side) ||
  (prohibition.audience === 'opponents' && controller !== side) ||
  (prohibition.audience === 'you' && controller === side);

/** The permanents forbidding `side` from gaining life: `[{ name, controller }]`, empty when none. */
export const lifeGainBlockers = (state, side) => {
  if (!state || typeof state !== 'object' || !side) return [];
  const out = [];
  // EDHREC cluster 186 — Roiling Vortex's turn-long lock on its controller's opponents.
  for (const lock of state.lifeGainLocksThisTurn || []) if (lock?.seat && lock.seat !== side) out.push({ name: lock.source || 'This turn', controller: lock.seat });
  let statics = null;
  for (const seat of seatsOf(state)) {
    for (const card of state[zoneKey(seat, 'Battlefield')] || []) {
      if (!card || card.phasedOut) continue;
      const clauses = staticClauses(card);
      if (clauses.length === 0) continue;
      const prohibition = clauses.map(lifeGainProhibitionOf).find(Boolean);
      if (!prohibition || !appliesTo(prohibition, seat, side, card)) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, card)) continue;
      out.push({ name: card.name, controller: seat });
    }
  }
  return out;
};

export const cantGainLife = (state, side) => lifeGainBlockers(state, side).length > 0;

/**
 * Deck D — a life gain for `side`, after its own doublers (Phial of Galadriel
 * at 5 or less life; Alhammarret's Archive always). The condition reads the
 * life total as the event would happen. Returns `{ amount, lines }`; the
 * callers — the CHANGE_LIFE applier, the lifelink hit writer and the combat
 * ledger — add the amount and log the lines. The prohibition is asked first
 * by every caller: nothing to double when the gain does not happen.
 */
/**
 * EDHREC — a life LOSS for `side`, after Bloodletter of Aclazotz's doubling
 * (an opponent's loss on Bloodletter's controller's turn). Returns
 * `{ amount, lines }` like replaceLifeGain; asked by the CHANGE_LIFE applier
 * (damage and plain loss) and the combat ledger, AFTER the damage layer has
 * had its say — the damage dealt is unchanged, the life lost is not.
 */
export const replaceLifeLoss = (state, side, amount) => {
  if (!(amount > 0) || !state || typeof state !== 'object' || !side) return { amount, lines: [] };
  let result = amount;
  const lines = [];
  let statics = null;
  for (const seat of seatsOf(state)) {
    for (const card of state[zoneKey(seat, 'Battlefield')] || []) {
      if (!card || card.phasedOut) continue;
      // Read off the printed lines (the replacement is not a static clause the
      // grant scan keeps), as hasReplacementEffect reads it.
      const doubler = String(card.rulesText || '').split('\n').map(lifeLossDoublerOf).find(Boolean);
      if (!doubler) continue;
      if (doubler.audience === 'opponents' && seat === side) continue;
      if (doubler.duringOwnTurn && state.activePlayer !== seat) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, card)) continue;
      const before = result;
      result *= 2;
      lines.push(`[Replacement] "${card.name}": ${labelFor(side)} loses ${result} life instead of ${before}.`);
    }
  }
  return { amount: result, lines };
};

/**
 * EDHREC cluster 527 — Angel's Grace: "Until end of turn, damage that would
 * reduce your life total to less than 1 reduces it to 1 instead." The life
 * a DAMAGE event takes from `side` (after Bloodletter's doubling, the order
 * that favours the affected player, CR 616.1): at most down to 1, and none
 * from a total already below 1 (damage never raises it). The damage dealt is
 * unchanged — lifelink, damage triggers and the trackers read the hit. Asked
 * by the CHANGE_LIFE applier (isDamage) and the combat ledger.
 */
export const floorDamageLoss = (state, side, amount) => {
  const floor = (state?.lifeFloorsThisTurn || []).find(r => r?.seat === side);
  const life = Number(state?.[zoneKey(side, 'Life')]);
  if (!floor || !(amount > 0) || !Number.isFinite(life) || life - amount >= 1) return { amount, lines: [] };
  const kept = Math.max(0, life - 1);
  return { amount: kept, lines: [`[Replacement] "${floor.source || 'Damage floor'}": damage reduces ${labelFor(side)}'s life total to ${Math.min(life, 1)} instead of ${life - amount}.`] };
};

export const replaceLifeGain = (state, side, amount) => {
  if (!(amount > 0) || !state || typeof state !== 'object' || !side) return { amount, lines: [] };
  const life = state[zoneKey(side, 'Life')] ?? 0;
  let result = amount;
  const lines = [];
  let statics = null;
  const found = [];
  for (const card of state[zoneKey(side, 'Battlefield')] || []) {
    if (!card || card.phasedOut) continue;
    const doubler = staticClauses(card).map(lifeGainDoublerOf).find(Boolean);
    if (!doubler) continue;
    if (statics === null) statics = computeStatics(state);
    if (hasLostAllAbilities(statics, card)) continue;
    if (doubler.maxLife != null && life > doubler.maxLife) continue;
    found.push({ card, doubler });
  }
  // EDHREC cluster 160 — CR 616.1: the gaining player orders them; the
  // additive "plus 1" before the doublers is the larger gain.
  [...found.filter(f => f.doubler.plus), ...found.filter(f => !f.doubler.plus)].forEach(({ card, doubler }) => {
    const before = result;
    result = doubler.plus ? result + doubler.plus : result * 2;
    lines.push(`[Replacement] "${card.name}": ${labelFor(side)} gains ${result} life instead of ${before}.`);
  });
  return { amount: result, lines };
};
