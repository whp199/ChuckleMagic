import { seatsOf, zoneKey, labelFor, apnapOrder } from './seats';
import { generateInstanceId, shuffle } from '../services/gameEngine';
import { spellManaValue } from './delayedMana';
import { reboundsOnResolution } from './rebound';
import { applyMutations } from './mutations';

export const cascadeTriggersFor = (item, granted = 0) => {
  if (item.card?.isAbility || item.card?.isTrigger || (item.card?.isCopy && !item.castFrom)) return [];
  const lines = String(item.card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n');
  const count = granted + lines.filter(line => /^\s*cascade(?:\s*,\s*cascade)*\s*\.?$/i.test(line))
    .reduce((n, line) => n + (line.match(/cascade/gi) || []).length, 0);
  return Array.from({ length: count }, () => ({
    instanceId: generateInstanceId('cascade'), controller: item.controller, isTrigger: true,
    card: { instanceId: generateInstanceId('trigger'), name: `${item.card.name} Cascade`,
      typeLine: 'Triggered Ability', manaCost: '', isTrigger: true,
      cascade: { manaValue: spellManaValue(item.card), sourceName: item.card.name },
      rulesText: 'Exile cards until you exile a nonland card with lesser mana value. You may cast it without paying its mana cost. Put the uncast cards on the bottom in a random order.' }
  }));
};

export const finishResolutionCast = (state, castCardId = null) => {
  const request = state.pendingResolutionCast;
  if (!request) return state;
  if (castCardId && request.multiple) {
    const cardIds = request.cardIds.filter(id => id !== castCardId);
    if (cardIds.length) return { ...state, pendingResolutionCast: { ...request, cardIds } };
  }
  const remaining = new Set(request.exiledIds.filter(id => id !== castCardId));
  const bottom = [];
  const sourceIndex = (state.stack || []).findIndex(i => i.instanceId === request.sourceItemId);
  const waiting = sourceIndex < 0 ? [] : state.stack.slice(sourceIndex + 1).filter(i => i.isTrigger || i.card?.isTrigger);
  const waitingIds = new Set(waiting.map(i => i.instanceId));
  const turnOrder = apnapOrder(state);
  waiting.sort((a, b) => turnOrder.indexOf(a.controller) - turnOrder.indexOf(b.controller));
  let next = { ...state, pendingResolutionCast: null,
    // Triggers that arose during this resolution wait above every spell cast
    // by it, even when the controller chose another spell after they arose.
    stack: [...(state.stack || []).filter(i => i.instanceId !== request.sourceItemId && !waitingIds.has(i.instanceId)), ...waiting] };
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Exile');
    next[key] = (state[key] || []).map(c => {
      if (!remaining.has(c.instanceId)) return c;
      const clean = { ...c }; delete clean.castPermission; return clean;
    }).filter(c => {
      if (request.cleanup==='removeCopies'&&remaining.has(c.instanceId))return false;
      if (request.cleanup && request.cleanup !== 'bottom') return true;
      if (!remaining.has(c.instanceId)) return true;
      const clean = { ...c }; delete clean.castPermission; bottom.push(clean); return false;
    });
  }
  if (!request.cleanup || request.cleanup === 'bottom') {
    const library = zoneKey(request.libraryOwner, 'Library');
    next[library] = [...(next[library] || []), ...shuffle(bottom)];
  }
  next.logHistory = [...next.logHistory,
    request.cleanup && request.cleanup !== 'bottom'
      ? `[Cast choice] ${labelFor(request.controller)} finishes casting for "${request.sourceCardName}".`
      : `[Cascade] ${castCardId ? `${labelFor(request.controller)} casts the exiled card` : `${labelFor(request.controller)} declines to cast`}; ${bottom.length} uncast card(s) go to the bottom in a random order.`];
  if (request.finishCard) {
    next = applyMutations(next, [], request.controller, { resolvingCard: request.finishCard,
      exileOnResolve: request.finishZone === 'Exile', rebound: request.finishRebound });
  }
  return next;
};

/** The cards have already been exiled by the resolving effect. This window
 * suspends that resolution until its controller finishes choosing spells. */
