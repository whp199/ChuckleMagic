import {compileAbilities, abilityIsLive} from './abilities';
import {borrowedArtifactSpec} from './borrowedAbilities';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';
import {creatureTypeNames} from './creatureTypeEffects';
import {findPermanent, zoneKey} from './seats';
import {zoneTargetLegal} from './zoneTargets';
import {applyMutations} from './mutations';

export const copyableActivatedAbilities = (card, statics) => {
  const abilities = compileAbilities(card, statics).filter(a => abilityIsLive(card, a) &&
    ['activated', 'mana', 'loyalty'].includes(a.kind));
  const record = statics.get(card.instanceId);
  const types = effectiveTypeLine(card, statics);
  const mana = [];
  if ((!record?.losesAbilities || record.landTypesAddedLater) && /\bland\b/i.test(types)) for (const [type, color] of
    [['Plains','W'],['Island','U'],['Swamp','B'],['Mountain','R'],['Forest','G']]) {
    if (new RegExp(`\\b${type}\\b`, 'i').test(types)) mana.push(`{T}: Add {${color}}.`);
  }
  if (record?.manaGrant) mana.push(`{T}: Add {${record.manaGrant}}.`);
  if (record?.manaGrantAny) mana.push('{T}: Add one mana of any color.');
  for (const raw of new Set(mana)) {
    if (!abilities.some(a => a.raw.replace(/\.$/, '') === raw.replace(/\.$/, ''))) {
      abilities.push(...compileAbilities({name:'Granted mana',rulesText:raw}));
    }
  }
  return abilities.map(a => {
    const snapshot = JSON.parse(JSON.stringify(a));
    delete snapshot.borrowedGrant;
    delete snapshot.stage; // The donor's current level or mode was checked above.
    return snapshot;
  });
};

export const resolveBorrowedAbilities = (state, item, ctx) => {
  const {controller} = item, source = item.triggerContext?.sourceLastKnown || item.card.originalCard;
  const spec = borrowedArtifactSpec(item.card.ability, source);
  const donor = findPermanent(state, item.targetCardId)?.card;
  const popped = {...state, stack:state.stack.filter(i => i.instanceId !== item.instanceId)};
  if (!donor || !zoneTargetLegal(state, spec, controller, item.targetCardId) ||
      (donor.enteredAt ?? null) !== item.targetEnteredAt) return {handled:true,state:{...popped,
    logHistory:[...state.logHistory,`[Fizzle] "${item.card.name}" has no legal artifact target.`]}};
  const statics = computeStatics(state);
  const abilities = copyableActivatedAbilities(donor, statics);
  const ids = (state[zoneKey(controller,'Battlefield')] || []).filter(c => !c.phasedOut &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && creatureTypeNames(c, statics).includes('Horror')).map(c => c.instanceId);
  return {handled:true,state:applyMutations({...popped,
    logHistory:[...state.logHistory,`[Trigger] "${source?.name}" grants ${abilities.length} activated ability instance(s) from "${donor.name}" to ${ids.length} Horror(s) until end of turn.`]},
    [{type:'GRANT_TEMP',cardIds:ids,activatedAbilities:abilities.map(ability => ({ability,donorName:donor.name,controller,blueAsAnyColor:true}))}],controller,ctx)};
};
