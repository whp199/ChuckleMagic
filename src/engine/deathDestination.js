import {WARLOCK_EXILE_LINE} from './graveyardCollectorShape';
import {computeStatics,hasLostAllAbilities} from './statics';
import {effectiveTypeLine} from './replacements';
import {creatureTypeNames} from './creatureTypeEffects';
import {zoneKey,isEliminated} from './seats';
import {deathReplacementOf} from './graveyardReplacementCore';
export {deathExileCard} from './graveyardReplacementCore';

// Read before the simultaneous departure: a dying Lorcan still replaces a
// Warlock's death in the same event, including its own if it is a Warlock.
// EDHREC cluster 127 — and every "instead of the graveyard" replacement on
// the table (Rest in Peace, Dauthi Voidwalker, Liesa, The Darkness Crystal…):
// the creature is exiled and never dies. The site stamps the card it exiles
// with deathExileCard (graveyardReplacement.js).
export const deathDestination=(state,card,controller)=>{
 if(card.phasedOut||isEliminated(state,controller))return 'Graveyard';
 if(card.unearthed?.id)return 'Exile';
 // EDHREC cluster 555 — From the Catacombs' "exile it instead of putting it anywhere else".
 if(card.leavesToExile)return 'Exile';
 if(deathReplacementOf(state,card,controller))return 'Exile';
 const statics=computeStatics(state);
 if(!/\bcreature\b/i.test(effectiveTypeLine(card,statics))||!creatureTypeNames(card,statics).includes('Warlock'))return 'Graveyard';
 return (state[zoneKey(controller,'Battlefield')]||[]).some(source=>!source.phasedOut&&!hasLostAllAbilities(statics,source)&&
  String(source.rulesText||'').split('\n').some(line=>WARLOCK_EXILE_LINE.test(line.trim())))?'Exile':'Graveyard';
};
