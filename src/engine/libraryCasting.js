import {libraryCastingOf} from './libraryCastingShape';
import {computeStatics,effectiveStats} from './statics';
import {cardColors} from './colors';
import {creatureTypeNames} from './creatureTypeEffects';
import {isEliminated,zoneKey} from './seats';

export const canCastFromTop = (state, card, controller) => {
 if(!card?.instanceId||isEliminated(state,controller)||state?.[zoneKey(controller,'Library')]?.[0]?.instanceId!==card.instanceId)return false;
 if(/\bland\b/i.test(card.typeLine||''))return false;
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).some(source=>!source.phasedOut&&!statics.get(source.instanceId)?.losesAbilities&&
  String(source.rulesText||'').split('\n').some(line=>{
   const shape=libraryCastingOf(line);if(!shape)return false;
   if(shape.whileAttached&&!source.attachedTo)return false;
   // EDHREC cluster 262 — coven: three or more creatures with different powers.
   if(shape.coven&&new Set((state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(c.typeLine||''))
     .map(c=>effectiveStats(state,c).power)).size<3)return false;
   if(shape.historic)return /\b(?:artifact|legendary|saga)\b/i.test(card.typeLine||'');
   if(shape.artifactOrColorless)return /\bartifact\b/i.test(card.typeLine||'')||cardColors(card).size===0;
   // EDHREC cluster 176 — any spell, or one of a subtype.
   if(shape.any)return true;
   if(shape.subtype)return creatureTypeNames(card,statics).some(t=>t.toLowerCase()===shape.subtype)||new RegExp(`\\b${shape.subtype}\\b`,'i').test(card.typeLine||'');
   return /\bcreature\b/i.test(card.typeLine||'')&&(!shape.chosenType||!!source.chosenType&&creatureTypeNames(card,statics).some(t=>t.toLowerCase()===String(source.chosenType).toLowerCase()));
  }));
};
