import { seatsOf, isEliminated, zoneKey } from './seats';
import { endStepKeyOf, turnOrdinal } from './phases';

// These abilities belong to the effect's controller, independently of the
// source and token. Consume the record when it triggers, even if countered.
export const departureTriggersFor = (state, event, makeId) => {
  if (event.type !== 'endStep' || !state.delayedDepartures?.length) return { state, items: [] };
  const live = state.delayedDepartures.filter(r => seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  const due = live.filter(r => r.at !== 'cleanup' && r.at !== 'upkeep' && r.at !== 'endCombat' && (!r.ownEnd || r.controller === event.controller) && (!r.endOf || r.endOf === event.controller) && (!r.after || r.after !== endStepKeyOf(state, r.controller)));
  if (!due.length && live.length === state.delayedDepartures.length) return { state, items: [] };
  // EDHREC cluster 532 — Mnemonic Betrayal's "if any of those cards remain
  // exiled" (CR 603.4): with none left the ability does not trigger, and its
  // record is spent all the same.
  const stillExiled = r => seatsOf(state).some(seat => (state[zoneKey(seat, 'Exile')] || []).some(c => c.exiledWith === r.exiledWith));
  const triggering = due.filter(r => r.action !== 'exiledWithToGraveyards' || stillExiled(r));
  return {
    state: { ...state, delayedDepartures: live.filter(r => !due.includes(r)) },
    items: triggering.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} ${r.warpId ? 'Warp Exile' : `Delayed ${r.action === 'return' || r.action === 'returnFromExile' || r.action === 'returnFromGraveyard'?'Return':r.action === 'hand' || r.action === 'handFromGraveyard' || r.action === 'handFromExile' ? 'Return to Hand':r.action === 'exile' ? 'Exile' : 'Sacrifice'}`}`,
        typeLine: 'Triggered Ability', isTrigger: true, delayedDeparture: r,
        // EDHREC cluster 58 — dash: "it's returned from the battlefield to its owner's hand at the beginning of the next end step."
        // EDHREC cluster 62 — Eerie Interlude: "Return those cards to the battlefield under their owner's control at the beginning of the next end step."
        // EDHREC cluster 323 — Glimpse the Impossible's sweep.
        ...(r.action === 'exiledWithToGraveyardTokens' ? { name: `${r.sourceName} Delayed Sweep` } : {}),
        // EDHREC cluster 532 — Dragonhawk, Fate's Tempest's end-step damage; Mnemonic Betrayal's return.
        ...(r.action === 'exiledWithBurn' ? { name: `${r.sourceName} Delayed Damage` } : {}),
        ...(r.action === 'exiledWithToGraveyards' ? { name: `${r.sourceName} Delayed Return` } : {}),
        // EDHREC cluster 334 — Teferi, Hero of Dominaria's untap.
        ...(r.action === 'untapLands' ? { name: `${r.sourceName} Delayed Untap` } : {}),
        // EDHREC cluster 382 — Berserk's end step.
        ...(r.action === 'destroyIfAttacked' ? { name: `${r.sourceName} Delayed Destroy` } : {}),
        rulesText: r.action==='untapLands'?`Untap up to ${r.amount} lands.`:r.action==='destroyIfAttacked'?'Destroy that creature if it attacked this turn.':r.action==='exiledWithToGraveyardTokens'?'Put the cards still exiled into their owners\' graveyards, then create a token for each.':r.action==='exiledWithBurn'?`It deals ${r.amount} damage to each opponent for each of those cards that are still exiled.`:r.action==='exiledWithToGraveyards'?"Return the cards still exiled to their owners' graveyards.":r.action==='return'?'Return that card to the battlefield.':r.action==='returnFromExile'||r.action==='returnFromGraveyard'?"Return that card to the battlefield under its owner's control.":r.action==='hand'||r.action==='handFromGraveyard'||r.action==='handFromExile'?"Return it to its owner's hand.":r.warpId?'Exile it. Its owner may cast it from exile on a later turn.':`${r.action === 'exile' ? 'Exile' : 'Sacrifice'} ${r.unearthId||r.putId?'that permanent':'the token'}.` } }))
  };
};

// EDHREC cluster 64 — "Exile those creatures at the beginning of your next
// upkeep" (Rally the Ancestors): the record names the turn it was written,
// so a spell resolved during its caster's own upkeep waits for the next one.
export const upkeepDepartureTriggersFor = (state, event, makeId) => {
  if (event.type !== 'upkeep' || !state.delayedDepartures?.length) return { state, items: [] };
  // EDHREC cluster 548 — "at the beginning of the next upkeep" (Archangel
  // Avacyn's transform): whoever's upkeep it is (`anyUpkeep`), its controller's
  // trigger.
  const due = state.delayedDepartures.filter(r => r.at === 'upkeep' && (r.anyUpkeep || r.controller === event.controller) && !isEliminated(state, r.controller) && turnOrdinal(state) > (r.since ?? -1));
  if (!due.length) return { state, items: [] };
  const verb = r => (r.action === 'transform' ? 'Transform' : r.action === 'exile' ? 'Exile' : 'Sacrifice');
  return {
    state: { ...state, delayedDepartures: state.delayedDepartures.filter(r => !due.includes(r)) },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} Delayed ${verb(r)}`, typeLine: 'Triggered Ability', isTrigger: true,
        delayedDeparture: r, rulesText: r.action === 'transform' ? 'Transform that permanent.' : `${verb(r)} that creature.` } }))
  };
};

