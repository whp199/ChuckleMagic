// Myriad's printed and granted instances trigger separately. All tokens of
// one instance enter together, after the optional choices have been made.
import { compileAbilities } from './abilities';
import { computeStatics } from './statics';
import { effectiveTypeLine, extraTriggerTimes } from './replacements';
import { findPermanent, opponentsOf, isEliminated, seatIsHuman, labelFor } from './seats';
import { tokenCopySpec } from './tokens';
import { applyMutations } from './mutations';
import { generateInstanceId } from '../services/gameEngine';
import { turnOrdinal } from './phases';
import { registerResumer } from './resumers';

const sourceOf = (state, item) => {
  const original = item.card.originalCard, live = findPermanent(state, original?.instanceId)?.card;
  return live && !live.phasedOut && (live.enteredAt ?? null) === (original?.enteredAt ?? null)
    ? live : item.triggerContext?.sourceLastKnown || original;
};

export const myriadTriggersFor = (state, event, makeItem) => {
  if (event.type !== 'attack' || !event.subject || isEliminated(state, event.controller)) return [];
  const source = event.subject, statics = computeStatics(state), rec = statics.get(source.instanceId);
  if (source.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(source, statics)) || rec?.lostKeywords?.includes('myriad')) return [];
  const own = rec?.losesAbilities ? 0 : compileAbilities(source).filter(a => a.keyword === 'myriad').length;
  const count = own + (rec?.myriadInstances || 0), items = [];
  for (let i = 0; i < count; i++) {
    const ability = { id: `${source.instanceId}#myriad.${i}`, kind: 'triggered', keyword: 'myriad',
      trigger: 'Whenever this creature attacks', raw: 'Myriad', costs: [], effects: [{ kind: 'myriad' }], confidence: 'exact' };
    for (let n = 0; n <= extraTriggerTimes(state, source, event.controller, event, statics); n++)
      items.push(makeItem(source, event.controller, event, ability));
  }
  return items;
};

export const expectedMyriadRequest = (state, item) => {
  if (item?.card?.ability?.keyword !== 'myriad' || !item.card.originalCard?.instanceId || isEliminated(state, item.controller)) return null;
  const source = sourceOf(state, item), previous = item.triggerContext?.subject;
  const defender = source?.attackingPlayer || previous?.attackingPlayer || item.triggerContext?.payload?.defender;
  const facingSeats = opponentsOf(state, item.controller).filter(side => side !== defender);
  if (!facingSeats.length) return null;
  return { type: 'resolutionChoice', kind: 'options', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: item.card.originalCard.name, resumeKey: 'myriad', remainingSeats: [], answers: [],
    choiceLabel: 'opponent', multiple: true, min: 0, max: facingSeats.length,
    labels: facingSeats.map(side => `Create a token to attack ${labelFor(side)} or one of their planeswalkers`),
    choiceNote: 'Choose which opponents to create a copy for. The tokens enter together and are exiled at end of combat.',
    payload: { itemId: item.instanceId, facingSeats } };
};

const finish = (state, item, selected, ctx) => {
  const source = sourceOf(state, item), groupId = generateInstanceId('myriad');
  const tokens = selected.filter(side => opponentsOf(state, item.controller).includes(side)).map(side => ({
    ...tokenCopySpec(source, { controller: item.controller }), tapped: true, attacking: true,
    defender: side, chooseDefender: true,
    delayedDeparture: { action: 'exile', at: 'endCombat', turn: turnOrdinal(state), group: true, groupId, sourceName: source.name }
  }));
  return applyMutations({ ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, `[Myriad] ${labelFor(item.controller)} creates copies for ${selected.map(labelFor).join(', ') || 'no opponents'}.`] },
  tokens.length ? [{ type: 'CREATE_TOKEN_BATCH', tokens }] : [], item.controller,
  { ...ctx, resolvingCard: null, forceStackTriggers: true });
};

registerResumer('myriad', (request, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const item = state.stack.find(i => i.instanceId === request.payload.itemId);
  if (!item) return state;
  const answer = answers.at(-1)?.answer, indices = Array.isArray(answer) ? answer : Number.isInteger(answer) ? [answer] : [];
  if (new Set(indices).size !== indices.length || indices.some(i => !Number.isInteger(i) || i < 0 || i >= request.payload.facingSeats.length))
    return { ...state, pendingResolutionChoice: request };
  return finish(state, item, indices.map(i => request.payload.facingSeats[i]), ctx);
} }));

export const resolveMyriad = (state, item, ctx = {}) => {
  const request = expectedMyriadRequest(state, item);
  return { handled: true, state: request && seatIsHuman(state, item.controller)
    ? { ...state, pendingResolutionChoice: request } : finish(state, item, request?.payload.facingSeats || [], ctx) };
};
