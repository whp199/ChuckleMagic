// The Brew Night test pool (0.96.0): 421 real Scryfall card objects, read
// through the same `catalogueCard` the room uses, so a test of the brief's
// rules, the pack collation or a planeswalker's turn runs on the wording,
// prices and ranks of real cards rather than on cards typed to make it pass.
//
// The pool is black-green on purpose — a brief needs one colour identity to
// be buildable — with its commanders (one that chooses a Background, and the
// Backgrounds), its lands and basics, about seventy deep cuts, cards with no
// rank or no price, the two-faced and split layouts, a card a deck may run
// nine of, two banned cards, a colourless commander, and two dozen cards
// outside the identity for the refusals.
//
// A helper, not a test: nothing here is collected by the runner.

import { readFileSync } from 'node:fs';
import { catalogueCard } from '../cardCatalogue';

const FIXTURE = new URL('./fixtures/hangout-cards.json', import.meta.url);

let rawCache = null;

/** The raw Scryfall objects, as the API returned them (slimmed, no images). */
export const fixtureRaw = () => {
  if (!rawCache) rawCache = JSON.parse(readFileSync(FIXTURE, 'utf8')).cards;
  return rawCache;
};

/** Every fixture card as a fresh CatCard. */
export const fixtureCards = () => fixtureRaw().map(catalogueCard);

/** One fixture card by its full or front-face name; throws on a name the pool does not hold. */
export const fixtureCard = (name) => {
  const raw = fixtureRaw().find(c => c.name === name || c.name.split(' // ')[0] === name);
  if (!raw) throw new Error(`The Brew Night fixture has no card named "${name}".`);
  return catalogueCard(raw);
};

/** The fixture's cards inside a colour identity, most played first (unranked last). */
export const fixtureWithin = (identity = ['B', 'G']) => fixtureCards()
  .filter(card => card.legalCommander === 'legal' && card.colorIdentity.every(c => identity.includes(c)))
  .sort((a, b) => (a.edhrecRank ?? Infinity) - (b.edhrecRank ?? Infinity));
