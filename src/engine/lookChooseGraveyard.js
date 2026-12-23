import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {seatIsHuman,zoneKey} from './seats';

// Looking and putting cards into hand/graveyard is neither drawing nor
// milling. Keep the looked-at identities while the human decides, so a saved
// request never looks again or touches a different top three.
const finish=(state,item,targetCardIds,id,ctx)=>{
 const library=state[zoneKey(item.controller,'Library')]||[];
 const available=targetCardIds.filter(targetId=>library.some(c=>c.instanceId===targetId));
 const selected=available.includes(id)?id:available[0];
 const mutations=available.map(cardId=>({type:'MOVE_CARD',cardId,
  to:cardId===selected?'hand':'graveyard',controller:item.controller,
  // Only its owner looked: the table sees a card go to the hand, not which.
  ...(cardId===selected?{unrevealed:'unsearched'}:{})}));
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId)},mutations,item.controller,{...ctx,resolvingCard:item.card});
};
registerResumer('lookChooseGraveyard',(request,ctx)=>({decide:()=>null,
 settle:(state,answers)=>finish(state,request.payload.item,request.payload.targetCardIds,answers.at(-1)?.answer?.[0],ctx)}));

export const resolveLookChooseGraveyard=(state,item,shape,ctx={})=>{
 const cards=(state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.amount);
 const targetCardIds=cards.map(c=>c.instanceId);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  const selected=[...cards].sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
  return {handled:true,state:finish(state,item,targetCardIds,selected?.instanceId,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',cards,min:1,max:1,
  controller:item.controller,who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard?.name||item.card.name,
  choiceLabel:'put one card into your hand',prompt:'Choose one card to put into your hand. Put the rest into your graveyard.',
  resumeKey:'lookChooseGraveyard',remainingSeats:[],answers:[],payload:{item,stage:'lookChoose',targetCardIds}}}};
};
