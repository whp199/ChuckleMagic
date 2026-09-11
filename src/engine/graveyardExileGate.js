import {soleGraveyardGate} from './abilities';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {stackReflexiveAbility,orderSimultaneousTriggers} from './events';
import {orderNewControllerTriggers} from './triggerOrder';
import {registerResumer} from './resumers';

const finish=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const shape=soleGraveyardGate(item.card.ability),graveyard=state[zoneKey(item.controller,'Graveyard')]||[];
 const paid=ids.length===shape.exileCount&&new Set(ids).size===ids.length&&ids.every(id=>graveyard.some(c=>c.instanceId===id));
 const source=item.card.originalCard,previousStack=state.stack.filter(i=>i!==item);
 let next={...state,stack:previousStack,logHistory:[...state.logHistory,
  `[Choice] ${labelFor(item.controller)} ${paid?`exiles ${shape.exileCount} cards for`:'declines the exile for'} "${source.name}".`]};
 const context={...ctx,resolvingCard:item.card,forceStackTriggers:true,deferTriggerAnnouncement:true};
 // One instruction exiles the whole payment. No targets or priority occur
 // between that instruction and the creation of the reflexive ability.
 next=applyMutations(next,paid?ids.map(cardId=>({type:'MOVE_CARD',cardId,to:'exile'})):[],item.controller,
  {...context,deferStateBasedActions:true});
 if(paid)next=stackReflexiveAbility(next,source,item.controller,{kind:'triggered',timing:'triggered',
  raw:`When you do, return target ${shape.filter} card from your graveyard to the battlefield.`,
  effects:[{kind:'graveyardReturn',filter:shape.filter,optional:false}]});
 next=applyMutations(next,[],item.controller,{...context,resolvingCard:null});
 return orderNewControllerTriggers(orderSimultaneousTriggers(next,previousStack),previousStack);
};

registerResumer('graveyardExileGate',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer||[],ctx)}));

export const resolveGraveyardExileGate=(state,item,ctx={})=>{
 const shape=soleGraveyardGate(item.card.ability),cards=state[zoneKey(item.controller,'Graveyard')]||[];
 if(cards.length<shape.exileCount||!seatIsHuman(state,item.controller)){
  const best=[...cards].filter(c=>new RegExp(`\\b${shape.filter}\\b`,'i').test(c.typeLine||''))
   .sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
  const pool=cards.filter(c=>c!==best);
  const ids=best&&pool.length>=shape.exileCount?[...pool].sort((a,b)=>(a.cmc||0)-(b.cmc||0))
   .slice(0,shape.exileCount).map(c=>c.instanceId):[];
  return {handled:true,state:finish(state,item.instanceId,ids,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,cards,min:0,max:shape.exileCount,exactOrNone:true,
  sourceCardName:item.card.originalCard.name,
  prompt:`You may exile exactly ${shape.exileCount} cards from your graveyard. Choose none to decline. Choose the return target afterward.`,
  resumeKey:'graveyardExileGate',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
