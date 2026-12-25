// The table of play-table.fixture.js with a few more cards on it, each with all of its printed text.
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r5-blind-cards.json';
import { table as base } from './play-table.fixture';

for (const [name, card] of Object.entries(added)) if (!cards[name]) cards[name] = card;
export * from './play-table.fixture';
export { servedLines } from './r2-rest-report.fixture';

export const EMPTY = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
/** The table with no mana in anybody's pool. */
export const dry = (zones, over = {}) => base(zones, { playerManaPool: { ...EMPTY }, aiManaPool: { ...EMPTY }, ai2ManaPool: { ...EMPTY }, ai3ManaPool: { ...EMPTY }, ...over });
