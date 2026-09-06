import { liveSeats, opponentsOf, seatIsHuman, zoneKey, labelFor, findPermanent } from './seats';
import { counterTargetSpec } from './counterTargets';
import { legalPlayerTargets } from './playerProtection';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { canTarget } from './targeting';
import { observeTargetEvents } from './targetEvents';

export const playerMillTargetSpec = ability => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'millPlayer'
  ? {zone:'players',hint:'player',legal:()=>false} : null;

export const sacrificeOrDamageTargetSpec = ability => ability?.effects?.length === 1 &&
  ability.effects[0].kind === 'damageUnlessSacrifice'
  ? {zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false} : null;

export const entryDamageTargetSpec = (ability, sourceCard = null) => ability?.entrySelfOrType &&
  ability.effects?.length === 1 && ability.effects[0].kind === 'damage' && ability.effects[0].target === 'any target'
  ? {zone:'damageTargets',hint:'any target',sourceCard,legal:()=>false} : null;

export const graveyardSpellShape = ability => {
  const effects = ability?.effects || [];
  return effects.length === 1 && effects[0].kind === 'graveyardSpell' ? effects[0] : null;
};

export const graveyardCopyShape = ability => {
  const effects = ability?.effects || [];
  return effects.length === 1 && effects[0].kind === 'graveyardTokenCopy' ? effects[0] : null;
};

export const graveyardTargetSpec = ability => {
  const shape = graveyardSpellShape(ability) || graveyardCopyShape(ability);
  if (!shape) return null;
  const creature = shape.kind === 'graveyardTokenCopy';
  return { zone:'graveyard', ownSideOnly:shape.audience==='own', opponentOnly:shape.audience==='opponent',
    hint:`${creature?'creature':'instant or sorcery'} card in ${shape.audience==='own'?'your':shape.audience==='opponent'?"an opponent's":'a'} graveyard`,
    legal:card=>(creature?/\bcreature\b/i:/\b(?:instant|sorcery)\b/i).test(card?.typeLine||'') };
};

export const announcedTargetSpec = (ability, stackItemId = null, sourceCard = null) =>
  graveyardTargetSpec(ability) || counterTargetSpec(ability, stackItemId) || playerMillTargetSpec(ability) || sacrificeOrDamageTargetSpec(ability) || entryDamageTargetSpec(ability,sourceCard);

// Mode choices belong to trigger announcement, before any player responds.
// They use the same pending announcement channel without recording a target.
export const announcedTriggerSpec = item => {
  if (item?.card?.ability?.attackOrOpponentSpellTargeted && !Array.isArray(item.chosenModes)) return {
    zone:'modes',hint:'choose one mode',modes:[
      'Deal 3 damage to each opponent',
      'Exile two cards and choose one to play through your next turn'
    ]
  };
  return announcedTargetSpec(item?.card?.ability,item?.instanceId,item?.triggerContext?.sourceLastKnown||item?.card?.originalCard);
};

export const zoneTargetCandidates = (state,spec,controller) => {
  if (spec?.zone === 'modes') return spec.modes.map((name,index)=>({instanceId:`mode_${index}`,name,typeLine:'Mode',modeIndex:index}));
  if (spec?.zone === 'damageTargets') {
    const statics = computeStatics(state);
    const source = findPermanent(state,spec.sourceCard?.instanceId)?.card || spec.sourceCard;
    return [...legalPlayerTargets(state).map(side=>({instanceId:side,owner:side,name:labelFor(side),typeLine:'Player',isPlayerTarget:true})),
      ...liveSeats(state).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[]).filter(card=>!card.phasedOut &&
        /\b(?:creature|planeswalker)\b/i.test(effectiveTypeLine(card,statics)) && canTarget(source,controller,card,side,statics))
        .map(card=>({...card,owner:side})))];
  }
  if (spec?.zone === 'players') return legalPlayerTargets(state)
    .filter(side => (!spec.opponentOnly || side !== controller) && (!spec.ownSideOnly || side === controller))
    .map(side => ({instanceId:side,owner:side,name:labelFor(side),typeLine:'Player',isPlayerTarget:true}));
  if (spec?.zone === 'stack') return (state.stack || []).filter(item => item.instanceId !== spec.excludeStackId && spec.legal(item,null,state))
    .map(item => ({ ...item.card, instanceId:item.instanceId, owner:item.controller }));
  if (spec?.zone !== 'graveyard') return [];
  const sides=spec.ownSideOnly?[controller]:spec.opponentOnly?opponentsOf(state,controller):liveSeats(state);
  return sides.flatMap(side=>(state[zoneKey(side,'Graveyard')]||[]).filter(spec.legal));
};
export const zoneTargetLegal = (state,spec,controller,id) =>
  zoneTargetCandidates(state,spec,controller).some(card=>card.instanceId===id);

