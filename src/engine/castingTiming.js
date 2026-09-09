import { hasKeyword } from '../services/rules';
import { computeStatics, hasLostAllAbilities } from './statics';
import { zoneKey } from './seats';
import {FRENZY_TIMING} from './frenzyShape';
import {normalizeStep} from './phases';

export const printedCastTimingProblem=(card,state)=>{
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

export const canCastAtInstantSpeed = (card, state, side) => {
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
