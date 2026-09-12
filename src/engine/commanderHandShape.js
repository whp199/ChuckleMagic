import {commandersInZone} from './commandZone';
import {zoneKey,isEliminated} from './seats';

export const commanderHandShape=ability=>ability?.kind==='activated'&&ability.effects?.length===1&&
 ability.effects[0].kind==='commanderToHand'?ability.effects[0]:null;
export const commanderHandCandidates=(state,controller)=>isEliminated(state,controller)?[]:
 commandersInZone(state[zoneKey(controller,'CommandZone')]).map(entry=>entry.commander);
