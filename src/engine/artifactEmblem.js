import {seatsOf,zoneKey,isEliminated} from './seats';

export const artifactEmblemTriggersFor=(state,event,makeId)=>{
 if(event.type!=='dies'||event.leftGame||!state.emblems?.length)return {state,items:[]};
 const subject=event.subject;if(!/\bartifact\b/i.test(subject?.lastKnownTypeLine||subject?.typeLine||''))return {state,items:[]};
 const owner=subject.owner||event.controller,grave=(state[zoneKey(owner,'Graveyard')]||[]).find(c=>c.instanceId===subject.instanceId);
 if(!grave&&!subject.isToken)return {state,items:[]};
 const emblems=state.emblems.filter(e=>e.kind==='artifactEndStepReturn'&&e.controller===owner&&!isEliminated(state,e.controller));
 if(!emblems.length)return {state,items:[]};
 const objectId=grave?.graveyardObjectId||makeId('graveyard');
 const next=grave?{...state,[zoneKey(owner,'Graveyard')]:state[zoneKey(owner,'Graveyard')].map(c=>c===grave?{...c,graveyardObjectId:objectId}:c)}:state;
 return {state:next,items:emblems.map(emblem=>({instanceId:makeId('stack'),controller:owner,
  card:{instanceId:makeId('trigger'),name:emblem.name+' Trigger',typeLine:'Triggered Ability',isTrigger:true,
   rulesText:'Return that artifact at the beginning of the next end step.',artifactEmblemReturn:{controller:owner,cardId:subject.instanceId,graveyardObjectId:objectId,sourceName:emblem.name}}}))};
};
export const addArtifactReturnEmblem=(state,controller,makeId)=>({...state,
 emblems:[...(state.emblems||[]),{id:makeId('emblem'),controller,kind:'artifactEndStepReturn',name:'Daretti Emblem'}],
 logHistory:[...(state.logHistory||[]),`${controller.toUpperCase()} gets a Daretti emblem. Its abilities remain after Daretti leaves the battlefield.`]});
export const liveEmblems=state=>(state.emblems||[]).filter(e=>seatsOf(state).includes(e.controller)&&!isEliminated(state,e.controller));
