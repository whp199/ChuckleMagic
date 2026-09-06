import corpus from './fixtures/included-precons.json';

export const seats = ['player', 'ai', 'ai2', 'ai3'];
export const preconCard = (name, owner = 'ai2', extra = {}) => {
  const printed = corpus.cards.find(c => c.name === name);
  if (!printed) throw new Error(`Missing included-precon fixture: ${name}`);
  return { ...printed, instanceId: `${owner}_${name}`, owner, ...extra };
};
export const creature = (id, extra = {}) => ({ instanceId: id, name: id,
  typeLine: 'Creature — Bear', power: '3', toughness: '3', ...extra });
export const podState = () => {
  const state = { turnOrder: seats, seats: Object.fromEntries(seats.map(id => [id, { kind: 'ai' }])),
    activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main1', turnNumber: 4, stack: [], logHistory: [] };
  for (const seat of seats) {
    for (const zone of ['Battlefield', 'Hand', 'Library', 'Graveyard', 'Exile']) state[`${seat}${zone}`] = [];
    state[`${seat}Life`] = 40;
    state[`${seat}ManaPool`] = {};
  }
  return state;
};
