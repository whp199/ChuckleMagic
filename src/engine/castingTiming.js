import { hasKeyword } from '../services/rules';
import { computeStatics, hasLostAllAbilities, castForbiddenBySource } from './statics';
import { labelFor } from './seats';
import { zoneKey } from './seats';
import {FRENZY_TIMING} from './frenzyShape';
import {normalizeStep} from './phases';
import {printedFlashCost} from './flashCost';
import {resolutionCastAllowed} from './resolutionCastPermission';

export const printedCastTimingProblem=(card,state,side=null)=>{
 // EDHREC — "Your opponents can't cast spells during your turn." (Kutzil,
 // Malamet Exemplar; Grand Abolisher's spell half): asked of every cast site
 // that names its caster, for the active player's opponents.
 if(side){const forbid=castForbiddenBySource(state,side);
  if(forbid)return `${labelFor(forbid.controller)}'s ${forbid.name}: you can't cast spells during ${labelFor(forbid.controller)}'s turn.`;}
 if(!String(card?.rulesText||'').split('\n').some(line=>FRENZY_TIMING.test(line.trim())))return null;
 return ['upkeep','draw','main1','beginCombat','declareAttackers'].includes(normalizeStep(state.currentPhase))?null:
  'Cast this spell before combat or during combat before the declare blockers step begins.';
};

// Standing permissions only. A triggered/activated permission has a duration
// and must be granted by its resolving ability instead of by this reader.
export const flashPermissionClause = card => {
  const text = String(card?.rulesText || '').trim();
  const match = /^You may cast (spells|creature spells|noncreature spells|artifact spells|enchantment spells) (?:as though they had flash|any time you could cast an instant)\.$/i.exec(text);
  return match ? match[1].toLowerCase().replace(/ spells$/, '') : null;
};

export const hasInstantTimingPermission = (card, state, side) => {
  const type = String(card?.typeLine || '');
  if (/\bland\b/i.test(type)) return false;
  if (/\binstant\b/i.test(type) || hasKeyword(card, 'flash')) return true;
  const sources = (state?.[zoneKey(side, 'Battlefield')] || []).filter(source =>
    !source.phasedOut && String(source.rulesText || '').split('\n').some(line => {
      const scope = flashPermissionClause({ rulesText: line });
      return scope === 'spells' || (scope === 'noncreature' ? !/\bcreature\b/i.test(type)
        : scope && new RegExp(`\\b${scope}\\b`, 'i').test(type));
    }));
  if (!sources.length) return false;
  const statics = computeStatics(state);
  return sources.some(source => !hasLostAllAbilities(statics, source));
};

export const canCastAtInstantSpeed=(card,state,side)=>hasInstantTimingPermission(card,state,side)||
 !!printedFlashCost(card)&&!/\bland\b/i.test(card?.typeLine||'');

// Choose the ordinary cost whenever a separate timing permission suffices.
// A cast offered during resolution supplies its own timing permission.
export const requiredFlashCost=(card,state,side)=>{
 const extra=printedFlashCost(card);
 if(!extra||!state?.currentPhase||hasInstantTimingPermission(card,state,side)||resolutionCastAllowed(state,card,side))return null;
 const sorceryWindow=state.activePlayer===side&&['main1','main2'].includes(normalizeStep(state.currentPhase))&&!(state.stack||[]).length;
 return sorceryWindow?null:extra;
};
