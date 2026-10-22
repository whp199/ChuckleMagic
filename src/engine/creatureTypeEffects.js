import catalog from './creatureTypes.json';
import { allOf, seatOfPermanent } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { hasKeywordWithStatics } from '../services/rules';

export const CREATURE_TYPES = catalog.types;

const isType = (card, type, statics) => {
  if (hasKeywordWithStatics(card, 'changeling', statics)) return true;
  const subtype = effectiveTypeLine(card, statics).split(/\s[—–-]\s|—/)[1] || '';
  return new RegExp(`(?:^|\\s)${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`, 'i').test(subtype);
};

// The catalog by lower-case name (EDHREC cluster 137: counts ask this per
// counted card, so no RegExp is built per call). Whitespace-separated words of
// the subtype line, and adjacent pairs for "Time Lord"; catalog order kept.
const TYPE_INDEX = new Map(CREATURE_TYPES.map((type, i) => [type.toLowerCase(), i]));

/** A card's type line as the rules see it now (or as it last existed). */
export const typeLineOf = (card, statics = null) => card ? card.lastKnownTypeLine || effectiveTypeLine(card, statics) : '';

export const creatureTypeNames = (card, statics = null) => {
  if (!card) return [];
  if (card.lastKnownChangeling ?? hasKeywordWithStatics(card, 'changeling', statics)) return CREATURE_TYPES;
  const line = card.lastKnownTypeLine || effectiveTypeLine(card, statics);
  const words = (line.split(/\s[—–-]\s|—/)[1] || '').toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];
  words.forEach((word, k) => {
    const one = TYPE_INDEX.get(word), two = k ? TYPE_INDEX.get(`${words[k - 1]} ${word}`) : undefined;
    if (one !== undefined) hits.push(one);
    if (two !== undefined) hits.push(two);
  });
  return [...new Set(hits)].sort((a, b) => a - b).map(i => CREATURE_TYPES[i]);
};

// A search filter's subtype, when it is a creature type: the catalog's answer,
// which counts Changeling as every creature type (CR 702.73a) in every zone.
export const cardHasCreatureSubtype = (card, sub, statics = null) => {
  const type = CREATURE_TYPES.find(t => t.toLowerCase() === String(sub || '').toLowerCase());
  return !!type && creatureTypeNames(card, statics).includes(type);
};

export const creatureCardHasType = (card, types, statics=null) => /\bcreature\b/i.test(card?.typeLine || '') &&
  creatureTypeNames(card,statics).some(type => types.includes(type));

// EDHREC cluster 488 — `ownTypeOthers`: every other permanent its controller
// controls of the type (Selfless Safewright, `sourceId` its own), scored by count.
export const creatureTypePumpOptions = (state, controller, shape, { sourceId = null } = {}) => {
  const statics = computeStatics(state);
  const others = shape.scope === 'ownTypeOthers';
  const creatures = allOf(state, 'Battlefield').filter(c => !c.phasedOut && (others || /\bcreature\b/i.test(effectiveTypeLine(c, statics))));
  return CREATURE_TYPES.map(type => {
    const affected = creatures.filter(c => shape.scope === 'ownType' || others
      ? seatOfPermanent(state, c.instanceId) === controller && isType(c, type, statics) && !(others && c.instanceId === sourceId)
      : !isType(c, type, statics));
    const score = affected.reduce((n, c) => {
      const own = seatOfPermanent(state, c.instanceId) === controller;
      const lethal = shape.toughness < 0 && effectiveStats(state, c).toughness + shape.toughness <= 0;
      return n + (shape.scope === 'ownType' || others ? 1 : (own ? -1 : 1) * (lethal ? 10 : 2));
    }, 0);
    return { type, score, mutations: affected.length ? [{ type: 'GRANT_TEMP', cardIds: affected.map(c => c.instanceId),
      tempPower: shape.power, tempToughness: shape.toughness, flags: shape.flags }] : [] };
  }).sort((a, b) => b.score - a.score || a.type.localeCompare(b.type));
};

/**
 * EDHREC — the options of a cast-time type choice ahead of a MASS effect
 * (`chooseTypeEffect`): every creature type, scored on the live board, with
 * the mutations choosing it would apply. `destroyOthers` / `bounceOthers`
 * name the creatures NOT of the type by id (the appliers' `cardIds`), scored
 * as what the opponents lose minus what the chooser loses; `drawPerOwn`
 * draws one per permanent the chooser controls of the type. A changeling is
 * every type (`isType`), so it is never among "the others".
 */
