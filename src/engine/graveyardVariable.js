// EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening):
// "Return from your graveyard to the battlefield any number of target creature
// cards that each have a different mana value X or less." X is paid first
// (CR 601.2b), then the targets are chosen from the caster's own graveyard —
// the human through the zone-target choice, an engine seat by the policy
// below — and every surface asks the ONE legality question here, so the
// table, the validator, the executor and the rung cannot drift.
//
// Imports abilities.js (the spec), delayedMana.js (the mana value) and
// seats.js (the zone key).
import { graveyardVariableSpec } from './abilities';
import { spellManaValue } from './delayedMana';
import { zoneKey } from './seats';
import { zoneTargetCandidates } from './zoneTargets';

/** How many cards a counted spec wants: the number it prints, or X. */
export const graveyardTargetCount = (spec, x) => spec.count === 'X' ? Math.max(0, Number(x) || 0) : spec.count;

const manaValueOf = (card) => spellManaValue({ ...card, xValue: 0 });

/** The cards of `controller`'s graveyard the spec admits at X, in pile order. */
export const graveyardVariableCandidates = (state, card, controller, x) => {
  const spec = graveyardVariableSpec(card);
  if (!spec) return [];
  if (spec.counted) return zoneTargetCandidates(state, spec, controller);
  const cap = Math.max(0, Number(x) || 0);
  return (state?.[zoneKey(controller, 'Graveyard')] || []).filter(c =>
    spec.types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(c.typeLine || '')) && manaValueOf(c) <= cap);
};

/**
 * Is `ids` a legal selection at X: each a candidate, no repeats, and — when
 * the spec says so — no two sharing a mana value. Any number includes none.
 */
export const graveyardVariableSelection = (state, card, controller, ids, x) => {
  const spec = graveyardVariableSpec(card);
  if (!spec) return true;
  const list = Array.isArray(ids) ? ids : [];
  if (new Set(list).size !== list.length) return false;
  const candidates = graveyardVariableCandidates(state, card, controller, x);
  const picked = list.map(id => candidates.find(c => c.instanceId === id));
  if (picked.some(c => !c)) return false;
  if (spec.counted && list.length !== graveyardTargetCount(spec, x)) return false;
  if (spec.distinctManaValues && new Set(picked.map(manaValueOf)).size !== picked.length) return false;
  return true;
};

/**
 * An engine seat's picks: one card per mana value from X down, the most
 * valuable (highest mana value, then power) of each — everything the session
 * allows, since a free return is never worse than none.
 */
export const graveyardVariablePicks = (state, card, controller, x) => {
  const spec = graveyardVariableSpec(card);
  if (!spec) return [];
  if (spec.counted) {
    const best = [...graveyardVariableCandidates(state, card, controller, x)].sort((a, b) => manaValueOf(b) - manaValueOf(a)), count = graveyardTargetCount(spec, x);
    return best.length < count ? [] : best.slice(0, count).map(c => c.instanceId);
  }
  const byValue = new Map();
  for (const c of graveyardVariableCandidates(state, card, controller, x)) {
    const mv = manaValueOf(c);
    const held = byValue.get(mv);
    if (!held || (Number(c.power) || 0) > (Number(held.power) || 0)) byValue.set(mv, c);
  }
  return [...byValue.entries()].sort((a, b) => b[0] - a[0]).map(([, c]) => c.instanceId);
};
