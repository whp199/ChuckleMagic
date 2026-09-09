import {sacrificeArchiveAbility,archiveKey} from './sacrificeArchiveShape';
import {zoneKey,liveSeats,isEliminated,labelFor} from './seats';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine,extraTriggerTimes} from './replacements';
import {ownerOf} from './ownership';
import {afterStackPush} from './priorityCore';

export const archivedCards=(state,key)=>liveSeats(state).flatMap(side=>(state[zoneKey(side,'Exile')]||[])
 .filter(c=>c.sacrificeArchive?.key===key).map(c=>({...c,targetZoneLabel:`${labelFor(side)}'s exile`})));

// Sacrifice is an action, not a synonym for dying. Read the pre-departure
// controller, types and listeners; a simultaneous sacrifice can include Bag.
export const observeSacrifice=(state,subject,controller,ctx,makeId)=>{
 if(subject.isToken||isEliminated(state,controller))return state;
 const before=ctx.beforeBattlefieldState||state,map=computeStatics(before),type=effectiveTypeLine(subject,map);
 if(!/\b(?:artifact|creature)\b/i.test(type))return state;
 const fieldKey=zoneKey(controller,'Battlefield');
 const field=(before[fieldKey]||[]).filter(c=>!c.phasedOut&&!hasLostAllAbilities(map,c));
 const listeners=field.filter(c=>c.instanceId!==subject.instanceId&&sacrificeArchiveAbility(c));
 if(!listeners.length)return state;
 const owner=ownerOf(subject,controller),graveKey=zoneKey(owner,'Graveyard'),target=state[graveKey]?.find(c=>c.instanceId===subject.instanceId);
 const objectId=target?.graveyardObjectId||(target?makeId('graveyard_object'):null);
 let next=target&&!target.graveyardObjectId?{...state,[graveKey]:state[graveKey].map(c=>c===target?{...c,graveyardObjectId:objectId}:c)}:state;
 // Sacrifice triggers are not death triggers: Teysa does not double them
 // (Commander Masters release notes), even when the sacrifice causes a death.
 const cause={type:'sacrifice',controller,subject:{...subject,typeLine:type}};
 const items=listeners.flatMap(source=>Array.from({length:1+extraTriggerTimes({...before,[fieldKey]:field},
  {...source,typeLine:effectiveTypeLine(source,map)},controller,cause)},()=>({instanceId:makeId('stack'),controller,isTrigger:true,
   card:{instanceId:makeId('trigger'),name:`${source.name} — Exile sacrifice`,typeLine:'Triggered Ability',isTrigger:true,
    originalCard:source,ability:sacrificeArchiveAbility(source),rulesText:sacrificeArchiveAbility(source).raw,
    archivedSacrifice:{key:archiveKey(source),owner,cardId:subject.instanceId,objectId,cardName:subject.name}}})));
 next=afterStackPush({...next,stack:[...(next.stack||[]),...items],logHistory:[...(next.logHistory||[]),
  ...items.map(i=>`[Trigger] ${labelFor(controller)} puts "${i.card.name}" on the stack for "${subject.name}".`)]});
 return next;
};
