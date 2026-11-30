// EDHREC cluster 554 — kinship (Morningtide's ability word): "At the
// beginning of your upkeep, you may look at the top card of your library. If
// it shares a creature type with this creature, you may reveal it. If you do,
// <payoff>." The look is its controller's alone: a human is shown the card in
// a view-only choice and picks it to reveal; an engine seat's look leaves the
// same log line whether the card fits or not, so declining tells the table
// nothing. A reveal is public, then the payoff happens. A changeling is every
// creature type, in the library and on the battlefield (CR 702.73a); the
// creature's types are its own as the trigger resolves, or as it last existed.

import { zoneKey, labelFor, seatIsHuman, findPermanent } from './seats';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { toMutations } from './abilities';
import { computeStatics, effectiveStats } from './statics';
import { creatureTypeNames } from './creatureTypeEffects';
import { effectiveTypeLine } from './replacements';

export const kinshipShape = ability => ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'kinship' ? ability.effects[0] : null;

const sourceOf = (state, item) => {
  const original = item.card.originalCard || item.card, live = findPermanent(state, original.instanceId)?.card;
  return live && (live.enteredAt ?? null) === (original.enteredAt ?? null) ? live : original;
};
/** The top card and whether it shares a creature type with the source. */
export const kinshipLook = (state, item) => {
  const top = (state[zoneKey(item.controller, 'Library')] || [])[0] || null, statics = computeStatics(state);
  const types = creatureTypeNames(sourceOf(state, item), statics);
  return { top, shares: !!top && creatureTypeNames(top, statics).some(type => types.includes(type)) };
};

// An engine seat reveals what fits, except a sweep that would take more of its
// own creatures than the table's.
const worthRevealing = (state, item, shape) => {
  const sweep = shape.then.find(e => e.kind === 'massDamage');
  if (!sweep) return true;
  const statics = computeStatics(state), dies = c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && !c.phasedOut && effectiveStats(state, c).toughness - (c.damageMarked || 0) <= sweep.amount;
  const own = (state[zoneKey(item.controller, 'Battlefield')] || []).filter(dies).length;
  const theirs = Object.keys(state.seats || {}).filter(s => s !== item.controller).reduce((n, s) => n + (state[zoneKey(s, 'Battlefield')] || []).filter(dies).length, 0);
  return theirs > own;
};

const finish = (state, itemId, reveal, ctx) => {
  const item = state.stack.find(i => i.instanceId === itemId);
  if (!item) return state;
  const shape = kinshipShape(item.card.ability), source = sourceOf(state, item), who = labelFor(item.controller), { top, shares } = kinshipLook(state, item);
  const popped = { ...state, stack: state.stack.filter(i => i !== item) };
  if (!top) return { ...popped, logHistory: [...popped.logHistory, `[Kinship] "${source.name}": ${who} has no card in their library to look at.`] };
  if (!reveal || !shares) return { ...popped, logHistory: [...popped.logHistory, `[Kinship] "${source.name}": ${who} looks at the top card of their library and does not reveal it.`] };
  return applyMutations({ ...popped, logHistory: [...popped.logHistory, `[Kinship] "${source.name}": ${who} reveals "${top.name}", which shares a creature type with it.`] },
    toMutations({ effects: shape.then }, { controller: item.controller, sourceCard: source, state: popped }), item.controller, { ...ctx, resolvingCard: null, forceStackTriggers: true });
};
registerResumer('kinship', (request, ctx) => ({ decide: () => null, settle: (state, answers) => {
  const ids = answers.at(-1)?.answer || [], item = state.stack.find(i => i.instanceId === request.payload.itemId);
  const look = item ? kinshipLook(state, item) : {};
  return finish(state, request.payload.itemId, ids.length === 1 && look.shares && ids[0] === look.top?.instanceId, ctx);
} }));

/** The human's look, rebuilt from the stack item and the library (the capture check reads it too), or null. */
export const expectedKinshipRequest = (state, item) => {
  if (!item?.card?.isTrigger || !kinshipShape(item.card.ability) || !seatIsHuman(state, item.controller)) return null;
  const { top, shares } = kinshipLook(state, item), name = sourceOf(state, item).name;
  return top ? { type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    sourceCardName: name, cards: [top], min: 0, max: shares ? 1 : 0,
    prompt: shares ? `Kinship: the top card of your library shares a creature type with ${name}. Choose it to reveal it, or none to keep it hidden.`
      : `Kinship: the top card of your library shares no creature type with ${name}.`,
    resumeKey: 'kinship', remainingSeats: [], answers: [], payload: { itemId: item.instanceId } } : null;
};

export const resolveKinship = (state, item, ctx = {}) => {
  const { shares } = kinshipLook(state, item), request = expectedKinshipRequest(state, item);
  if (!request) return { handled: true, state: finish(state, item.instanceId, shares && worthRevealing(state, item, kinshipShape(item.card.ability)), ctx) };
  return { handled: true, state: { ...state, pendingResolutionChoice: request } };
};
