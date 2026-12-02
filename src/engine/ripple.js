// EDHREC cluster 562 — Ripple N (CR 702.60):
// "When you cast this spell, you may reveal the top N cards of your library,
// or, if there are fewer than N cards in your library, you may reveal all the
// cards in your library. If you reveal cards from your library this way, you
// may cast any of those cards with the same name as this spell without paying
// their mana costs, and put all revealed cards not cast this way on the bottom
// of your library in any order."
//
// Also serves Thrumming Stone's static grant: "Spells you cast have ripple 4."

import { zoneKey, labelFor, seatIsHuman } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { registerResumer } from './resumers';
import { applyMutations } from './mutations';
import { generateInstanceId } from '../services/gameEngine';

const RIPPLE_LINE = /^ripple\s+(\d+)\.?$/i;
const RIPPLE_GRANT_LINE = /^spells you cast have ripple\s+(\d+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a Ripple N keyword line? */
export const isRippleLine = line => RIPPLE_LINE.test(stripReminder(line));

/** Is this printed line a static Ripple N grant ("Spells you cast have ripple N.")? */
export const isRippleGrantLine = line => RIPPLE_GRANT_LINE.test(stripReminder(line));

const printedRipplesOf = card => {
  const out = [];
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = RIPPLE_LINE.exec(stripReminder(line));
    if (m && Number(m[1]) > 0) out.push(Number(m[1]));
  }
  return out;
};

const grantedRipplesOf = card => {
  const out = [];
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = RIPPLE_GRANT_LINE.exec(stripReminder(line));
    if (m && Number(m[1]) > 0) out.push(Number(m[1]));
  }
  return out;
};

/**
 * All ripple N values a cast spell has — printed lines plus any active
 * "Spells you cast have ripple N." grants on its controller's battlefield.
 */
export const rippleValuesFor = (state, item) => {
  if (!item?.card || item.card.isAbility || item.card.isTrigger || (item.card.isCopy && !item.castFrom)) return [];
  const printed = printedRipplesOf(item.card);
  const grantors = (state?.[zoneKey(item.controller, 'Battlefield')] || [])
    .filter(c => !c.phasedOut)
    .map(c => [c, grantedRipplesOf(c)])
    .filter(([, values]) => values.length > 0);
  if (!grantors.length) return printed;
  const statics = computeStatics(state);
  const granted = grantors
    .filter(([c]) => !hasLostAllAbilities(statics, c))
    .flatMap(([, values]) => values);
  return [...printed, ...granted];
};

/** Trigger stack items created when `item` is cast (CR 702.60a-b). */
export const rippleTriggersFor = (state, item) => rippleValuesFor(state, item).map(count => ({
  instanceId: generateInstanceId('ripple'),
  controller: item.controller,
  isTrigger: true,
  card: {
    instanceId: generateInstanceId('trigger'),
    name: `${item.card.name} Ripple ${count}`,
    typeLine: 'Triggered Ability',
    manaCost: '',
    isTrigger: true,
    originalCard: item.card,
    ripple: { count, spellName: item.card.name, sourceName: item.card.name },
    rulesText: `You may reveal the top ${count} cards of your library. You may cast spells with the same name as "${item.card.name}" from among those cards without paying their mana costs. Put the rest on the bottom of your library in any order.`
  }
}));

const popTrigger = (state, itemId) => ({
  ...state,
  stack: (state.stack || []).filter(i => i.instanceId !== itemId)
});

/** Rebuild the human's "you may reveal the top N cards" prompt from state and the stack item. */
export const expectedRippleMayRequest = (state, item) => {
  if (!item?.card?.isTrigger || !item.card.ripple || !seatIsHuman(state, item.controller)) return null;
  const library = state[zoneKey(item.controller, 'Library')] || [];
  if (!library.length) return null;
  const { count, sourceName } = item.card.ripple;
  const showing = Math.min(count, library.length);
  return {
    type: 'resolutionChoice',
    kind: 'options',
    controller: item.controller,
    who: item.controller,
    audience: item.controller,
    sourceCardName: sourceName || item.card.name,
    prompt: `Ripple ${count}: you may reveal the top ${showing} card(s) of your library.`,
    labels: [`Reveal the top ${showing} card(s) of your library`, 'Decline'],
    min: 1,
    max: 1,
    resumeKey: 'rippleMay',
    remainingSeats: [],
    answers: [],
    payload: { itemId: item.instanceId }
  };
};

