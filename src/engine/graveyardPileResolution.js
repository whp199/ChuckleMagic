import {zoneKey} from './seats';
import {emitEvent} from './events';
import {applyMutations} from './mutations';
import {shuffle} from '../services/gameEngine';

export const resolveGraveyardPile = (state, item, ctx = {}) => {
  const record = item.card.graveyardPile, side = item.controller;
  const grave = zoneKey(side,'Graveyard'), library = zoneKey(side,'Library'), exile = zoneKey(side,'Exile');
  const source = (state[grave] || []).find(c => c.instanceId === record.cardId &&
    record.graveyardObjectId && c.graveyardObjectId === record.graveyardObjectId);
  const top = (state[library] || []).slice(0, record.amount);
  let next = {...state, stack:state.stack.filter(i => i.instanceId !== item.instanceId)};
  // The January 2024 correction: the entire cost must be payable. An absent
  // source or short library exiles nothing (the original release note is wrong).
  if (!source || top.length !== record.amount) return {handled:true, state:{...next,
    logHistory:[...next.logHistory, `[Graveyard pile] "${item.card.originalCard.name}" cannot exile itself and six library cards; nothing moves.`]}};
  const pile = [source, ...top].map(c => {
    const clean = {...c, faceDown:true};
    for (const key of ['graveyardObjectId','graveyardArrivalId','drawObjectId','drawRevealIds']) delete clean[key];
    return clean;
  });
  const ids = new Set(pile.map(c => c.instanceId));
  next = {...next, [grave]:next[grave].filter(c => c !== source), [library]:next[library].slice(record.amount),
    [exile]:[...(next[exile] || []), ...pile]};
  next = emitEvent(next, {type:'cardsExiled', controller:side}, {...ctx, forceStackTriggers:true, deferTriggerAnnouncement:true}).state;
  next = {...next, [exile]:next[exile].filter(c => !ids.has(c.instanceId)),
    [library]:[...shuffle(pile).map(c => {const clean={...c};delete clean.faceDown;return clean;}), ...next[library]],
    logHistory:[...next.logHistory, `[Graveyard pile] "${item.card.originalCard.name}" and six library cards are exiled face down, shuffled together, and put on top. Their order stays hidden.`]};
  return {handled:true, state:applyMutations(next, [], side, ctx)};
};
