// A targeted random discard is announced before its controller's optional
// resolution decision. The player losing the card never chooses that card.
export const randomDiscardShape=ability=>ability?.kind==='triggered'&&ability.effects?.length===1&&
 ability.effects[0].kind==='randomDiscard'&&Number.isInteger(ability.effects[0].amount)&&ability.effects[0].amount>0
 ? ability.effects[0]:null;
export const randomDiscardSpec=ability=>{
 const shape=randomDiscardShape(ability);
 return shape?{zone:'players',hint:shape.opponentOnly?'opponent':'player',opponentOnly:shape.opponentOnly,preferHandSize:true}:null;
};
