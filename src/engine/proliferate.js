import {normalizeCounters} from '../services/rules';
import {liveSeats,zoneKey} from './seats';
import {playerCounterChoices} from './playerCounters';

export const proliferateCandidates = (state, controller) => {
  const order = [controller,...liveSeats(state).filter(side=>side!==controller)];
  const permanents = order.flatMap(side=>(state[zoneKey(side,'Battlefield')]||[])
    .filter(c=>!c.phasedOut&&Object.values(normalizeCounters(c)).some(n=>n>0)));
  return [...permanents,...playerCounterChoices(state)];
};
