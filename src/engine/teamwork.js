// EDHREC cluster 552 — teamwork (Marvel): "Teamwork 4 (As an additional cost
// to cast this spell, you may tap any number of creatures you control with
// total power 4 or more.)" and what the spell reads of it, "If this spell was
// cast using teamwork, …".
//
// An optional additional cost, announced with the spell's other choices
// before its modes and targets (CR 601.2b), so it rides the card as
// `teamworked` (true, or false once declined) like a kick: the compiler reads
// the stamped card — "Choose one. If this spell was cast using teamwork,
// choose both instead." chooses two, a "… instead" sentence has the text it
// writes — and a teamworked cast adds one atom to its other cast costs
// (additionalCastCosts), the untapped creatures it taps, chosen like crew's
// (CR 702.122a: any number, their total power at least N). A seat that names
// none taps the fewest it values least. The stamp is the cast's:
// restoreCastFace strips it off the stack. A leaf over the cost helpers.

import { candidatesFor } from './abilityCosts';
import { effectiveStats } from './statics';
import { kickedInsteadTexts } from './kicker';

const TEAMWORK_LINE = /^teamwork (\d+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a teamwork line (the compiler and the coverage report)? */
export const isTeamworkLine = line => TEAMWORK_LINE.test(stripReminder(line));

/** The printed teamwork N, or null. */
export const teamworkOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = TEAMWORK_LINE.exec(stripReminder(line));
    if (m) return Number(m[1]);
  }
  return null;
};

const tapAtom = (n, count) => ({ kind: 'tapOther', filter: 'creature', count, teamwork: n });
const powerOf = (state, c) => Math.max(0, Number(effectiveStats(state, c).power) || 0);

/** The untapped creatures `side` could tap for `card`'s teamwork. */
export const teamworkCandidates = (card, state, side) => state
  ? candidatesFor(state, side, tapAtom(teamworkOf(card) || 0, 1), card).filter(c => c.instanceId !== card?.instanceId) : [];

/** Do these creatures, tapped, pay teamwork N? */
export const teamworkPays = (state, ids, n) => (ids || []).reduce((sum, id) => {
  const c = Object.keys(state || {}).filter(k => /Battlefield$/.test(k)).flatMap(k => state[k] || []).find(p => p.instanceId === id);
  return sum + (c ? powerOf(state, c) : 0);
}, 0) >= n;

/**
 * The engine seats' taps: the creatures least able to attack first — a
 * summoning-sick one, then the least power — until their power reaches N,
 * then any the total does not need dropped. Null when they cannot reach it.
 */
export const bestTeamworkTaps = (card, state, side) => {
  const n = teamworkOf(card);
  if (!n) return null;
  const pool = teamworkCandidates(card, state, side).filter(c => powerOf(state, c) > 0)
    .sort((a, b) => Number(!!b.summoningSickness) - Number(!!a.summoningSickness) || Number(!!a.isCommander) - Number(!!b.isCommander) || powerOf(state, a) - powerOf(state, b));
  const picked = [];
  let total = 0;
  for (const c of pool) { if (total >= n) break; picked.push(c); total += powerOf(state, c); }
  if (total < n) return null;
  for (const c of [...picked].sort((a, b) => powerOf(state, b) - powerOf(state, a)))
    if (total - powerOf(state, c) >= n) { picked.splice(picked.indexOf(c), 1); total -= powerOf(state, c); }
  return picked.map(c => c.instanceId);
};

/** The cast atoms a teamworked cast adds: the creatures tapped, named or the policy's. */
export const teamworkCastAtoms = (card, state, controller, selection = {}) => {
  const n = card?.teamworked ? teamworkOf(card) : null;
  if (!n) return [];
  const ids = Array.isArray(selection?.tapIds) ? selection.tapIds : bestTeamworkTaps(card, state, controller) || [];
  return [tapAtom(n, ids.length)];
};

const TEAMWORK_IF = /\bif this spell was cast using teamwork\b/i;
/**
 * "<effect>. If this spell was cast using teamwork, <effect> instead." (Helicarrier
 * Strike) and "<counter> unless its controller pays {2}. Counter that spell
 * unless its controller pays {4} instead if this spell was cast using
 * teamwork." (We Say Thee Nay!): the line as a cast without teamwork reads
 * it and as a teamworked one does, kicker's reading of "… instead"
 * (engine/kicker.js), or null.
 */
export const teamworkInsteadTexts = (line) => {
  const text = String(line || '').trim();
  if (!TEAMWORK_IF.test(text)) return null;
  const taxed = text.match(/^(Counter target spell unless its controller pays) (\{\d+\})\. Counter that spell unless its controller pays (\{\d+\}) instead if this spell was cast using teamwork\.?$/i);
  if (taxed) return { base: `${taxed[1]} ${taxed[2]}.`, teamwork: `${taxed[1]} ${taxed[3]}.` };
  const kicked = kickedInsteadTexts(text.replace(/\bIf this spell was cast using teamwork, /g, 'If this spell was kicked, '));
  return kicked && !/\bteamwork\b/i.test(kicked.base + kicked.kicked) ? { base: kicked.base, teamwork: kicked.kicked } : null;
};

/** "Choose one. If this spell was cast using teamwork, choose both instead." */
export const TEAMWORK_MODAL_HEAD = /^choose one\.\s*if this spell was cast using teamwork, choose both instead\.?$/i;
