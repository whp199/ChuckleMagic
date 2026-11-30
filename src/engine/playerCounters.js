// Player counters persist across turns and are distinct from life and from
// counters on permanents. Seat-keyed at the top level for multiplayer views.
import {liveSeats,labelFor} from './seats';

export const playerCountersOf = (state, seat) => Object.fromEntries(
  Object.entries(state?.playerCounters?.[seat] || {}).filter(([kind, amount]) =>
    /^[a-z][a-z -]*$/i.test(kind) && !['constructor','prototype'].includes(kind) && Number.isSafeInteger(amount) && amount > 0));

export const addPlayerCounter = (state, seat, kind, amount = 1) => {
  if (!liveSeats(state).includes(seat) || !/^[a-z][a-z -]*$/i.test(kind || '') ||
      ['constructor','prototype'].includes(kind) || !Number.isSafeInteger(amount) || amount <= 0) return state;
  const counters = playerCountersOf(state, seat), total = (counters[kind] || 0) + amount;
  if (!Number.isSafeInteger(total)) return state;
  return {...state, playerCounters:{...(state.playerCounters || {}), [seat]:{...counters, [kind]:total}}};
};

// EDHREC cluster 317 — "Each opponent loses all counters" (Final Act): a
// seat's player counters, all of them; energy lost counts as energy lost
// this turn (Izzet Generatorium's tally).
export const clearPlayerCounters = (state, seat) => {
  const counters = playerCountersOf(state, seat);
  if (!liveSeats(state).includes(seat) || !Object.keys(counters).length) return state;
  return {...state, playerCounters:{...(state.playerCounters || {}), [seat]:{}},
    ...(counters.energy ? {energySpentThisTurn:{...(state.energySpentThisTurn || {}), [seat]:(Number(state.energySpentThisTurn?.[seat]) || 0) + counters.energy}} : {})};
};

// EDHREC cluster 310 — energy paid: off the seat's counters, and onto the
// turn's tally of energy paid or lost (Izzet Generatorium's "if you've paid
// or lost four or more {E} this turn"; cleared as each turn begins).
export const spendEnergy = (state, seat, amount) => {
  const counters = playerCountersOf(state, seat), have = counters.energy || 0;
  const n = Math.max(0, Math.min(have, Math.floor(Number(amount) || 0)));
  if (!n) return state;
  return {...state, playerCounters:{...(state.playerCounters || {}), [seat]:{...counters, energy:have - n}},
    energySpentThisTurn:{...(state.energySpentThisTurn || {}), [seat]:(Number(state.energySpentThisTurn?.[seat]) || 0) + n}};
};

// EDHREC cluster 310 — Izzet Generatorium: "If you would get one or more {E},
// you get that many plus one {E} instead." One more for each such permanent.
export const ENERGY_BONUS_LINE = /^if you would get one or more \{E\}, you get that many plus one \{E\} instead\.?$/i;
// EDHREC cluster 556 — Aether Refinery: "If you would get one or more {E},
// you get twice that many {E} instead." Doubled for each such permanent.
export const ENERGY_DOUBLER_LINE = /^if you would get one or more \{E\}, you get twice that many \{E\} instead\.?$/i;

// EDHREC cluster 556 — an activation's "Pay X {E}" cost atom, or null.
export const energyXAtom = ability => (ability?.costs || []).find(c => c?.kind === 'energy' && c.x) || null;

export const playerCounterChoices = state => liveSeats(state).flatMap(seat => {
  const counters = playerCountersOf(state, seat);
  return Object.keys(counters).length ? [{instanceId:seat+'_player_counters', owner:seat, name:labelFor(seat), isPlayerTarget:true,
    targetZoneLabel:Object.entries(counters).map(([kind, amount]) => `${amount} ${kind}`).join(' · ')}] : [];
});

export const combatPoisonShape = ability => ability?.kind === 'triggered' &&
  / deals combat damage to a player$/i.test(ability.trigger || '') && ability.effects?.length === 1 &&
  ability.effects[0].kind === 'combatPoison' && !ability.effects[0].optional;
