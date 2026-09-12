export const entryAttachmentShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='attachEntryEquipment'?ability.effects[0]:null;
