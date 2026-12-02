// EDHREC cluster 562 — Transfigure (CR 702.71):
// "Transfigure [cost]" means "[Cost], Sacrifice this permanent: Search your
// library for a creature card with the same mana value as this permanent, put
// that card onto the battlefield, then shuffle. Activate only as a sorcery."

import { parseManaCost } from '../services/rules';
import { spellManaValue } from './delayedMana';
import { effectiveStats } from './statics';
import { zoneKey } from './seats';

const TRANSFIGURE_LINE = /^transfigure\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Parse a "Transfigure {cost}" line into its activated ability, or null. */
export const transfigureAbility = (clause, base = {}) => {
  const m = TRANSFIGURE_LINE.exec(stripReminder(clause));
  if (!m) return null;
  const costStr = m[1].replace(/\s+/g, '');
  return {
    ...base,
    kind: 'activated',
    keyword: 'transfigure',
    activationZone: 'battlefield',
    costs: [
      { kind: 'mana', cost: parseManaCost(costStr) },
      { kind: 'sacrifice', self: true, count: 1 }
    ],
    effects: [{
      kind: 'search',
      filter: { types: ['creature'], mvExact: 'X', mvFromSacrifice: 0 },
      destination: 'battlefield',
      tapped: false,
      amount: 1,
      raw: clause
    }],
    effectText: 'Search your library for a creature card with the same mana value as this creature, put that card onto the battlefield, then shuffle.',
    timing: 'sorcery',
    targetSpec: null,
    confidence: 'exact'
  };
};

/**
 * Practice AI heuristic for Transfigure: activate only when the library holds
 * a creature card of the same mana value with strictly higher total stats.
 */
export const aiTransfigureWorth = (state, source, seat = 'ai') => {
  if (!state || !source) return false;
  const mv = spellManaValue({ ...source, xValue: 0 });
  const stats = effectiveStats(state, source);
  const currentTotal = (Number(stats.power) || 0) + (Number(stats.toughness) || 0);
  return (state[zoneKey(seat, 'Library')] || []).some(c =>
    /\bcreature\b/i.test(c.typeLine || '') &&
    spellManaValue({ ...c, xValue: 0 }) === mv &&
    (Number(c.power) || 0) + (Number(c.toughness) || 0) > currentTotal
  );
};