// These targets are announced while triggers are put on the stack, before
// priority. A required target with no candidates removes the trigger (603.3d).
export const announceZoneTargets = state => {
  if (!state.pendingZoneTarget && !(state.stack||[]).some(i=>i.card?.isTrigger&&announcedTriggerSpec(i)&&!i.zoneTargetAnnounced)) return observeTargetEvents(state);
  const stack=[];
  for (const item of state.stack||[]) {
    const spec=item.card?.isTrigger && announcedTriggerSpec(item);
    if (spec?.zone === 'modes') {
      if (seatIsHuman(state,item.controller)) stack.push({...item,awaitingZoneTarget:true});
      else stack.push({...item,chosenModes:[0],awaitingZoneTarget:false});
      continue;
    }
    if (!spec || item.targetCardId || item.zoneTargetAnnounced) {stack.push(item);continue;}
    const candidates=zoneTargetCandidates(state,spec,item.controller);
    if (!candidates.length) continue;
    if (seatIsHuman(state,item.controller)) stack.push({...item,awaitingZoneTarget:true});
    else {
      const pick=[...candidates].sort((a,b)=>
        (['stack','damageTargets'].includes(spec.zone)?Number(a.owner===item.controller)-Number(b.owner===item.controller):0)||(b.cmc||0)-(a.cmc||0))[0];
      stack.push({...item,targetCardId:pick.instanceId,zoneTargetAnnounced:true});
    }
  }
  const pending=stack.find(item=>item.awaitingZoneTarget);
  return observeTargetEvents({...state,stack,pendingZoneTarget:pending?{
    controller:pending.controller,stackItemId:pending.instanceId,
    sourceCardName:pending.card.originalCard?.name||pending.card.name
  }:null});
};

export const chooseZoneTriggerTarget = (state,id) => {
  const pending=state.pendingZoneTarget;
  const item=(state.stack||[]).find(i=>i.instanceId===pending?.stackItemId);
  const spec=item&&announcedTriggerSpec(item);
  if (!item || !zoneTargetLegal(state,spec,item.controller,id)) return state;
  const target=zoneTargetCandidates(state,spec,item.controller).find(c=>c.instanceId===id);
  if (spec.zone === 'modes') return announceZoneTargets({...state,stack:state.stack.map(i=>i===item?{
    ...i,chosenModes:[target.modeIndex],awaitingZoneTarget:false
  }:i),logHistory:[...state.logHistory,`[Mode] ${labelFor(item.controller)} chooses “${target.name}” for "${pending.sourceCardName}".`]});
  return announceZoneTargets({...state,stack:state.stack.map(i=>i===item?{
    ...i,targetCardId:id,zoneTargetAnnounced:true,awaitingZoneTarget:false
  }:i),logHistory:[...state.logHistory,`[Target] ${labelFor(item.controller)} targets "${target.name}"${['players','damageTargets'].includes(spec.zone)?'':spec.zone==='stack'?' on the stack':' in the graveyard'} with "${pending.sourceCardName}".`]});
};

export const linkedExileKey = source => `${source?.instanceId}:${source?.enteredAt??'initial'}`;
