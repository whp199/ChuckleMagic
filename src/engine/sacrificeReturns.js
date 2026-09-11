import {sacrificeReturnAbility} from './sacrificeReturnShape';
import {liveSeats,zoneKey,opponentsOf,labelFor} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine,extraTriggerTimes} from './replacements';
import {ownerOf} from './ownership';
import {afterStackPush} from './priorityCore';

export const observeSacrificeReturns=(state,subject,actor,ctx,makeId)=>{
 if(subject.isToken||!liveSeats(state).includes(actor))return state;
 const before=ctx.beforeBattlefieldState||state,map=computeStatics(before);
 const listeners=liveSeats(state).filter(side=>opponentsOf(state,side).includes(actor)).flatMap(controller=>
  (before[zoneKey(controller,'Battlefield')]||[]).filter(source=>!source.phasedOut&&!hasLostAllAbilities(map,source)&&sacrificeReturnAbility(source))
   .map(source=>({source,controller})));
 if(!listeners.length)return state;
 const owner=ownerOf(subject,actor),key=['Graveyard','Exile'].map(z=>zoneKey(owner,z))
  .find(key=>(state[key]||[]).some(c=>c.instanceId===subject.instanceId));
 const target=key&&(state[key]||[]).find(c=>c.instanceId===subject.instanceId);
 const marker=target?(target.sacrificeReturn||{id:makeId('sacrifice_return'),zoneKey:key}):null;
 let next=target?{...state,[key]:state[key].map(c=>c===target?{...c,sacrificeReturn:marker}:c)}:state;
 const cause={type:'sacrifice',controller:actor,subject:{...subject,typeLine:effectiveTypeLine(subject,map)}};
 const items=listeners.flatMap(({source,controller})=>{
  const fieldKey=zoneKey(controller,'Battlefield'),triggerState={...before,[fieldKey]:(before[fieldKey]||[]).filter(c=>!c.phasedOut&&!hasLostAllAbilities(map,c))};
  const ability=sacrificeReturnAbility(source),times=1+extraTriggerTimes(triggerState,{...source,typeLine:effectiveTypeLine(source,map)},controller,cause);
  return Array.from({length:times},()=>({instanceId:makeId('stack'),controller,isTrigger:true,
   card:{instanceId:makeId('trigger'),name:`${source.name} — Return ${subject.name}`,typeLine:'Triggered Ability',isTrigger:true,originalCard:source,ability,
    rulesText:ability.raw,sacrificedReturn:{owner,cardId:subject.instanceId,cardName:subject.name,zoneKey:key||null,objectId:marker?.id||null}}}));
 });
 next=afterStackPush({...next,stack:[...(next.stack||[]),...items],logHistory:[...(next.logHistory||[]),
  ...items.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the stack for "${subject.name}".`)]});
 return next;
};