/** Rebuild the human's bottom-of-library ordering prompt from the marked Exile cards. */
export const expectedRippleBottomRequest = (state, controller, itemId, sourceCardName) => {
  if (!state || !controller || !itemId || !seatIsHuman(state, controller)) return null;
  const cards = (state[zoneKey(controller, 'Exile')] || []).filter(c => c.rippleOrderOf === itemId);
  if (cards.length < 2) return null;
  return {
    type: 'resolutionChoice',
    kind: 'cards',
    orderCards: true,
    controller,
    who: controller,
    audience: controller,
    sourceCardName: sourceCardName || 'Ripple',
    orderTitle: `${sourceCardName || 'Ripple'} — Bottom of Library`,
    orderInstruction: 'on the bottom of your library — your FIRST pick goes above the rest (drawn sooner)',
    prompt: `Ripple: put ${cards.length} uncast revealed card(s) on the bottom of your library in any order.`,
    cards,
    min: cards.length,
    max: cards.length,
    resumeKey: 'rippleBottomOrder',
    remainingSeats: [],
    answers: [],
    payload: { itemId, sourceCardName: sourceCardName || 'Ripple' }
  };
};

/** Park or commit uncast revealed Ripple cards onto the bottom of `controller`'s library. */
export const parkRippleBottomOrder = (state, controller, itemId, sourceCardName) => {
  const req = expectedRippleBottomRequest(state, controller, itemId, sourceCardName);
  if (req) return { ...state, pendingResolutionChoice: req };
  const exKey = zoneKey(controller, 'Exile'), libKey = zoneKey(controller, 'Library');
  const moving = (state[exKey] || []).filter(c => c.rippleOrderOf === itemId).map(c => {
    const clean = { ...c };
    delete clean.rippleOrderOf;
    delete clean.castPermission;
    return clean;
  });
  if (!moving.length) return state;
  return {
    ...state,
    [exKey]: (state[exKey] || []).filter(c => c.rippleOrderOf !== itemId),
    [libKey]: [...(state[libKey] || []), ...moving],
    logHistory: [...(state.logHistory || []), `[Ripple] "${sourceCardName}": ${labelFor(controller)} puts ${moving.length} uncast card(s) on the bottom of their library.`]
  };
};

