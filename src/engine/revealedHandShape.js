export const revealedHandShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='revealedHandDiscard'?ability.effects[0]:null;
// EDHREC cluster 245 — an engine seat reveals the biggest hand.
export const revealedHandTargetSpec=ability=>revealedHandShape(ability)?{zone:'players',opponentOnly:true,hint:'opponent',preferHandSize:true}:null;
