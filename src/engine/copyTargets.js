import {compiledSpellEffects,compiledSpellTargetSpec,triggerTargetSpec,sequencedTargetSpecs,modalTargetSpecs,modalAbilityTargetSpecs} from './abilities';
import {announcedTargetSpec,zoneTargetCandidates} from './zoneTargets';
import {groupedTargetSpecs} from './groupedTargets';
import {findPermanent,liveSeats,zoneKey} from './seats';
import {canEnchant,enchantScope,isAura} from './auras';
import {getEffectTargetSpec} from './effects';

// Specs contain predicates, so only the original object and chosen IDs are
// persisted. Rebuild the specs whenever a serializable choice resumes.
export const copyTargetSlots = original => {
 const card=original.card,ability=card.ability,source=card.originalCard||card;
 const specFor=a=>announcedTargetSpec(a,original.instanceId,source)||triggerTargetSpec(a,source);
 if(original.targetGroups){
  const specs=groupedTargetSpecs(card)||[];
  return original.targetGroups.map(g=>({spec:specs[g.group],id:g.targetId,group:g.group}));
 }
 const ids=original.targetCardIds||[original.targetCardId].filter(Boolean);
 if(original.chosenModes){
  const specs=ability?modalAbilityTargetSpecs(ability):modalTargetSpecs(card);
  if(original.modeTargets)return original.modeTargets.map(t=>({spec:specs?.[t.mode],id:t.targetId,mode:t.mode,
   ...(specs?.[t.mode]?.max==='X'?{distinctMode:t.mode}:{})}));
  return original.chosenModes.filter(i=>specs?.[i]).map((mode,index)=>({spec:specs[mode],id:ids[index],mode}));
 }
 const seq=ability&&sequencedTargetSpecs(ability);
 if(seq)return ids.map((id,index)=>({spec:seq[index],id,distinct:ability.effects[0].kind==='playerSequence'}));
 let spec=ability?specFor(ability):compiledSpellEffects(card).map(specFor).find(Boolean)||compiledSpellTargetSpec(card);
 if(!spec&&isAura(card))spec=enchantScope(card)==='player'?{zone:'players'}:{zone:'battlefield',enchantAura:card,legal:c=>canEnchant(card,c)};
 if(!spec){const registry=getEffectTargetSpec(card);if(registry)spec={...registry,zone:'battlefield',ownSideOnly:registry.side==='own'};}
 return ids.map(id=>({spec,id,distinct:ids.length>1}));
};
export const copyTargetCandidates = (state,original,controller,slot) => {
 if(!slot?.spec)return [];
 const spec={zone:'battlefield',...slot.spec,sourceCard:original.card.originalCard||original.card};
 if(spec.enchantAura)spec.legal=(card,statics)=>canEnchant(spec.enchantAura,card,statics,
  {state,auraController:controller,hostController:findPermanent(state,card.instanceId)?.seat});
 return zoneTargetCandidates(state,spec,controller).filter(c=>!spec.ownSideOnly||
  (spec.zone==='battlefield'?findPermanent(state,c.instanceId)?.seat===controller:true));
};
export const copyTargetName = (state,id) => liveSeats(state).includes(id)?id.toUpperCase():
 findPermanent(state,id)?.card.name || liveSeats(state).flatMap(s=>state[zoneKey(s,'Graveyard')]||[]).find(c=>c.instanceId===id)?.name ||
 state.stack?.find(i=>i.instanceId===id)?.card.name || 'original target';
export const copyTargetPatch = (original,ids,state = null) => ({
 targetCardId:ids[0]??null,
 ...(copyTargetSlots(original)[0]?.spec?.graveyardIdentity?{targetGraveyardObjectId:ids[0]===original.targetCardId
  ?original.targetGraveyardObjectId:(state?liveSeats(state).flatMap(side=>state[zoneKey(side,'Graveyard')]||[]):[])
   .find(card=>card.instanceId===ids[0])?.graveyardObjectId??null}:{}),
 ...(original.card?.ability?.keyword==='equip'?{equipTargetEnteredAt:ids[0]===original.targetCardId
  ? original.equipTargetEnteredAt : (state&&findPermanent(state,ids[0])?.card.enteredAt)??null}:{}),
 ...(original.targetCardIds?{targetCardIds:ids}:{}),
 ...(original.targetGroups?{targetGroups:original.targetGroups.map((g,i)=>({...g,targetId:ids[i]})),targetCardIds:[...new Set(ids)]}:{}),
 ...(original.modeTargets?{modeTargets:copyTargetSlots(original).map((s,i)=>{
  const old=original.modeTargets[i];
  if(old.targetId===ids[i])return {...old};
  const found=state&&findPermanent(state,ids[i]);
  return {mode:s.mode,targetId:ids[i],...(found?{targetEnteredAt:found.card.enteredAt??null}:{})};
 })}: {})
});
