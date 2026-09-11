export const sharedDrawShape=ability=>ability?.effects?.length===1&&ability.effects[0].kind==='draw'&&
 ability.effects[0].scope==='selfAndTarget'&&Number.isFinite(ability.effects[0].amount)?ability.effects[0]:null;
export const sharedDrawTargetSpec=ability=>sharedDrawShape(ability)?{zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false}:null;
