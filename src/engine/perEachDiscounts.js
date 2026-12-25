// "This spell costs {1} less to cast for each <…>" and "Affinity for <…>" (CR 702.41a): what is counted as the
// total cost is worked out (CR 601.2f). A phrase is read whole or not at all: a discount for less than the card
// asks lets a spell be cast that nobody could have paid for.
import { normalizeCounters } from '../services/rules';
import { effectiveTypeLine } from './replacements';
import catalog from './creatureTypes.json';
import { creatureTypeNames } from './creatureTypeEffects';
import { spellManaValue } from './delayedMana';
import { isModified } from './modified';
import { zoneKey, seatsOf, opponentsOf } from './seats';
import { computeStatics, effectiveStats, evaluateCount, parseCountPhrase } from './statics';

const PARTY = ['Cleric', 'Rogue', 'Warrior', 'Wizard'];
const OUTLAWS = ['Assassin', 'Mercenary', 'Pirate', 'Rogue', 'Warlock'];
// Subtypes of permanents that are not creature types.
const OTHER_TYPES = ['Aura', 'Clue', 'Desert', 'Equipment', 'Food', 'Forest', 'Gate', 'Island', 'Mountain', 'Plains', 'Swamp', 'Town', 'Treasure', 'Vehicle'];
const SUBTYPES = new Map([...catalog.types, ...OTHER_TYPES].map(type => [type.toLowerCase(), type]));
const singular = word => {
  const w = word.toLowerCase();
  return [w, w.replace(/s$/, ''), w.replace(/ies$/, 'y'), w.replace(/ves$/, 'f'), w.replace(/men$/, 'man')].find(guess => SUBTYPES.has(guess)) || null;
};

const number = value => Number(value) || 0;
const sum = values => values.reduce((n, value) => n + number(value), 0);
const field = v => (v.state[zoneKey(v.seat, 'Battlefield')] || []).filter(c => !c.phasedOut);
const yard = v => v.state[zoneKey(v.seat, 'Graveyard')] || [];
const line = (v, c) => effectiveTypeLine(c, v.statics);
const creatures = v => field(v).filter(c => /\bcreature\b/i.test(line(v, c)));
const everyCreature = v => seatsOf(v.state).flatMap(seat => creatures({ ...v, seat }));
const typeOf = c => String(c?.typeLine || '');

/** A party is up to one each of a Cleric, a Rogue, a Warrior and a Wizard (CR 700.8); a creature with two of the types fills one place. */
const partyOf = v => {
  const roles = creatures(v).map(c => creatureTypeNames(c, v.statics)).map(types => PARTY.filter(role => types.includes(role))).filter(own => own.length);
  const held = new Map();
  const place = (i, seen) => roles[i].some(role => {
    if (seen.has(role)) return false;
    seen.add(role);
    if (held.has(role) && !place(held.get(role), seen)) return false;
    held.set(role, i);
    return true;
  });
  roles.forEach((_, i) => place(i, new Set()));
  return held.size;
};

