export const opponentSequenceTargetSpec=ability=>ability?.effects?.length===1&&
 ability.effects[0].kind==='opponentSequence'&&ability.effects[0].targeted
 ?{zone:'players',opponentOnly:true,hint:'opponent'}:null;
