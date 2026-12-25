// The table of play-table.fixture.js with the printed cards the tests of prices add.
import cards from './fixtures/effect-cards.json';
import rests from './fixtures/r4-rests.json';
import added from './fixtures/r5-prices.json';

for (const [name, card] of Object.entries({ ...rests, ...added })) if (!cards[name]) cards[name] = card;
export * from './play-table.fixture';
