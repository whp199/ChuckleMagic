import {soleTapXPump} from './abilities';
import {computeStatics} from './statics';
import {creatureTypeNames} from './creatureTypeEffects';
import {effectiveTypeLine} from './replacements';
import {findPermanent,seatIsHuman,isEliminated,isSeatId,zoneKey,labelFor} from './seats';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

export const tapAttackCandidates=(state,item)=>{
 const shape=soleTapXPump(item.card.ability),statics=computeStatics(state);
 return shape?(state[zoneKey(item.controller,'Battlefield')]||[]).filter(c=>!c.tapped&&!c.phasedOut&&
  creatureTypeNames(c,statics).some(type=>type.toLowerCase()===shape.filter.toLowerCase())):[];
};
const finish=(state,itemId,selected,offered,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const {controller,card}=item,shape=soleTapXPump(card.ability),pool=tapAttackCandidates(state,item);
 const valid=selected.every(id=>pool.some(c=>c.instanceId===id&&offered.some(old=>old.instanceId===id&&
  (old.enteredAt??null)===(c.enteredAt??null))));
 const ids=valid?selected:[],n=ids.length;
 const snapshot=item.triggerContext?.sourceLastKnown||card.originalCard,live=findPermanent(state,snapshot.instanceId);
 const same=live&&(live.card.enteredAt??null)===(snapshot.enteredAt??null),source=same?live.card:snapshot;
 const sourceSide=same?live.seat:snapshot.controller||controller;
 const mutations=ids.map(cardId=>({type:'TAP_UNTAP_CARD',cardId,tapped:true}));
 if(n&&same&&!live.card.phasedOut)mutations.push({type:'GRANT_TEMP',cardIds:[source.instanceId],tempPower:n*shape.pumpPer,tempToughness:0});
 if(n&&source.attacking&&!source.phasedOut){
  if(source.attackingWalkerId){
   const walker=findPermanent(state,source.attackingWalkerId)?.card;
   if(walker&&!walker.phasedOut&&/\bplaneswalker\b/i.test(effectiveTypeLine(walker,computeStatics(state)))&&
    (!Object.hasOwn(source,'attackingWalkerEnteredAt')||(walker.enteredAt??null)===source.attackingWalkerEnteredAt))
    mutations.push({type:'DAMAGE_CREATURE',cardId:walker.instanceId,amount:n*shape.damagePer,sourceCard:source,sourceSide});
  }else if(isSeatId(source.attackingPlayer)&&!isEliminated(state,source.attackingPlayer))
   mutations.push({type:'CHANGE_LIFE',target:source.attackingPlayer,amount:-n*shape.damagePer,isDamage:true,sourceCard:source,sourceSide});
 }
 const next={...state,stack:state.stack.filter(i=>i!==item),logHistory:[...state.logHistory,
  `[Trigger] "${card.originalCard.name}": ${labelFor(controller)} taps ${n} ${shape.filter}.`]};
 return applyMutations(next,mutations,controller,{...ctx,resolvingCard:card,forceStackTriggers:true});
};
registerResumer('tapAttack',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>
 finish(state,request.payload.itemId,answers.at(-1)?.answer||[],request.cards,ctx)}));

export const resolveTapAttack=(state,item,ctx={})=>{
 const cards=tapAttackCandidates(state,item),shape=soleTapXPump(item.card.ability);
 if(!cards.length||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,cards.map(c=>c.instanceId),cards,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'cards',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,cards,min:0,max:cards.length,
  prompt:`Choose untapped ${shape.filter} to tap. Each gives +${shape.pumpPer}/+0 and ${shape.damagePer} damage to the defender. You may choose none.`,
  resumeKey:'tapAttack',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
