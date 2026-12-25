import {fixedSpellTargetSpec,compiledSpellEffects,compiledSpellTargetSpec,triggerTargetSpec,sequencedTargetSpecs,modalTargetSpecs,modalAbilityTargetSpecs,modeSlotSpec,soleAnyTargetDamage,soleTargetPlayerDrawLose} from './abilities';
import {announcedTargetSpec,announcedTriggerSpec,zoneTargetCandidates} from './zoneTargets';
import {graveyardAuraTargetSpec} from './reanimationAura';
import {groupedTargetSpecs, stampGroupedTargets} from './groupedTargets';
import {findPermanent,liveSeats,zoneKey} from './seats';
import {canEnchant,enchantScope,isAura} from './auras';
import {getEffectTargetSpec} from './effects';
import {dividedDamageShape} from './damageDivision';
import {matchesCounterFilter} from './counterTargets';

// Specs contain predicates, so only the original object and chosen IDs are
// persisted. Rebuild the specs whenever a serializable choice resumes.
export const copyTargetSlots = original => {
 const card=original.card,ability=card.ability,source=card.originalCard||card;
 const specFor=a=>announcedTargetSpec(a,original.instanceId,source,original.triggerContext)||triggerTargetSpec(a,source)||
  (soleAnyTargetDamage(a)?{zone:'damageTargets',sourceCard:source}:null)||
  (soleTargetPlayerDrawLose(a)?{zone:'players'}:null);
 if(original.damageTargets)return original.damageTargets.map(t=>({id:t.targetId,distinct:true,
  spec:dividedDamageShape(ability)?{zone:'damageTargets',sourceCard:source}:null}));
 if(original.targetGroups){
  const specs=groupedTargetSpecs(card)||[];
  return original.targetGroups.map(g=>({spec:specs[g.group],id:g.targetId,group:g.group}));
 }
 const ids=original.unannouncedTargetCount?Array(original.unannouncedTargetCount).fill(null):
  original.targetCardIds||[original.targetCardId].filter(Boolean);
 if(original.chosenModes){
  const specs=ability?.announcedModes?ability.modes.map((_,mode)=>announcedTriggerSpec({...original,chosenModes:[mode]})):
   ability?modalAbilityTargetSpecs(ability):modalTargetSpecs(card);
  // EDHREC cluster 509 — a slotted mode's record keeps its slot's spec.
  if(original.modeTargets)return original.modeTargets.map((t,i)=>({spec:modeSlotSpec(specs?.[t.mode],original.modeTargets.slice(0,i).filter(o=>o.mode===t.mode).length),id:t.targetId,mode:t.mode,
   ...(specs?.[t.mode]?.max==='X'||specs?.[t.mode]?.max>1?{distinctMode:t.mode}:{})}));
  return original.chosenModes.filter(i=>specs?.[i]).map((mode,index)=>({spec:specs[mode],id:ids[index],mode}));
 }
 const seq=ability&&sequencedTargetSpecs(ability);
 if(seq)return ids.map((id,index)=>({spec:seq[index],id,distinct:['playerSequence','moveCounter'].includes(ability.effects[0].kind)}));
 const fixed = !ability && fixedSpellTargetSpec(card);
 // EDHREC cluster 276 — a per-opponent spell's copy keeps to its controller's
 // opponents' permanents (and Desecrate Reality's even mana values).
 // EDHREC cluster 521 — Commit's copy: a spell or a permanent of its types.
 if (fixed) return ids.map(id => ({id,distinct:true,spec:fixed.spells ? {zone:'spellOrPermanent',excludeStackId:original.instanceId,types:fixed.types}
   : fixed.zone === 'stack'
   ? {zone:'stack',excludeStackId:original.instanceId,legal:item=>matchesCounterFilter(item,{any:true})}
   : {zone:'battlefield',types:fixed.types,...(fixed.opponentOnly?{opponentOnly:true}:{}),...(fixed.evenManaValue?{evenManaValue:true}:{})}}));
 let spec=ability?specFor(ability):compiledSpellEffects(card).map(specFor).find(Boolean)||compiledSpellTargetSpec(card);
 if(!spec&&isAura(card))spec=enchantScope(card)==='player'?{zone:'players'}:enchantScope(card)==='graveyard'?graveyardAuraTargetSpec(card):{zone:'battlefield',enchantAura:card,legal:c=>canEnchant(card,c)};
 if(!spec){const registry=getEffectTargetSpec(card);if(registry)spec={...registry,zone:'battlefield',ownSideOnly:registry.side==='own'||!!registry.ownSideOnly};}
 return ids.map(id=>({spec,id,distinct:ids.length>1}));
};
export const copyTargetCandidates = (state,original,controller,slot,{forCopy=false}={}) => {
 if(!slot?.spec)return [];
 const snapshot=original.card.originalCard||original.card,live=findPermanent(state,snapshot.instanceId)?.card;
 const source=live&&(live.enteredAt??null)===(snapshot.enteredAt??null)?live:snapshot;
 const spec={zone:'battlefield',...slot.spec,sourceCard:source};
 // A retargeted original cannot target itself. Its new copy can target the
 // original; the copy has not been put onto the stack while choosing targets.
 if(forCopy&&['stack','spellOrPermanent'].includes(spec.zone)&&spec.excludeStackId===original.instanceId)delete spec.excludeStackId;
 if(spec.enchantAura)spec.legal=(card,statics)=>canEnchant(spec.enchantAura,card,statics,
  {state,auraController:controller,hostController:findPermanent(state,card.instanceId)?.seat});
 return zoneTargetCandidates(state,spec,controller).filter(c=>(!spec.ownSideOnly||
  (spec.zone==='battlefield'?findPermanent(state,c.instanceId)?.seat===controller:true))&&
  (!spec.targetSeat||c.owner===spec.targetSeat));
};
export const copyTargetName = (state,id) => liveSeats(state).includes(id)?id.toUpperCase():
 findPermanent(state,id)?.card.name || liveSeats(state).flatMap(s=>state[zoneKey(s,'Graveyard')]||[]).find(c=>c.instanceId===id)?.name ||
 state.stack?.find(i=>i.instanceId===id)?.card.name || 'original target';
