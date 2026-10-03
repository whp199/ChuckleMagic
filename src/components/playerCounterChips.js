// EDHREC cluster 297 — a player's counters other than poison (energy,
// experience, rad), shown as chips on the nameplate and the seat lane, with
// what each does for the chip's title.
export const PLAYER_COUNTER_NOTES = {
  rad: 'Rad counters: at the beginning of your precombat main phase, mill that many cards; each nonland card milled costs 1 life and a rad counter.',
  energy: 'Energy: spent by abilities that cost {E}.',
  experience: 'Experience counters'
};

export const otherPlayerCounters = counters => Object.entries(counters || {})
  .filter(([kind, n]) => kind !== 'poison' && Number.isSafeInteger(n) && n > 0);
