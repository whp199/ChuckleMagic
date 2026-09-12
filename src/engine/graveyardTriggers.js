import {liveSeats,zoneKey,opponentsOf,findPermanent} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {extraTriggerTimes,effectiveTypeLine} from './replacements';
import {normalizeCounters} from '../services/rules';
import {graveyardCharacteristics} from './graveyardCollectors';
import {graveyardTriggerAbilities,graveyardArrivalEffect} from './graveyardTriggerShape';

export const hasGraveyardTrigger=state=>liveSeats(state).some(side=>(state[zoneKey(side,'Battlefield')]||[]).some(c=>graveyardTriggerAbilities(c).length));
export const graveyardTriggersForBatch=(before,state,owner,arriving,makeId)=>{
 const cards=arriving.map(graveyardCharacteristics),statics=computeStatics(state),items=[];
 for(const controller of liveSeats(state))for(const source of state[zoneKey(controller,'Battlefield')]||[]){
  if(source.phasedOut||hasLostAllAbilities(statics,source))continue;
  for(const ability of graveyardTriggerAbilities(source)){
   const shape=graveyardArrivalEffect(ability),draw=shape.kind==='graveyardArrivalDraw';
   if(draw?controller!==owner:!opponentsOf(state,controller).includes(owner)||(normalizeCounters(source)[shape.counterType]||0)<shape.minCounters)continue;
   const matching=cards.filter(card=>!draw||new RegExp(`\\b${shape.cardType}\\b`,'i').test(card.typeLine||''));
   if(!matching.length)continue;
   const batches=draw?[matching]:matching.map(card=>[card]);
   for(const batch of batches){
    const deaths=batch.map(card=>findPermanent(before,card.instanceId)).filter(Boolean);
    const departure=deaths.find(d=>/\bcreature\b/i.test(effectiveTypeLine(d.card,computeStatics(before))));
    const cause=departure?{type:'dies',controller:departure.seat,subject:{...departure.card,typeLine:effectiveTypeLine(departure.card,computeStatics(before))}}:null;
    const times=1+extraTriggerTimes(state,{...source,typeLine:effectiveTypeLine(source,statics)},controller,cause);
    for(let i=0;i<times;i++)items.push({instanceId:makeId('stack'),controller,isTrigger:true,
     card:{instanceId:makeId('trigger'),name:`${source.name} Graveyard Trigger`,typeLine:'Triggered Ability',isTrigger:true,originalCard:source,ability,rulesText:ability.raw},
     triggerContext:{eventType:'graveyardArrival',subjectController:owner,subject:batch[0],subjects:batch}});
   }
  }
 }
 return items;
};
