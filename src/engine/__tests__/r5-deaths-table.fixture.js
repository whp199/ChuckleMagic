// The table of play-table.fixture.js with the printed cards these tests add.
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r5-deaths-cards.json';

for (const [name, card] of Object.entries(added)) if (!cards[name]) cards[name] = card;
export * from './play-table.fixture';