const FOR_EACH = [
  [/^creature in your party$/, partyOf],
  [/^creature you control with a \+1\/\+1 counter on it$/, v => creatures(v).filter(c => number(normalizeCounters(c)['+1/+1']) > 0).length],
  [/^creature you control with power (\d+) or greater$/, (v, m) => creatures(v).filter(c => effectiveStats(v.state, c).power >= Number(m[1])).length],
  [/^permanent you control with (\w+) counters on it$/, (v, m) => field(v).filter(c => number(normalizeCounters(c)[m[1]]) > 0).length],
  [/^modified creature you control$/, v => creatures(v).filter(c => isModified(v.state, c, v.seat)).length],
  [/^creature attacking you$/, v => everyCreature(v).filter(c => c.attacking && !c.attackingWalkerId && c.attackingPlayer === v.seat).length],
  [/^opponent you['’]re attacking$/, v => new Set(creatures(v).filter(c => c.attacking && !c.attackingWalkerId).map(c => c.attackingPlayer).filter(Boolean)).size],
  [/^creature that attacked this turn$/, v => (v.state.attackedCreatureRefsThisTurn || []).length],
  [/^creature you attacked with this turn$/, v => number(v.state.attackedWithThisTurn?.[v.seat])],
  // A card exiled face down has no types anyone could count (CR 406.3).
  [/^creature card you own in exile and in your graveyard$/, v => [...yard(v), ...seatsOf(v.state).flatMap(seat =>
    (v.state[zoneKey(seat, 'Exile')] || []).filter(c => (c.owner || seat) === v.seat && !c.faceDown))].filter(c => /\bcreature\b/i.test(typeOf(c))).length],
  [/^artifact and\/or creature card in your graveyard$/, v => yard(v).filter(c => /\b(?:artifact|creature)\b/i.test(typeOf(c))).length],
  [/^noncreature, nonland card in your graveyard$/, v => yard(v).filter(c => !/\b(?:creature|land)\b/i.test(typeOf(c))).length],
  [/^creature type among creatures you control$/, v => new Set(creatures(v).flatMap(c => creatureTypeNames(c, v.statics))).size],
  [/^different mana value among (instant and sorcery )?cards in your graveyard$/, (v, m) =>
    new Set(yard(v).filter(c => !m[1] || /\b(?:instant|sorcery)\b/i.test(typeOf(c))).map(c => number(spellManaValue({ ...c, xValue: 0 })))).size],
  [/^opponent you have$/, v => opponentsOf(v.state, v.seat).length],
  [/^opponent who was dealt damage this turn$/, v => opponentsOf(v.state, v.seat).filter(seat => number(v.state.damageToPlayersThisTurn?.[seat]) > 0).length],
  // The spell being cast is not among them yet: it is counted once it has been cast (CR 601.2i).
  [/^other spell cast this turn$/, v => sum(seatsOf(v.state).map(seat => v.state.spellsCastThisTurn?.[seat]?.all))],
  [/^spell your opponents have cast this turn$/, v => sum(opponentsOf(v.state, v.seat).map(seat => v.state.spellsCastThisTurn?.[seat]?.all))],
  [/^1 life you gained this turn$/, v => Math.max(0, number(v.state.lifeGainedThisTurn?.[v.seat]))],
  [/^\{E\} you['’]ve paid or lost this turn$/, v => number(v.state.energySpentThisTurn?.[v.seat])],
  [/^card you['’]ve drawn this turn$/, v => number(v.state.drawsThisTurn?.[v.seat])],
  // Cycling a card discards it (CR 702.29a).
  [/^card you['’]ve cycled or discarded this turn$/, v => number(v.state.discardsThisTurn?.[v.seat])]
];

const AFFINITY = [
  [/^artifact creatures$/, v => creatures(v).filter(c => /\bartifact\b/i.test(line(v, c))).length],
  [/^snow lands$/, v => field(v).filter(c => /\bland\b/i.test(line(v, c)) && /\bsnow\b/i.test(line(v, c))).length],
  [/^historic permanents$/, v => field(v).filter(c => /\b(?:artifact|legendary|saga)\b/i.test(line(v, c))).length],
  [/^outlaws$/, v => field(v).filter(c => creatureTypeNames(c, v.statics).some(type => OUTLAWS.includes(type))).length]
];

const COUNTED = /^(?:(?:artifact|creature|enchantment|land|permanent|historic) card in your graveyard|(?:artifact|creature|enchantment|land|permanent) your opponents control|(\w+) you control and each (\w+) card in your graveyard|colou?r among permanents you control)$/;

const inTable = (table, phrase) => {
  for (const [re, count] of table) { const m = re.exec(phrase); if (m) return v => count(v, m); }
  return null;
};

/** What "for each <phrase>" counts, as a function of `{ state, seat, statics }`, or null. */
export const countForEach = phrase => {
  const counted = COUNTED.test(phrase) && parseCountPhrase(phrase);
  return inTable(FOR_EACH, phrase) || (counted ? v => evaluateCount(counted, v.state, v.seat, { statics: v.statics }) || 0 : null);
};

const read = text => {
  const affinity = /^affinity for ([\w ]+?)\.?$/i.exec(text);
  if (affinity) {
    const named = inTable(AFFINITY, affinity[1]), type = !named && /^[A-Z]\w+$/.test(affinity[1]) && singular(affinity[1]);
    const count = named || type && (v => field(v).filter(c => catalog.types.includes(SUBTYPES.get(type))
      ? creatureTypeNames(c, v.statics).includes(SUBTYPES.get(type)) : new RegExp(`\\b${type}\\b`, 'i').test(line(v, c))).length);
    return count ? { per: 1, most: Infinity, count } : null;
  }
  const m = /^this spell costs \{(\d+)\} less to cast for each ([^.]+)\.?(?: This effect can['’]t reduce the amount of mana this spell costs by more than (?:\{(\d+)\})\.?)?$/i.exec(text);
  if (!m) return null;
  const count = countForEach(m[2]);
  return count ? { per: Number(m[1]), most: m[3] ? Number(m[3]) : Infinity, count } : null;
};

const READ = new Map();
/** `{ per, count(state, seat) }` for such a line, or null. */
export const perEachDiscountOf = text => {
  if (!READ.has(text)) READ.set(text, read(text));
  const shape = READ.get(text);
  return shape && { per: 1, count: (state, seat) => state ? Math.min(shape.most, shape.per * shape.count({ state, seat, statics: computeStatics(state) })) : 0 };
};
