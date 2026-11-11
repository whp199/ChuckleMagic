// EDHREC cluster 538 — champion (CR 702.72): "Champion an [object]" is "When
// this permanent enters, sacrifice it unless you exile another [object] you
// control" and "When this permanent leaves the battlefield, return the exiled
// card to the battlefield under its owner's control."
//
// The entry trigger is resolved here: the human chooses the permanent to
// exile, or none and sacrifices; an engine seat exiles its cheapest one. The
// exile carries the linked stamp (engine/linkedExile.js), which the leave
// trigger's "the exiled card" reads back. A champion that has already left
// exiles nothing — the card would never return.

import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { creatureTypeNames } from './creatureTypeEffects';
import { exiledByStamp } from './linkedExile';
import { zoneKey, seatIsHuman, labelFor, findPermanent } from './seats';
import { registerResumer } from './resumers';

export { championTypesOf } from './championShape';

/** The other permanents `controller` may exile for `source`'s champion. */
export const championCandidates = (state, controller, source, types) => {
  const statics = computeStatics(state);
  return (state[zoneKey(controller, 'Battlefield')] || []).filter(c => c.instanceId !== source?.instanceId && !c.phasedOut &&
    (types.includes('creature') ? /\bcreature\b/i.test(effectiveTypeLine(c, statics)) : creatureTypeNames(c, statics).some(t => types.includes(t))));
};

const liveSource = (state, item) => {
  const original = item.card.originalCard || item.card, live = findPermanent(state, original.instanceId);
  return live && (live.card.enteredAt ?? null) === (original.enteredAt ?? null) ? live.card : null;
};

const finish = (state, item, id, ctx) => {
  const current = state.stack.find(i => i.instanceId === item.instanceId);
  if (!current) return state;
  const controller = current.controller, source = liveSource(state, current), name = current.card.originalCard?.name || current.card.name;
  const types = current.card.ability.effects[0].types;
  const popped = { ...state, stack: state.stack.filter(i => i !== current) };
  const log = line => ({ ...popped, logHistory: [...popped.logHistory, line] });
  if (!source) return log(`[Champion] "${name}" is no longer on the battlefield — nothing is exiled.`);
  const exiled = id ? championCandidates(state, controller, source, types).find(c => c.instanceId === id) : null;
  if (!exiled) return applyMutations(log(`[Champion] ${labelFor(controller)} exiles nothing — "${name}" is sacrificed.`),
    [{ type: 'SACRIFICE_ALL', filter: { side: controller, cardIds: [source.instanceId] } }], controller, { ...ctx, resolvingCard: null, forceStackTriggers: true });
  return applyMutations(log(`[Champion] ${labelFor(controller)} exiles "${exiled.name}" — it returns when "${name}" leaves the battlefield.`),
    [{ type: 'MOVE_CARD', cardId: exiled.instanceId, to: 'exile', exiledBy: exiledByStamp(source) }], controller, { ...ctx, resolvingCard: null, forceStackTriggers: true });
};
registerResumer('champion', (request, ctx) => ({ decide: () => null, settle: (state, answers) =>
  finish(state, request.payload.item, (answers.at(-1)?.answer || [])[0] || null, ctx) }));

export const resolveChampion = (state, item, ctx = {}) => {
  const controller = item.controller, source = liveSource(state, item), types = item.card.ability.effects[0].types;
  const cards = source ? championCandidates(state, controller, source, types) : [];
  if (!cards.length || !seatIsHuman(state, controller)) {
    // The cheapest one; a token before a card of the same cost.
    const least = [...cards].sort((a, b) => (a.cmc || 0) - (b.cmc || 0) || Number(!!b.isToken) - Number(!!a.isToken))[0];
    return { handled: true, state: finish(state, item, least?.instanceId || null, ctx) };
  }
  const noun = types.includes('creature') ? 'creature' : types.join(' or ');
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller, who: controller, audience: controller,
    sourceCardName: source.name, cards, selectableIds: cards.map(c => c.instanceId), min: 0, max: 1,
    prompt: `Champion: exile another ${noun} you control — it returns when "${source.name}" leaves the battlefield. Choose none to sacrifice "${source.name}".`,
    resumeKey: 'champion', remainingSeats: [], answers: [], payload: { item } } } };
};
