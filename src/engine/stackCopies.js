// Copiable stack choices are separate from the facts about casting a card.
export const equippedAbilityCopyCost = text => {
 const match=String(text||'').match(/^Whenever an ability of equipped creature is activated, if it isn't a mana ability, you may pay (\{\d+\})\. If you do, copy that ability\. You may choose new targets for the copy\.?$/im);
 return match?.[1]||null;
};
export const hasDemonstrate = card => String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').some(line=>/^demonstrate\.?$/i.test(line.trim()));

export const stackCopy = (original,controller,id,targets={}) => {
 const card={...original.card,instanceId:`${id}_card`,owner:controller,isCopy:true};
 delete card.castPermission;
 const copy={...original,instanceId:id,card,controller,countered:false,isCopy:true,...targets};
 for(const key of ['exileOnResolve','castFrom','castBy','evoked','isCommander','copyNewTargetId','observedTargets','awaitingZoneTarget'])delete copy[key];
 return copy;
};

// Untargeted copying uses last known information if the original leaves the
// stack. Capture its final targets, not merely the ones at activation/casting.
export const rememberCopiedStackItem = (state,original) => ({...state,stack:(state.stack||[]).map(item=>
 item.card?.copyInstruction?.original.instanceId===original.instanceId ? {...item,card:{...item.card,
  copyInstruction:{...item.card.copyInstruction,original}}}:item)});
