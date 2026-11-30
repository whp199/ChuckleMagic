// EDHREC cluster 310 — Izzet Generatorium: "If you would get one or more
// {E}, you get that many plus one {E} instead." Each such permanent its
// controller controls adds one more as the energy is gained (mutations.js
// ADD_PLAYER_COUNTER).
// EDHREC cluster 556 — Aether Refinery: "… you get twice that many {E}
// instead." Each such permanent doubles it. The player getting the energy
// orders the replacements (CR 616.1); the order taken is the one that gives
// the most: every "plus one" first, then every doubling.
import { zoneKey } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { ENERGY_BONUS_LINE, ENERGY_DOUBLER_LINE } from './playerCounters';

const holders = (state, seat, line) => {
  const found = (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    String(c.rulesText || '').split('\n').some(text => line.test(text.replace(/\s*\([^)]*\)/g, '').trim())));
  if (!found.length) return 0;
  const statics = computeStatics(state);
  return found.filter(c => !hasLostAllAbilities(statics, c)).length;
};

export const energyBonusFor = (state, seat) => holders(state, seat, ENERGY_BONUS_LINE);

/** The {E} a seat gets when it would get `amount`, after every replacement it controls. */
export const energyGainedFor = (state, seat, amount) => {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  return n > 0 ? (n + energyBonusFor(state, seat)) * 2 ** holders(state, seat, ENERGY_DOUBLER_LINE) : 0;
};
