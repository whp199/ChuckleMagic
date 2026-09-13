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

export const playerCounterChoices = state => liveSeats(state).flatMap(seat => {
  const counters = playerCountersOf(state, seat);
  return Object.keys(counters).length ? [{instanceId:seat+'_player_counters', owner:seat, name:labelFor(seat), isPlayerTarget:true,
    targetZoneLabel:Object.entries(counters).map(([kind, amount]) => `${amount} ${kind}`).join(' · ')}] : [];
});

export const combatPoisonShape = ability => ability?.kind === 'triggered' &&
  / deals combat damage to a player$/i.test(ability.trigger || '') && ability.effects?.length === 1 &&
  ability.effects[0].kind === 'combatPoison' && !ability.effects[0].optional;
