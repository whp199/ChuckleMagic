import { rememberRules } from './rememberedReads';

// Copiable stack choices are separate from the facts about casting a card.
// Battlemage's Bracers pays for its copy ("you may pay {1}. If you do, …");
// Illusionist's Bracers copies for free, and its copy is not optional — only
// the new targets are.
export const equippedAbilityCopyOf = text => {
 const s=String(text||'');
 const paid=s.match(/^Whenever an ability of equipped creature is activated, if it isn't a mana ability, you may pay (\{\d+\})\. If you do, copy that ability\. You may choose new targets for the copy\.?$/im);
 if(paid)return {cost:paid[1],mandatory:false};
 return /^Whenever an ability of equipped creature is activated, if it isn't a mana ability, copy that ability\. You may choose new targets for the copy\.?$/im.test(s)
  ?{cost:null,mandatory:true}:null;
};
export const equippedAbilityCopyCost = text => equippedAbilityCopyOf(text)?.cost||null;
// EDHREC cluster 272 — Rings of Brighthearth: "Whenever you activate an
// ability, if it isn't a mana ability, you may pay {2}. If you do, copy that
// ability. You may choose new targets for the copy." Any source, any zone the
// ability was activated from; the Bracers' copy rung, a pay of {2}.
export const activationCopyOf = text => {
 const m=String(text||'').match(/^Whenever you activate an ability, if it isn['’]t a mana ability, you may pay (\{\d+\})\. If you do, copy that ability\. You may choose new targets for the copy\.?$/im);
 return m?{cost:m[1],mandatory:false}:null;
};
// What a copy of an activated ability would not change: moving an Equipment
// or an Aura again, a crew or a level. An engine seat pays for no such copy.
export const copyWorthless = original => {
 const ability=original?.card?.ability,effects=ability?.effects||[];
 return ['equip','reconfigure','crew','fortify','level up','outlast'].includes(String(ability?.keyword||'').toLowerCase())||
  (effects.length>0&&effects.every(e=>['equip','attach','attachSelf','crew','levelUp','reconfigure'].includes(e.kind)));
};
export const hasDemonstrate = card => String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').some(line=>/^demonstrate\.?$/i.test(line.trim()));
export const stormInstances = card => String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').filter(line=>/^storm\.?$/i.test(line.trim())).length;

export const hasOpposingEntryCopy = text => String(text||'').split('\n').some(line=>
 /^(?:[^—.]+ — )?Whenever a creature entering (?:the battlefield )?under an opponent's control causes a triggered ability of that creature to trigger, you may copy that ability\. You may choose new targets for the copy\.?$/i.test(line.trim()));

// CR 603.3b: triggers caused by another ability triggering use a second
// APNAP pass. Copies were not triggered and do not enter either new group.
export const triggerStage = item => Number(!!item.triggeredByAbility&&!item.isCopy&&!item.card?.isCopy);

export const stackCopy = (original,controller,id,targets={}) => {
 const card={...original.card,instanceId:`${id}_card`,owner:controller,isCopy:true};
 delete card.castPermission;
 delete card.suspendHaste;
 const copy={...original,instanceId:id,card,controller,countered:false,isCopy:true,...targets};
 for(const key of ['exileOnResolve','castFrom','castBy','evoked','isCommander','copyNewTargetId','observedTargets','awaitingZoneTarget'])delete copy[key];
 return copy;
};

// Untargeted copying uses last known information if the original leaves the
// stack. Capture its final targets, not merely the ones at activation/casting.
export const rememberCopiedStackItem = (state,original) => ({...state,stack:(state.stack||[]).map(item=>
 item.card?.copyInstruction?.original.instanceId===original.instanceId ? {...item,card:{...item.card,
  copyInstruction:{...item.card.copyInstruction,original}}}:item)});

// A copied spell was never cast. Magecraft explicitly listens to both events.
export const isMagecraftTrigger = text => /^whenever you cast or copy an instant or sorcery spell$/i.test(String(text||''));
export const hasSpellTriggerDoubler = rememberRules(text => text.split('\n').some(line=>
 /^if you casting or copying an instant or sorcery spell causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time\.?$/i.test(line.trim())));
export const isInstantSorcerySpell = item => !!item?.card && !(item.isAbility||item.isTrigger||item.card.isAbility||item.card.isTrigger)&&/\b(?:instant|sorcery)\b/i.test(item.card.typeLine||'');
