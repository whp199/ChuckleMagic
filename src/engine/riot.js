import {printedRiotCount,riotGrantOf,riotChoices,printedUnleash,UNLEASH_CHOICES} from './riotShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {zoneKey,seatIsHuman} from './seats';
import {tributeChoiceOf} from './tribute';
import {enteringCreatureTypeLine} from './continuousTypes';
import {creatureTypeNames} from './creatureTypeEffects';
import {rememberText} from './rememberedReads';
import {saying} from './fieldTexts';
// CR 614.12: evaluate the entering object's own abilities plus continuous
// effects already on the battlefield. Simultaneous entrants do not grant riot
// to each other. A token can have printed riot but Rhythm's grant excludes it.
const grantsRiot=rememberText(text=>text.split('\n').some(line=>!!riotGrantOf(line)));
export const entryRiotCount=(state,card,controller)=>{
 let count=printedRiotCount(card);
 const field=state?.[zoneKey(controller,'Battlefield')]||[];
 if(!field.length)return count;
 const sources=saying(field,grantsRiot).filter(source=>!source.phasedOut);
 if(!sources.length)return count;
 const statics=computeStatics(state);
 if(!/\bcreature\b/i.test(enteringCreatureTypeLine(card,field,statics)))return count;
 for(const source of sources){
  if(source.phasedOut||hasLostAllAbilities(statics,source))continue;
  for(const line of String(source.rulesText||'').split('\n')){
   const grant=riotGrantOf(line);if(grant&&(!grant.nontoken||!card.isToken)&&(!grant.subtype||creatureTypeNames({...card,typeLine:enteringCreatureTypeLine(card,field,statics)},statics).includes(grant.subtype)))count++;
  }
 }
 return count;
};

// EDHREC cluster 253 — the entry choice's options: riot's, or unleash's.
// EDHREC cluster 257 — or tribute's, whose answering seat may be the
// opponent the controller named (engine/tribute.js): `seat` is who answers.
export const entryChoiceOf=(state,card,controller)=>{
 const riots=entryRiotCount(state,card,controller);
 if(riots)return {seat:controller,options:riotChoices(riots)};
 if(printedUnleash(card))return {seat:controller,options:UNLEASH_CHOICES,heading:'unleash?'};
 const tribute=tributeChoiceOf(state,card,controller);
 if(tribute)return tribute.kind==='opponent'
  ?{seat:tribute.seat,options:tribute.options,playerOptions:tribute.options,tributeOpponents:true,heading:`tribute ${tribute.count}: choose an opponent, who may put ${tribute.count} +1/+1 counter${tribute.count===1?'':'s'} on it`}
  :{seat:tribute.seat,options:tribute.options,heading:`tribute ${tribute.count}: you may put ${tribute.count} +1/+1 counter${tribute.count===1?'':'s'} on it`};
 return null;
};
export const entryChoiceOptions=(state,card,controller)=>entryChoiceOf(state,card,controller)?.options||[];
/** Does a human answer this entering card's choice (and so must be asked before it enters)? */
export const humanEntryChoice=(state,card,controller,seats=state)=>{
 const choice=entryChoiceOf(state,card,controller);
 return !!choice?.options.length&&seatIsHuman(seats,choice.seat);
};
