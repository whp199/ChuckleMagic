import {printedRiotCount,riotGrantOf,riotChoices,printedUnleash,UNLEASH_CHOICES} from './riotShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {zoneKey} from './seats';
import {enteringCreatureTypeLine} from './continuousTypes';
// CR 614.12: evaluate the entering object's own abilities plus continuous
// effects already on the battlefield. Simultaneous entrants do not grant riot
// to each other. A token can have printed riot but Rhythm's grant excludes it.
export const entryRiotCount=(state,card,controller)=>{
 let count=printedRiotCount(card);
 const field=state?.[zoneKey(controller,'Battlefield')]||[];
 if(!field.length)return count;
 const sources=field.filter(source=>!source.phasedOut&&String(source.rulesText||'').split('\n').some(riotGrantOf));
 if(!sources.length)return count;
 const statics=computeStatics(state);
 if(!/\bcreature\b/i.test(enteringCreatureTypeLine(card,field,statics)))return count;
 for(const source of sources){
  if(source.phasedOut||hasLostAllAbilities(statics,source))continue;
  for(const line of String(source.rulesText||'').split('\n')){
   const grant=riotGrantOf(line);if(grant&&(!grant.nontoken||!card.isToken))count++;
  }
 }
 return count;
};

// EDHREC cluster 253 — the entry choice's options: riot's, or unleash's.
export const entryChoiceOptions=(state,card,controller)=>{
 const riots=entryRiotCount(state,card,controller);
 return riots?riotChoices(riots):printedUnleash(card)?UNLEASH_CHOICES:[];
};
