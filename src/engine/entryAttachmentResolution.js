import {entryAttachmentShape} from './entryAttachmentShape';
import {findPermanent,seatIsHuman,zoneKey,labelFor} from './seats';
import {computeStatics} from './statics';
import {canAttachEquipment,attachEquipment} from './equipment';
import {canEnchant} from './auras';
import {announcedTriggerSpec,zoneTargetLegal} from './zoneTargets';
import {applyMutations} from './mutations';
import {registerResumer} from './resumers';

const attachmentFor=(state,item)=>{
 const shape=entryAttachmentShape(item?.card?.ability);if(!shape)return null;
 // EDHREC cluster 167 — this Equipment onto the creature that entered (no target).
 if(shape.scope==='subjectHost'){
  const source=item.card.originalCard,subject=item.triggerContext?.subject;
  const equipment=findPermanent(state,source?.instanceId),host=findPermanent(state,subject?.instanceId);
  if(!equipment||!host||(equipment.card.enteredAt??null)!==(source?.enteredAt??null)||(host.card.enteredAt??null)!==(subject?.enteredAt??null))return null;
  // EDHREC cluster 388 — an Aura moved onto the creature (Shielded by Faith),
  // only where it could enchant it.
  const statics=computeStatics(state);
  if(shape.aura?!canEnchant(equipment.card,host.card,statics,{state,auraController:equipment.seat,hostController:host.seat}):!canAttachEquipment(equipment.card,host.card,statics))return null;
  return {equipment,host};
 }
 const original=shape.scope==='self'?item.card.originalCard:item.triggerContext?.subject;
 const equipment=findPermanent(state,original?.instanceId),host=findPermanent(state,item.targetCardId);
 if(!equipment||!host||(equipment.card.enteredAt??null)!==(original?.enteredAt??null)||
   (host.card.enteredAt??null)!==item.targetEnteredAt||
   !zoneTargetLegal(state,announcedTriggerSpec(item),item.controller,item.targetCardId)||
   !canAttachEquipment(equipment.card,host.card,computeStatics(state)))return null;
 return {equipment,host};
};
const finish=(state,itemId,accept,ctx)=>{
 const item=state.stack.find(i=>i.instanceId===itemId);if(!item)return state;
 const pair=accept&&attachmentFor(state,item);let next=state;
 const aura=!!entryAttachmentShape(item.card.ability)?.aura;
 if(pair&&aura)next=applyMutations(state,[{type:'ATTACH_AURA',auraId:pair.equipment.card.instanceId,hostId:pair.host.card.instanceId,sourceName:pair.equipment.card.name}],item.controller,{...ctx,resolvingCard:null,deferStateBasedActions:true});
 else if(pair){
  const attached=attachEquipment(pair.equipment.card,pair.host.card,state),key=zoneKey(pair.equipment.seat,'Battlefield');
  next={...state,entryOrdinal:attached.attachedAt??state.entryOrdinal,[key]:state[key].map(c=>c.instanceId===attached.instanceId?attached:c)};
 }
 // EDHREC cluster 263 — "That creature gains shroud until end of turn." (Silver Shroud Costume).
 const grant=entryAttachmentShape(item.card.ability)?.grant;
 return applyMutations({...next,stack:next.stack.filter(i=>i.instanceId!==itemId),logHistory:[...next.logHistory,
  pair?`[${aura?'Aura':'Equipment'}] ${labelFor(item.controller)} attaches "${pair.equipment.card.name}" to "${pair.host.card.name}".`:
   `[${aura?'Aura':'Equipment'}] "${item.card.originalCard.name}" resolves without attaching ${aura?'the Aura':'Equipment'}.`]},
  pair&&grant?.length?[{type:'GRANT_TEMP',cardIds:[pair.host.card.instanceId],flags:grant}]:[],item.controller,{...ctx,resolvingCard:null,forceStackTriggers:true});
};
registerResumer('entryAttachment',(request,ctx)=>({decide:()=>null,settle:(state,answers)=>finish(state,request.payload.itemId,answers.at(-1).answer===0,ctx)}));

export const resolveEntryAttachment=(state,item,ctx={})=>{
 const shape=entryAttachmentShape(item.card.ability),pair=attachmentFor(state,item);
 // EDHREC cluster 388 — an engine seat moves an Aura only onto its own creature.
 if(!pair||!shape.optional||!seatIsHuman(state,item.controller))return {handled:true,state:finish(state,item.instanceId,!pair||!shape.aura||pair.host.seat===item.controller,ctx)};
 return {handled:true,state:{...state,pendingResolutionChoice:{type:'resolutionChoice',kind:'options',controller:item.controller,
  who:item.controller,audience:item.controller,sourceCardName:item.card.originalCard.name,choiceLabel:shape.aura?'Attach Aura':'Attach Equipment',
  choiceNote:`Attach ${pair.equipment.card.name} to ${pair.host.card.name}?`,labels:[shape.aura?'Attach Aura':'Attach Equipment','Leave as is'],min:1,max:1,
  resumeKey:'entryAttachment',remainingSeats:[],answers:[],payload:{itemId:item.instanceId}}}};
};
