// EDHREC cluster 389 — Solemnity: "Players can't get counters." and "Counters
// can't be put on artifacts, creatures, enchantments, or lands." Read off the
// board where a counter would land (mutations.js's ADD_COUNTER and
// ADD_PLAYER_COUNTER, which proliferate goes through too, and a permanent's
// entry counters). A permanent that has lost its abilities or is phased out
// enforces nothing. Planeswalkers are not named: loyalty still goes on them.
import { seatsOf, zoneKey } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';
import { saying } from './fieldTexts';

const PLAYER_LINE = /^players can'?t get counters\.?$/i;
const PERMANENT_LINE = /^counters can'?t be put on artifacts, creatures, enchantments, or lands\.?$/i;
const prints = re => text => text.split('\n').some(l => re.test(l.replace(/\([^)]*\)/g, '').trim()));
const locksPlayers = prints(PLAYER_LINE), locksPermanents = prints(PERMANENT_LINE);

export const counterLockLine = line => PLAYER_LINE.test(String(line || '').trim()) || PERMANENT_LINE.test(String(line || '').trim());

const lockSource = (state, locks) => {
  const holders = seatsOf(state).flatMap(seat => saying(state?.[zoneKey(seat, 'Battlefield')], locks)).filter(c => !c.phasedOut);
  if (!holders.length) return null;
  const statics = computeStatics(state);
  return holders.find(c => !hasLostAllAbilities(statics, c)) || null;
};

/** The permanent forbidding players to get counters, or null. */
export const playerCounterLock = state => lockSource(state, locksPlayers);

/** The permanent forbidding counters on this artifact, creature, enchantment or land, or null. */
export const permanentCounterLock = (state, card) => {
  if (!card) return null;
  const source = lockSource(state, locksPermanents);
  if (!source) return null;
  return /\b(?:artifact|creature|enchantment|land)\b/i.test(effectiveTypeLine(card, computeStatics(state))) ? source : null;
};
