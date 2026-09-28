import { fixedSpellTargetSpec } from './abilities';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import { liveSeats, zoneKey, findPermanent } from './seats';
import { cardColors } from './colors';
import { matchesCounterFilter } from './counterTargets';

export const fixedTargetLegal = (state, card, controller, id, spec = fixedSpellTargetSpec(card, state, controller)) => {
  if (spec?.zone === 'stack') {
    const item = state.stack?.find(i => i.instanceId === id);
    return !!item && item.card?.instanceId !== card.instanceId && matchesCounterFilter(item, { any: true });
  }
  const host = findPermanent(state, id);
  if (!spec || !host || host.card.phasedOut) return false;
  // EDHREC cluster 62 — "you control" and "other" (the multi-target blink and
  // phase-out), and the "nonland permanent" / "permanent" type words.
  if (spec.ownSideOnly && host.seat !== controller) return false;
  if (spec.excludeSelf && card?.instanceId && host.card.instanceId === card.instanceId) return false;
  const statics = computeStatics(state), type = effectiveTypeLine(host.card, statics).toLowerCase();
  // EDHREC cluster 139 — and "noncreature permanent" (Terastodon).
  const admits = (t) => t === 'permanent' ? true : t === 'nonland permanent' ? !/\bland\b/.test(type)
    : t === 'noncreature permanent' ? !/\bcreature\b/.test(type) : new RegExp(`\\b${t}\\b`).test(type);
  // EDHREC cluster 128 — "a permanent that's one or more colors" (Ugin, Eye of the Storms).
  if (spec.colored && cardColors(host.card, statics).size === 0) return false;
  return spec.types.some(admits) && canTarget(card, controller, host.card, host.seat, statics);
};
export const fixedTargetCandidates = (state, card, controller) => fixedSpellTargetSpec(card,state,controller)?.zone === 'stack'
  ? (state.stack || []).filter(i => fixedTargetLegal(state,card,controller,i.instanceId))
    .map(i => ({ ...i.card, instanceId:i.instanceId, owner:i.controller }))
  : liveSeats(state).flatMap(side => (state[zoneKey(side,'Battlefield')] || []).filter(c => fixedTargetLegal(state,card,controller,c.instanceId)));
export const fixedTargetSelection = (state, card, controller, ids) => {
  const spec = fixedSpellTargetSpec(card,state,controller);
  if (!spec) return true;
  return Array.isArray(ids) && ids.length >= spec.min && ids.length <= spec.max && new Set(ids).size === ids.length &&
    ids.every(id => fixedTargetLegal(state,card,controller,id,spec));
};
