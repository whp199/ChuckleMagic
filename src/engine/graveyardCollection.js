import {isEliminated,seatIsHuman,zoneKey} from './seats';
import {isLifeLocked} from './playerProtection';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

export const collectedCard=(state,record)=>record&&!isEliminated(state,record.owner)&&
 (state[zoneKey(record.owner,'Graveyard')]||[]).find(c=>c.instanceId===record.cardId&&c.graveyardArrivalId===record.arrivalId);
const canPay=(state,side,cost)=>!isEliminated(state,side)&&cost>=0&&
 (cost===0||!isLifeLocked(state,side)&&state[zoneKey(side,'Life')]>=cost);
const finish=(state,item,accept,ctx)=>{
 const current=state.stack.find(i=>i.instanceId===item.instanceId);
 if(!current)return state;
 const record=current.card.graveyardCollection,side=current.controller,cost=record.manaValue,target=collectedCard(state,record);
 const pay=accept&&canPay(state,side,cost);
 const next={...state,stack:state.stack.filter(i=>i!==current),logHistory:[...state.logHistory,
  pay?`[Collector] ${side.toUpperCase()} chooses to pay ${cost} life for "${record.cardName}"${target?'':', which has left the graveyard'}.`:
   `[Collector] ${side.toUpperCase()} declines the life payment for "${record.cardName}".`]};
 return applyMutations(next,pay?[target?
  {type:'MOVE_CARD',cardId:target.instanceId,to:'battlefield',controller:side,entryAddedTypes:['Warlock'],entryLifePayment:cost}:
  {type:'CHANGE_LIFE',target:side,amount:-cost}
 ]:[],side,{...ctx,resolvingCard:null,deferTriggerAnnouncement:true,forceStackTriggers:true});
};
registerResumer('graveyardCollection',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.item,answers.at(-1)?.answer===0,ctx)}));
export const resolveGraveyardCollection=(state,item,ctx={})=>{
 const record=item.card.graveyardCollection,target=collectedCard(state,record),side=item.controller;
 if(!canPay(state,side,record.manaValue)||!seatIsHuman(state,side))return {handled:true,
  state:finish(state,item,!!target&&(record.manaValue===0||state[zoneKey(side,'Life')]>record.manaValue),ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:side,who:side,audience:side,
  sourceCardName:item.card.originalCard.name,choiceNote:target?`Return ${record.cardName} under your control as a Warlock.`:
   `${record.cardName} has left the graveyard. Paying life will not return it.`,
  labels:[`Pay ${record.manaValue} life`,'Do not pay'],min:1,max:1,resumeKey:'graveyardCollection',remainingSeats:[],answers:[],payload:{item}}}};
};
