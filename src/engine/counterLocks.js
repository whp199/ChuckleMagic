// EDHREC cluster 389 — Solemnity: "Players can't get counters." and "Counters
// can't be put on artifacts, creatures, enchantments, or lands." Read off the
// board where a counter would land (mutations.js's ADD_COUNTER and
// ADD_PLAYER_COUNTER, which proliferate goes through too, and a permanent's
// entry counters). A permanent that has lost its abilities or is phased out
// enforces nothing. Planeswalkers are not named: loyalty still goes on them.
import { allOf } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';

const PLAYER_LINE = /^players can'?t get counters\.?$/i;
const PERMANENT_LINE = /^counters can'?t be put on artifacts, creatures, enchantments, or lands\.?$/i;
const linesOf = card => String(card?.rulesText || '').split('\n').map(l => l.replace(/\([^)]*\)/g, '').trim());

export const counterLockLine = line => PLAYER_LINE.test(String(line || '').trim()) || PERMANENT_LINE.test(String(line || '').trim());

const lockSource = (state, re) => {
  const holders = allOf(state || {}, 'Battlefield').filter(c => c && !c.phasedOut && linesOf(c).some(l => re.test(l)));
  if (!holders.length) return null;
  const statics = computeStatics(state);
  return holders.find(c => !hasLostAllAbilities(statics, c)) || null;
};

/** The permanent forbidding players to get counters, or null. */
export const playerCounterLock = state => lockSource(state, PLAYER_LINE);

/** The permanent forbidding counters on this artifact, creature, enchantment or land, or null. */
export const permanentCounterLock = (state, card) => {
  if (!card) return null;
  const source = lockSource(state, PERMANENT_LINE);
  if (!source) return null;
  return /\b(?:artifact|creature|enchantment|land)\b/i.test(effectiveTypeLine(card, computeStatics(state))) ? source : null;
};
