// EDHREC cluster 530 — the choices a chosen mode makes as it is carried out.
//
// A modal spell's modes happen in printed order (CR 700.2), and some of them
// choose as they happen rather than as the spell is cast: Smuggler's Surprise
// takes up to two of the cards it milled and puts up to two creature cards
// from the hand onto the battlefield, Lively Dirge returns creature cards
// with total mana value 4 or less, Final Showdown and the Seasons choose one
// of their controller's permanents, Season of Gathering a card type, Season of
// Loss a creature for each player. The applier (mutations.js, the MODE_*
// cases) asks a human through one parked question per step and answers for
// an engine seat with the policies below, so a mode chosen three times asks
// three times, each against the board the step before it left.
//
// Pure reads: the pool a step chooses from, whether an answer is one the mode
// allows, and the engine seat's answer. Deterministic and stated plainly.
import { zoneKey, opponentsOf } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { spellManaValue } from './delayedMana';

const mv = card => spellManaValue({ ...card, xValue: 0 });
const PERMANENT_RE = /\b(?:artifact|creature|enchantment|land|planeswalker|battle)\b/i;
const hasType = (line, types) => (types || []).some(type => type === 'permanent' ? PERMANENT_RE.test(line) : new RegExp(`\\b${type}\\b`, 'i').test(line));
const powerOf = (state, card) => Number(effectiveStats(state, card).power) || 0;
const printedPower = card => Number(card?.power) || 0;

/**
 * The cards a MODE_PICK chooses from: its controller's permanents of the
 * printed types (`from: 'battlefield'`), or the cards of those types in its
 * hand or graveyard — only the milled ones when the step names them (`among`),
 * and none dearer than a total the step caps (`totalMvMax`).
 */
export const modePickPool = (state, seat, pick) => {
  if (pick.from === 'battlefield') {
    const statics = computeStatics(state);
    return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && hasType(effectiveTypeLine(c, statics), pick.types));
  }
  const zones = pick.zones || [pick.from === 'hand' ? 'hand' : 'graveyard'];
  return zones.flatMap(zone => state[zoneKey(seat, zone === 'hand' ? 'Hand' : 'Graveyard')] || []).filter(c => hasType(c.typeLine || '', pick.types) &&
    (!Array.isArray(pick.among) || pick.among.includes(c.instanceId)) && (pick.totalMvMax == null || mv(c) <= pick.totalMvMax));
};

/** Is this a set of cards the step allows: within its count and its total mana value? */
export const modePickLegal = (cards, pick, poolSize) => cards.length >= Math.min(pick.min || 0, poolSize) && cards.length <= pick.max &&
  (pick.totalMvMax == null || cards.reduce((n, c) => n + mv(c), 0) <= pick.totalMvMax);

// Every set of at most `max` cards within the total, the dearest first.
const withinTotal = (pool, max, cap) => {
  const sets = [[]];
  const grow = (from, set, total) => {
    for (let i = from; i < pool.length && set.length < max; i++) {
      const next = total + mv(pool[i]);
      if (next > cap) continue;
      sets.push([...set, pool[i]]);
      grow(i + 1, [...set, pool[i]], next);
    }
  };
  grow(0, [], 0);
  return sets;
};

/**
 * An engine seat's picks. One of its permanents: the dearest to copy, else
 * the one with the greatest power. Cards onto the battlefield: the dearest
 * first, and under a total the set worth the most mana, then the most power.
 * Cards to the hand: creature cards by mana value, then the rest.
 */
export const modePickPolicy = (state, seat, pool, pick) => {
  if (pick.from === 'battlefield') {
    const copies = (pick.effects || []).some(e => e.kind === 'tokenCopyOfSubject');
    return [...pool].sort((a, b) => copies ? (mv(b) - mv(a)) || (powerOf(state, b) - powerOf(state, a))
      : (powerOf(state, b) - powerOf(state, a)) || (mv(b) - mv(a))).slice(0, 1);
  }
  if (pick.totalMvMax != null) {
    const ranked = [...pool].sort((a, b) => (mv(b) - mv(a)) || (printedPower(b) - printedPower(a))).slice(0, 12);
    const total = set => set.reduce((n, c) => n + mv(c), 0), power = set => set.reduce((n, c) => n + printedPower(c), 0);
    return withinTotal(ranked, pick.max, pick.totalMvMax).reduce((best, set) =>
      total(set) > total(best) || (total(set) === total(best) && (power(set) > power(best) || (power(set) === power(best) && set.length > best.length))) ? set : best, []);
  }
  const creature = c => /\bcreature\b/i.test(c.typeLine || '');
  return [...pool].sort((a, b) => (pick.to === 'hand' ? Number(creature(b)) - Number(creature(a)) : 0) || (mv(b) - mv(a)) || (printedPower(b) - printedPower(a)))
    .slice(0, pick.max);
};

/** What the log says when the step has nothing to choose from. */
export const modePickNone = pick => pick.from === 'battlefield' ? `no ${(pick.types || []).join(' or ')} to choose`
  : pick.among ? `no ${(pick.types || []).join(' or ')} card among the milled cards`
    : `no ${(pick.types || []).join(' or ')} card${pick.totalMvMax != null ? ` with mana value ${pick.totalMvMax} or less` : ''} in their ${(pick.zones || [pick.from]).join(' or ')}`;

/** The question a human is asked. */
export const modePickPrompt = (name, pick, max) => pick.from === 'battlefield'
  ? `"${name}": choose ${/^[aeiou]/i.test(pick.types[0]) ? 'an' : 'a'} ${pick.types.join(' or ')} you control.`
  : pick.to === 'hand' ? `"${name}": you may put up to ${max} ${pick.types.join(' and/or ')} card${max === 1 ? '' : 's'} from among the milled cards into your hand.`
    : pick.from === 'hand' ? `"${name}": you may put up to ${max} ${pick.types.join(' or ')} card${max === 1 ? '' : 's'} from your ${(pick.zones || ['hand']).join(' or ')} onto the battlefield${pick.tapped ? ' tapped' : ''}.`
      : `"${name}": return up to ${max} ${pick.types.join(' or ')} card${max === 1 ? '' : 's'}${pick.totalMvMax != null ? ` with total mana value ${pick.totalMvMax} or less` : ''} from your graveyard to the battlefield.`;

/**
 * An engine seat's card type for "destroy all permanents of the chosen
 * type": the one that costs its opponents the most against what it costs the
 * seat, a permanent worth one plus its mana value; the first printed on a tie.
 */
export const modeTypePolicy = (state, seat, options) => {
  const statics = computeStatics(state);
  const worth = (side, type) => (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && hasType(effectiveTypeLine(c, statics), [type]))
    .reduce((n, c) => n + 1 + mv(c), 0);
  const gain = type => opponentsOf(state, seat).reduce((n, side) => n + worth(side, type), 0) - worth(seat, type);
  return (options || []).reduce((best, type) => (best === null || gain(type) > gain(best) ? type : best), null);
};

/** The creature an engine seat gives up: the least power, then the cheapest. */
export const modeSacrificePolicy = (state, pool) => [...pool].sort((a, b) => (powerOf(state, a) - powerOf(state, b)) || (mv(a) - mv(b)))[0] || null;