const beginRippleReveal = (state, item, ctx = {}) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller;
  const libKey = zoneKey(side, 'Library'), exKey = zoneKey(side, 'Exile');
  const library = state[libKey] || [];
  const { count, spellName, sourceName } = item.card.ripple;
  const taken = library.slice(0, Math.max(0, count));
  if (!taken.length) {
    const popped = popTrigger(state, item.instanceId);
    const said = { ...popped, logHistory: [...(popped.logHistory || []), `[Ripple] "${sourceName}": ${labelFor(side)} has no cards in their library to reveal.`] };
    return applyMutations(said, [], side, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
  }
  const candidates = taken.filter(c => !/\bland\b/i.test(c.typeLine || '') && c.name === spellName);
  const candIds = new Set(candidates.map(c => c.instanceId));
  const revealed = taken.map(c => candIds.has(c.instanceId)
    ? { ...c, castPermission: { by: side, free: true, resolutionOnly: item.instanceId, sourceName, castFrom: 'library' } }
    : { ...c, rippleOrderOf: item.instanceId });
  const logLine = `[Ripple] "${sourceName}": ${labelFor(side)} reveals ${taken.map(c => `"${c.name}"`).join(', ')}.`;
  if (candidates.length > 0) {
    return {
      ...state,
      [libKey]: library.slice(taken.length),
      [exKey]: [...(state[exKey] || []), ...revealed],
      pendingResolutionCast: {
        controller: side,
        libraryOwner: side,
        sourceItemId: item.instanceId,
        sourceCardName: sourceName,
        multiple: true,
        ripple: { spellName, count },
        cardIds: candidates.map(c => c.instanceId),
        exiledIds: taken.map(c => c.instanceId),
        cleanup: 'bottom'
      },
      logHistory: [...(state.logHistory || []), logLine]
    };
  }
  const popped = {
    ...popTrigger(state, item.instanceId),
    [libKey]: library.slice(taken.length),
    [exKey]: [...(state[exKey] || []), ...revealed],
    logHistory: [...(state.logHistory || []), logLine]
  };
  const next = parkRippleBottomOrder(popped, side, item.instanceId, sourceName);
  if (next.pendingResolutionChoice) return next;
  return applyMutations(next, [], side, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
};

registerResumer('rippleMay', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    if (!item?.card?.ripple) return state;
    const answer = answers.at(-1)?.answer;
    if (answer !== 0) {
      const popped = popTrigger(state, item.instanceId);
      const said = {
        ...popped,
        logHistory: [...(popped.logHistory || []), `[Ripple] "${item.card.ripple.sourceName}": ${labelFor(item.controller)} declines to reveal.`]
      };
      return applyMutations(said, [], item.controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
    }
    return beginRippleReveal(state, item, ctx);
  }
}));

registerResumer('rippleBottomOrder', (request, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const { itemId, sourceCardName } = request.payload || {};
    const controller = request.controller;
    const expected = expectedRippleBottomRequest(state, controller, itemId, sourceCardName);
    if (!expected) return state;
    const ids = answers.at(-1)?.answer || [];
    const expectedIds = expected.cards.map(c => c.instanceId);
    if (!Array.isArray(ids) || ids.length !== expectedIds.length || new Set(ids).size !== ids.length ||
        !expectedIds.every(id => ids.includes(id))) {
      return { ...state, pendingResolutionChoice: expected };
    }
    const exKey = zoneKey(controller, 'Exile'), libKey = zoneKey(controller, 'Library');
    const byId = new Map((state[exKey] || []).filter(c => c.rippleOrderOf === itemId).map(c => [c.instanceId, c]));
    const ordered = ids.map(id => {
      const clean = { ...byId.get(id) };
      delete clean.rippleOrderOf;
      delete clean.castPermission;
      return clean;
    });
    const next = {
      ...state,
      [exKey]: (state[exKey] || []).filter(c => c.rippleOrderOf !== itemId),
      [libKey]: [...(state[libKey] || []), ...ordered],
      logHistory: [...(state.logHistory || []), `[Ripple] "${sourceCardName}": ${labelFor(controller)} puts ${ordered.length} uncast card(s) on the bottom of their library.`]
    };
    return applyMutations(next, [], controller, { ...ctx, resolvingCard: null, deferStateBasedActions: false });
  }
}));

/** Resolve a Ripple N trigger on the stack. */
export const resolveRipple = (state, item, ctx = {}) => {
  if (!item?.card?.isTrigger || !item.card.ripple) return { handled: false };
  const side = item.controller;
  const library = state[zoneKey(side, 'Library')] || [];
  if (!library.length) {
    const popped = popTrigger(state, item.instanceId);
    const said = {
      ...popped,
      logHistory: [...(popped.logHistory || []), `[Ripple] "${item.card.ripple.sourceName}": ${labelFor(side)} has no cards in their library to reveal.`]
    };
    return { handled: true, state: applyMutations(said, [], side, { ...ctx, resolvingCard: null, deferStateBasedActions: false }) };
  }
  const ask = expectedRippleMayRequest(state, item);
  if (ask) return { handled: true, state: { ...state, pendingResolutionChoice: ask } };
  return { handled: true, state: beginRippleReveal(state, item, ctx) };
};
