// Decklist → playable deck (0.6.1). Extracted from the old DeckImporter
// component so the home screen can resolve ONE side at a time, the moment a
// deck is chosen, instead of resolving both at the start of a match.
//
// The pipeline is unchanged: parse → bulk Scryfall fetch → correct anything
// unresolved → build card objects → find the legendary creatures that could
// lead the deck. No fabricated fallback art or stats: a name that never
// resolves is corrected or removed by the caller, never invented.

import { bulkFetchCards, autocompleteCardName } from './scryfall';
import { parseDecklist, declaredCommanders } from './decklist';
import {canLeadDeck, commandPair, isBackground} from '../engine/commanderPermission';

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

// A name as two spellings of it are compared: case, accents, curly
// apostrophes and runs of spaces do not make two cards.
const fold = (name) => String(name ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

// "Front // Back" -> "Front": a list names a double-faced card by its front.
const frontOf = (name) => String(name ?? '').split(/\s+\/\/?\s+/)[0];

/**
 * Cards that may lead a Commander deck, deduplicated by name.
 *
 * 0.97.0 — the cards the list itself says lead it (`declared`, names from
 * `declaredCommanders`) come FIRST, in the order the list names them, and
 * whatever the rules say of them: a Rule 0 table may crown a planeswalker
 * with no commander line, and the list saying so is the table's word, not a
 * guess this file may overrule. Only a declared name that is actually in the
 * deck counts (by full or front-face name), each card once. With nothing
 * declared the answer is exactly the old one: the cards the rules let lead,
 * in list order.
 *
 * Three declared cards are NOT put at the head of the list, because seating
 * them would be a mistake however the list is worded. Among the declared, a
 * card the rules let lead is asked before one they do not — a pair written
 * Background-first is led by the card that chooses one. A Background is
 * never the leader a declaration names: it has a seat of its own beside the
 * commander. And a land cannot lead at all — nothing casts one from the
 * command zone. Each of those is still a card of the deck.
 */
const isLandCard = (card) => /\bLand\b/.test(String(card?.typeLine || '').split('//')[0]);

export const findCommanders = (deck, declared = []) => {
  const seen = new Set();
  const named = [];
  for (const wanted of declared || []) {
    const key = fold(wanted);
    const card = deck.find(c => fold(c.name) === key || fold(frontOf(c.name)) === key);
    if (!card || named.includes(card)) continue;
    named.push(card);
  }
  const said = [
    ...named.filter(card => canLeadDeck(card)),
    ...named.filter(card => !canLeadDeck(card) && !isBackground(card) && !isLandCard(card))
  ].filter(card => !seen.has(card.name) && seen.add(card.name));
  return [...said, ...deck.filter(c => {
    const eligible = canLeadDeck(c);
    if (!eligible || seen.has(c.name)) return false;
    seen.add(c.name);
    return true;
  })];
};

/**
 * The commander a resolved deck is seated with: the first card that may
 * lead it (a declared one first, so a Rule 0 commander leads), else the
 * deck's first card, as it always was.
 */
export const seatedCommanderName = (result) =>
  result?.commanders?.[0]?.name || result?.deck?.[0]?.name || '';

/**
 * EDHREC cluster 550 — the second commander a list names: a declared card
 * that may share the command zone with the declared leader (a Background or
 * a partner, engine/commanderPermission.js commandPair), else ''. Only a
 * list that names both is read this way; two partners that merely open a
 * list are not guessed to be its commanders.
 */
export const declaredSecondCommander = (deck, leading = []) => {
  const named = (leading || []).map(wanted => deck.find(c => fold(c.name) === fold(wanted) || fold(frontOf(c.name)) === fold(wanted))).filter(Boolean);
  const leader = findCommanders(deck, leading)[0];
  if (!leader || !named.includes(leader)) return '';
  return named.find(card => card !== leader && commandPair(leader, card))?.name || '';
};

/** The second commander a resolved deck is seated with, or '' (cluster 550). */
export const seatedSecondName = (result) => result?.secondCommander || '';

/**
 * The commander picker's label for a card (0.97.0): its name, and for a card
 * the rules would not let lead — one the list declared at a Rule 0 table —
 * the name and " — Rule 0", so the player can see why it is on offer. Said
 * plainly, never as a fault: the table agreed to it.
 */
export const commanderLabel = (card) => (canLeadDeck(card) ? card.name : `${card.name} — Rule 0`);

/**
 * The declared commanders after a fix-names pass: the same renames and
 * removals the fix applies to the list, so a corrected "Tasha, Unholy
 * Archmge" still leads under its right name and a removed one leads nothing.
 */
export const fixDeclared = (declared, unresolved) => applyFixes(declared || [], unresolved || []);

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
 *   { status: 'ok',      deck, commanders, names, declared }
 *   { status: 'fix',     names, declared, unresolved: [{ original, replacement, suggestions, removed }] }
 *   { status: 'error',   error }
 *
 * `names` is echoed back on both the ok and fix paths so a correction can be
 * applied against the parsed list rather than by rewriting the raw text.
 *
 * 0.97.0 — `declared` is the names the list says lead it: read from the
 * text (`declaredCommanders`), or, when `source` is already a name list (the
 * fix path re-resolving a corrected list, which has lost the tags), taken
 * from `options.declared`. It is echoed back for the same reason `names` is,
 * and those cards lead `commanders`.
 */
export const resolveDecklist = async (source, onProgress = () => {}, options = {}) => {
  const fromNames = Array.isArray(source);
  const names = fromNames ? source : parseDecklist(source);
  const declared = fromNames ? [...(options?.declared || [])] : declaredCommanders(source);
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
        declared,
        unresolved: notFound.map((name, i) => ({
          original: name,
          replacement: suggestions[i]?.[0] || name,
          suggestions: (suggestions[i] || []).slice(0, 5),
          removed: false
        }))
      };
    }

    const deck = names.map(name => buildCompleteCard(name, cards[name]));
    // A declared name is matched through the name the LIST asked for as
    // well as the one Scryfall answered with: a fuzzy match ("Tasha Unholy
    // Archmage") resolves to a card whose printed name differs.
    const leading = declared.map(wanted => {
      const at = names.findIndex(name => fold(name) === fold(wanted));
      return at >= 0 ? deck[at].name : wanted;
    });
    const secondCommander = declaredSecondCommander(deck, leading);
    return { status: 'ok', names, declared, deck, commanders: findCommanders(deck, leading), ...(secondCommander ? { secondCommander } : {}) };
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
