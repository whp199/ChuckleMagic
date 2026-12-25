import {deathDestination,deathExileCard} from './deathDestination';
import {computeStatics,hasLostAllAbilities} from './statics';
import {emitPermanentLeft,orderSimultaneousTriggers} from './events';
// Sagas use typed lore counters. Entry counters are a replacement effect;
// precombat-main-phase counters are a turn-based action (CR 714.3).
// The trigger bus checks each chapter against the counter interval and
// Read Ahead's entry-turn restriction in sagaShape.js (CR 714.2b, 702.155).

import { normalizeCounters } from '../services/rules';
import { seatsOf, zoneKey, asSeat } from './seats';

import {isSaga,finalChapter} from './sagaShape';
export {isSaga,finalChapter} from './sagaShape';
/** How many lore counters this Saga has. */
export const loreOf = card => normalizeCounters(card).lore || 0;

/**
 * CR 714.3a — the first lore counter, put on as it enters.
 *
 * Idempotent, like `withStartingLoyalty`: a Saga that already carries lore
 * (returning mid-effect, or a scenario board) keeps what it has.
 */
export const withFirstLoreCounter = (card, first = 1) => {
  if (!isSaga(card) || loreOf(card) > 0) return card;
  return { ...card, counters: { ...normalizeCounters(card), lore: first } };
};

/** CR 714.3c — one counter as the controller's precombat main phase begins. */
export const withNextLoreCounter = (card) => {
  if (!isSaga(card)||!finalChapter(card)||card.phasedOut) return card;
  return { ...card, counters: { ...normalizeCounters(card), lore: loreOf(card) + 1 } };
};

/**
 * CR 714.4 — is this Saga done?
 *
 * The "and no chapter ability of it is on the stack" half is the caller's, and
 * it is not optional: sacrificing while chapter III is still waiting to resolve
 * is how a Saga's last chapter silently does nothing. `sagaIsFinished` takes the
 * stack so the question cannot be asked without answering that half.
 */
export const sagaIsFinished = (card, stack = []) => {
  if (!isSaga(card) || card.phasedOut) return false;
  const final = finalChapter(card);
  if (final === 0) return false;
  if (loreOf(card) < final) return false;
  const waiting = (stack || []).some(item => {
    const source=item?.card?.originalCard;
    const chapter=item?.card?.ability?.stage?.kind==='chapter'||!item?.card?.ability&&/Chapter$/.test(item?.card?.name||'');
    return chapter&&!item.isCopy&&!item.card?.isCopy&&source?.instanceId===card.instanceId&&
      (source.enteredAt??null)===(card.enteredAt??null);
  });
  return !waiting;
};

/**
 * CR 714.4 as a state-based action — the sibling of `sweepDeadPlaneswalkers`,
 * and deliberately shaped like it: returns { state, changed } so the SBA loop
 * runs to a fixed point.
 *
 * The "no chapter ability on the stack" half is why this takes the stack. A
 * Saga at its final chapter is sacrificed only once that chapter has RESOLVED;
 * sacrificing while it is still waiting is how a Saga's last chapter silently
 * does nothing at all.
 */
export const sweepFinishedSagas = (state,ctx={}) => {
  const departures=[];
  const statics=computeStatics(state);
  let updated = state;
  let changed = false;
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Battlefield');
    const done = (updated[key] || []).filter(c => isSaga(c) && !hasLostAllAbilities(statics,c)&&sagaIsFinished(c, updated.stack));
    if (done.length === 0) continue;
    changed = true;
    const ids = new Set(done.map(c => c.instanceId));
    const logs = done.map(c => `[Saga] "${c.name}" has finished its final chapter and is sacrificed.`);
    updated = {
      ...updated,
      [key]: (updated[key] || []).filter(c => !ids.has(c.instanceId)),
      logHistory: [...(updated.logHistory || []), ...logs]
    };
    // Owner takes the zone, not the controller — 0.6.0 E9b's rule, and a Saga
    // can change hands. An unstamped owner reads as the player's, as it
    // always has here (this site's fallback bias, stated in the `asSeat` call).
    done.forEach(card => {
      const owner = asSeat(card.owner, 'player');
      const destination=deathDestination(state,card,side);
      departures.push({card,side,destination});
      const grave = zoneKey(owner,destination);
      if (card.isToken) return;
      updated = { ...updated, [grave]: [...(updated[grave] || []), destination==='Exile'?deathExileCard(state,card,side):card] };
    });
  }
  for(const {card,side,destination} of departures)updated=emitPermanentLeft(updated,card,side,{...ctx,beforeBattlefieldState:state,deferStateBasedActions:true,forceStackTriggers:true},
    {toGraveyard:destination==='Graveyard',sacrificed:true}).state;
  return { state: orderSimultaneousTriggers(updated,state.stack), changed };
};
