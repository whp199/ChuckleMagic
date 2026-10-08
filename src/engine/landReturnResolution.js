import {landReturnCandidates,landReturnShape} from './landReturnShape';
import {spellManaValue} from './delayedMana';
import {seatIsHuman,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

const typeOf=item=>landReturnShape(item?.card?.ability)?.cardType||'land';
// EDHREC cluster 418 — Arid Archway's "If another Desert was returned this way,
// surveil 1": the returned land as it was, the source itself not "another".
const riderOf=(state,item,chosen)=>{
 const rider=landReturnShape(item?.card?.ability)?.returnedTypeRider;
 if(!rider||!chosen||(rider.another&&chosen.instanceId===item.card.originalCard?.instanceId))return [];
 return new RegExp(`\\b${rider.type}\\b`,'i').test(effectiveTypeLine(chosen,computeStatics(state)))?[{type:'LOOK_TOP',mode:'surveil',controller:item.controller,amount:rider.surveil}]:[];
};
const finish=(state,itemId,id,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const chosen=landReturnCandidates(state,item.controller,typeOf(item)).find(c=>c.instanceId===id);
 return applyMutations({...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,chosen?
  `[Land return] ${labelFor(item.controller)} returns "${chosen.name}" to its owner's hand.`:
  `[Land return] "${item.card.originalCard.name}": no ${typeOf(item)} is available to return.`]},
 chosen?[{type:'MOVE_CARD',cardId:chosen.instanceId,to:'hand'},...riderOf(state,item,chosen)]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('returnControlledLand',(req,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,req.payload.itemId,answers.at(-1)?.answer?.[0],ctx)}));
export const resolveLandReturn=(state,item,ctx={})=>{
 const type=typeOf(item),cards=landReturnCandidates(state,item.controller,type);
 if(!cards.length||!seatIsHuman(state,item.controller)){
  // The practice policy: anything but the source itself, a land that pays
  // the rider (Arid Archway's other Desert), a tapped land, then the
  // cheapest permanent to cast again.
  const sourceId=item.card.originalCard.instanceId;
  const pays=c=>riderOf(state,item,c).length>0;
  const best=[...cards].sort((a,b)=>Number(a.instanceId===sourceId)-Number(b.instanceId===sourceId)||Number(pays(b))-Number(pays(a))||Number(b.tapped)-Number(a.tapped)||
   (Number(spellManaValue({...a,xValue:0}))||0)-(Number(spellManaValue({...b,xValue:0}))||0));
  return {handled:true,state:finish(state,item.instanceId,best[0]?.instanceId,ctx)};
 }
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,
  prompt:`Return a ${type} you control to its owner’s hand.`,cards,min:1,max:1,resumeKey:'returnControlledLand',
  remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
