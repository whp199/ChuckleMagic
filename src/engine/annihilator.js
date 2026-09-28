// CR 702.86: this is a triggered ability with a defending player, not a target.
// EDHREC cluster 128 — "Ulamog has annihilator X, where X is the number of
// +1/+1 counters on it" (Ulamog, the Defiler): sized by its source's counters
// as the trigger resolves (its last known ones once it has left), 0 without a
// board to read — the answer the dispatch and the audit ask for.
const liveCounters=(state,item)=>{
 const id=item?.card?.originalCard?.instanceId;
 const live=state&&id?Object.keys(state).filter(k=>k.endsWith('Battlefield')).flatMap(k=>state[k]||[]).find(c=>c.instanceId===id):null;
 const counters=(live||item?.card?.originalCard)?.counters;
 return typeof counters==='number'?counters:Number(counters?.['+1/+1'])||0;
};
export const annihilatorCount=(ability,state=null,item=null)=>{
 if(!(ability?.kind==='triggered'&&ability.keyword==='annihilator'&&ability.effects?.length===1&&ability.effects[0].kind==='defenderSacrifice'))return null;
 const amount=ability.effects[0].amount;
 if(ability.effects[0].amountFrom?.kind==='selfCounters')return state&&item?liveCounters(state,item):0;
 return Number.isSafeInteger(amount)&&amount>=0?amount:null;
};
export const annihilatorDefender=item=>item?.triggerContext?.payload?.defender??item?.triggerContext?.subject?.attackingPlayer??null;

// A granted instance belongs to its host, with its printed number locked in
// when the attack triggers. The Aura leaving does not remove this stack item.
export const grantedAnnihilatorAbility = (source, amount, index = 0) => ({
 id: `${source.instanceId}#annihilatorGrant.${index}`, kind: 'triggered', timing: 'triggered',
 keyword: 'annihilator', grantedAnnihilator: true, trigger: 'Whenever this creature attacks',
 raw: `Annihilator ${amount}`, costs: [], effects: [{ kind: 'defenderSacrifice', amount }], confidence: 'exact'
});
