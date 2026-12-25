// EDHREC cluster 56 — the reanimation Auras (Animate Dead, Necromancy) and
// their shared leave-sacrifice, plus Necromancy's self-flash clause.
//
// Animate Dead is cast targeting a creature card in ANY graveyard ("Enchant
// creature card in a graveyard", CR 303.4). It resolves onto the battlefield
// attached to that graveyard card — the stamp `attachedToGraveyardCardId`
// keeps the CR 704.5m sweep off it while its entry trigger waits — and the
// trigger then returns the card to the battlefield under the Aura's
// controller's control and attaches the Aura to it. A card that left the
// graveyard in the meantime leaves the Aura attached to nothing, which the
// sweep bins. Necromancy's entry is the reanimation registry entry's; what
// the two share is the printed "When this Aura leaves the battlefield, that
// creature's controller sacrifices it", compiled as its own trigger and
// emitted through the attachment-memory host read (CR 608.2h).
//
// The shapes live in abilities.js (soleGraveyardAuraReturn,
// soleSacrificeAttachedCreature) and auras.js (the graveyard enchant scope);
// this module owns the two resolution rungs and the cast-time target spec.

import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { zoneKey, findPermanent, labelFor, liveSeats } from './seats';
import { graveyardCardOf } from './auras';
export { graveyardCardOf, awaitingGraveyardCard } from './auras';

const isCreatureCard = (card) => /\bcreature\b/i.test(String(card?.typeLine || ''));

/** The cast-time target of a graveyard Aura: a creature card in any live seat's graveyard. */
export const graveyardAuraTargetSpec = (card) => ({
  zone: 'graveyard', hint: 'creature card in a graveyard', sourceCard: card,
  legal: (candidate) => isCreatureCard(candidate)
});

export const graveyardAuraCandidates = (state) =>
  liveSeats(state).flatMap(seat => (state[zoneKey(seat, 'Graveyard')] || []).filter(isCreatureCard).map(card => ({ card, seat })))
    .map(({ card, seat }) => ({ ...card, owner: seat }));

const popped = (state, item) => ({ ...state, stack: (state.stack || []).filter(s => s.instanceId !== item.instanceId) });

/**
 * The Aura SPELL resolving: enters attached to its graveyard target (the
 * caller has already fizzled a spell whose target left). `card` is the
 * resolving Aura; the stamps ride the entering card as attachAuraOnResolve's do.
 */
export const resolveGraveyardAuraSpell = ({ state, item, card, controller, ctx }) => {
  const target = graveyardCardOf(state, item.targetCardId);
  const entering = { ...card, attachedToGraveyardCardId: target.card.instanceId, attachedToName: target.card.name };
  delete entering.attachedTo; delete entering.attachedToPlayer; delete entering.attachRefused;
  const next = applyMutations({ ...popped(state, item), logHistory: [...state.logHistory,
    `[Spell] "${card.name}" enters attached to "${target.card.name}" in ${labelFor(target.seat)}'s graveyard.`] }, [], controller,
  { ...ctx, resolvingCard: entering });
  return { handled: true, state: next };
};

/**
 * The entry trigger: "if it's on the battlefield" is the intervening-if — an
 * Aura that already left does nothing; the graveyard card returns under the
 * Aura controller's control and the Aura attaches to it.
 */
export const resolveGraveyardAuraReturn = ({ state, item, card, controller, ctx }) => {
  const original = card.originalCard || card;
  const live = findPermanent(state, original.instanceId);
  const aura = live && (live.card.enteredAt ?? null) === (original.enteredAt ?? null) && !live.card.phasedOut ? live : null;
  if (!aura) {
    return { handled: true, state: applyMutations({ ...popped(state, item), logHistory: [...state.logHistory,
      `[Trigger] "${original.name}" is no longer on the battlefield — nothing returns.`] }, [], controller, { ...ctx, resolvingCard: card }) };
  }
  const target = graveyardCardOf(state, aura.card.attachedToGraveyardCardId);
  const auraKey = zoneKey(aura.seat, 'Battlefield');
  if (!target || !isCreatureCard(target.card)) {
    const unstamped = { ...popped(state, item), [auraKey]: state[auraKey].map(c => {
      if (c.instanceId !== aura.card.instanceId) return c;
      const bare = { ...c }; delete bare.attachedToGraveyardCardId; delete bare.attachedToName; return bare;
    }), logHistory: [...state.logHistory, `[Trigger] "${original.name}": the creature card it enchanted has left the graveyard — the Aura is attached to nothing.`] };
    return { handled: true, state: applyMutations(unstamped, [], controller, { ...ctx, resolvingCard: card }) };
  }
  const tapped = !!card.ability?.effects?.[0]?.tapped;
  let next = applyMutations({ ...popped(state, item), logHistory: [...state.logHistory,
    `[Trigger] "${original.name}": ${labelFor(controller)} returns "${target.card.name}" from ${labelFor(target.seat)}'s graveyard to the battlefield${tapped ? ' tapped' : ''} and attaches "${original.name}" to it.`] },
  [{ type: 'MOVE_CARD', cardId: target.card.instanceId, to: 'battlefield', controller, ...(tapped ? { tapped } : {}) }], controller,
  { ...ctx, deferStateBasedActions: true, deferTriggerAnnouncement: true });
  const returned = findPermanent(next, target.card.instanceId);
  if (returned && isCreatureCard(returned.card)) {
    next = { ...next, [auraKey]: (next[auraKey] || []).map(c => {
      if (c.instanceId !== aura.card.instanceId) return c;
      const attached = { ...c, attachedTo: returned.card.instanceId, attachedToName: returned.card.name };
      delete attached.attachedToGraveyardCardId; delete attached.attachRefused; return attached;
    }) };
  } else {
    next = { ...next, [auraKey]: (next[auraKey] || []).map(c => {
      if (c.instanceId !== aura.card.instanceId) return c;
      const bare = { ...c }; delete bare.attachedToGraveyardCardId; delete bare.attachedToName; return bare;
    }) };
  }
  return { handled: true, state: applyMutations(next, [], controller, { ...ctx, resolvingCard: card }) };
};

/** The practice seat's Animate Dead target: the most expensive creature card in any graveyard. */
export const aiGraveyardAuraTarget = (state) => {
  const statics = computeStatics(state);
  const pool = graveyardAuraCandidates(state).filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
  return pool.sort((a, b) => (Number(b.cmc) || 0) - (Number(a.cmc) || 0))[0] || null;
};
