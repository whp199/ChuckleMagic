export const selfTapDamage=ability=>ability?.kind==='triggered'&&
 /^whenever this (?:land|creature|artifact|permanent) becomes tapped$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='damage'&&ability.effects[0].target==='you'&&
 Number.isFinite(ability.effects[0].amount)&&ability.effects[0].amount>0?ability.effects[0]:null;

export const selfManaTapToken=ability=>ability?.kind==='triggered'&&
 /^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i.test(ability.trigger||'')&&
 ability.effects?.length===1&&ability.effects[0].kind==='targetPlayerTokens'?ability.effects[0]:null;
