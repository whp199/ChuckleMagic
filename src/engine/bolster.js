// EDHREC cluster 250 — bolster: "Bolster 2 (Choose a creature with the least
// toughness among creatures you control and put two +1/+1 counters on it.)"
//
// Nothing is targeted: the creature is chosen as the bolster happens, among
// its controller's creatures tied for the least toughness. One BOLSTER
// mutation is one bolster (mutations.js): a lone candidate takes the
// counters; a tie is the controller's choice — a human is asked (what the
// same effect does next waits for the answer, a parked instruction like a
// scry), an engine seat takes the creature this ranks best. No creature,
// nothing happens.
//
// "Put a +1/+1 counter on a creature you control" (Sword of Truth and Justice)
// is the same choice among more: `among` holds the words such a permanent's
// types must have, and nobody looks at toughness.

import { zoneKey } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { hasKeywordWithStatics } from '../services/rules';

const EVASION = ['flying', 'trample', 'menace', 'unblockable', 'shadow', 'horsemanship'];

/** `side`'s creatures tied for the least toughness, now. */
export const bolsterCandidates = (state, side, among = null) => {
  const statics = computeStatics(state);
  if (among) return (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => {
    const words = effectiveTypeLine(c, statics).toLowerCase().split(/[\s—–]+/);
    return !c.phasedOut && among.every(w => w === 'permanent' || words.includes(w));
  });
  const creatures = (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  if (!creatures.length) return [];
  const toughness = c => Number(effectiveStats(state, c).toughness) || 0;
  const least = Math.min(...creatures.map(toughness));
  return creatures.filter(c => toughness(c) === least);
};

/**
 * The engine seat's pick among tied creatures: one that can already get
 * through (an evasion keyword), then a card over a token, then the most
 * power, then the earliest arrival.
 */
export const bestBolsterTarget = (state, cands) => {
  const statics = computeStatics(state);
  const rank = c => [
    -Number(EVASION.some(k => hasKeywordWithStatics(c, k, statics))),
    Number(!!c.isToken),
    -(Number(effectiveStats(state, c).power) || 0),
    Number(c.enteredAt) || 0
  ];
  return [...cands].sort((a, b) => {
    const x = rank(a), y = rank(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  })[0] || null;
};