export const creatureTypeEffectOptions = (state, controller, shape) => {
  const statics = computeStatics(state);
  const permanents = allOf(state, 'Battlefield').filter(c => !c.phasedOut);
  const creatures = permanents.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  const own = c => seatOfPermanent(state, c.instanceId) === controller;
  const value = c => Math.max(0, effectiveStats(state, c).power) + Math.max(0, effectiveStats(state, c).toughness) + (c.isToken ? 0 : (c.cmc || 0)) + (c.isCommander ? 6 : 0);
  return CREATURE_TYPES.map(type => {
    if (shape.effect === 'drawPerOwn') {
      const mine = permanents.filter(c => own(c) && isType(c, type, statics));
      return { type, score: mine.length, mutations: mine.length ? [{ type: 'DRAW_CARDS', controller, amount: mine.length }] : [] };
    }
    // EDHREC cluster 156 — Bloodline Bidding: the creature cards of the type
    // in the chooser's graveyard return, scored by what they bring back.
    if (shape.effect === 'returnOwnOfType') {
      const back = (state[`${controller}Graveyard`] || []).filter(c => /\bcreature\b/i.test(c.typeLine || '') && isType(c, type, statics));
      const score = back.reduce((n, c) => n + (Number(c.power) || 0) + (Number(c.toughness) || 0) + (c.cmc || 0), 0);
      return { type, score, mutations: back.length ? [{ type: 'RETURN_ALL_GRAVEYARD', controller, cardType: 'creature', cardIds: back.map(c => c.instanceId) }] : [] };
    }
    const affected = creatures.filter(c => !isType(c, type, statics));
    // The chooser's own losses weigh double: a type nobody has sweeps the
    // whole table, and at four seats that tied with the type that spares the
    // chooser's creatures — the tie went to the alphabet, and the caster
    // destroyed its own board.
    const score = affected.reduce((n, c) => n + (own(c) ? -2 : 1) * value(c), 0);
    return { type, score, mutations: affected.length
      ? [{ type: shape.effect === 'destroyOthers' ? 'DESTROY_ALL' : 'BOUNCE_ALL', filter: { side: 'both', cardIds: affected.map(c => c.instanceId) } }]
      : [] };
  }).sort((a, b) => b.score - a.score || a.type.localeCompare(b.type));
};

/**
 * EDHREC cluster 526 — Pact of the Serpent: X is the creatures the TARGET
 * player controls of the type (a changeling is every type, CR 702.73a),
 * counted as the spell resolves. Every type, the target's most numerous
 * first, with that draw and loss. `pick` is an engine seat's answer: aimed at
 * itself, the most numerous type it survives (X under its life, and no more
 * than its library holds), else the least; aimed at another player, the type
 * that costs that player the most life.
 */
export const creatureTypeDrawLoseOptions = (state, controller, target) => {
  const statics = computeStatics(state);
  const theirs = allOf(state, 'Battlefield').filter(c => !c.phasedOut && seatOfPermanent(state, c.instanceId) === target &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  const options = CREATURE_TYPES.map(type => {
    const x = theirs.filter(c => isType(c, type, statics)).length;
    return { type, x, mutations: x ? [{ type: 'DRAW_CARDS', controller: target, amount: x }, { type: 'CHANGE_LIFE', target, amount: -x }] : [] };
  }).sort((a, b) => b.x - a.x || a.type.localeCompare(b.type));
  const survives = o => o.x < (Number(state[`${target}Life`]) || 0) && o.x <= (state[`${target}Library`] || []).length;
  return { options, pick: target !== controller ? options[0] : options.find(survives) || options.at(-1), survives };
};

/**
 * EDHREC cluster 526 — the player a practice seat aims Pact of the Serpent at
 * as it casts: itself, when its pick draws it a card it survives; else the
 * opponent its pick costs the most life; none (it holds the spell) when no
 * candidate controls a creature.
 */
export const creatureTypeDrawLoseTarget = (state, controller, seats) => {
  const own = seats.includes(controller) ? creatureTypeDrawLoseOptions(state, controller, controller) : null;
  if (own && own.pick.x > 0 && own.survives(own.pick)) return controller;
  return seats.filter(side => side !== controller).map(side => ({ side, x: creatureTypeDrawLoseOptions(state, controller, side).pick.x }))
    .filter(o => o.x > 0).sort((a, b) => b.x - a.x)[0]?.side ?? null;
};
