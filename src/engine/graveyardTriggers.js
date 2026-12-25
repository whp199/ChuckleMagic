import {liveSeats,zoneKey,opponentsOf,findPermanent} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {extraTriggerTimes,effectiveTypeLine} from './replacements';
import {normalizeCounters} from '../services/rules';
import {graveyardCharacteristics} from './graveyardCollectors';
import {graveyardTriggerAbilities,graveyardArrivalEffect,ownGraveyardArrival,arrivalOnceSpent} from './graveyardTriggerShape';
import {turnOrdinal} from './phases';
import {saying} from './fieldTexts';

const saysGraveyard=text=>/graveyard/i.test(text);
export const hasGraveyardTrigger=state=>liveSeats(state).some(side=>saying(state[zoneKey(side,'Battlefield')],saysGraveyard).some(c=>graveyardTriggerAbilities(c).length));
export const graveyardTriggersForBatch=(before,state,owner,arriving,makeId)=>{
 const cards=arriving.map(graveyardCharacteristics),statics=computeStatics(state),items=[];
 for(const controller of liveSeats(state))for(const source of state[zoneKey(controller,'Battlefield')]||[]){
  if(source.phasedOut||hasLostAllAbilities(statics,source))continue;
  for(const ability of graveyardTriggerAbilities(source)){
   const shape=graveyardArrivalEffect(ability),draw=ownGraveyardArrival(shape);
   if(draw?controller!==owner:!opponentsOf(state,controller).includes(owner)||(normalizeCounters(source)[shape.counterType]||0)<shape.minCounters)continue;
   // EDHREC cluster 370 — "during your turn", and "from your library": a
   // card stamped as put there from a library this turn.
   if(shape.ownTurn&&state.activePlayer!==controller)continue;
   if(arrivalOnceSpent(source,ability,state))continue;
   const now=shape.fromLibrary?turnOrdinal(state):null;
   const matching=cards.filter((card,i)=>(!draw||new RegExp(`\\b${shape.cardType}\\b`,'i').test(card.typeLine||''))&&
    (!shape.fromLibrary||arriving[i].milledTurn===now));
   if(!matching.length)continue;
   const batches=draw?[matching]:matching.map(card=>[card]);
   for(const batch of batches){
    // A single "one or more" arrival may have several battlefield causes.
    // Each doubler applies once if any cause qualifies (including a legendary
    // land or a noncreature artifact), using the post-event listener board.
    const cause={type:'graveyardArrival',causes:batch.map(card=>{
     const d=findPermanent(before,card.instanceId);
     if(!d)return {type:'graveyardArrival',controller:owner,subject:card};
     const line=effectiveTypeLine(d.card,computeStatics(before));
     return {type:/\bcreature\b/i.test(line)?'dies':'leavesBattlefield',controller:d.seat,
      subject:{...d.card,typeLine:line,lastKnownTypeLine:line}};
    })};
    const times=1+extraTriggerTimes(state,{...source,typeLine:effectiveTypeLine(source,statics)},controller,cause);
    for(let i=0;i<times;i++)items.push({instanceId:makeId('stack'),controller,isTrigger:true,
     card:{instanceId:makeId('trigger'),name:`${source.name} Graveyard Trigger`,typeLine:'Triggered Ability',isTrigger:true,originalCard:source,ability,rulesText:ability.raw},
     triggerContext:{eventType:'graveyardArrival',subjectController:owner,subject:batch[0],subjects:batch}});
   }
  }
 }
 return items;
};
