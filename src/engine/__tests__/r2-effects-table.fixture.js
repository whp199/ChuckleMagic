// The table of play-table.fixture.js with the printed cards these tests add.
import cards from './fixtures/effect-cards.json';
import added from './fixtures/r2-effects-cards.json';

Object.assign(cards, added);
export * from './play-table.fixture';
