import {seatsOf,zoneKey,findPermanent,isEliminated} from './seats';


// Stun is a rules replacement, independent of the permanent's abilities.
// Only an actual attempted untap of a tapped, present permanent consumes one.
export const attemptUntap = (card, logs = []) => {
  if (!card.tapped || card.phasedOut) return card;
  const stun = Number(card.counters?.stun) || 0;
  if (stun > 0) {
    const counters = { ...card.counters, stun: Math.max(0, stun - 1) };
    if (!counters.stun) delete counters.stun;
    logs.push(`[Stun] "${card.name}" removes one stun counter instead of untapping.`);
    return { ...card, counters };
  }
  return { ...card, tapped: false };
};

// Capture at the event, before a later ability loss or departure can erase
// it. The untap step parks these snapshots until upkeep (CR 502.4).
// Keep this module a leaf: gameEngine is also imported by the event bus and
// dice engine. Compiling here would make that dependency graph circular.
export const collectUntapTriggers = (before,after,isLiveSource) => {
  const changed=seatsOf(before).flatMap(side=>(before[zoneKey(side,'Battlefield')]||[])
    .filter(c=>c.tapped&&!c.phasedOut).map(c=>findPermanent(after,c.instanceId))
    .filter(found=>found&&!found.card.tapped&&!found.card.phasedOut&&!isEliminated(after,found.seat)));
  if (!changed.length) return [];
  // Who sits where is read from the table itself later: a map keyed by seat in
  // here would keep its names when a computer seat's view is exchanged (mirror.js).
  const eventState={activePlayer:after.activePlayer,turnOrder:after.turnOrder,
    ...Object.fromEntries(seatsOf(after).map(side=>[zoneKey(side,'Battlefield'),after[zoneKey(side,'Battlefield')]]))};
  // An observer can sit on any battlefield (Mesmeric Orb). Keep the whole
  // event-time board so its abilities still trigger if it leaves before upkeep.
  const listeners=seatsOf(after).flatMap(side=>isEliminated(after,side)?[]:(after[zoneKey(side,'Battlefield')]||[]))
    .filter(card=>!card.phasedOut && /\bbecomes? untapped\b/i.test(card.rulesText||'') && isLiveSource(card));
  if (!listeners.length) return [];
  return changed.map(({card,seat})=>({controller:seat,subject:{...card},eventState}));
};

// EDHREC cluster 542 — "Whenever you untap one or more permanents during
// your untap step" (The Millennium Calendar): how many permanents `seat`
// untapped in the untap step in progress, kept — only while something of
// theirs listens — until the upkeep puts the trigger on the stack with the
// step's other waiting triggers (CR 502.4). A human's answers during the
// step (a kept artifact untapped after all, the land a limit lets through)
// add to the same tally.
export const UNTAP_STEP_TRIGGER = /^whenever you untap one or more permanents during your untap step$/i;
const listensToUntapStep = card => !card.phasedOut && /\bwhenever you untap one or more permanents during your untap step\b/i.test(card.rulesText || '');
export const noteUntapStepUntaps = (state, seat, count) => {
  if (!(count > 0) || !(state[zoneKey(seat, 'Battlefield')] || []).some(listensToUntapStep)) return state;
  const prior = state.untapStepUntaps?.seat === seat ? Number(state.untapStepUntaps.count) || 0 : 0;
  return { ...state, untapStepUntaps: { seat, count: prior + count } };
};