export const copyTargetPatch = (original,ids,state = null) => ({
 targetCardId:ids[0]??null,
 ...(original.fixedTargetRefs ? {fixedTargetRefs:ids.map((cardId,index) => cardId === original.targetCardIds?.[index] ? original.fixedTargetRefs[index] :
   {cardId,enteredAt:(state&&findPermanent(state,cardId)?.card.enteredAt)??null})} : {}),
 ...(Object.hasOwn(original,'spellTargetEnteredAt')?{spellTargetEnteredAt:ids[0]===original.targetCardId
  ?original.spellTargetEnteredAt:(state&&findPermanent(state,ids[0])?.card.enteredAt)??null}:{}),
 ...(Object.hasOwn(original,'targetEnteredAt')?{targetEnteredAt:ids[0]===original.targetCardId
  ?original.targetEnteredAt:(state&&findPermanent(state,ids[0])?.card.enteredAt)??null}:{}),
 ...(copyTargetSlots(original)[0]?.spec?.graveyardIdentity?{targetGraveyardObjectId:ids[0]===original.targetCardId
  ?original.targetGraveyardObjectId:(state?liveSeats(state).flatMap(side=>state[zoneKey(side,'Graveyard')]||[]):[])
   .find(card=>card.instanceId===ids[0])?.graveyardObjectId??null}:{}),
 ...( ['equip', 'fortify'].includes(original.card?.ability?.keyword)?{equipTargetEnteredAt:ids[0]===original.targetCardId
  ? original.equipTargetEnteredAt : (state&&findPermanent(state,ids[0])?.card.enteredAt)??null}:{}),
 ...(original.targetCardIds?{targetCardIds:ids}:{}),
 ...(original.damageTargets?{
  damageTargets:original.damageTargets.map((old,index)=>{
   if(old.targetId===ids[index])return {...old};
   const hit=state&&findPermanent(state,ids[index]);
   return {...old,targetId:ids[index],name:state?copyTargetName(state,ids[index]):'new target',
    controller:hit?.seat||ids[index],isPlayerTarget:!hit,targetEnteredAt:hit?.card.enteredAt??null};
  }),
  damageAssignments:original.damageAssignments?.map(answer=>({...answer,
   targetId:ids[original.damageTargets.findIndex(t=>t.targetId===answer.targetId)]}))
 }:{}),
 ...(original.targetGroups?{targetGroups:original.targetGroups.map((g,i)=>g.targetId===ids[i]?{...g}:state&&Object.hasOwn(g,'targetEnteredAt')?stampGroupedTargets(state,[{group:g.group,targetId:ids[i]}])[0]:{group:g.group,targetId:ids[i]}),targetCardIds:[...new Set(ids)]}:{}),
 ...(original.modeTargets?{modeTargets:copyTargetSlots(original).map((s,i)=>{
  const old=original.modeTargets[i];
  if(old.targetId===ids[i])return {...old};
  const found=state&&findPermanent(state,ids[i]);
  return {mode:s.mode,targetId:ids[i],...(found?{targetEnteredAt:found.card.enteredAt??null}:{})};
 })}: {})
});
