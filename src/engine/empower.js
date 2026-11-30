// EDHREC cluster 553 — empower, as its reminder text defines it (Way of the
// Pyromancer, Jace's Machinations, Campus Crier): "Empower Jace 2 (Put two
// loyalty counters on a Jace token you control. If you don't control one,
// first create a blue Jace planeswalker token with "[−1]: Surveil 1" and
// "[−3]: Draw a card.")"
//
// The amass shape (CR 701.47): one EMPOWER mutation is one empower
// (mutations.js). Nothing is targeted. A Jace token is a token planeswalker
// of the subtype Jace — the one empower made, or a token copy of a Jace. The
// token is created first when the controller has none, so a zero empower
// still makes one (it then has no loyalty and the state-based actions take
// it). Two or more are the controller's choice: a human is asked (what the
// same effect does next waits, a parked instruction like bolster's tie), an
// engine seat empowers the one with the most loyalty, then the earliest.
//
// "… loyalty counters among Jaces you control" (Jace, Reality Sculptor's
// 0) counts every planeswalker of the subtype, card or token.

import { zoneKey } from './seats';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { loyaltyOf } from './planeswalkers';

/**
 * The token empower creates, with the reminder's two abilities. It has no
 * starting loyalty: it enters at zero (a known zero, so a second one a token
 * doubler made, given no counters, is put into the graveyard, CR 704.5i).
 */
export const JACE_TOKEN = {
  name: 'Jace Token', typeLine: 'Token Planeswalker — Jace', power: null, toughness: null,
  color: 'blue', colors: ['U'], rulesText: '−1: Surveil 1.\n−3: Draw a card.', custom: true, entryCounters: { loyalty: 0 }
};

const isJace = (card, statics) => /\bplaneswalker\b/i.test(effectiveTypeLine(card, statics)) &&
  /\bJace\b/.test(String(effectiveTypeLine(card, statics)).split(/\s+[—-]\s+/).slice(1).join(' '));

/** `side`'s Jace tokens, now. */
export const empowerCandidates = (state, side) => {
  const statics = computeStatics(state);
  return (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => c.isToken && !c.phasedOut && isJace(c, statics));
};

/** The engine seat's pick among its Jace tokens: the most loyalty, then the earliest arrival. */
export const bestEmpowerTarget = cands => [...cands].sort((a, b) => loyaltyOf(b) - loyaltyOf(a) || (Number(a.enteredAt) || 0) - (Number(b.enteredAt) || 0))[0];

/** The loyalty counters on every Jace `side` controls (Jace, Reality Sculptor's twenty-five). */
export const loyaltyAmongJaces = (state, side) => {
  const statics = computeStatics(state);
  return (state?.[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && isJace(c, statics)).reduce((n, c) => n + loyaltyOf(c), 0);
};
