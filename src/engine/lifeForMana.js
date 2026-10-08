// EDHREC cluster 410 — life for mana. Each grant turns a coloured pip of a
// cost into a Phyrexian one, its colour or 2 life, which the mana solver, the
// AI's payment and the payment modal already pay (rules.js `phyrexian`):
//   "For each {B} in a cost, you may pay 2 life rather than pay that mana."
//     (K'rrik, Son of Yawgmoth) — every {B} of every cost its controller pays;
//   "As an additional cost to cast green permanent spells, you may pay 2
//    life. Those spells cost {G} less to cast if you paid life this way. This
//    effect reduces only the amount of green mana you pay." (the Defilers) —
//     one pip of that colour on a permanent spell of that colour, each Defiler.
// A leaf: callers pass the statics they computed.
import { zoneKey, asSeat } from './seats';
import { cardColors } from './colors';

const KRRIK = /^for each \{([WUBRG])\} in a cost, you may pay 2 life rather than pay that mana\.?$/i;
const DEFILER = /^as an additional cost to cast (white|blue|black|red|green) permanent spells, you may pay 2 life\. those spells cost \{([WUBRG])\} less to cast if you paid life this way\. this effect reduces only the amount of (?:white|blue|black|red|green) mana you pay\.?$/i;
const PERMANENT = /\b(?:artifact|creature|enchantment|land|planeswalker|battle)\b/i;
const lines = card => String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(s => s.trim()).filter(Boolean);

/** A life-for-mana grant printed on one line, or null. */
export const lifeForManaLine = line => {
  const s = String(line || '').trim();
  const every = s.match(KRRIK);
  if (every) return { kind: 'every', color: every[1].toUpperCase() };
  const one = s.match(DEFILER);
  return one ? { kind: 'onePermanentSpell', color: one[2].toUpperCase(), colorWord: one[1].toLowerCase() } : null;
};

const grantsOf = (state, side, statics) => (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [])
  .filter(c => !c.phasedOut && !statics?.get?.(c.instanceId)?.losesAbilities)
  .flatMap(c => lines(c).map(lifeForManaLine).filter(Boolean).map(g => ({ ...g, source: c })));

/**
 * The cost `side` pays, its granted pips Phyrexian. `spell` is the spell
 * being cast (a Defiler reads its colour and whether it is a permanent);
 * null for an activated ability's cost.
 */
export const lifeForManaCost = (cost, state, side, statics, spell = null) => {
  if (!cost?.pips || !state || !side) return cost;
  const grants = grantsOf(state, side, statics);
  if (!grants.length) return cost;
  let next = cost;
  const move = (color, n) => {
    const have = Number(next.pips[color]) || 0, k = Math.min(have, n);
    if (k > 0) next = { ...next, pips: { ...next.pips, [color]: have - k }, phyrexian: [...(next.phyrexian || []), ...Array(k).fill(color)] };
  };
  for (const g of grants) if (g.kind === 'every') move(g.color, Infinity);
  const permanentSpell = !!spell && PERMANENT.test(spell.typeLine || '') && !/\b(?:instant|sorcery)\b/i.test(spell.typeLine || '');
  if (permanentSpell) {
    const colors = cardColors(spell, statics);
    for (const g of grants) if (g.kind === 'onePermanentSpell' && colors.has(g.colorWord)) move(g.color, 1);
  }
  return next;
};
