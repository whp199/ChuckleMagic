import {protectiveDivision} from './banding';
// CR 510.1c: damage may be divided freely among blockers. Only assigning
// trample damage to the defender requires lethal assignment to every blocker.
// Rows contain numbers and card snapshots so pending decisions survive JSON.
export const validDamageAssignments=(rows,answers)=>Array.isArray(answers)&&answers.length===rows.length&&
  new Set(answers.map(a=>a?.cardId)).size===answers.length&&rows.every(row=>{
    const answer=answers.find(a=>a?.cardId===row.attacker.instanceId);
    if(!answer||!Array.isArray(answer.blockers)||answer.blockers.length!==row.blockers.length||
      new Set(answer.blockers.map(b=>b?.cardId)).size!==answer.blockers.length)return false;
    const number=n=>Number.isSafeInteger(n)&&n>=0;
    if(!number(answer.defenderDamage)||(!row.trample&&answer.defenderDamage!==0))return false;
    let total=answer.defenderDamage;
    for(const blocker of row.blockers){
      const assigned=answer.blockers.find(b=>b?.cardId===blocker.card.instanceId)?.amount;
      if(!number(assigned)||(answer.defenderDamage>0&&assigned<blocker.lethal))return false;
      total+=assigned;
    }
    return total===row.power;
  });

export const defaultDamageAssignments=rows=>rows.map(row=>{
  // EDHREC cluster 121 — a banding division opens on the split that loses the
  // least for the player dividing (their own creatures take the damage).
  if(row.protective){
    const value=c=>(Number(c.power)||0)+(Number(c.toughness)||0)+(Number(c.cmc)||0);
    const split=protectiveDivision(row.power,row.blockers.map(b=>({cardId:b.card.instanceId,lethal:b.lethal,value:value(b.card)})));
    return {cardId:row.attacker.instanceId,blockers:split,defenderDamage:0};
  }
  let remaining=row.power;
  const ordered=[...row.blockers].sort((a,b)=>a.lethal-b.lethal);
  const blockers=ordered.map((b,i)=>{
    const amount=i===ordered.length-1&&!row.trample?remaining:Math.min(remaining,b.lethal);
    remaining-=amount;return {cardId:b.card.instanceId,amount};
  });
  return {cardId:row.attacker.instanceId,blockers,defenderDamage:row.trample?remaining:0};
});

export const lethalAssignment=(toughness,marked,deathtouch)=>{
  const remaining=Math.max(0,toughness-marked);
  return deathtouch?Math.min(1,remaining):remaining;
};
