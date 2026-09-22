import {annihilatorCount,annihilatorDefender} from './annihilator';
import {applyMutations} from './mutations';
import {zoneKey,seatIsHuman,liveSeats,labelFor} from './seats';
import {registerResumer} from './resumers';
import {orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';

export const annihilatorCandidates=(state,item)=>liveSeats(state).includes(annihilatorDefender(item))?
 (state[zoneKey(annihilatorDefender(item),'Battlefield')]||[]).filter(c=>!c.phasedOut):[];
const finish=(state,item,ids,offered,ctx)=>{
 const current=state.stack.find(i=>i.instanceId===item.instanceId);if(!current)return state;
 const cards=annihilatorCandidates(state,current),count=Math.min(annihilatorCount(current.card.ability,state,current),cards.length);
 if(ids.length!==count||new Set(ids).size!==ids.length||ids.some(id=>{
  const live=cards.find(c=>c.instanceId===id),old=offered.find(c=>c.instanceId===id);
  return !live||!old||(live.enteredAt??null)!==(old.enteredAt??null);
 }))return resolveAnnihilator(state,current,ctx).state;
 const defender=annihilatorDefender(current),previous=state.stack;
 const next=applyMutations({...state,stack:state.stack.filter(i=>i!==current),logHistory:[...state.logHistory,
  `[Annihilator] ${labelFor(defender)} sacrifices ${ids.length} permanent(s).`]},
  ids.length?[{type:'SACRIFICE_ALL',filter:{side:defender,cardIds:ids}}]:[],current.controller,
  {...ctx,resolvingCard:null,forceStackTriggers:true,deferTriggerAnnouncement:true});
 return orderNewControllerTriggers(orderSimultaneousTriggers(next,previous),previous);
};
registerResumer('annihilator',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.item,answers.at(-1)?.answer||[],request.cards,ctx)}));

export const resolveAnnihilator=(state,item,ctx={})=>{
 const cards=annihilatorCandidates(state,item),count=Math.min(annihilatorCount(item.card.ability,state,item),cards.length),defender=annihilatorDefender(item);
 if(!count||!seatIsHuman(state,defender)){
  const chosen=[...cards].sort((a,b)=>(a.cmc||0)-(b.cmc||0)).slice(0,count);
  return {handled:true,state:finish(state,item,chosen.map(c=>c.instanceId),cards,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:defender,audience:defender,sourceCardName:item.card.originalCard.name,cards,min:count,max:count,
  prompt:`Choose ${count} permanent${count===1?'':'s'} to sacrifice to Annihilator. They are sacrificed together before blockers are declared.`,
  resumeKey:'annihilator',remainingSeats:[],answers:[],payload:{item}}}};
};
