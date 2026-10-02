// EDHREC cluster 246 — prowl (CR 702.76) and freerunning (CR 702.173):
//   "Prowl {5}{U} (You may cast this for its prowl cost if you dealt combat
//    damage to a player this turn with a Rogue.)" — the spell's own creature
//    types (Enigma Thief: a Sphinx or Rogue);
//   "Freerunning {2}{R} (You may cast this spell for its freerunning cost if
//    you dealt combat damage to a player this turn with an Assassin or
//    commander.)"
// Alternative costs, the dash shape, offered while their condition holds. The
// turn's combat-damage ledger (`combatPlayerDamageThisTurn`, combatDamage.js)
// records with each hit the controller of the source and its creature types
// as it dealt the damage, and whether it was a commander. A cast that took
// the cost is stamped `prowled` / `freerun`, the stamp its "if … cost was
// paid" riders read and the permanent it becomes keeps for its entry.
// Escape Detection's non-mana freerunning (returning a blue creature) is read
// as a way to cast and not offered: paying the printed cost stays legal.

import { creatureTypeNames, CREATURE_TYPES } from './creatureTypeEffects';

const PROWL_LINE = /^prowl\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const FREERUN_LINE = /^freerunning\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const FREERUN_ANY = /^freerunning\s*[—–-]/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const costFrom = (card, re) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = re.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};

/** Is this printed line a prowl / freerunning line (the compiler, the coverage report)? */
export const isProwlLine = line => PROWL_LINE.test(stripReminder(line));
export const isFreerunningLine = line => FREERUN_LINE.test(stripReminder(line)) || FREERUN_ANY.test(stripReminder(line));
/** The printed mana cost, or null (Escape Detection's freerunning is not a mana cost). */
export const prowlCostOf = card => costFrom(card, PROWL_LINE);
export const freerunningCostOf = card => costFrom(card, FREERUN_LINE);

/** One hit of the turn's combat-damage ledger: who controlled the source, and what it was. */
export const combatHitFacts = (attacker, controller, statics = null) => {
  const types = creatureTypeNames(attacker, statics);
  const every = types.length === CREATURE_TYPES.length;
  return { controller, types: every ? [] : types, ...(every ? { everyType: true } : {}), ...(attacker?.isCommander ? { commander: true } : {}) };
};

const hitsFor = (state, controller) => (state?.combatPlayerDamageThisTurn || []).filter(hit => hit.controller === controller && hit.amount > 0);

/** Did `controller` deal combat damage to a player this turn with a source sharing a creature type with the spell? */
export const prowlAvailable = (card, state, controller) => {
  if (!prowlCostOf(card)) return false;
  const types = creatureTypeNames(card);
  return types.length > 0 && hitsFor(state, controller).some(hit => hit.everyType || (hit.types || []).some(t => types.includes(t)));
};

/** … or with an Assassin or a commander. */
export const freerunningAvailable = (card, state, controller) => !!freerunningCostOf(card) &&
  hitsFor(state, controller).some(hit => hit.commander || hit.everyType || (hit.types || []).includes('Assassin'));
