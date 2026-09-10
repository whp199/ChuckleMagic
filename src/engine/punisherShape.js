// Fixed milling followed by damage is distinct from Palantír's counter-sized
// milling and life loss, which also has preceding instructions.
export const millDamageChoiceShape=ability=>{
 if(ability?.kind!=='triggered'||ability.effects?.length!==2)return null;
 const [draw,gate]=ability.effects,penalty=gate.then?.[0];
 return draw.kind==='punisherDraw'&&gate.kind==='ifTheyDont'&&gate.then?.length===1&&
  penalty.kind==='millSetDamage'&&Number.isFinite(penalty.mill)&&!penalty.millFromCounters
  ? {draw:draw.draw,mill:penalty.mill}:null;
};
export const millDamageTargetSpec=ability=>millDamageChoiceShape(ability)
 ? {zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false}:null;
