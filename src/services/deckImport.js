// Decklist → playable deck (0.6.1). Extracted from the old DeckImporter
// component so the home screen can resolve ONE side at a time, the moment a
// deck is chosen, instead of resolving both at the start of a match.
//
// The pipeline is unchanged: parse → bulk Scryfall fetch → correct anything
// unresolved → build card objects → find the legendary creatures that could
// lead the deck. No fabricated fallback art or stats: a name that never
// resolves is corrected or removed by the caller, never invented.

import { bulkFetchCards, autocompleteCardName } from './scryfall';
import { parseDecklist } from './decklist';
import {canLeadDeck} from '../engine/commanderPermission';

/** Faces that carry their own cost and text (Scryfall's always do). */
const completeFaces = faces => Array.isArray(faces) && faces.length > 1 &&
  faces.every(face => typeof face?.manaCost === 'string' && typeof face?.rulesText === 'string');

/** Builds a complete engine card object from a Scryfall payload. */
export const buildCompleteCard = (cardName, scryfallData = {}) => {
  const data = scryfallData || {};
  return {
    id: data.id || `card_${Math.random().toString(36).slice(2, 11)}`,
    name: data.name || cardName,
    imageUrl: data.imageUrl || '',
    backImageUrl: data.backImageUrl || '',
    rulesText: data.rulesText || 'No oracle or rules text available.',
    typeLine: data.typeLine || 'Unknown',
    manaCost: data.manaCost || '',
    power: data.power !== undefined ? data.power : null,
    toughness: data.toughness !== undefined ? data.toughness : null,
    // Printed starting loyalty (0.3.0 R5); dropping it made every imported
    // planeswalker enter with 0 and die to the next state-based action.
    loyalty: data.loyalty !== undefined ? data.loyalty : null,
    // EDHREC cluster 544 — a battle's printed defense (CR 310.4), the counters it enters with.
    ...(data.defense != null ? { defense: data.defense } : {}),
    cmc: data.cmc || 0,
    colors: data.colors || [],
    colorIdentity: data.colorIdentity || [],
    keywords: data.keywords || [],
    isLegendary: data.isLegendary || false,
    // EDHREC cluster 129 — the faces. Without them every imported card was its
    // front face alone: a modal double-faced card's land back, a split card's
    // halves, an aftermath half, a transforming card's back and an
    // adventurer's Adventure worked in scenarios and tests but never in a real
    // game.
    // A face record from an older cache kept only names and type lines (no
    // cost, no text): such faces would be cast for nothing, so they are left
    // off and the card plays as its front, as it did before.
    ...(data.layout ? { layout: data.layout } : {}),
    ...(completeFaces(data.cardFaces) ? { cardFaces: data.cardFaces } : {}),
    ...(data.backRulesText ? { backRulesText: data.backRulesText } : {}),
    ...(data.oracleId ? { oracleId: data.oracleId } : {}),
    // An adventurer outside the stack is its main face alone (CR 715.4) — a
    // record cached before that was read carries the Adventure's cost.
    // EDHREC cluster 380 — and so is a prepare card (engine/prepare.js).
    ...(['adventure', 'prepare'].includes(data.layout) ? { manaCost: completeFaces(data.cardFaces) ? data.cardFaces[0].manaCost : String(data.manaCost || '').split(' // ')[0] } : {}),
    tapped: false,
    counters: 0
  };
};

/** Cards that may lead a Commander deck, deduplicated by name. */
export const findCommanders = (deck) => {
  const seen = new Set();
  return deck.filter(c => {
    const eligible = canLeadDeck(c);
    if (!eligible || seen.has(c.name)) return false;
    seen.add(c.name);
    return true;
  });
};

/** The colour identity of a whole deck, as an array of WUBRG letters. */
export const deckColorIdentity = (deck) => {
  const set = new Set();
  deck.forEach(card => (card.colorIdentity || []).forEach(c => set.add(c)));
  return ['W', 'U', 'B', 'R', 'G'].filter(c => set.has(c));
};

/**
 * Resolves a decklist into a playable deck.
 *
 * Returns one of:
 *   { status: 'ok',      deck, commanders, names }
 *   { status: 'fix',     names, unresolved: [{ original, replacement, suggestions, removed }] }
 *   { status: 'error',   error }
 *
 * `names` is echoed back on both the ok and fix paths so a correction can be
 * applied against the parsed list rather than by rewriting the raw text.
 */
export const resolveDecklist = async (source, onProgress = () => {}) => {
  const names = Array.isArray(source) ? source : parseDecklist(source);
  if (names.length === 0) {
    return { status: 'error', error: 'That decklist is empty — paste some card names first.' };
  }

  try {
    const { cards, notFound } = await bulkFetchCards([...new Set(names)], onProgress);

    if (notFound.length > 0) {
      const suggestions = await Promise.all(notFound.map(name => autocompleteCardName(name)));
      return {
        status: 'fix',
        names,
        unresolved: notFound.map((name, i) => ({
          original: name,
          replacement: suggestions[i]?.[0] || name,
          suggestions: (suggestions[i] || []).slice(0, 5),
          removed: false
        }))
      };
    }

    const deck = names.map(name => buildCompleteCard(name, cards[name]));
    return { status: 'ok', names, deck, commanders: findCommanders(deck) };
  } catch (e) {
    console.error(e);
    return { status: 'error', error: e.message || 'Could not reach Scryfall. Check your internet connection.' };
  }
};

/** Applies a set of corrections from a `fix` result to the parsed name list. */
export const applyFixes = (names, unresolved) => {
  const renames = {};
  const removed = new Set();
  unresolved.forEach(fix => {
    if (fix.removed) removed.add(fix.original);
    else if (fix.replacement && fix.replacement !== fix.original) renames[fix.original] = fix.replacement;
  });
  return names.filter(n => !removed.has(n)).map(n => renames[n] || n);
};