export const beginExiledResolutionCast = (state, item, cards, { multiple = false, maxManaValueExclusive, cleanup = 'remainExiled' } = {}) => {
  const cardIds = cards.filter(c => !/\bland\b/i.test(c.typeLine || '')).map(c => c.instanceId);
  const request = { controller: item.controller, sourceItemId: item.instanceId,
    sourceCardName: item.card.originalCard?.name || item.card.name, cardIds,
    exiledIds: cards.map(c => c.instanceId), cleanup, multiple,
    ...(Number.isFinite(maxManaValueExclusive) ? { maxManaValueExclusive } : {}),
    ...(!item.card.isAbility && !item.card.isTrigger && !item.card.isCopy ? {
      finishCard: item.card, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard',
      finishRebound: reboundsOnResolution(item)
    } : {}) };
  const next = { ...state, pendingResolutionCast: request };
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Exile');
    next[key] = (state[key] || []).map(c => cardIds.includes(c.instanceId)
      ? { ...c, castPermission: { by: item.controller, free: true, resolutionOnly: item.instanceId, sourceName: request.sourceCardName } } : c);
  }
  return cardIds.length ? next : finishResolutionCast(next);
};

export const beginHandResolutionCast = (state, item, maxManaValue) => {
  const cardIds = (state[zoneKey(item.controller, 'Hand')] || []).filter(c =>
    !/\bland\b/i.test(c.typeLine || '') && spellManaValue({ ...c, xValue: 0 }) <= maxManaValue).map(c => c.instanceId);
  const source = item.card;
  const realSpell = !source.isAbility && !source.isTrigger && !source.isCopy;
  const request = { controller: item.controller, sourceItemId: item.instanceId,
    sourceCardName: source.originalCard?.name || source.name, sourceZone: 'Hand', cardIds,
    exiledIds: [], cleanup: 'stay', maxManaValueExclusive: maxManaValue + 1,
    ...(realSpell ? { finishCard: source, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard', finishRebound: reboundsOnResolution(item) } : {}) };
  const next = { ...state, pendingResolutionCast: request };
  return cardIds.length ? next : finishResolutionCast(next);
};

export const beginGraveyardResolutionCast = (state,item,cards,{exileCast=false}={}) => ({...state,pendingResolutionCast:{
  controller:item.controller,sourceItemId:item.instanceId,sourceCardName:item.card.name,
  sourceZone:'Graveyard',cardIds:cards.map(c=>c.instanceId),exiledIds:[],cleanup:'stay',
  // EDHREC cluster 133 — Torrential Gearhulk: the spell cast is exiled in place of the graveyard.
  ...(exileCast?{exileCast:true}:{}),
  ...(!item.card.isCopy?{finishCard:item.card,finishZone:item.exileOnResolve?'Exile':'Graveyard'}:{})
}});

export const beginCascadeResolution = (state, item) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller; const key = zoneKey(side, 'Library');
  const library = state[key] || []; const limit = item.card.cascade.manaValue;
  const index = library.findIndex(c => !/\bland\b/i.test(c.typeLine || '') && spellManaValue({ ...c, xValue: 0 }) < limit);
  const taken = library.slice(0, index < 0 ? library.length : index + 1);
  const candidate = index >= 0 ? taken.at(-1) : null;
  const exile = zoneKey(side, 'Exile');
  const request = { controller: side, libraryOwner: side, sourceItemId: item.instanceId,
    maxManaValueExclusive: limit,
    sourceCardName: item.card.cascade.sourceName, cardIds: candidate ? [candidate.instanceId] : [],
    exiledIds: taken.map(c => c.instanceId) };
  const next = { ...state, [key]: library.slice(taken.length), pendingResolutionCast: request,
    [exile]: [...(state[exile] || []), ...taken.map(c => c === candidate
      ? { ...c, castPermission: { by: side, free: true, resolutionOnly: item.instanceId, sourceName: request.sourceCardName } } : c)],
    logHistory: [...state.logHistory, `[Cascade] "${request.sourceCardName}" exiles ${taken.length ? taken.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`] };
  return candidate ? next : finishResolutionCast(next);
};
