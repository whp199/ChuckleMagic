import {zoneKey} from './seats';
import {computeStatics} from './statics';
import {creatureTypeNames} from './creatureTypeEffects';

export const REPLICATE_HORROR_LINE = /^replicate\s*[—–-]\s*tap an untapped Horror you control\.?$/i;
export const replicateTapCost = card => {
 const lines=String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').map(line=>line.trim());
 const replicate=lines.filter(line=>/^replicate\b/i.test(line));
 return replicate.length===1&&REPLICATE_HORROR_LINE.test(replicate[0])
  ? {kind:'tapOther',count:1,filter:'Horror',replicate:true} : null;
};
// EDHREC cluster 538 — "Replicate {cost}" (CR 702.56): "As an additional cost
// to cast this spell, you may pay [cost] any number of times" and "When you
// cast this spell, if a replicate cost was paid for it, copy it for each time
// its replicate cost was paid. If the spell has any targets, you may choose
// new targets for any of the copies." The cast adds the cost times the count
// (multikicker's payment) and stamps `replicateCount` on the stack item;
// pushSpellToStack (events.js) puts the copy trigger above the spell.
const REPLICATE_MANA_LINE = /^replicate\s*((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
export const replicateManaLine = line => REPLICATE_MANA_LINE.test(String(line||'').replace(/\s*\([^)]*\)/g,'').trim());
/** The printed replicate mana cost (a cost string), or null. */
export const replicateManaCost = card => {
 if(!card||card.isToken)return null;
 const replicate=String(card.rulesText||'').replace(/\([^)]*\)/g,'').split('\n').map(line=>line.trim()).filter(line=>/^replicate\b/i.test(line));
 const m=replicate.length===1?REPLICATE_MANA_LINE.exec(replicate[0]):null;
 return m?m[1].replace(/\s+/g,'').toUpperCase():null;
};
export const replicateTapCandidates = (card,state,controller) => {
 if(!replicateTapCost(card))return [];
 const statics=computeStatics(state);
 return (state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.tapped&&!c.phasedOut&&
  creatureTypeNames(c,statics).includes('Horror'));
};
