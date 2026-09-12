import {counterChoiceShape} from './counterChoiceShape';
import {findPermanent,seatIsHuman} from './seats';
import {normalizeCounters} from '../services/rules';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const sourceFor=(state,item)=>{
 const original=item.card.originalCard,live=findPermanent(state,original?.instanceId);
 return live&&!live.card.phasedOut&&!item.triggerContext?.sourceLastKnown&&
  (live.card.enteredAt??null)===(original?.enteredAt??null)?live.card:null;
};
const available=(source,shape)=>!!source&&(shape.kind==='addSelfCounter'||normalizeCounters(source)[shape.counterType]>0);
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId),shape=counterChoiceShape(item?.card?.ability);
 if(!shape)return state;
 const source=sourceFor(state,item),change=accept&&available(source,shape),add=shape.kind==='addSelfCounter';
 return applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Counter] "${item.card.originalCard.name}" ${change?(add?'adds':'removes')+' a '+shape.counterType+' counter':'leaves its counters unchanged'}.`]},
  change?[{type:add?'ADD_COUNTER':'REMOVE_COUNTER',cardId:source.instanceId,counterType:shape.counterType,amount:1}]:[],
  item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
const resumer=(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)});
registerResumer('counterChange',resumer);
// Preserve captures made while the Arixmethes removal choice was introduced.
registerResumer('counterRemoval',resumer);
export const resolveCounterChoice=(state,item,ctx={})=>{
 const shape=counterChoiceShape(item.card.ability),source=sourceFor(state,item),add=shape.kind==='addSelfCounter';
 if(!available(source,shape)||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,choiceLabel:add?'Add a counter':'Counter removal',
  choiceNote:`${add?'Put':'Remove'} a ${shape.counterType} counter ${add?'on':'from'} ${source.name}?`,labels:[add?'Add a counter':'Remove a counter','Leave counters'],
  min:1,max:1,resumeKey:'counterChange',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
