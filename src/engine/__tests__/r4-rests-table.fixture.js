// The table of play-table.fixture.js with the printed cards these tests add.
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r4-rests.json';
import { settle } from './play-table.fixture';
import { resumeRequest } from '../requests';

for (const [name, card] of Object.entries(added)) if (!cards[name]) cards[name] = card;
export * from './play-table.fixture';

/** The open question answered with `value`, and the stack resolved on. */
export const answer = (state, value, key = 'pendingResolutionChoice') => {
  const r = resumeRequest({ ...state, [key]: null }, state[key], value);
  return settle(r.state || r);
};
