// Deck library (0.5.1). Persists the decklists the user has actually played,
// so a game doesn't start with re-pasting. A library of decklist TEXTS, not a
// deck builder — each entry reloads into the importer and goes through the
// same parse → fetch → fix → commander pipeline as a pasted list.
//
// Same two backends as matchPersistence.js — Electron IPC (the renderer has
// no filesystem access) with a localStorage fallback in the browser. Kept in a
// SEPARATE file/key from the match slot, so neither can eat the other.
//
// 0.101.0 — a library that could not be read is not an empty one: listing it
// throws, and everything that would write answers `{ ok: false, error }` and
// leaves the file alone (`savedData.js`). Changes run one at a time.
//
// Decks are remembered automatically when a match starts (deduplicated by
// normalized decklist text), not by a Save button the user has to remember.
//
// Brew Night (0.96.0) is the one place a deck is BUILT in this app, and a
// deck saved from it arrives with three more facts: its colours, a line about
// how it was built (`blurb`) and where it came from (`origin: 'hangout'`).
// They are stored when given and absent when not, so a deck a match start
// remembered is the entry it always was. A built deck is also treated as
// worth more than a remembered one: it keeps the name it was given there,
// and when the shelf is full it is the last to fall off.
//
// Never put the AI API key or anything from `aiConfig` in this payload.

import { tagDeclared } from './decklist';
import { attempt, oneAtATime, readSaved } from './savedData';

const STORAGE_KEY = 'chucklemagic_decks_v1';
const MAX_DECKS = 50; // oldest-used entries fall off; nobody scrolls 50 decks

const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

const nativeBridge = () => (typeof window !== 'undefined' ? window.chuckleNative : null);

// Dedupe key: the same cards in the same order are the same deck, regardless
// of blank lines, indentation, or line-ending style.
//
// 0.97.0 — a commander a "Commander" header named is tagged on its own line
// first (`tagDeclared`): the header's word ends at the blank line under it,
// and this is where blank lines go. Without the tag a list that seated its
// named commander when pasted would seat a different card when picked off
// the shelf. A list with no such header is normalised exactly as before.
export const normalizeDecklist = (text) => tagDeclared(text)
  .split(/\r?\n/)
  .map(line => line.trim())
  .filter(Boolean)
  .join('\n');

const byLastUsed = (a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || '');

const COLOURS = ['W', 'U', 'B', 'R', 'G'];

// The facts a built deck brings with it, each kept only when it was given:
// colours in WUBRG order (an empty list is a colourless deck, and is kept),
// a blurb short enough for one line of the shelf, and an origin.
const shelfFacts = ({ colors, blurb, origin }) => {
  const facts = {};
  if (Array.isArray(colors)) facts.colors = COLOURS.filter(colour => colors.includes(colour));
  if (typeof blurb === 'string' && blurb.trim()) facts.blurb = blurb.trim().slice(0, 240);
  if (typeof origin === 'string' && origin.trim()) facts.origin = origin.trim().slice(0, 40);
  return facts;
};

// The shelf, most recently used first, cut to its limit. Entries nobody
// built — no `origin` — fall off before the ones somebody did, oldest first
// in each case, and the entry just remembered (`keep`) is never the one to go.
const shelved = (decks, keep) => {
  const shelf = decks.slice().sort(byLastUsed);
  for (const spared of [(deck) => Boolean(deck.origin), () => false]) {
    for (let i = shelf.length - 1; i >= 0 && shelf.length > MAX_DECKS; i -= 1) {
      if (shelf[i] !== keep && !spared(shelf[i])) shelf.splice(i, 1);
    }
  }
  return shelf;
};

const readRaw = () => {
  const native = nativeBridge();
  return readSaved({
    id: 'decks',
    key: STORAGE_KEY,
    ask: native?.readDecks ? () => native.readDecks() : null,
    holds: (data) => Array.isArray(data?.decks)
  });
};

const writeRaw = (decks) => {
  const text = JSON.stringify({
    app: 'ChuckleMagic',
    version: currentVersion(),
    decks
  });
  const native = nativeBridge();
  return attempt(() => {
    if (native?.writeDecks) return native.writeDecks(text);
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  });
};

// One change to the library: read, `alter(decks)`, written back by it — or
// refused when the read failed.
const inTurn = oneAtATime();
const change = (alter) => inTurn(async () => {
  const read = await readRaw();
  return read.ok ? alter(read.data?.decks || []) : { ok: false, error: read.error };
});

/** All saved decks, most recently used first. Throws when the library could not be read. */
export const listDecks = async () => {
  const read = await readRaw();
  if (!read.ok) throw new Error(read.error);
  return (read.data?.decks || []).slice().sort(byLastUsed);
};

/**
 * Remembers a decklist. If an entry with the same normalized text already
 * exists, its `lastUsedAt` (and name, if one is supplied) is refreshed
 * instead of creating a duplicate. `colors`, `blurb` and `origin` are stored
 * when given. Returns the saved entry; null for an empty list; and
 * `{ ok: false, error }` when it was not saved.
 */
export const rememberDeck = async ({ name, decklistText, colors, blurb, origin }) => {
  const normalized = normalizeDecklist(decklistText);
  if (!normalized) return null;
  return change(decks => shelve(decks, { name, normalized, facts: shelfFacts({ colors, blurb, origin }) }));
};

const shelve = async (decks, { name, normalized, facts }) => {
  const now = new Date().toISOString();
  const existing = decks.find(d => normalizeDecklist(d.decklistText) === normalized);
  if (existing) {
    existing.lastUsedAt = now;
    // A deck named at Brew Night keeps that name when anything else remembers
    // the same list. A match start only knows the commander, and "Pocket
    // Change Zombies" must not turn into its commander's name on the shelf.
    const named = existing.origin === 'hangout' && facts.origin !== 'hangout';
    if (name && !named) existing.name = name;
    // Where a deck came from does not change by being played.
    if (existing.origin) delete facts.origin;
    Object.assign(existing, facts);
    const kept = await writeRaw(decks);
    return kept.ok ? existing : kept;
  }

  const entry = {
    id: `deck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: name || 'Unnamed deck',
    decklistText: normalized,
    cardCount: normalized.split('\n').length,
    savedAt: now,
    lastUsedAt: now,
    ...facts
  };
  const kept = await writeRaw(shelved([...decks, entry], entry));
  return kept.ok ? entry : kept;
};

/** Marks a deck as just used (moves it to the top of the shelf). */
export const touchDeck = (id) => change(decks => {
  const deck = decks.find(d => d.id === id);
  if (!deck) return { ok: false, error: 'No such deck.' };
  deck.lastUsedAt = new Date().toISOString();
  return writeRaw(decks);
});

export const deleteDeck = (id) => change(decks => {
  const next = decks.filter(d => d.id !== id);
  if (next.length === decks.length) return { ok: true }; // already gone is success
  return writeRaw(next);
});

/** Renames a saved deck. Blank names are rejected rather than stored. */
export const renameDeck = async (id, name) => {
  const clean = String(name || '').trim();
  if (!clean) return { ok: false, error: 'A deck needs a name.' };
  return change(decks => {
    const deck = decks.find(d => d.id === id);
    if (!deck) return { ok: false, error: 'No such deck.' };
    deck.name = clean;
    return writeRaw(decks);
  });
};
