import {WARLOCK_EXILE_LINE} from './graveyardCollectorShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine} from './replacements';
import {creatureTypeNames} from './creatureTypeEffects';
import {zoneKey,isEliminated} from './seats';

// Read before the simultaneous departure: a dying Lorcan still replaces a
// Warlock's death in the same event, including its own if it is a Warlock.
export const deathDestination=(state,card,controller)=>{
 if(card.phasedOut||isEliminated(state,controller))return 'Graveyard';
 if(card.unearthed?.id)return 'Exile';
 const statics=computeStatics(state);
 if(!/\bcreature\b/i.test(effectiveTypeLine(card,statics))||!creatureTypeNames(card,statics).includes('Warlock'))return 'Graveyard';
 return (state[zoneKey(controller,'Battlefield')]||[]).some(source=>!source.phasedOut&&!hasLostAllAbilities(statics,source)&&
  String(source.rulesText||'').split('\n').some(line=>WARLOCK_EXILE_LINE.test(line.trim())))?'Exile':'Graveyard';
};
