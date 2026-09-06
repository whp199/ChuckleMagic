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

export const creatureTypeNames = (card, statics = null) => {
  if (!card) return [];
  if (card.lastKnownChangeling ?? hasKeywordWithStatics(card, 'changeling', statics)) return CREATURE_TYPES;
  const line = card.lastKnownTypeLine || effectiveTypeLine(card, statics);
  const subtype = line.split(/\s[—–-]\s|—/)[1] || '';
  return CREATURE_TYPES.filter(type => new RegExp(`(?:^|\\s)${type}(?:$|\\s)`, 'i').test(subtype));
};

export const creatureCardHasType = (card, types) => /\bcreature\b/i.test(card?.typeLine || '') &&
  creatureTypeNames(card).some(type => types.includes(type));

export const creatureTypePumpOptions = (state, controller, shape) => {
  const statics = computeStatics(state);
  const creatures = allOf(state, 'Battlefield').filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  return CREATURE_TYPES.map(type => {
    const affected = creatures.filter(c => shape.scope === 'ownType'
      ? seatOfPermanent(state, c.instanceId) === controller && isType(c, type, statics)
      : !isType(c, type, statics));
    const score = affected.reduce((n, c) => {
      const own = seatOfPermanent(state, c.instanceId) === controller;
      const lethal = shape.toughness < 0 && effectiveStats(state, c).toughness + shape.toughness <= 0;
      return n + (shape.scope === 'ownType' ? 1 : (own ? -1 : 1) * (lethal ? 10 : 2));
    }, 0);
    return { type, score, mutations: affected.length ? [{ type: 'GRANT_TEMP', cardIds: affected.map(c => c.instanceId),
      tempPower: shape.power, tempToughness: shape.toughness, flags: shape.flags }] : [] };
  }).sort((a, b) => b.score - a.score || a.type.localeCompare(b.type));
};
