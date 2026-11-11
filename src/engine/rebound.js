import { seatsOf, zoneKey, isEliminated, labelFor } from './seats';
import { ownerOf } from './ownership';

// EDHREC cluster 547 — or rebound this cast was given (Ojer Pakpatiq, Deepest
// Epoch's "it gains rebound"): the stamp names the stack item it was put on,
// so a later cast of the same card does not carry it.
export const reboundsOnResolution = item => !!item && item.castFrom === 'hand' &&
  !item.card?.isCopy && !item.card?.isTrigger && !item.card?.isAbility &&
  (/^rebound\b/im.test(item.card?.rulesText || '') || (!!item.card?.grantedReboundCast && item.card.grantedReboundCast === item.instanceId));

// Only successful resolution calls this. Countering and illegal-target
// cleanup must not use rebound as an exile replacement.
export const exileForRebound = (state, card, controller, makeId) => {
  const reboundId = makeId('rebound');
  const key = zoneKey(ownerOf(card, controller), 'Exile');
  return { ...state,
    [key]: [...(state[key] || []), (c => { const exiled = { ...c, reboundId }; delete exiled.grantedReboundCast; return exiled; })(card)],
    delayedRebound: [...(state.delayedRebound || []), {
      controller, cardId: card.instanceId, reboundId, sourceName: card.name
    }],
    logHistory: [...(state.logHistory || []), `[Rebound] "${card.name}" is exiled; ${labelFor(controller)} may cast it at their next upkeep.`]
  };
};

export const reboundTriggersFor = (state, event, makeId) => {
  if (event.type !== 'upkeep') return { state, items: [] };
  const live = (state.delayedRebound || []).filter(r => seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  const due = live.filter(r => r.controller === event.controller);
  if (!due.length && live.length === (state.delayedRebound || []).length) return { state, items: [] };
  return {
    state: { ...state, delayedRebound: live.filter(r => r.controller !== event.controller) },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} Rebound`, typeLine: 'Triggered Ability',
        isTrigger: true, rebound: r, rulesText: 'You may cast the exiled card without paying its mana cost.' } }))
  };
};

export const reboundCard = (state, record) => seatsOf(state).flatMap(s => state[zoneKey(s, 'Exile')] || [])
  .find(c => c.instanceId === record.cardId && c.reboundId === record.reboundId);
