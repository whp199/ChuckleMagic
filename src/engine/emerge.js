// EDHREC cluster 245 — emerge (CR 702.119): "Emerge {5}{U}{U} (You may cast
// this spell by sacrificing a creature and paying the emerge cost reduced by
// that creature's mana value.)" Crabomination's "Emerge from artifact"
// sacrifices an artifact instead, and Herigast, Erupting Nullkite gives each
// creature spell its controller casts emerge at that spell's mana cost.
//
// An alternative cost, the warp and prototype shape: a cast that takes it is
// stamped `emerged` and pays the emerge cost in place of its mana cost. It
// adds two atoms to the cast's other costs (additionalCastCosts): the
// sacrifice, which every seat's cost picker already pays, and a generic
// reduction equal to the chosen permanent's mana value, folded in with the
// additional mana as bargain's discount is — CR 702.119a reduces the TOTAL
// cost, generic mana only. The cast payment records the sacrificed
// permanent as it last existed; the spell carries that record to the
// permanent it becomes (`emergeSacrificed`), for Adipose Offspring's "the
// sacrificed creature's toughness". A leaf over the cost helpers.

import { zoneKey, findPermanent } from './seats';
import { candidatesFor } from './abilityCosts';
import { spellManaValue } from './delayedMana';
import { parseManaCost } from '../services/rules';

const EMERGE_LINE = /^emerge(?:\s+from\s+(artifact))?\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const GRANT_LINES = [/^each creature spell you cast has emerge\.?$/i, /^the emerge cost is equal to its mana cost\.?$/i,
  /^each creature spell you cast has emerge\.\s*the emerge cost is equal to its mana cost\.?$/i];
const GRANT_TEXT = /\beach creature spell you cast has emerge\.\s*the emerge cost is equal to its mana cost\b/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const symbols = cost => String(cost || '').match(/\{[^}]+\}/g) || [];
const manaValueOf = cost => symbols(cost).reduce((n, sym) => n + (/^\{\d+\}$/.test(sym) ? Number(sym.slice(1, -1)) : /^\{[XYZ]\}$/i.test(sym) ? 0 : 1), 0);

/** Is this printed line an emerge line (the compiler and the coverage report)? */
export const isEmergeLine = line => EMERGE_LINE.test(stripReminder(line));
/** Herigast's two sentences: the grant and its cost. */
export const isEmergeGrantLine = line => GRANT_LINES.some(re => re.test(stripReminder(line)));

const printedEmergeOf = card => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = EMERGE_LINE.exec(stripReminder(line));
    if (m) return { cost: m[2].replace(/\s+/g, ''), from: m[1] ? 'artifact' : 'creature' };
  }
  return null;
};
const grantsEmerge = c => !c.phasedOut && !c.faceDown && GRANT_TEXT.test(String(c.rulesText || '').replace(/\s*\n\s*/g, ' '));

/**
 * The emerge `controller` may cast `card` with — `{ cost, from }`, the printed
 * one or the one Herigast grants a creature spell (`granted`), the cheaper
 * when it has both — or null.
 */
export const emergeOf = (card, state = null, controller = null) => {
  if (!card || card.castFaceDown) return null;
  const printed = printedEmergeOf(card);
  const granted = state && controller && card.manaCost && /\bcreature\b/i.test(card.typeLine || '') &&
    (state[zoneKey(controller, 'Battlefield')] || []).some(grantsEmerge) ? { cost: card.manaCost, from: 'creature', granted: true } : null;
  if (printed && granted) return manaValueOf(granted.cost) < manaValueOf(printed.cost) ? granted : printed;
  return printed || granted;
};

/** The emerge cost, parsed, an emerged cast pays in place of its mana cost; null when it has none. */
export const emergeCostOf = (card, state, controller) => {
  const emerge = emergeOf(card, state, controller);
  return emerge ? parseManaCost(emerge.cost) : null;
};

const sacrificeAtom = emerge => ({ kind: 'sacrifice', filter: emerge.from, count: 1, emerge: true });

/** The permanents `controller` could sacrifice to cast `card` by emerge. */
export const emergeCandidates = (card, state, controller, emerge = emergeOf(card, state, controller)) =>
  emerge && state ? candidatesFor(state, controller, sacrificeAtom(emerge), card).filter(c => c.instanceId !== card.instanceId) : [];

/** The generic mana sacrificing this permanent takes off: its mana value. */
export const emergeReductionOf = (state, id) => {
  const hit = id ? findPermanent(state, id) : null;
  return hit ? Math.max(0, spellManaValue({ ...hit.card, xValue: 0 }) || 0) : 0;
};

/**
 * The cast atoms an emerged cast adds (additionalCastCosts): the sacrifice
 * and, once it is named, the reduction by its mana value.
 */
export const emergeCastAtoms = (card, state, controller, selection = {}) => {
  if (!card?.emerged) return [];
  const emerge = emergeOf(card, state, controller);
  if (!emerge) return [];
  const less = emergeReductionOf(state, selection?.sacrificeIds?.[0]);
  return [sacrificeAtom(emerge), ...(less > 0 ? [{ kind: 'costReduction', amount: less, emerge: true }] : [])];
};

/**
 * The engine seats' sacrifice: the generic mana it takes off (no more than
 * the cost has) weighed against what it is worth on the board — its power
 * and toughness, a nontoken card a little more, a commander never. Only a
 * permanent smaller than the creature emerging is offered (`smallerOnly`,
 * the practice seat's rule: emerge trades up).
 */
export const bestEmergeSacrifice = (card, state, controller, { smallerOnly = false } = {}) => {
  const emerge = emergeOf(card, state, controller);
  if (!emerge) return null;
  const generic = parseManaCost(emerge.cost).generic;
  const size = c => Math.max(0, Number(c.power) || 0) + Math.max(0, Number(c.toughness) || 0);
  const score = c => 2 * Math.min(generic, emergeReductionOf(state, c.instanceId)) - size(c) - (c.isToken ? 0 : 1);
  return emergeCandidates(card, state, controller, emerge)
    .filter(c => !c.isCommander && (!smallerOnly || size(c) < size(card)))
    .sort((a, b) => score(b) - score(a) || (Number(a.power) || 0) - (Number(b.power) || 0))[0] || null;
};

/** The record of the sacrificed permanent a cast carries to its permanent (Adipose Offspring). */
export const emergeSacrificedRecord = record => record ? {
  name: record.name, power: record.power, toughness: record.toughness, manaValue: record.manaValue ?? record.cmc ?? null } : null;

/** Herigast's "you may exile your hand": every card in the seat's hand, exiled face up. */
export const exileHandMutations = (state, seat) =>
  (state?.[zoneKey(seat, 'Hand')] || []).map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' }));