// EDHREC — "at the beginning of the next cleanup step" (Necromancy cast at
// instant timing): the same record shape, collected by cleanupStep.js when
// the cleanup step begins rather than by the end-step event.
export const cleanupDepartureTriggersFor = (state, makeId) => {
  const due = (state.delayedDepartures || []).filter(r => r.at === 'cleanup' && seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  const gone = (state.delayedDepartures || []).filter(r => r.at === 'cleanup' && !due.includes(r));
  if (!due.length && !gone.length) return { state, items: [] };
  return {
    state: { ...state, delayedDepartures: (state.delayedDepartures || []).filter(r => !due.includes(r) && !gone.includes(r)) },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} Cleanup Sacrifice`, typeLine: 'Triggered Ability', isTrigger: true,
        delayedDeparture: r, rulesText: 'Its controller sacrifices it.' } }))
  };
};

// EDHREC cluster 131 — "at end of combat" (the Ring's third ability: the
// creature that blocked the Ring-bearer is sacrificed). Collected by the
// endCombat step event, this turn's records only; a stale one is dropped.
export const endCombatDepartureTriggersFor = (state, event, makeId) => {
  if (event.type !== 'endCombat' || !state.delayedDepartures?.length) return { state, items: [] };
  const mine = state.delayedDepartures.filter(r => r.at === 'endCombat');
  if (!mine.length) return { state, items: [] };
  const due = mine.filter(r => r.turn === turnOrdinal(state) && seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  return {
    state: { ...state, delayedDepartures: state.delayedDepartures.filter(r => r.at !== 'endCombat') },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      // EDHREC cluster 547 — Conqueror's Galleon: exiled, then returned with its back face up.
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} End of Combat ${r.action === 'exileReturnTransformed' ? 'Return' : r.action === 'exile' ? 'Exile' : 'Sacrifice'}`, typeLine: 'Triggered Ability', isTrigger: true,
        delayedDeparture: r, rulesText: r.action === 'exileReturnTransformed' ? 'Exile it, then return it to the battlefield transformed.'
          : r.action === 'exile' ? (r.objects?.length === 1 ? 'Exile the token.' : 'Exile those tokens.') : "That creature's controller sacrifices it." } }))
  };
};

