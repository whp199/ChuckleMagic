// Deck library (0.5.1). Persists the decklists the user has actually played,
// so a game doesn't start with re-pasting. A library of decklist TEXTS, not a
// deck builder — each entry reloads into the importer and goes through the
// same parse → fetch → fix → commander pipeline as a pasted list.
//
// Same two backends as matchPersistence.js — Electron IPC (the renderer has
// no filesystem access) with a localStorage fallback in the browser — and the
// same posture: a corrupt library reads as empty, never a crash. Kept in a
// SEPARATE file/key from the match slot, so neither can eat the other.
//
// Decks are remembered automatically when a match starts (deduplicated by
// normalized decklist text), not by a Save button the user has to remember.
//
// Never put the AI API key or anything from `aiConfig` in this payload.

const STORAGE_KEY = 'chucklemagic_decks_v1';
const MAX_DECKS = 50; // oldest-used entries fall off; nobody scrolls 50 decks

const currentVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown');

const nativeBridge = () => (typeof window !== 'undefined' ? window.chuckleNative : null);

// Dedupe key: the same cards in the same order are the same deck, regardless
// of blank lines, indentation, or line-ending style.
export const normalizeDecklist = (text) => String(text || '')
  .split(/\r?\n/)
  .map(line => line.trim())
  .filter(Boolean)
  .join('\n');

const readRaw = async () => {
  const native = nativeBridge();
  let raw;
  if (native?.readDecks) {
    const res = await native.readDecks();
    if (!res?.ok || !res.contents) return [];
    raw = res.contents;
  } else {
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      return [];
    }
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.decks) ? parsed.decks : [];
  } catch {
    return []; // a corrupt library is the same as an empty one, not a crash
  }
};

const writeRaw = async (decks) => {
  const text = JSON.stringify({
    app: 'ChuckleMagic',
    version: currentVersion(),
    decks
  });
  const native = nativeBridge();
  if (native?.writeDecks) return native.writeDecks(text);
  try {
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};

/** All saved decks, most recently used first. */
export const listDecks = async () => {
  const decks = await readRaw();
  return decks.slice().sort((a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || ''));
};

/**
 * Remembers a decklist. If an entry with the same normalized text already
 * exists, its `lastUsedAt` (and name, if one is supplied) is refreshed
 * instead of creating a duplicate. Returns the saved entry.
 */
export const rememberDeck = async ({ name, decklistText }) => {
  const normalized = normalizeDecklist(decklistText);
  if (!normalized) return null;

  const decks = await readRaw();
  const now = new Date().toISOString();
  const existing = decks.find(d => normalizeDecklist(d.decklistText) === normalized);
  if (existing) {
    existing.lastUsedAt = now;
    if (name) existing.name = name;
    await writeRaw(decks);
    return existing;
  }

  const entry = {
    id: `deck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: name || 'Unnamed deck',
    decklistText: normalized,
    cardCount: normalized.split('\n').length,
    savedAt: now,
    lastUsedAt: now
  };
  const next = [...decks, entry]
    .sort((a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || ''))
    .slice(0, MAX_DECKS);
  await writeRaw(next);
  return entry;
};

/** Marks a deck as just used (moves it to the top of the shelf). */
export const touchDeck = async (id) => {
  const decks = await readRaw();
  const deck = decks.find(d => d.id === id);
  if (!deck) return { ok: false, error: 'No such deck.' };
  deck.lastUsedAt = new Date().toISOString();
  return writeRaw(decks);
};

export const deleteDeck = async (id) => {
  const decks = await readRaw();
  const next = decks.filter(d => d.id !== id);
  if (next.length === decks.length) return { ok: true }; // already gone is success
  return writeRaw(next);
};

/** Renames a saved deck. Blank names are rejected rather than stored. */
export const renameDeck = async (id, name) => {
  const clean = String(name || '').trim();
  if (!clean) return { ok: false, error: 'A deck needs a name.' };
  const decks = await readRaw();
  const deck = decks.find(d => d.id === id);
  if (!deck) return { ok: false, error: 'No such deck.' };
  deck.name = clean;
  return writeRaw(decks);
};
