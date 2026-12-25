import {compiledSpellEffects, groupedGraveyardReturnShape} from './abilities';
import {zoneTargetCandidates, zoneTargetLegal} from './zoneTargets';
import {spellSlots} from './spellSlots';
import {aimSeats} from './polarity';
import {findPermanent} from './seats';

export const groupedSpellTargets = card => groupedGraveyardReturnShape(compiledSpellEffects(card));
export const groupedTargetSpecs = card => {
  const shape = groupedSpellTargets(card);
  if (!shape) return spellSlots(card)?.slots || null;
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

/** The description of a group, with the targets before it that it must differ from ("another target creature"). */
export const groupSpec = (specs,group,groups) => {
  const spec=specs[group], before=spec?.distinct?groups.filter(g=>g.group!==group):spec?.other?groups.filter(g=>g.group<group):[];
  return before.length?{...spec,excludeIds:before.map(g=>g.targetId)}:spec;
};
// One it was aimed at that left and came back is a new object (CR 400.7).
export const groupedTargetLegal = (state,specs,controller,groups,g) => !!specs[g.group] && !groupSpec(specs,g.group,groups).excludeIds?.includes(g.targetId) &&
  zoneTargetLegal(state,specs[g.group],controller,g.targetId) &&
  (!Object.hasOwn(g,'targetEnteredAt') || (findPermanent(state,g.targetId)?.card.enteredAt??null)===g.targetEnteredAt);
/** The announced targets with the object each one names. */
export const stampGroupedTargets = (state,groups) => groups.map(g=>{
  const found=findPermanent(state,g.targetId)?.card;
  return found?{...g,targetEnteredAt:found.enteredAt??null}:{group:g.group,targetId:g.targetId};
});

// Each group occurs once, but a multitype card may fill several groups (115.3)
// — unless the shape's groups are DISTINCT cards (EDHREC cluster 109).
export const groupedTargetSelection = (state,card,controller,groups) => {
  const specs=groupedTargetSpecs(card);
  if (!specs) return true;
  if (!Array.isArray(groups) || new Set(groups.map(g=>g?.group)).size!==groups.length) return false;
  if (groups.some(g=>!Number.isInteger(g?.group) || !specs[g.group]) || specs.some((spec,i)=>(spec.min??1)>0 && !groups.some(g=>g.group===i))) return false;
  if (groupedSpellTargets(card)?.distinct && new Set(groups.map(g=>g?.targetId)).size!==groups.length) return false;
  return groups.every(g=>groupedTargetLegal(state,specs,controller,groups,g));
};

/** The printed target a cast can't find a legal object for (CR 601.2c), or null. */
export const missingGroupedTarget = (state,card,controller) => {
  const specs=groupedTargetSpecs(card)||[], pools=specs.map(spec=>(spec.min??1)>0?zoneTargetCandidates(state,spec,controller).map(c=>c.instanceId):null);
  const short=pools.findIndex((pool,i)=>pool&&(!pool.length||(specs[i].other&&new Set(pools.slice(0,i+1).flatMap(p=>p||[])).size<2)));
  return short<0?null:specs[short].hint;
};

/** Targets named in printed order without their places, set in the first place each may take; null if they don't fit. */
export const groupTargetsInOrder = (state,card,controller,ids) => {
  const specs=groupedTargetSpecs(card);
  if (!specs || !Array.isArray(ids)) return null;
  const groups=[]; let at=0;
  for (const targetId of ids) {
    while (at<specs.length && !groupedTargetLegal(state,specs,controller,groups,{group:at,targetId}) && specs[at].min===0) at+=1;
    if (at>=specs.length) return null;
    groups.push({group:at++,targetId});
  }
  return groupedTargetSelection(state,card,controller,groups)?groups:null;
};

/** A computer seat's targets for such a spell; `answered` is the spell on the stack it means to answer with it. */
export const chooseGroupedTargets = (state,card,controller,answered=null) => {
  const slots=spellSlots(card), aimed=slots?.parts.filter(p=>p.spec);
  if (slots) {
    // Each part at the side it helps or hurts; a needed one with only the
    // wrong side to aim at holds the spell.
    const groups=[];
    for (let group=0;group<slots.slots.length;group++) {
      const spec=groupSpec(slots.slots,group,groups), {atom}=aimed[group];
      const seat=spec.zone==='players'&&['draw','extraTurn'].includes(atom.kind)||atom.kind==='life'&&Number(atom.amount)>0?controller:aimSeats(spec,[{target:'x',...atom}],controller,state)[0];
      const pool=zoneTargetCandidates(state,spec,controller).filter(c=>!spec.excludeIds?.includes(c.instanceId)), own=pool.filter(c=>(c.owner??controller)===seat);
      const best=pool.find(c=>answered&&c.instanceId===answered)||(own.length||(spec.min??1)===0||seat===controller?own:pool.filter(c=>c.owner!==controller)).sort((a,b)=>(b.cmc||0)-(a.cmc||0))[0];
      if (best) groups.push({group,targetId:best.instanceId}); else if ((spec.min??1)>0) return [];
    }
    return groups;
  }
  const used=new Set(), distinct=!!groupedSpellTargets(card)?.distinct;
  return (groupedTargetSpecs(card)||[]).flatMap((spec,group)=>{
    const candidates=zoneTargetCandidates(state,spec,controller).filter(c=>!distinct||!used.has(c.instanceId)).sort((a,b)=>
      Number(used.has(a.instanceId))-Number(used.has(b.instanceId)) || (b.cmc||0)-(a.cmc||0));
    if (!candidates.length) return [];
    used.add(candidates[0].instanceId);
    return [{group,targetId:candidates[0].instanceId}];
  });
};
