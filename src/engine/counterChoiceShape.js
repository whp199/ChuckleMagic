export const counterChoiceShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ['removeSelfCounter','addSelfCounter'].includes(ability.effects[0].kind)&&typeof ability.effects[0].counterType==='string'?
 ability.effects[0]:null;
