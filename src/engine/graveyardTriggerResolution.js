import {graveyardArrivalEffect,graveyardArrivalsLeft} from './graveyardTriggerShape';
import {seatIsHuman,isEliminated} from './seats';
import {applyMutations} from './mutations';
import {isLifeLocked} from './playerProtection';
import {registerResumer} from './resumers';
import {interveningConditionHolds} from './abilityTriggers';

const canDrain=(state,item)=>!isEliminated(state,item.triggerContext.subjectController)&&!isLifeLocked(state,item.triggerContext.subjectController);
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const effect=graveyardArrivalEffect(item.card.ability),draw=effect.kind==='graveyardArrivalDraw';
 const valid=interveningConditionHolds(item.card.ability,{state,controller:item.controller,sourceCard:item.card.originalCard,sourceLastKnown:item.triggerContext?.sourceLastKnown});
 const mutations=accept&&valid&&(draw||canDrain(state,item))?(draw?[{type:'DRAW_CARDS',controller:item.controller,amount:effect.amount}]:[
  {type:'CHANGE_LIFE',target:item.triggerContext.subjectController,amount:-effect.amount},
  {type:'CHANGE_LIFE',target:item.controller,amount:effect.gain}]):[];
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==itemId),logHistory:[...state.logHistory,
  `[Graveyard] "${item.card.originalCard.name}" ${mutations.length?'resolves its graveyard trigger':'declines or no longer meets its condition'}.`]},
 mutations,item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('graveyardDrain',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1).answer===0,ctx)}));
const TOKEN_COLORS={white:'W',blue:'U',black:'B',red:'R',green:'G'};
const payoff=(state,itemId,pickId,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const effect=graveyardArrivalEffect(item.card.ability),left=graveyardArrivalsLeft(state,item);
 const moving=effect.kind!=='graveyardArrivalReturn'?[]:effect.which==='all'?left:left.filter(c=>c.instanceId===pickId).slice(0,1);
 const mutations=effect.kind==='graveyardArrivalToken'
  ?[{type:'CREATE_TOKEN',controller:item.controller,amount:1,name:`${effect.subtype} Token`,typeLine:`Token Creature — ${effect.subtype}`,
    power:effect.power,toughness:effect.toughness,color:effect.color,colors:[TOKEN_COLORS[effect.color]]}]
  :moving.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:item.controller,...(effect.tapped?{tapped:true}:{})}));
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==itemId),logHistory:[...state.logHistory,
  `[Graveyard] "${item.card.originalCard.name}" ${effect.kind==='graveyardArrivalToken'?'creates a token':moving.length?`puts ${moving.map(c=>`"${c.name}"`).join(', ')} onto the battlefield`:'has no card left to put onto the battlefield'}.`]},
 mutations,item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('graveyardArrivalPick',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>payoff(state,request.payload.itemId,answers.at(-1).answer?.[0],ctx)}));
// The practice policy for "put one of them": the card with the most mana value.
const bestArrival=cards=>[...cards].sort((a,b)=>(Number(b.cmc)||0)-(Number(a.cmc)||0))[0];
export const resolveGraveyardTrigger=(state,item,ctx={})=>{
 const effect=graveyardArrivalEffect(item.card.ability);
 if(effect.kind==='graveyardArrivalToken'||effect.kind==='graveyardArrivalReturn'&&effect.which==='all')return {handled:true,state:payoff(state,item.instanceId,null,ctx)};
 if(effect.kind==='graveyardArrivalReturn'){
  const cards=graveyardArrivalsLeft(state,item);
  if(cards.length<2||!seatIsHuman(state,item.controller))return {handled:true,state:payoff(state,item.instanceId,bestArrival(cards)?.instanceId,ctx)};
  return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
   sourceCardName:item.card.originalCard.name,prompt:'Put one of them onto the battlefield.',
   cards,min:1,max:1,resumeKey:'graveyardArrivalPick',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
 }
 if(effect.kind==='graveyardArrivalDraw'||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,true,ctx)};
 if(!canDrain(state,item))return {handled:true,state:finish(state,item.instanceId,false,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard.name,choiceLabel:'Life drain',choiceNote:`Have ${item.triggerContext.subjectController.toUpperCase()} lose ${effect.amount} life and gain ${effect.gain} life?`,
  labels:['Drain life','Decline'],min:1,max:1,resumeKey:'graveyardDrain',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
