// The table of play-table.fixture.js for boards with hundreds of permanents.
import { Session } from 'node:inspector/promises';
import { setFlagsFromString } from 'node:v8';
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r4-boards-cards.json';
import { act, card, table } from './play-table.fixture';
import { swapAction } from '../mirror';

for (const [name, card] of Object.entries(added)) if (!cards[name]) cards[name] = card;
export * from './play-table.fixture';

export const many = (n, name, seat = 'ai', over = {}) => Array.from({ length: n }, () => card(name, seat, over));
/** `seat` with `n` of `name`, six lands and `others` on the battlefield, about to play a land. */
export const landTable = (n, name, { seat = 'ai', others = [], ...rest } = {}) => table({ ...rest,
  [seat]: { bf: [...many(6, 'Forest', seat), ...others, ...many(n, name, seat)], hand: ['Forest'], ...rest[seat] } }, { activePlayer: seat, priorityPlayer: seat });
export const playLand = (state, seat = 'ai') => act(state, swapAction({ type: 'PLAY_LAND', cardId: state[`${seat}Hand`].find(c => c.name === 'Forest').instanceId }, seat, 'ai'), seat);

/** `value` as text with every made-up object id replaced by the order in which it turns up. */
export const withoutIds = (value) => {
  const seen = new Map();
  return JSON.stringify(value).replace(/\b[a-z]+(?:_[a-z0-9]+)*_[a-z0-9]{8,}_[a-z0-9]{1,6}\b/g, id => seen.get(id) || seen.set(id, `#${seen.size}`).get(id));
};

/**
 * What `run()` costs, as the number of times the engine's functions are called.
 * No clock: it is the same on a slow computer. Calls inside compiled code are
 * not counted, so nothing is compiled meanwhile.
 */
export const workOf = async (run) => {
  const session = new Session();
  setFlagsFromString('--no-opt'); setFlagsFromString('--no-maglev');
  session.connect();
  try {
    await session.post('Profiler.enable');
    await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
    await session.post('Profiler.takePreciseCoverage'); // the counters begin at nought
    run();
    const { result } = await session.post('Profiler.takePreciseCoverage');
    return result.filter(script => /\/src\/(?!.*__tests__)/.test(script.url)).flatMap(script => script.functions).reduce((sum, f) => sum + f.ranges[0].count, 0);
  } finally {
    await session.post('Profiler.stopPreciseCoverage').catch(() => {});
    session.disconnect();
    setFlagsFromString('--opt'); setFlagsFromString('--maglev');
  }
};
