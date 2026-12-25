// "Return an enchantment card from your graveyard to your hand or unlock a
// locked door of a Room you control." (Ghostly Dancers): one of the two, picked
// as the ability resolves (CR 608.2d). Nothing is targeted. A door unlocked by
// an effect costs nothing, and its "When you unlock this door" triggers (CR 709.5).
import { doorFace, lockedDoors } from './rooms';
import { seatIsHuman, labelFor, zoneKey } from './seats';
import { applyMutations } from './mutations';
import { spellManaValue } from './delayedMana';

const valueOf = card => spellManaValue({ ...card, xValue: 0 });
const optionsOf = (state, seat, atom) => [
  ...(state[zoneKey(seat, 'Graveyard')] || []).filter(c => new RegExp(`\\b${atom.cardType}\\b`, 'i').test(c.typeLine || ''))
    .map(c => ({ label: `Return "${c.name}" to your hand`, worth: valueOf(c), mutations: [{ type: 'MOVE_CARD', cardId: c.instanceId, from: 'graveyard', to: 'hand', controller: seat }] })),
  ...(state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut).flatMap(c => lockedDoors(c).map(door => ({
    label: `Unlock "${doorFace(c, door).name}"`, worth: valueOf(doorFace(c, door)), mutations: [{ type: 'UNLOCK_DOOR', cardId: c.instanceId, door }] })))
];

/** The trigger resolved: a person picks, a computer seat takes what costs the most. */
export const resolveCardOrDoor = (state, item, atom, ctx) => {
  const seat = item.controller, name = item.card.originalCard?.name || item.card.name, options = optionsOf(state, seat, atom);
  if (options.length > 1 && seatIsHuman(state, seat)) return { handled: true, requests: [{ type: 'chooseOne', who: 'player', sourceCardName: name,
    labels: options.map(o => o.label), min: 1, max: 1, optionMutations: options.map(o => o.mutations) }] };
  const pick = [...options].sort((a, b) => b.worth - a.worth)[0];
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId),
    logHistory: [...(state.logHistory || []), pick ? `[Trigger] "${name}" resolves for ${labelFor(seat)}.` : `[Trigger] "${name}": no ${atom.cardType} card to return and no door to unlock.`] };
  return { handled: true, state: applyMutations(popped, pick?.mutations || [], seat, { ...ctx, resolvingCard: item.card }) };
};
