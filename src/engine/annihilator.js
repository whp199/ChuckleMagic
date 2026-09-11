// CR 702.86: this is a triggered ability with a defending player, not a target.
export const annihilatorCount=ability=>ability?.kind==='triggered'&&ability.keyword==='annihilator'&&
 ability.effects?.length===1&&ability.effects[0].kind==='defenderSacrifice'&&Number.isSafeInteger(ability.effects[0].amount)
 &&ability.effects[0].amount>=0?ability.effects[0].amount:null;
export const annihilatorDefender=item=>item?.triggerContext?.payload?.defender??item?.triggerContext?.subject?.attackingPlayer??null;
