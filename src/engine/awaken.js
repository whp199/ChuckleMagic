// EDHREC cluster 258 — awaken: "Awaken 3—{4}{U} (If you cast this spell for
// {4}{U}, also put three +1/+1 counters on target land you control and it
// becomes a 0/0 Elemental creature with haste. It's still a land.)"
//
// An alternative cost (beside surge and spectacle, engine/surge.js) that adds
// a target. The land is chosen as the spell is cast — the human from the
// cast flow's cost picker, an engine seat by `bestAwakenLand` — and rides the
// cast card as `awakenTargetId` beside the `awakened` stamp. The spell's own
// instructions resolve first; then, as it finishes (mutations.js disposal),
// the land gets its counters and becomes the creature: the earthbend stamp
// without the return (engine/earthbend.js), its subtype Elemental. CR 608.2b
// counts the land among the spell's targets (resolution.js): a spell whose
// every target is gone is countered, and one whose own target is gone but
// whose land remains still awakens it. A leaf.

import { zoneKey, findPermanent } from './seats';

const AWAKEN_LINE = /^awaken (\d+)\s*[—–-]\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const isLand = card => /\bland\b/i.test(String(card?.typeLine || ''));

/** Is this printed line an awaken line (the compiler, the coverage report)? */
export const isAwakenLine = line => AWAKEN_LINE.test(stripReminder(line));

/** `{ count, cost }` from the printed line, or null. */
export const awakenOf = card => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = AWAKEN_LINE.exec(stripReminder(line));
    if (m) return { count: Number(m[1]), cost: m[2].replace(/\s+/g, '') };
  }
  return null;
};
export const awakenCostOf = card => awakenOf(card)?.cost || null;

/**
 * The lands `controller` could awaken: its own, on the battlefield, not
 * phased out. `canTarget` (the spell as the source) is the caller's check,
 * so this stays a leaf; the cast flows and the validator pass it in.
 */
export const awakenLandCandidates = (state, controller, canTargetLand = () => true) =>
  (state?.[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && isLand(c) && canTargetLand(c));

/** Awaken is offered while the caster has a land to target. */
export const awakenAvailable = (card, state, controller, canTargetLand) => !!awakenCostOf(card) &&
  awakenLandCandidates(state, controller, canTargetLand).length > 0;

/**
 * An engine seat's land: one the cast's payment leaves untapped (so it can
 * attack with its haste), a basic before a nonbasic (a utility land is worth
 * more as a land), a land that is not a creature already.
 */
export const bestAwakenLand = (state, controller, canTargetLand, reservedIds = []) => {
  const reserved = new Set(reservedIds);
  const score = c => (c.tapped || reserved.has(c.instanceId) ? 4 : 0) + (/\bbasic\b/i.test(c.typeLine || '') ? 0 : 2) +
    (/\bcreature\b/i.test(c.typeLine || '') ? 1 : 0);
  return [...awakenLandCandidates(state, controller, canTargetLand)].sort((a, b) => score(a) - score(b))[0] || null;
};

/** The awakened land as the spell finishes, if it is still a legal target: `{ card, seat }` or null. */
export const awakenLandNow = (state, spell, controller, canTargetLand = () => true) => {
  const found = spell?.awakenTargetId ? findPermanent(state, spell.awakenTargetId) : null;
  return found && found.seat === controller && !found.card.phasedOut && isLand(found.card) && canTargetLand(found.card, found.seat) ? found : null;
};
