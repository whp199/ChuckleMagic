export const dividedDamageShape = ability => ability?.effects?.length===1&&ability.effects[0].kind==='dividedDamage'
  ? ability.effects[0] : null;

export const defaultDamageDivision = (targets,amount) => targets.map((target,index)=>({
  targetId:target.targetId,amount:index===0?amount-targets.length+1:1
}));

export const validDamageDivision = (targets,amount,answers) => Array.isArray(answers)&&answers.length===targets.length&&
  new Set(answers.map(a=>a.targetId)).size===answers.length&&answers.every(a=>targets.some(t=>t.targetId===a.targetId)&&Number.isInteger(a.amount)&&a.amount>=1)&&
  (!targets.length||answers.reduce((sum,a)=>sum+a.amount,0)===amount);

export const lockDamageDivision = (item,targets,amount,answers=defaultDamageDivision(targets,amount)) => ({
  ...item,damageTargets:targets,damageAssignments:answers,damageTargetsDraft:null,
  targetCardId:targets[0]?.targetId??null,targetCardIds:targets.map(t=>t.targetId),
  zoneTargetAnnounced:true,awaitingZoneTarget:false
});
