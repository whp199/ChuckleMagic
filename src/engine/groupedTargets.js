import {compiledSpellEffects, groupedGraveyardReturnShape} from './abilities';
import {zoneTargetCandidates, zoneTargetLegal} from './zoneTargets';

export const groupedSpellTargets = card => groupedGraveyardReturnShape(compiledSpellEffects(card));
export const groupedTargetSpecs = card => {
  const shape = groupedSpellTargets(card);
  if (!shape) return null;
  // EDHREC cluster 109 — "up to three target land cards" (Life from the
  // Loam): every group is one card of the same type, and each must be a
  // DIFFERENT card; the hint numbers the slots.
  return shape.types.map((type, index) => ({
    zone:'graveyard',ownSideOnly:true,min:0,max:1,
    hint:shape.distinct?`up to one ${type} card in your graveyard (${index+1} of up to ${shape.types.length})`:`up to one ${type} card in your graveyard`,
    ...(shape.distinct?{distinct:true}:{}),
    // EDHREC cluster 424 — "artifact or enchantment": either type (Faith & Grief).
    legal:c=>type.split(' or ').some(one=>new RegExp(`\\b${one}\\b`,'i').test(c.typeLine || ''))
  }));
};

// Each group occurs once, but a multitype card may fill several groups (115.3)
// — unless the shape's groups are DISTINCT cards (EDHREC cluster 109).
export const groupedTargetSelection = (state,card,controller,groups) => {
  const specs=groupedTargetSpecs(card);
  if (!specs) return true;
  if (!Array.isArray(groups) || new Set(groups.map(g=>g?.group)).size!==groups.length) return false;
  if (groupedSpellTargets(card)?.distinct && new Set(groups.map(g=>g?.targetId)).size!==groups.length) return false;
  return groups.every(g=>Number.isInteger(g?.group) && specs[g.group] && zoneTargetLegal(state,specs[g.group],controller,g.targetId));
};

export const chooseGroupedTargets = (state,card,controller) => {
  const used=new Set(), distinct=!!groupedSpellTargets(card)?.distinct;
  return (groupedTargetSpecs(card)||[]).flatMap((spec,group)=>{
    const candidates=zoneTargetCandidates(state,spec,controller).filter(c=>!distinct||!used.has(c.instanceId)).sort((a,b)=>
      Number(used.has(a.instanceId))-Number(used.has(b.instanceId)) || (b.cmc||0)-(a.cmc||0));
    if (!candidates.length) return [];
    used.add(candidates[0].instanceId);
    return [{group,targetId:candidates[0].instanceId}];
  });
};
