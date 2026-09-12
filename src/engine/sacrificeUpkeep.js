import {findPermanent,seatIsHuman} from './seats';
import {upkeepSacrificeShape,upkeepSacrificeCandidates} from './sacrificeUpkeepShape';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const sourceFor=(state,item)=>{
 const source=item.card.originalCard,found=findPermanent(state,source.instanceId);
 return found&&found.seat===item.controller&&!found.card.phasedOut&&(found.card.enteredAt??null)===(source.enteredAt??null)?found.card:null;
};
const finish=(state,itemId,ids,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const paid=ids.length===1&&upkeepSacrificeCandidates(state,item).find(c=>c.instanceId===ids[0]);
 const sacrificed=paid||sourceFor(state,item);
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==itemId),logHistory:[...state.logHistory,
  `[Upkeep] "${item.card.originalCard.name}": ${paid?`sacrifices "${paid.name}"`:sacrificed?'is sacrificed':'no longer available to sacrifice'}.`]},
 sacrificed?[{type:'MOVE_CARD',cardId:sacrificed.instanceId,to:'graveyard',controller:item.controller,sacrifice:true}]:[],
 item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('upkeepSacrifice',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1).answer,ctx)}));
export const resolveUpkeepSacrifice=(state,item,ctx={})=>{
 const cards=upkeepSacrificeCandidates(state,item),shape=upkeepSacrificeShape(item.card.ability);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  const sorted=[...cards].sort((a,b)=>Number(a.instanceId===item.card.originalCard.instanceId)-Number(b.instanceId===item.card.originalCard.instanceId)||(a.cmc||0)-(b.cmc||0));
  return {handled:true,state:finish(state,item.instanceId,(shape.mandatory||sourceFor(state,item))&&sorted.length?[sorted[0].instanceId]:[],ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard.name,prompt:shape.mandatory?`Sacrifice a ${shape.cardType}.`:`You may sacrifice a ${shape.cardType}. Choose none to sacrifice ${item.card.originalCard.name} instead.`,
  cards,min:shape.mandatory?1:0,max:1,resumeKey:'upkeepSacrifice',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
