// EDHREC cluster 223 — soulbond (CR 702.95): "You may pair this creature with
// another unpaired creature when either of them enters. They remain paired for
// as long as you control both of them."
//
// Two triggered abilities (abilities.js splits the keyword line): "When this
// creature enters, if you control both it and another unpaired creature, you
// may pair it with one" and "Whenever another creature you control enters,
// if both it and this creature are unpaired, you may pair them" — each an
// intervening if, re-checked as it resolves. The human chooses in the card
// panel (a resolution choice, min 0); an engine seat pairs with its biggest
// creature. A pair is `pairedWith: { id, enteredAt }` on both objects;
// `sweepSoulbondPairs` (state-based, sba.js) unpairs a pair whose partner is
// gone, a new object, under another controller or no longer a creature.
//
// "As long as ~ is paired with another creature, each of those creatures has
// … / both creatures get …" is served through the attachment grants: each
// such sentence is read as "Equipped creature …" granted to the source and
// to its partner (statics.js pairGrantSources).
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {seatIsHuman,zoneKey,labelFor,findPermanent,seatsOf} from './seats';
import {computeStatics,effectiveStats} from './statics';
import {isCreature,live,soulbondCandidates,soulbondConditionHolds} from './soulbondShape';

const pair = (state, a, b, controller) => {
  const key = zoneKey(controller, 'Battlefield');
  const next = { ...state, [key]: (state[key] || []).map(c => c.instanceId === a.instanceId ? { ...c, pairedWith: { id: b.instanceId, enteredAt: b.enteredAt ?? null } }
    : c.instanceId === b.instanceId ? { ...c, pairedWith: { id: a.instanceId, enteredAt: a.enteredAt ?? null } } : c) };
  return { ...next, logHistory: [...(next.logHistory || []), `[Soulbond] ${labelFor(controller)} pairs "${a.name}" with "${b.name}".`] };
};

const pop = (state, item) => ({ ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) });

const settle = (state, item, chosenId, ctx) => {
  const { mode } = item.card.ability.effects[0];
  const source = item.card.originalCard;
  const subject = item.triggerContext?.subject || null;
  let next = pop(state, item);
  if (!soulbondConditionHolds(next, source, item.controller, mode, subject) || !chosenId)
    return { ...next, logHistory: [...(next.logHistory || []), `[Soulbond] "${source?.name}" is not paired.`] };
  const self = live(next, source).card;
  const partner = (next[zoneKey(item.controller, 'Battlefield')] || []).find(c => c.instanceId === chosenId);
  const legal = mode === 'self' ? soulbondCandidates(next, self, item.controller).some(c => c.instanceId === chosenId) : chosenId === subject?.instanceId;
  if (!partner || !legal) return next;
  next = pair(next, self, partner, item.controller);
  return applyMutations(next, [], item.controller, { ...ctx, resolvingCard: null });
};

registerResumer('soulbond', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => settle(state, request.payload.item, answers.at(-1)?.answer?.[0] || null, ctx) }));

/** The trigger's resolution: the human is asked; an engine seat pairs with its biggest creature. */
export const resolveSoulbond = (state, item, ctx = {}) => {
  const { mode } = item.card.ability.effects[0];
  const source = item.card.originalCard;
  const subject = item.triggerContext?.subject || null;
  if (!soulbondConditionHolds(state, source, item.controller, mode, subject))
    return { handled: true, state: { ...pop(state, item), logHistory: [...(state.logHistory || []), `[Soulbond] "${source?.name}" can no longer pair — nothing happens.`] } };
  const cards = mode === 'self' ? soulbondCandidates(state, live(state, source).card, item.controller) : [findPermanent(state, subject.instanceId).card];
  if (!seatIsHuman(state, item.controller)) {
    const best = [...cards].sort((a, b) => effectiveStats(state, b).power - effectiveStats(state, a).power)[0];
    return { handled: true, state: settle(state, item, best?.instanceId || null, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', cards, min: 0, max: 1,
    controller: item.controller, who: item.controller, audience: item.controller, sourceCardName: source?.name,
    choiceLabel: 'pair a creature', prompt: mode === 'self'
      ? `You may pair "${source?.name}" with another unpaired creature you control.` : `You may pair "${source?.name}" with "${cards[0].name}".`,
    resumeKey: 'soulbond', remainingSeats: [], answers: [], payload: { item, stage: 'soulbond' } } } };
};

/** State-based: unpair every pair that no longer holds (CR 702.95c). Same state when nothing changed. */
export const sweepSoulbondPairs = (state) => {
  let next = state, logs = [];
  const statics = computeStatics(state);
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Battlefield');
    const field = next[key] || [];
    if (!field.some(c => c.pairedWith)) continue;
    const broken = field.filter(c => {
      if (!c.pairedWith) return false;
      const partner = field.find(p => p.instanceId === c.pairedWith.id && (p.enteredAt ?? null) === (c.pairedWith.enteredAt ?? null) && p.pairedWith?.id === c.instanceId);
      return !partner || !isCreature(c, statics) || !isCreature(partner, statics);
    });
    if (!broken.length) continue;
    const ids = new Set(broken.map(c => c.instanceId));
    next = { ...next, [key]: field.map(c => { if (!ids.has(c.instanceId)) return c; const rest = { ...c }; delete rest.pairedWith; return rest; }) };
    logs.push(...broken.map(c => `[Soulbond] "${c.name}" is no longer paired.`));
  }
  return next === state ? state : { ...next, logHistory: [...(next.logHistory || []), ...logs] };
};