// EDHREC cluster 547 — "When this creature dies this turn, return it to the
// battlefield transformed under your control." (Golden Guardian): a delayed
// trigger of the ability that fought, kept on that object for the turn
// (`diesReturnsTransformed`, gone when it leaves) and controlled by that
// ability's controller. A token is no card and returns nothing.
export const deathReturnTransformedTriggersFor = (state, event, makeId) => {
  const watch = event.type === 'dies' ? event.subject?.diesReturnsTransformed : null;
  if (!watch || watch.turn !== turnOrdinal(state) || event.subject.isToken || !seatsOf(state).includes(watch.controller) || isEliminated(state, watch.controller)) return [];
  return [{ instanceId: makeId('stack'), controller: watch.controller, isTrigger: true,
    card: { instanceId: makeId('trigger'), name: `${watch.sourceName} Delayed Return`, typeLine: 'Triggered Ability', isTrigger: true,
      deathReturnTransformed: { cardId: event.subject.instanceId, cardName: event.subject.name, sourceName: watch.sourceName }, rulesText: 'Return it to the battlefield transformed under your control.' } }];
};

// EDHREC cluster 529 — "When that creature dies, its owner loses the game."
// (The Deck of Many Things' 20): a delayed trigger of the ability that put
// the creature onto the battlefield, kept on that object (`diesOwnerLoses`,
// gone when it leaves) and controlled by that ability's controller.
export const deathLossTriggersFor = (state, event, makeId) => {
  const watch = event.type === 'dies' ? event.subject?.diesOwnerLoses : null;
  if (!watch || !seatsOf(state).includes(watch.controller) || isEliminated(state, watch.controller)) return [];
  return [{ instanceId: makeId('stack'), controller: watch.controller, isTrigger: true,
    card: { instanceId: makeId('trigger'), name: `${watch.sourceName} Delayed Loss`, typeLine: 'Triggered Ability', isTrigger: true,
      deathLoss: { owner: watch.owner, cardName: event.subject.name, sourceName: watch.sourceName }, rulesText: 'Its owner loses the game.' } }];
};

// EDHREC cluster 546 — "Whenever that creature deals combat damage to a player
// this combat, this creature becomes prepared." (Stensian Sanguinist): a
// delayed trigger of the ability that watched the creature (`combatHitPrepares`
// on that object, mutations.js WATCH_COMBAT_HIT), controlled by that ability's
// controller, once for each time the creature connects in that combat.
export const combatHitPrepareTriggersFor = (state, event, makeId) => {
  if (event.type !== 'damageDealt' || !event.payload?.isCombat || event.payload.targetKind !== 'player' || !(event.payload.damage > 0)) return [];
  const live = seatsOf(state).flatMap(seat => state[zoneKey(seat, 'Battlefield')] || []).find(c => c.instanceId === event.subject?.instanceId);
  const watches = (live?.combatHitPrepares || []).filter(w => w.turn === turnOrdinal(state) && w.combat === (state.combatOrdinal || 0) &&
    seatsOf(state).includes(w.controller) && !isEliminated(state, w.controller));
  return watches.map(w => ({ instanceId: makeId('stack'), controller: w.controller, isTrigger: true,
    card: { instanceId: makeId('trigger'), name: `${String(w.sourceName).split(' // ')[0]} Delayed Trigger`, typeLine: 'Triggered Ability', isTrigger: true,
      combatHitPrepare: { sourceId: w.sourceId, sourceEnteredAt: w.sourceEnteredAt, sourceName: w.sourceName, cardName: live.name }, rulesText: 'This creature becomes prepared.' } }));
};

/** The delayed trigger resolves: the watching creature becomes prepared, while it is still that object. */
export const combatHitPrepareMutations = item => [{ type: 'BECOME_PREPARED', cardId: item.card.combatHitPrepare.sourceId, sourceEnteredAt: item.card.combatHitPrepare.sourceEnteredAt }];

