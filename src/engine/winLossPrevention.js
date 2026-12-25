import {winLossRestrictionOf} from './winLossShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {liveSeats,zoneKey} from './seats';
import {rememberRules} from './rememberedReads';

const winLossRestrictions=rememberRules(text=>text.split('\n').map(winLossRestrictionOf).filter(Boolean));

export const gameResultPrevented = (state,seat,result) => {
 // EDHREC cluster 527 — Angel's Grace's lock for the turn: its controller
 // can't lose, every other player can't win (cleared with the turn).
 if((state?.gameResultLocksThisTurn||[]).some(lock=>result==='lose'?lock?.seat===seat:!!lock?.seat&&lock.seat!==seat))return true;
 const sources=liveSeats(state).flatMap(controller=>(state[zoneKey(controller,'Battlefield')]||[])
  .filter(card=>!card.phasedOut&&winLossRestrictions(card).some(one=>one[controller===seat?'self':'opponents']===result)));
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
