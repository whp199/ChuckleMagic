import {liveSeats,zoneKey,opponentsOf,findPermanent} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {extraTriggerTimes,effectiveTypeLine} from './replacements';
import {stripUntilEndOfTurn} from './temporary';
import {restorePrinted} from './vanilla';
import {endBestow} from './bestow';
import {spellManaValue} from './delayedMana';
import {graveyardCollectorAbility} from './graveyardCollectorShape';
import {says} from './fieldTexts';
const collects=text=>!!graveyardCollectorAbility({rulesText:text});
export const hasGraveyardCollector=state=>liveSeats(state).some(side=>says(state[zoneKey(side,'Battlefield')],collects));

// The arriving card has its printed characteristics, even before the
// departure bus has restored an animated or copied permanent in its zone.
export const graveyardCharacteristics=card=>{
 let clean=stripUntilEndOfTurn(card);
 if(card.copyOriginal){
  for(const [field,value] of Object.entries(card.copyOriginal)){
   if(value===null)delete clean[field];else clean[field]=value;
  }
  delete clean.copyOriginal;delete clean.cloneOf;delete clean.copyAddedAbilities;delete clean.printedName;
 }
 clean=endBestow(restorePrinted(clean));delete clean.permanentAddedTypes;delete clean.permanentAddedColors;
 return clean;
};
export const collectGraveyardCollectors=(before,state,owner,arriving,makeId)=>{
 const card=graveyardCharacteristics(arriving);
 if(!/\bcreature\b/i.test(card.typeLine||''))return [];
 const statics=computeStatics(state),items=[];
 const departure=findPermanent(before,card.instanceId);
 const cause=departure?{type:'dies',controller:departure.seat,subject:{...departure.card,typeLine:effectiveTypeLine(departure.card,computeStatics(before))}}:null;
 for(const controller of liveSeats(state)){
  if(!opponentsOf(state,controller).includes(owner))continue;
  for(const source of state[zoneKey(controller,'Battlefield')]||[]){
   const ability=graveyardCollectorAbility(source);
   if(!ability||source.phasedOut||hasLostAllAbilities(statics,source))continue;
   // A "from anywhere" trigger reads the post-event battlefield, including
   // its trigger doublers (Teysa's release-note ruling). Keep the dying
   // creature's old characteristics only for identifying the cause.
   const key=zoneKey(controller,'Battlefield');
   const triggerState={...state,[key]:state[key].filter(c=>!c.phasedOut&&!hasLostAllAbilities(statics,c))};
   const times=1+extraTriggerTimes(triggerState,{...source,typeLine:effectiveTypeLine(source,statics)},controller,cause);
   for(let i=0;i<times;i++)items.push({instanceId:makeId('stack'),controller,isTrigger:true,
    card:{instanceId:makeId('trigger'),name:`${source.name} Collector`,typeLine:'Triggered Ability',isTrigger:true,
     originalCard:source,ability,rulesText:ability.raw,
     graveyardCollection:{owner,cardId:card.instanceId,arrivalId:card.graveyardArrivalId,cardName:card.name,manaValue:spellManaValue({...card,xValue:0})}}});
  }
 }
 return items;
};
