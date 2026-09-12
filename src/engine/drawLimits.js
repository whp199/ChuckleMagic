import {liveSeats,zoneKey} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';

export const drawLimitOf=line=>/^each opponent can't draw more than one card each turn\.?$/i.test(String(line||'').trim())?1:null;
export const drawLimitSources=(state,seat)=>{
 const sources=liveSeats(state).filter(side=>side!==seat).flatMap(side=>(state?.[zoneKey(side,'Battlefield')]||[])
  .filter(card=>!card.phasedOut&&String(card.rulesText||'').split('\n').some(line=>drawLimitOf(line)!==null)));
 if(!sources.length)return [];
 const statics=computeStatics(state);return sources.filter(card=>!hasLostAllAbilities(statics,card));
};
export const canChooseDraw=(state,seat,amount=1)=>!drawLimitSources(state,seat).length||
 (state?.drawsThisTurn?.[seat]||0)+amount<=1;
