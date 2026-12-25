// EDHREC cluster 140 — which permanent a seat the engine plays gives up when
// the effect reads what it gave. Null keeps the old answer: the least
// valuable permanent.
//
// - A spell or a resolving gate sized by the creature's power or toughness
//   (Momentous Fall, Life's Legacy, the Disciples) takes the smallest
//   creature big enough to be worth giving up (WORTH, 3 or more) — not the
//   biggest, which is usually the seat's best threat — and a DRAW sized by
//   it never more than the library holds, or the seat decks itself. With
//   none that big, the least valuable.
// - Nasty End's third card weighs a legendary creature at two power less, so
//   a small legend goes before a token and a 7/7 legend does not.
// - A search for mana value plus one (Birthing Pod, Neoform, Oswald) gives up
//   a creature whose value plus one is still in the library — the biggest
//   such upgrade — and, with none, the least valuable as before.
//
// The commander goes last in every order. An ACTIVATED ability the seat
// fires on its own (Greater Good, Altar of Dementia, Ghoulcaller Gisa) keeps
// the least valuable pick for a sized payoff: nothing there weighs the
// creature it gives up (`activated`).
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { spellManaValue } from './delayedMana';
import { creatureTypeNames } from './creatureTypeEffects';
import { zoneKey } from './seats';

export const WORTH = 3;
const PAID_STAT = /^costPaid\.sacrificed(Power|Toughness)$/;
const COST_STAT = /^sacrificed(Power|Toughness)$/;
const paidStatOf = e => (e?.xFrom?.kind || '').match(PAID_STAT)?.[1] || String(e?.amountFromCost || '').match(COST_STAT)?.[1] || null;
const flat = effects => (effects || []).flatMap(e => [e, ...(Array.isArray(e?.then) ? e.then : [])]);
const mv = c => spellManaValue({ ...c, xValue: 0 });
const statOf = (state, c, stat) => Math.max(0, Number(effectiveStats(state, c)[stat]) || 0);

/**
 * The stat a payoff reads of the creature it gave up: 'power' (Fling, Life's
 * Legacy, Momentous Fall's cards), 'toughness' when only toughness is read
 * (Worthy Cause's life), or null when neither is.
 */
export const sizedStat = (effects) => {
  const stats = paidStats(effects);
  return stats.includes('power') ? 'power' : stats[0] || null;
};

/** Every stat a payoff reads of it ('power', 'toughness'), in printed order. */
export const paidStats = (effects) => [...new Set(flat(effects).map(paidStatOf).filter(Boolean).map(s => s.toLowerCase()))];

/** A draw sized by the sacrificed creature that the library cannot pay. */
export const drawsPastLibrary = (effects, state, seat, candidate) => {
  const library = (state?.[zoneKey(seat, 'Library')] || []).length;
  return flat(effects).some(e => e?.kind === 'draw' && PAID_STAT.test(e?.xFrom?.kind || '') &&
    statOf(state, candidate, paidStatOf(e).toLowerCase()) > library);
};

export const sacrificePreference = (effects, state, seat, { activated = false } = {}) => {
  const all = flat(effects);
  const power = c => statOf(state, c, 'power');
  const commanderLast = (a, b) => Number(!!a.isCommander) - Number(!!b.isCommander);
  const search = all.find(e => e?.kind === 'search' && e.filter?.mvExact === 'X' && Number.isFinite(e.filter.mvFromSacrifice));
  if (search) {
    const types = (search.filter.types || []).map(t => String(t).toLowerCase());
    const library = state?.[zoneKey(seat, 'Library')] || [];
    const hits = c => library.some(x => types.every(t => String(x.typeLine || '').toLowerCase().includes(t)) &&
      mv(x) === mv(c) + search.filter.mvFromSacrifice &&
      (!search.filter.sharesTypeWithSacrificed || creatureTypeNames(x).some(t => creatureTypeNames(c).includes(t))));
    return (a, b) => commanderLast(a, b) || Number(!hits(a)) - Number(!hits(b)) ||
      (hits(a) ? mv(b) - mv(a) : power(a) - power(b));
  }
  if (activated) return null;
  const stat = sizedStat(all);
  if (stat) {
    const size = c => statOf(state, c, stat);
    // 0 — worth giving up and the library pays it; 1 — too small to be
    // worth it; 2 — a draw the library cannot pay.
    const rank = c => drawsPastLibrary(all, state, seat, c) ? 2 : size(c) >= WORTH ? 0 : 1;
    return (a, b) => commanderLast(a, b) || rank(a) - rank(b) || size(a) - size(b);
  }
  if (all.some(e => Number.isFinite(e?.legendaryInstead))) {
    const statics = computeStatics(state);
    const weight = c => power(c) - (/\blegendary\b/i.test(effectiveTypeLine(c, statics)) ? 2 : 0);
    return (a, b) => commanderLast(a, b) || weight(a) - weight(b);
  }
  return null;
};

/** The size a sized payoff reads of `candidate` (0 when it reads none). */
export const sacrificedSize = (effects, state, candidate) => {
  const stat = sizedStat(effects);
  return stat ? statOf(state, candidate, stat) : 0;
};
