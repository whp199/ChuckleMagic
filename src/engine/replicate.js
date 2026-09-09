import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {creatureTypeNames} from './creatureTypeEffects';

export const REPLICATE_HORROR_LINE = /^replicate\s*[—–-]\s*tap an untapped Horror you control\.?$/i;
export const replicateTapCost = card => {
 const lines=String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').map(line=>line.trim());
 const replicate=lines.filter(line=>/^replicate\b/i.test(line));
 return replicate.length===1&&REPLICATE_HORROR_LINE.test(replicate[0])
  ? {kind:'tapOther',count:1,filter:'Horror',replicate:true} : null;
};
export const replicateTapCandidates = (card,state,controller) => {
 if(!replicateTapCost(card))return [];
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.tapped&&!c.phasedOut&&
  creatureTypeNames(c,statics).includes('Horror'));
};
