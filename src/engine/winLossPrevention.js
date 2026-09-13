import {winLossRestrictionOf} from './winLossShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {liveSeats,zoneKey} from './seats';

export const gameResultPrevented = (state,seat,result) => {
 const sources=liveSeats(state).flatMap(controller=>(state[zoneKey(controller,'Battlefield')]||[])
  .filter(card=>!card.phasedOut&&String(card.rulesText||'').split('\n').some(line=>winLossRestrictionOf(line)?.[controller===seat?'self':'opponents']===result)));
 if(!sources.length)return false;
 const statics=computeStatics(state);
 return sources.some(card=>!hasLostAllAbilities(statics,card));
};

// A failed draw is checked once, unlike life, poison and commander damage.
// Preventing that loss does not leave a debt that fires when the source leaves.
export const clearPreventedDrawLosses = state => {
 let next=state;
 for(const seat of liveSeats(state)){
  const key=zoneKey(seat,'DeckedOut');
  if(state[key]&&gameResultPrevented(state,seat,'lose'))next={...next,[key]:false};
 }
 return next;
};
