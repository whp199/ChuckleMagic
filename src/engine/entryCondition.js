// The condition in "This land enters tapped unless <condition>".
//
// One reader for all of them. A condition is a comparison ("a", "no", "two or
// fewer", "at least three") of something countable: permanents a player
// controls, a player's life, your opponents, which of your turns it is, or
// cards in your hand you could reveal. The noun after the number goes through
// `parseCountPhrase`, so type, supertype, colour and subtype are read by the
// same code that reads "for each legendary green creature you control".
//
// The reader refuses anything it does not know, noun included: the land then
// counts as unread (landEntry.js) instead of being judged on the part of the
// sentence that happened to match. Reading "two or fewer other lands" as "two
// or more", or "a planeswalker" as nothing at all, is what this replaces.

import { zoneKey, liveSeats, opponentsOf } from './seats';
import { computeStatics, countMatching, parseCountPhrase, singularCandidates } from './statics';
import { seatTurnNumber } from './phases';
import creatureTypeCatalog from './creatureTypes.json';

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const NUMBER = `\\d+|${NUMBERS.join('|')}`;
const numberOf = (word) => /^\d+$/.test(word) ? Number(word) : NUMBERS.indexOf(word);
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

// Every noun a condition may count. A word outside this list would count a
// false zero, so the condition is refused instead.
const NOUNS = new Set([
  'permanent', 'token', 'artifact', 'battle', 'creature', 'enchantment', 'land', 'planeswalker',
  'plains', 'island', 'swamp', 'mountain', 'forest', 'cave', 'desert', 'gate', 'lair', 'locus', 'mine', 'sphere', 'tower', 'town',
  'equipment', 'vehicle', 'fortification', 'spacecraft', 'treasure', 'clue', 'food', 'blood', 'map', 'powerstone',
  'aura', 'background', 'cartouche', 'case', 'class', 'curse', 'role', 'room', 'rune', 'saga', 'shrine',
  ...creatureTypeCatalog.types.map(type => type.toLowerCase())
]);
const isKnownNoun = (word) => singularCandidates(word).some(w => NOUNS.has(w));

/** "a Mount or Vehicle", "legendary creature", "other Islands" in one zone → a count, or null. */
const readNoun = (words, scope) => {
  const phrase = words.replace(/(^|\bor )an? /g, '$1');
  const count = parseCountPhrase(`${phrase} ${scope}`);
  if (!count || count.metric || !count.filter) return null;
  return [].concat(count.filter).every(isKnownNoun) ? count : null;
};

/** "a …", "no …", "two or fewer …" → { compare, n, rest }, or null. */
const readAmount = (text) => {
  let m = text.match(/^an? (.+)$/);
  if (m) return { compare: 'min', n: 1, rest: m[1] };
  m = text.match(/^no (.+)$/);
  if (m) return { compare: 'max', n: 0, rest: m[1] };
  m = text.match(new RegExp(`^(at least |at most |exactly )?(${NUMBER})( or more| or fewer| or less)? (.+)$`));
  if (!m || (m[1] && m[3])) return null;
  const how = (m[1] || m[3] || '').trim();
  const compare = how === 'at least' || how === 'or more' ? 'min' : how === 'at most' || how === 'or fewer' || how === 'or less' ? 'max' : how === 'exactly' ? 'exact' : null;
  return compare && { compare, n: numberOf(m[2]), rest: m[4] };
};

const compares = ({ compare, n }, value) => compare === 'min' ? value >= n : compare === 'max' ? value <= n : value === n;

const WHO = 'you|your opponents|an opponent|a player';

const readAlternative = (text) => {
  let m = text.match(/^you reveal(?:ed)? an? (.+?) card (?:from your hand|this way)$/);
  if (m) {
    const count = readNoun(m[1], 'in your hand');
    return count && { kind: 'reveal', count };
  }
  m = text.match(/^it's your (.+?) turn(?: of the game)?$/);
  if (m) {
    const turns = m[1].split(/,? or |, /).map(word => ORDINALS.indexOf(word) + 1);
    return turns.every(Boolean) ? { kind: 'turn', turns } : null;
  }
  m = text.match(/^you have (.+)$/);
  const have = m && readAmount(m[1]);
  if (have && /^opponents?$/.test(have.rest)) return { kind: 'opponents', compare: have.compare, n: have.n };
  m = text.match(/^(you|an opponent|a player) (?:has|have) (.+)$/);
  const life = m && readAmount(m[2]);
  if (life && life.rest === 'life') return { kind: 'life', who: m[1], compare: life.compare, n: life.n };
  m = text.match(new RegExp(`^(${WHO}) controls? (.+)$`));
  const held = m && readAmount(m[2]);
  const count = held && readNoun(held.rest, 'you control');
  return count ? { kind: 'control', who: m[1], compare: held.compare, n: held.n, count } : null;
};

/**
 * The words after "enters tapped unless" → a list of alternatives, any of
 * which is enough, or null when one of them cannot be read.
 */
export const readEntryCondition = (clause) => {
  const text = String(clause || '').toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  if (!text) return null;
  const parts = text.split(new RegExp(` or (?=(?:${WHO}|it's) )`)).map(readAlternative);
  return parts.every(Boolean) ? parts : null;
};

/**
 * Whether the condition holds for `seat`, as the land would enter: 'board'
 * when the table meets it, 'reveal' when a card in hand does, null when
 * nothing does. `state` is the board to look at. The entering land is never
 * counted, by "other" or without it: it is not on the battlefield yet
 * (CR 614.12).
 */
export const entryConditionMetBy = (condition, state, seat, { selfId = null } = {}) => {
  const statics = computeStatics(state);
  const seatsFor = (who) => who === 'you' ? [seat] : who === 'a player' ? liveSeats(state) : opponentsOf(state, seat);
  const counted = (side, zone, count) =>
    countMatching((state[zoneKey(side, zone)] || []).filter(c => c.instanceId !== selfId), count, statics);
  const holds = (part) => {
    if (part.kind === 'turn') return state.activePlayer === seat && part.turns.includes(seatTurnNumber(state, seat));
    if (part.kind === 'opponents') return compares(part, opponentsOf(state, seat).length);
    if (part.kind === 'life') return seatsFor(part.who).some(side => compares(part, state[zoneKey(side, 'Life')] ?? 40));
    const totals = seatsFor(part.who).map(side => counted(side, 'Battlefield', part.count));
    // "your opponents control" adds their boards together; "an opponent" and "a player" ask one board at a time.
    return part.who === 'your opponents' ? compares(part, totals.reduce((sum, n) => sum + n, 0)) : totals.some(n => compares(part, n));
  };
  if (condition.some(part => part.kind !== 'reveal' && holds(part))) return 'board';
  return condition.some(part => part.kind === 'reveal' && counted(seat, 'Hand', part.count) > 0) ? 'reveal' : null;
};
