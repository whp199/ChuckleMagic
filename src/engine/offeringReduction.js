// EDHREC cluster 562 — CR 702.48a Offering mana-cost reduction helpers.
// Kept in a leaf module so statics.js can import offeringReducedCost while
// offering.js can query computeStatics without introducing an import cycle.

import { findPermanent } from './seats';
import { parseManaCost, completeManaCost } from '../services/rules';

const OFFERING_LINE = /^([A-Za-z][A-Za-z'-]*)\s+offering\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/**
 * Reduce `cost` by `sacrificedManaCost` per CR 702.48a:
 * - Matching colored mana symbols reduce matching colored pips.
 * - Generic mana reduces generic mana.
 * - Excess colored (and hybrid/Phyrexian/{C}) mana symbols reduce generic mana.
 */
export const applyOfferingReduction = (cost, sacrificedManaCost) => {
  const base = completeManaCost(cost);
  const sac = typeof sacrificedManaCost === 'string'
    ? parseManaCost(sacrificedManaCost)
    : completeManaCost(sacrificedManaCost || '');
  const pips = { ...base.pips };
  let genericReduction = sac.generic || 0;
  for (const color of ['W', 'U', 'B', 'R', 'G', 'C']) {
    const n = sac.pips[color] || 0;
    if (!n) continue;
    const matched = Math.min(pips[color] || 0, n);
    pips[color] = (pips[color] || 0) - matched;
    genericReduction += (n - matched);
  }
  for (const group of sac.hybrid || []) {
    const hit = group.find(col => (pips[col] || 0) > 0);
    if (hit) pips[hit] -= 1;
    else genericReduction += 1;
  }
  for (const col of sac.phyrexian || []) {
    const color = typeof col === 'string' ? col : col?.color;
    if (color && (pips[color] || 0) > 0) pips[color] -= 1;
    else genericReduction += 1;
  }
  return { ...base, generic: Math.max(0, base.generic - genericReduction), pips };
};

/** Apply offering cost reduction from `selection.sacrificeIds[0]` when `spell.offered` is set. */
export const offeringReducedCost = (cost, spell, state, selection = null) => {
  if (!spell?.offered || !state || !selection?.sacrificeIds?.length) return cost;
  const hasOffering = !spell.castFaceDown && String(spell.rulesText || '').split('\n')
    .some(line => OFFERING_LINE.test(stripReminder(line)));
  if (!hasOffering) return cost;
  const hit = findPermanent(state, selection.sacrificeIds[0]);
  if (!hit) return cost;
  return applyOfferingReduction(cost, hit.card?.manaCost || '');
};
