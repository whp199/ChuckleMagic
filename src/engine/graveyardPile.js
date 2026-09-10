import {ownerOf} from './ownership';
import {zoneKey, isEliminated} from './seats';
import {computeStatics, hasLostAllAbilities} from './statics';
import {extraTriggerTimes} from './replacements';
import {afterStackPush} from './priorityCore';

export const GRAVEYARD_PILE_LINE = /^(?:[^—.]+ — )?When this creature is put into your graveyard from the battlefield, exile it and the top six cards of your library in a face-down pile\. If you do, shuffle that pile and put it back on top of your library\.?$/i;
export const hasGraveyardPile = card => String(card?.rulesText || '').split('\n').some(line => GRAVEYARD_PILE_LINE.test(line.trim()));

export const stackGraveyardPile = (state, source, controller, ctx, makeId) => {
  if (!hasGraveyardPile(source) || ownerOf(source, controller) !== controller || isEliminated(state, controller)) return state;
  const before = ctx.beforeBattlefieldState || {...state,
    [zoneKey(controller,'Battlefield')]:[...(state[zoneKey(controller,'Battlefield')] || []), source]};
  const statics = computeStatics(before);
  if (hasLostAllAbilities(statics, source)) return state;
  const key = zoneKey(controller,'Graveyard'), found = (state[key] || []).find(c => c.instanceId === source.instanceId);
  const arrival = found ? {...found, graveyardObjectId:found.graveyardObjectId || makeId('graveyard')} : null;
  const copies = 1 + extraTriggerTimes(before, source, controller, {type:'dies', controller, subject:source}, statics);
  const items = Array.from({length:copies}, () => ({instanceId:makeId('stack'), controller, isTrigger:true,
    card:{instanceId:makeId('trigger'), name:`${source.name} — Praesidium Protectiva`, typeLine:'Triggered Ability', isTrigger:true,
      originalCard:source, rulesText:source.rulesText.split('\n').find(line => GRAVEYARD_PILE_LINE.test(line.trim())),
      graveyardPile:{cardId:source.instanceId, graveyardObjectId:arrival?.graveyardObjectId || null, amount:6}}
  }));
  return afterStackPush({...state, [key]:arrival ? state[key].map(c => c === found ? arrival : c) : state[key], stack:[...(state.stack || []), ...items],
    logHistory:[...(state.logHistory || []), `[Trigger] "${source.name}" puts its graveyard pile ability on the Stack.`]});
};
