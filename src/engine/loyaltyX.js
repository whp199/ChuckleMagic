// EDHREC cluster 229 — X loyalty abilities (CR 606.4, 107.3k): "−X: Chandra
// deals X damage to target creature or planeswalker." (Chandra, Awakened
// Inferno), Ugin, the Spirit Dragon's "−X: Exile each permanent with mana
// value X or less that's one or more colors.", Jace, the Perfected Mind's
// "−X: Target player mills three times X cards."
//
// The compiler (abilities.js) reads "−X:" as a loyalty ability whose cost
// atom is `{ kind: 'loyalty', x: -1 }` and binds the effect's bare X to the
// activation's X (`activationX`). The activator chooses X as it activates —
// the human in the loyalty prompt, a model seat with `xValue`, the practice
// seat by `aiLoyaltyX` below — up to the walker's loyalty; the cost removes
// that much loyalty (abilityCosts.js reads `choices.loyaltyX`) and the X
// rides the stack item as `xValue`. A leaf over seats and statics.

import { zoneKey, opponentsOf, findPermanent } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { normalizeCounters } from '../services/rules';
import { cardColors } from './colors';

/** The ability's X loyalty cost atom, or null. */
export const loyaltyXAtom = (ability) => (ability?.costs || []).find(c => c?.kind === 'loyalty' && c.x) || null;

/** The loyalty an X loyalty cost changes by, for this X (negative for "−X"). */
export const loyaltyDelta = (atom, choices = {}) => (atom?.x ? atom.x * Math.max(0, Number(choices?.loyaltyX) || 0) : atom?.amount ?? 0);

/** Bind an X loyalty ability's bare X (and a spell/cost X the parser guessed) to the activation's X. */
export const bindLoyaltyX = (effects) => effects.map(e => {
  const rebound = (e.amount === 'X' || e.mvMax === 'X') && (!e.xFrom || ['spellX', 'costX'].includes(e.xFrom.kind))
    ? { ...e, xFrom: { kind: 'activationX' } } : e;
  return rebound.kind === 'conditional'
    ? { ...rebound, then: bindLoyaltyX(rebound.then || []), ...(rebound.otherwise ? { otherwise: bindLoyaltyX(rebound.otherwise) } : {}) }
    : rebound;
});

const loyaltyOf = card => normalizeCounters(card).loyalty || 0;
const isType = (card, statics, type) => new RegExp(`\\b${type}\\b`, 'i').test(effectiveTypeLine(card, statics));
const worth = card => 1 + (Number(card.cmc) || 0);

/**
 * The practice seat's X (and, for a single damage target, the target) for an
 * X loyalty ability, or null to hold it: lethal damage on the best opposing
 * creature or planeswalker it can kill; the sweep (Chandra, Flamecaller's
 * damage, Ugin's exile) whose X takes the most from the opponents over its
 * own; otherwise one less than the walker's loyalty, so it survives.
 */
export const aiLoyaltyX = (state, walker, ability, aim = {}) => {
  const loyalty = loyaltyOf(walker);
  if (!loyaltyXAtom(ability) || loyalty <= 0) return null;
  const statics = computeStatics(state);
  const seat = findPermanent(state, walker.instanceId)?.seat || 'ai';
  const effects = ability.effects || [];
  const opponents = opponentsOf(state, seat);
  const theirs = opponents.flatMap(s => state[zoneKey(s, 'Battlefield')] || []).filter(c => !c.phasedOut);
  const mine = (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && c.instanceId !== walker.instanceId);
  const lethal = c => isType(c, statics, 'creature') ? Math.max(1, effectiveStats(state, c).toughness - (c.damageMarked || 0))
    : isType(c, statics, 'planeswalker') ? Math.max(1, loyaltyOf(c)) : Infinity;
  const damage = effects.find(e => e.kind === 'damage' && e.xFrom?.kind === 'activationX');
  if (damage && /\btarget\b/i.test(damage.target || '')) {
    const aimed = aim.targetCardId ? theirs.find(c => c.instanceId === aim.targetCardId) : null;
    const pick = aimed && lethal(aimed) <= loyalty ? aimed
      : theirs.filter(c => lethal(c) <= loyalty && (isType(c, statics, 'creature') || isType(c, statics, 'planeswalker')))
        .filter(c => !aim.legal || aim.legal(c)).sort((a, b) => worth(b) - worth(a))[0];
    return pick ? { xValue: lethal(pick), targetCardId: pick.instanceId } : null;
  }
  const sweep = effects.find(e => (e.kind === 'massDamage' || e.kind === 'wipe') && e.xFrom?.kind === 'activationX');
  if (sweep) {
    let best = null;
    for (let x = 1; x <= loyalty; x++) {
      const hit = c => sweep.kind === 'massDamage'
        ? isType(c, statics, 'creature') && lethal(c) <= x
        : !isType(c, statics, 'land') && (Number(c.cmc) || 0) <= x && (sweep.colored ? cardColors(c, statics).size > 0 : true);
      const score = theirs.filter(hit).reduce((n, c) => n + worth(c), 0) - mine.filter(hit).reduce((n, c) => n + worth(c), 0) - (x >= loyalty ? 3 : 0);
      if (score > 0 && (!best || score > best.score)) best = { xValue: x, score };
    }
    return best ? { xValue: best.xValue } : null;
  }
  return loyalty > 1 ? { xValue: loyalty - 1 } : null;
};
