// The two stores the kill test's writer saves through and its parent reads
// back with, and what is saved: texts the size of real ones, each numbered.
const path = require('path');
const { createSafeStore } = require('../../safeStore.cjs');

const makeStores = (dir) => ({
  match: createSafeStore({
    file: () => path.join(dir, 'saves', 'current.json'), what: 'save', limit: 16 * 1024 * 1024, tooLarge: 'Too large.',
    holds: data => data !== null && typeof data === 'object' && !Array.isArray(data), deletable: true
  }),
  decks: createSafeStore({
    file: () => path.join(dir, 'decks', 'library.json'), what: 'deck library', limit: 4 * 1024 * 1024, tooLarge: 'Too large.',
    holds: data => Array.isArray(data?.decks)
  })
});

const CARDS = JSON.stringify(Array.from({ length: 6000 }, (_one, i) => ({
  instanceId: `player_${i}`, name: `Card number ${i}`, type_line: 'Creature — Test',
  oracle_text: 'When this creature enters, draw a card, then discard a card unless you control another creature with the same name. '.repeat(4)
})));
const matchText = (number) => `{"app":"ChuckleMagic","schema":1,"number":${number},"gameState":{"playerLibrary":${CARDS}},"last":${number}}`;

const DECKS = 12;
const LIST = Array.from({ length: 100 }, (_one, i) => `1 Card number ${i}`).join('\n');
const libraryText = (number) => JSON.stringify({
  app: 'ChuckleMagic', number,
  decks: Array.from({ length: DECKS }, (_one, i) => ({ id: `deck_${i}`, name: `Deck ${i}`, decklistText: `${LIST}\n1 Mark ${i}` }))
});

module.exports = { makeStores, matchText, libraryText, DECKS };
