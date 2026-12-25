import { fixedSpellTargetSpec } from './abilities';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import { liveSeats, zoneKey, findPermanent, labelFor } from './seats';
import { legalPlayerTargets } from './playerProtection';
import { cardColors } from './colors';
import { matchesCounterFilter } from './counterTargets';
import { spellManaValue } from './delayedMana';

export const fixedTargetLegal = (state, card, controller, id, spec = fixedSpellTargetSpec(card, state, controller)) => {
  // EDHREC cluster 521 — and "target spell or nonland permanent" (Commit):
  // a stack object is judged as a spell, anything else as a permanent.
  if (spec?.zone === 'stack' || (spec?.spells && state.stack?.some(i => i.instanceId === id))) {
    const item = state.stack?.find(i => i.instanceId === id);
    return !!item && item.card?.instanceId !== card.instanceId && (!spec.opponentOnly || item.controller !== controller) && matchesCounterFilter(item, { any: true });
  }
  // EDHREC cluster 277 — "each of up to X targets" (Crackle with Power): a player too.
  if (spec?.anyTarget && liveSeats(state).includes(id)) return legalPlayerTargets(state, controller, card).includes(id);
  // EDHREC cluster 346 — several target players (Singularity Rupture), or opponents (Call the Coppercoats).
  if (spec?.playersOnly) return liveSeats(state).includes(id) && (!spec.opponentOnly || id !== controller) && legalPlayerTargets(state, controller, card).includes(id);
  const host = findPermanent(state, id);
  if (!spec || !host || host.card.phasedOut) return false;
  // EDHREC cluster 62 — "you control" and "other" (the multi-target blink and
  // phase-out), and the "nonland permanent" / "permanent" type words.
  if (spec.ownSideOnly && host.seat !== controller) return false;
  // EDHREC cluster 276 — "for each opponent, … target … that player
  // controls": an opponent's permanent ("with an even mana value", Desecrate
  // Reality; zero is even).
  if (spec.opponentOnly && host.seat === controller) return false;
  if (spec.evenManaValue && (host.card.faceDown || host.card.isFaceDown ? 0 : spellManaValue({ ...host.card, xValue: 0 })) % 2 !== 0) return false;
  if (spec.excludeSelf && card?.instanceId && host.card.instanceId === card.instanceId) return false;
  const statics = computeStatics(state), type = effectiveTypeLine(host.card, statics).toLowerCase();
  // EDHREC cluster 139 — and "noncreature permanent" (Terastodon).
  const admits = (t) => t === 'permanent' ? true : t === 'nonland permanent' ? !/\bland\b/.test(type)
    : t === 'noncreature permanent' ? !/\bcreature\b/.test(type) : new RegExp(`\\b${t}\\b`).test(type);
  // EDHREC cluster 128 — "a permanent that's one or more colors" (Ugin, Eye of the Storms).
  if (spec.colored && cardColors(host.card, statics).size === 0) return false;
  return spec.types.some(admits) && canTarget(card, controller, host.card, host.seat, statics);
};
const stackCandidates = (state, card, controller) => (state.stack || []).filter(i => fixedTargetLegal(state,card,controller,i.instanceId))
  .map(i => ({ ...i.card, instanceId:i.instanceId, owner:i.controller }));
export const fixedTargetCandidates = (state, card, controller) => fixedSpellTargetSpec(card,state,controller)?.zone === 'stack'
  ? stackCandidates(state, card, controller)
  // EDHREC cluster 521 — the spells on the stack (each marked `onStack`), then the permanents.
  : [...(fixedSpellTargetSpec(card,state,controller)?.spells ? stackCandidates(state, card, controller).map(c => ({ ...c, onStack: true })) : []),
    ...(fixedSpellTargetSpec(card,state,controller)?.anyTarget || fixedSpellTargetSpec(card,state,controller)?.playersOnly ? liveSeats(state).filter(seat => fixedTargetLegal(state,card,controller,seat))
      .map(seat => ({ instanceId:seat, owner:seat, name:labelFor(seat), typeLine:'Player', isPlayerTarget:true })) : []),
    ...(fixedSpellTargetSpec(card,state,controller)?.playersOnly ? [] : liveSeats(state).flatMap(side => (state[zoneKey(side,'Battlefield')] || []).filter(c => fixedTargetLegal(state,card,controller,c.instanceId))))];
export const fixedTargetSelection = (state, card, controller, ids) => {
  const spec = fixedSpellTargetSpec(card,state,controller);
  if (!spec) return true;
  return Array.isArray(ids) && ids.length >= spec.min && ids.length <= spec.max && new Set(ids).size === ids.length &&
    ids.every(id => fixedTargetLegal(state,card,controller,id,spec)) &&
    perOpponentTargetsOk(state, spec, ids, fixedTargetCandidates(state,card,controller).map(c => findPermanent(state,c.instanceId)?.seat)) &&
    // EDHREC cluster 428 — "controlled by different players" (Run Away Together).
    (!spec.distinctControllers || new Set(ids.map(id => findPermanent(state, id)?.seat)).size === ids.length);
};

// EDHREC cluster 276 — the per-opponent session ("for each opponent, …
// target … that player controls"): the targets' controllers are different
// opponents, and a required target (Blatant Thievery's "target permanent
// that player controls") names one for each opponent who controls a legal
// one. `candidateSeats` are the controllers of the legal candidates.
const seatHolding = (state, id) => findPermanent(state, id)?.seat ||
  liveSeats(state).find(side => (state[zoneKey(side, 'Graveyard')] || []).some(c => c.instanceId === id));
export const perOpponentTargetsOk = (state, spec, ids, candidateSeats) => {
  if (!spec?.perOpponent) return true;
  const seats = ids.map(id => seatHolding(state, id));
  if (seats.some(seat => !seat) || new Set(seats).size !== seats.length) return false;
  return !spec.eachRequired || candidateSeats.filter(Boolean).every(seat => seats.includes(seat));
};

/** The ranked picks `cards` (each `owner` its controller), one per controller. */
export const onePerController = cards => cards.filter((c, i) => cards.findIndex(d => d.owner === c.owner) === i);

/** The seat each per-opponent target was chosen from, for its resolution check. */
export const perOpponentRefs = (state, spec, ids) => ids.map(cardId => {
  const hit = findPermanent(state, cardId);
  return { cardId, enteredAt: hit?.card.enteredAt ?? null, ...(spec?.perOpponent ? { seat: hit?.seat ?? null } : {}) };
});
