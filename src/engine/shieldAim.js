// EDHREC cluster 536 — where an engine seat puts protection (a prevention
// shield, a regeneration) it may put on something of its own: on its creature
// that is about to die — of the combat damage as it is declared (the creatures
// blocking it, the attacker it blocks), of an opponent's damage aimed at it on
// the stack, or (for a regeneration) of an opponent's "destroy" aimed at it —
// the most valuable such creature first. With none in danger, a shield that
// may go on a player goes on the seat's own face; otherwise on its most
// valuable creature. A policy over public information only.
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { liveSeats, zoneKey } from './seats';
import { compiledSpellEffects } from './abilities';

const atomsOf = item => item.card?.isAbility || item.card?.isTrigger ? item.card.ability?.effects || [] : compiledSpellEffects(item.card).flatMap(a => a.effects || []);
const aimedAt = (state, seat, card) => (state.stack || []).filter(i => i.controller !== seat && !i.countered && i.targetCardId === card.instanceId);

/** What is about to kill `card` (a creature `seat` controls): 'damage', 'destroy', or null. */
export const doomOf = (state, seat, card, statics = computeStatics(state)) => {
  if (!/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return null;
  const field = liveSeats(state).flatMap(s => state[zoneKey(s, 'Battlefield')] || []);
  const power = c => Math.max(0, Number(effectiveStats(state, c).power) || 0);
  const combat = card.attacking ? field.filter(c => c.blocking === card.instanceId).reduce((n, c) => n + power(c), 0)
    : card.blocking ? field.filter(c => c.instanceId === card.blocking).reduce((n, c) => n + power(c), 0) : 0;
  const burn = aimedAt(state, seat, card).flatMap(atomsOf).filter(e => e.kind === 'damage' && Number.isFinite(Number(e.amount))).reduce((n, e) => n + Number(e.amount), 0);
  if (combat + burn > 0 && combat + burn >= effectiveStats(state, card).toughness - (Number(card.damageMarked) || 0)) return 'damage';
  return aimedAt(state, seat, card).flatMap(atomsOf).some(e => e.kind === 'destroy') ? 'destroy' : null;
};

const worth = (state, card) => (Number(card.cmc) || 0) + Math.max(0, Number(effectiveStats(state, card).power) || 0);

/**
 * The candidate an engine seat protects: `candidates` are its legal targets
 * (zone-target candidates: permanents carrying `owner`, players `isPlayerTarget`),
 * `regenerating` counts a "destroy" aimed at a creature as danger too.
 */
export const protectionAim = (state, seat, candidates, { regenerating = false } = {}) => {
  const statics = computeStatics(state);
  const mine = candidates.filter(c => !c.isPlayerTarget && c.owner === seat).sort((a, b) => worth(state, b) - worth(state, a));
  const doomed = mine.find(c => { const doom = doomOf(state, seat, c, statics); return doom === 'damage' || (regenerating && doom === 'destroy'); });
  return doomed || candidates.find(c => c.isPlayerTarget && c.instanceId === seat) || mine.find(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics))) || null;
};
