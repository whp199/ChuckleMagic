import {millSelectionShape} from './millSelectionShape';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {parseManaCost,solveManaPayment} from '../services/rules';
import {computeStatics} from './statics';
import {payManaPool,applyManaTapPlan} from './manaPool';
import {isLifeLocked} from './playerProtection';
import {generateInstanceId} from '../services/gameEngine';
import {registerResumer} from './resumers';
import {seatIsHuman,zoneKey,labelFor} from './seats';
import {rankForAi} from './cardPick';
const matches=(card,filter)=>filter==='card'||(filter==='permanent'?/\b(?:land|creature|artifact|enchantment|planeswalker|battle)\b/i.test(card.typeLine||''):String(card.typeLine||'').toLowerCase().split(/\W+/).includes(filter));
const candidates=(state,item)=>{
 const shape=millSelectionShape(item.card.ability),refs=item.millSelection?.milled||[];
 return (state[zoneKey(item.controller,'Graveyard')]||[]).filter(c=>matches(c,shape.filter)&&refs.some(r=>r.cardId===c.instanceId&&r.objectId===c.graveyardObjectId));
};
const paymentFor=(state,item)=>{
 const cost=millSelectionShape(item.card.ability).payment,side=item.controller,field=state[zoneKey(side,'Battlefield')]||[];
 if(!cost||isLifeLocked(state,side)||state[zoneKey(side,'Life')]<cost.life)return {ok:false};
 const plan=solveManaPayment(parseManaCost(cost.manaCost),state[zoneKey(side,'ManaPool')],field,0,
  {battlefield:field,staticsMap:computeStatics(state),allowTokenSelfSac:true,life:state[zoneKey(side,'Life')]-cost.life});
 // Reserve the life payment before choosing mana sources with damage riders.
 const pain=(plan.tapPlan||[]).reduce((n,t)=>n+(t.pain||0),0);
 return {...plan,ok:plan.ok&&state[zoneKey(side,'Life')]-pain-(plan.lifePaid||0)>=cost.life};
};
const requestFor=(state,item)=>{
 const cards=candidates(state,item),shape=millSelectionShape(item.card.ability);
 if(shape.payment&&!item.millSelection.paid)return {type:'resolutionChoice',kind:'options',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard?.name||item.card.name,min:1,max:1,
  labels:[`Pay ${shape.payment.manaCost} and ${shape.payment.life} life`,'Decline'],choiceNote:'The cards are already milled. Pay to put one of them into your hand.',
  resumeKey:'millSelection',remainingSeats:[],answers:[],payload:{itemId:item.instanceId,stage:'payment'}};
 return {type:'resolutionChoice',kind:'cards',controller:item.controller,who:item.controller,audience:item.controller,
  sourceCardName:item.card.originalCard?.name||item.card.name,cards,selectableIds:cards.map(c=>c.instanceId),min:shape.payment?1:0,max:1,
  prompt:shape.payment?'Choose one of the milled cards to put into your hand.':`You may put one ${shape.filter} card milled this way into your hand, or choose none.`,
  resumeKey:'millSelection',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}};
};
const finish=(state,item,picked,ctx)=>{
 const chosen=candidates(state,item).find(c=>c.instanceId===picked),name=item.card.originalCard?.name||item.card.name;
 return applyMutations({...state,stack:state.stack.filter(i=>i.instanceId!==item.instanceId),
  logHistory:[...state.logHistory,`[Mill selection] "${name}": ${labelFor(item.controller)} ${chosen?`puts "${chosen.name}" into hand`:'takes no card'}.`]},
  chosen?[{type:'MOVE_CARD',cardId:chosen.instanceId,from:'graveyard',to:'hand',controller:item.controller}]:[],item.controller,{...ctx,resolvingCard:null});
};
const afterMill=(state,item,ctx)=>{
 const shape=millSelectionShape(item.card.ability),pool=candidates(state,item);
 if(shape.payment&&!item.millSelection.paid){
  const plan=paymentFor(state,item);
  if(!plan.ok||!seatIsHuman(state,item.controller)&&(!pool.length||state[zoneKey(item.controller,'Life')]<=shape.payment.life))return finish(state,item,null,ctx);
  if(seatIsHuman(state,item.controller))return {...state,pendingResolutionChoice:requestFor(state,item)};
  return pay(state,item,plan,ctx);
 }
 return pool.length&&seatIsHuman(state,item.controller)?{...state,pendingResolutionChoice:requestFor(state,item)}:finish(state,item,rankForAi(pool)[0]?.instanceId,ctx);
};
const pay=(state,item,plan,ctx)=>{
 const side=item.controller,cost=millSelectionShape(item.card.ability).payment,pool=zoneKey(side,'ManaPool'),field=zoneKey(side,'Battlefield');
 item={...item,millSelection:{...item.millSelection,paid:true}};
 const deferred={...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true};
 let next=applyTapPlanSacrifices({...state,stack:state.stack.map(i=>i.instanceId===item.instanceId?item:i),
  [pool]:payManaPool(state[pool],plan),[field]:applyManaTapPlan(state[field],plan.tapPlan)},plan.tapPlan,side,{...deferred,lifePaid:plan.lifePaid});
 next=applyMutations({...next,logHistory:[...next.logHistory,`[Mill selection] ${labelFor(side)} pays ${cost.manaCost} and ${cost.life} life.`]},
  [{type:'CHANGE_LIFE',target:side,amount:-cost.life}],side,deferred);
 return afterMill(next,item,ctx);
};
export const resolveMillSelection=(state,item,ctx={})=>{
 const shape=millSelectionShape(item.card.ability);let next=state;
 if(!item.millSelection){
  const top=(state[zoneKey(item.controller,'Library')]||[]).slice(0,shape.amount);
  next=applyMutations(state,[{type:'MILL',controller:item.controller,amount:shape.amount}],item.controller,{...ctx,resolvingCard:null,deferStateBasedActions:true,forceStackTriggers:true});
  const key=zoneKey(item.controller,'Graveyard'),ids=new Set(top.map(c=>c.instanceId));
  const grave=(next[key]||[]).map(c=>ids.has(c.instanceId)?{...c,graveyardObjectId:c.graveyardObjectId||generateInstanceId('milled_object')}:c);
  next={...next,[key]:grave};
  const milled=top.flatMap(c=>{const arrived=grave.find(g=>g.instanceId===c.instanceId);return arrived?[{cardId:c.instanceId,objectId:arrived.graveyardObjectId}]:[];});
  item={...item,millSelection:{milled}};
  next={...next,stack:next.stack.map(i=>i.instanceId===item.instanceId?item:i)};
 }
 return {handled:true,state:afterMill(next,item,ctx)};
};
registerResumer('millSelection',(req,ctx)=>({decide:()=>[],settle:(state,answers)=>{
 const item=state.stack?.find(i=>i.instanceId===req.payload.itemId);
 if(!item||!millSelectionShape(item.card.ability))return state;
 const answer=answers.at(-1)?.answer;
 if(req.payload.stage==='payment'){
  const plan=answer===0&&paymentFor(state,item);
  return plan?.ok?pay(state,item,plan,ctx):finish(state,item,null,ctx);
 }
 return finish(state,item,answer?.[0],ctx);
}}));
export const validMillSelectionRequest=(state,req)=>{
 const item=state.stack?.find(i=>i.instanceId===req.payload?.itemId),shape=millSelectionShape(item?.card?.ability),refs=item?.millSelection?.milled;
 if(!shape||!seatIsHuman(state,item.controller)||!Array.isArray(refs)||refs.length>shape.amount||new Set(refs.map(r=>r.cardId)).size!==refs.length)return false;
 if(shape.payment&&!item.millSelection.paid&&!paymentFor(state,item).ok)return false;
 return (shape.payment&&!item.millSelection.paid||candidates(state,item).length>0)&&JSON.stringify(req)===JSON.stringify(requestFor(state,item));
};
