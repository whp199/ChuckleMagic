import {seatsOf,zoneKey,findPermanent,isEliminated} from './seats';

// Capture at the event, before a later ability loss or departure can erase
// it. The untap step parks these snapshots until upkeep (CR 502.4).
// Keep this module a leaf: gameEngine is also imported by the event bus and
// dice engine. Compiling here would make that dependency graph circular.
export const collectUntapTriggers = (before,after,isLiveSource) => {
  const changed=seatsOf(before).flatMap(side=>(before[zoneKey(side,'Battlefield')]||[])
    .filter(c=>c.tapped&&!c.phasedOut).map(c=>findPermanent(after,c.instanceId))
    .filter(found=>found&&!found.card.tapped&&!found.card.phasedOut&&!isEliminated(after,found.seat)));
  if (!changed.length) return [];
  const eventState={activePlayer:after.activePlayer,seats:after.seats,turnOrder:after.turnOrder,
    ...Object.fromEntries(seatsOf(after).map(side=>[zoneKey(side,'Battlefield'),after[zoneKey(side,'Battlefield')]]))};
  return changed.filter(({card})=>/\bbecomes untapped\b/i.test(card.rulesText||'') && isLiveSource(card))
    .map(({card,seat})=>({controller:seat,subject:{...card},eventState}));
};
