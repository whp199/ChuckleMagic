// EDHREC cluster 538 — enlist (CR 702.154): "As this creature attacks, you may
// tap up to one untapped creature you control that you didn't choose to
// attack with and that either has haste or has been under your control
// continuously since this turn began. When you do, this creature gets +X/+0
// until end of turn, where X is the tapped creature's power."
//
// Read, like exert, as an attack trigger whose cost is the tap: the human is
// asked which creature (or none); an engine seat enlists its strongest idle
// creature; the pump is applied with the tap. "Whenever this creature
// enlists a creature" (Guardian of New Benalia) is the `enlisted` event.

import { applyMutations } from './mutations';
import { emitEvent } from './events';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { zoneKey, seatIsHuman, labelFor, findPermanent } from './seats';
import { registerResumer } from './resumers';
import { hasKeywordWithStatics } from '../services/rules';

/** The creatures `controller` may tap for `source`'s enlist: untapped, not attacking, not summoning-sick (or hasty). */
export const enlistCandidates = (state, controller, source) => {
  const statics = computeStatics(state);
  return (state[zoneKey(controller, 'Battlefield')] || []).filter(c => c.instanceId !== source?.instanceId && !c.tapped && !c.phasedOut && !c.attacking &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && (!c.summoningSickness || hasKeywordWithStatics(c, 'haste', statics)));
};

const liveSource = (state, item) => {
  const original = item.card.originalCard || item.card, live = findPermanent(state, original.instanceId);
  return live && !live.card.phasedOut && (live.card.enteredAt ?? null) === (original.enteredAt ?? null) ? live.card : null;
};

const finish = (state, item, id, ctx) => {
  const current = state.stack.find(i => i.instanceId === item.instanceId);
  if (!current) return state;
  const controller = current.controller, source = liveSource(state, current), name = current.card.originalCard?.name || current.card.name;
  const popped = { ...state, stack: state.stack.filter(i => i !== current) };
  const log = line => ({ ...popped, logHistory: [...popped.logHistory, line] });
  if (!source) return log(`[Enlist] "${name}" is no longer on the battlefield — nothing is enlisted.`);
  const enlisted = id ? enlistCandidates(state, controller, source).find(c => c.instanceId === id) : null;
  if (!enlisted) return log(`[Enlist] ${labelFor(controller)} enlists no creature for "${name}".`);
  const power = Math.max(0, Number(effectiveStats(state, enlisted).power) || 0);
  const tapped = applyMutations(log(`[Enlist] ${labelFor(controller)} taps "${enlisted.name}" — "${name}" gets +${power}/+0 until end of turn.`),
    [{ type: 'TAP_UNTAP_CARD', cardId: enlisted.instanceId, tapped: true }, ...(power > 0 ? [{ type: 'GRANT_TEMP', cardIds: [source.instanceId], tempPower: power, tempToughness: 0 }] : [])],
    controller, { ...ctx, resolvingCard: null });
  return emitEvent(tapped, { type: 'enlisted', controller, subject: source, payload: { enlistedId: enlisted.instanceId } }, { ...ctx, forceStackTriggers: true }).state;
};
registerResumer('enlist', (request, ctx) => ({ decide: () => null, settle: (state, answers) =>
  finish(state, request.payload.item, (answers.at(-1)?.answer || [])[0] || null, ctx) }));

export const resolveEnlist = (state, item, ctx = {}) => {
  const controller = item.controller, source = liveSource(state, item);
  const cards = source ? enlistCandidates(state, controller, source) : [];
  if (!cards.length || !seatIsHuman(state, controller)) {
    // The strongest idle creature, when it adds anything.
    const best = [...cards].sort((a, b) => effectiveStats(state, b).power - effectiveStats(state, a).power || (a.cmc || 0) - (b.cmc || 0))[0];
    return { handled: true, state: finish(state, item, best && effectiveStats(state, best).power > 0 ? best.instanceId : null, ctx) };
  }
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'cards', controller, who: controller, audience: controller,
    sourceCardName: source.name, cards, selectableIds: cards.map(c => c.instanceId), min: 0, max: 1,
    prompt: `Enlist: you may tap an untapped creature that isn't attacking — "${source.name}" gets +X/+0 until end of turn, where X is its power. Choose none to decline.`,
    resumeKey: 'enlist', remainingSeats: [], answers: [], payload: { item } } } };
};
