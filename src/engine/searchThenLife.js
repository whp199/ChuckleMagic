import {seatIsHuman,zoneKey} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {orderNewControllerTriggers} from './triggerOrder';

// This is an instruction following the search, not an activation cost.
// Keep this exact reader separate from tutors with reveals or other riders.
export const searchThenLifeShape = ability => {
 if(ability?.kind!=='triggered')return null;
 const match=/^Search your library for a card, put that card into your hand, then shuffle\. You lose (\d+) life\.?$/i.exec(ability.effectText||'');
 return match?{lifeLoss:Number(match[1])}:null;
};
const finish=(state,itemId,chosenId,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const library=state[zoneKey(item.controller,'Library')]||[],chosen=library.find(c=>c.instanceId===chosenId);
 const previousStack=state.stack.filter(i=>i!==item);
 const next=applyMutations({...state,stack:previousStack},[
  ...(chosen?[{type:'MOVE_CARD',cardId:chosen.instanceId,to:'hand',controller:item.controller,unrevealed:true}]:[]),
  {type:'SHUFFLE_LIBRARY',controller:item.controller},
  {type:'CHANGE_LIFE',target:item.controller,amount:-searchThenLifeShape(item.card.ability).lifeLoss}
 ],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true,deferTriggerAnnouncement:true});
 return orderNewControllerTriggers(next,previousStack);
};
registerResumer('searchThenLife',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer?.[0],ctx)}));

export const resolveSearchThenLife=(state,item,ctx={})=>{
 const cards=state[zoneKey(item.controller,'Library')]||[];
 if(!cards.length||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,
  [...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0]?.instanceId,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  prompt:`Search your library for a card to put into your hand. Then shuffle and lose ${searchThenLifeShape(item.card.ability).lifeLoss} life.`,
  resumeKey:'searchThenLife',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
