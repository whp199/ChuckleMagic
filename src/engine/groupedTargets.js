import {compiledSpellEffects, groupedGraveyardReturnShape} from './abilities';
import {zoneTargetCandidates, zoneTargetLegal} from './zoneTargets';

export const groupedSpellTargets = card => groupedGraveyardReturnShape(compiledSpellEffects(card));
export const groupedTargetSpecs = card => groupedSpellTargets(card)?.types.map(type => ({
  zone:'graveyard',ownSideOnly:true,min:0,max:1,hint:`up to one ${type} card in your graveyard`,
  legal:c=>new RegExp(`\\b${type}\\b`,'i').test(c.typeLine || '')
})) || null;

// Each group occurs once, but a multitype card may fill several groups (115.3).
export const groupedTargetSelection = (state,card,controller,groups) => {
  const specs=groupedTargetSpecs(card);
  if (!specs) return true;
  return Array.isArray(groups) && new Set(groups.map(g=>g?.group)).size===groups.length &&
    groups.every(g=>Number.isInteger(g?.group) && specs[g.group] && zoneTargetLegal(state,specs[g.group],controller,g.targetId));
};

export const chooseGroupedTargets = (state,card,controller) => {
  const used=new Set();
  return (groupedTargetSpecs(card)||[]).flatMap((spec,group)=>{
    const candidates=zoneTargetCandidates(state,spec,controller).sort((a,b)=>
      Number(used.has(a.instanceId))-Number(used.has(b.instanceId)) || (b.cmc||0)-(a.cmc||0));
    if (!candidates.length) return [];
    used.add(candidates[0].instanceId);
    return [{group,targetId:candidates[0].instanceId}];
  });
};
