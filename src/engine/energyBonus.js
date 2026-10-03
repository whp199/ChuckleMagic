// EDHREC cluster 310 — Izzet Generatorium: "If you would get one or more
// {E}, you get that many plus one {E} instead." Each such permanent its
// controller controls adds one more as the energy is gained (mutations.js
// ADD_PLAYER_COUNTER).
import { zoneKey } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { ENERGY_BONUS_LINE } from './playerCounters';

export const energyBonusFor = (state, seat) => {
  const holders = (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    String(c.rulesText || '').split('\n').some(line => ENERGY_BONUS_LINE.test(line.replace(/\s*\([^)]*\)/g, '').trim())));
  if (!holders.length) return 0;
  const statics = computeStatics(state);
  return holders.filter(c => !hasLostAllAbilities(statics, c)).length;
};
