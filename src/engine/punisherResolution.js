import {millDamageChoiceShape,millDamageTargetSpec} from './punisherShape';
import {zoneTargetLegal} from './zoneTargets';
import {seatIsHuman,findPermanent,allOf,zoneKey,labelFor} from './seats';
import {spellManaValue} from './delayedMana';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const finish=(state,itemId,draw,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const {controller,card}=item,shape=millDamageChoiceShape(card.ability);
 const popped={...state,stack:state.stack.filter(i=>i!==item)};
 if(!zoneTargetLegal(state,millDamageTargetSpec(card.ability),controller,item.targetCardId))
  return applyMutations({...popped,logHistory:[...popped.logHistory,`[Fizzle] "${card.name}" has no legal opponent target.`]},[],controller,ctx);
 const next={...popped,logHistory:[...popped.logHistory,
  `[Choice] ${labelFor(item.targetCardId)} ${draw?'allows':'declines'} the draw for "${card.originalCard.name}".`]};
 if(draw)return applyMutations(next,[{type:'DRAW_CARDS',controller,amount:shape.draw}],controller,{...ctx,resolvingCard:card});
 const ids=new Set((state[zoneKey(controller,'Library')]||[]).slice(0,shape.mill).map(c=>c.instanceId));
 const milled=applyMutations(next,[{type:'MILL',controller,amount:shape.mill}],controller,{...ctx,resolvingCard:card,
  deferStateBasedActions:true,forceStackTriggers:true,deferTriggerAnnouncement:true});
 // Follow the milled cards in their public destination (CR 701.17c), not
 // a hidden preview shown to the opponent before their decision.
 const cards=[...allOf(milled,'Graveyard'),...allOf(milled,'Exile')].filter(c=>ids.has(c.instanceId)&&!c.faceDown);
 const amount=cards.reduce((n,c)=>n+spellManaValue({...c,xValue:0}),0);
 const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard,live=findPermanent(milled,snapshot.instanceId);
 const same=live&&(live.card.enteredAt??null)===(snapshot.enteredAt??null);
 return applyMutations(milled,amount?[{type:'CHANGE_LIFE',target:item.targetCardId,amount:-amount,isDamage:true,
  sourceCard:same?live.card:snapshot,sourceSide:same?live.seat:snapshot.controller||controller}]:[],controller,{...ctx,resolvingCard:card});
};
registerResumer('millDamageChoice',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer===0,ctx)}));

export const resolveMillDamageChoice=(state,item,ctx={})=>{
 const shape=millDamageChoiceShape(item.card.ability),target=item.targetCardId;
 if(!zoneTargetLegal(state,millDamageTargetSpec(item.card.ability),item.controller,target)||!seatIsHuman(state,target))
  return {handled:true,state:finish(state,item.instanceId,(state[zoneKey(target,'Life')]||0)<=9,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',
  controller:item.controller,who:target,audience:target,sourceCardName:item.card.originalCard.name,min:1,max:1,
  labels:[`Let ${labelFor(item.controller)} draw ${shape.draw} cards`,
   `${labelFor(item.controller)} mills ${shape.mill}; take damage equal to their total mana value`],
  resumeKey:'millDamageChoice',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
