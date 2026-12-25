// src/services/engineSupport.js — which cards the rules engine runs (0.96.0).
//
// THE PROBLEM THIS SOLVES. A deck built at Brew Night is going to be PLAYED
// here, and this table plays a card one of two ways: the rules engine runs it,
// or the AI judge reads it — and a card that needs the judge does nothing at
// all in Practice Mode. Across the whole Commander pool fewer than six cards
// in ten are fully engine-run (19,040 of 32,642 at 0.95.0), so a pack of
// random cards with no badge on them builds a deck that sits there. Every
// card the room shows therefore carries a level, the scripted partner prefers
// the engine-run ones, and "engine-run only" can be made a rule of the brief.
//
// WHY AN INDEX AND NOT THE CLASSIFIER. The classifier that knows is the
// coverage report: a Node script round forty engine modules that takes about
// ten minutes over the pool. Run in the renderer it would stutter on every
// pack. So `scripts/build-engine-support.mjs` asks it once a release, over
// every Commander-legal card, and ships the answer as
// `src/data/engine-support.json` — loaded on demand, as its own chunk, the
// first time the room needs it.
//
// THE INDEX LISTS ONLY THE EXCEPTIONS: the cards that are partly served, with
// their served and total ability rows, and the cards that are not served at
// all. A card it does not name is engine-run IF it was in the measured pool,
// and that "if" is the whole of the care taken below. A card is taken to
// have been measured when it is Commander-legal and this printing is a
// reprint or was released on or before the day the pool was fetched.
// Anything else — a card printed since, a card that is not legal, a record
// read back from the match cache that never carried a legality — is
// `unknown`: "Not measured", which in the room neither passes nor fails a
// rule.
//
// TWO DECLARED LIMITS. A reprint of a card that was itself first printed
// after the pool date reads as engine-run until the index is rebuilt, which
// every release does. And a card the pool caught a day or two BEFORE its
// release date reads as not measured when it is in fact fully served: the
// index cannot tell that absence from the other, so it says the lesser thing.
//
// A CARD KNOWN TO PLAY WRONGLY is listed as partly served whatever its rows
// say, and its row carries a third entry: one sentence on what goes wrong
// (0.102.0; the build script says where the list comes from).
//
// HONEST WORDING. A level is the classifier's result, not proof that every
// interaction works: "engine-run" means every ability row of the card is
// claimed by a rung that produces a result with no model involved. The labels
// say that much and no more.
//
// PURE but for the one dynamic import. No fetch, no storage, no clock.

/** What each level is called on a badge. */
export const SUPPORT_LABELS = Object.freeze({
  full: 'Engine-run',
  partial: 'Partly engine-run',
  none: 'Needs the AI judge',
  unknown: 'Not measured'
});

const INDEX_KEYS = ['app', 'version', 'poolDate', 'poolSize', 'partial', 'none'];
const POOL_DATE = /^\d{4}-\d{2}-\d{2}$/;

// An index with no pool date measures nothing: every card reads `unknown`.
const emptyIndex = () => ({ app: 'ChuckleMagic', version: null, poolDate: null, poolSize: 0, partial: {}, none: [] });

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// The file is generated, but it is still a file: one of another shape is
// treated as no index at all rather than read for what it might mean.
const readIndex = (raw) => {
  if (!isPlainObject(raw) || raw.app !== 'ChuckleMagic') return null;
  if (typeof raw.poolDate !== 'string' || !POOL_DATE.test(raw.poolDate)) return null;
  if (!isPlainObject(raw.partial) || !Array.isArray(raw.none)) return null;
  return Object.fromEntries(INDEX_KEYS.map(key => [key, raw[key]]));
};

const lower = (name) => String(name || '').trim().toLowerCase();
const frontOf = (name) => name.split(' // ')[0];
const isRow = (row) => Array.isArray(row) && Number.isInteger(row[0]) && Number.isInteger(row[1]);

// The lookup tables for an index, built once and kept beside it: thirteen
// thousand names are folded to lower case one time, not once a card. Keyed on
// the object, so a test's hand-made index gets tables of its own.
const TABLES = new WeakMap();

const tablesOf = (index) => {
  if (!isPlainObject(index)) return null;
  let tables = TABLES.get(index);
  if (tables) return tables;
  const partial = new Map();
  const none = new Set();
  const fronts = new Map();
  // "Front // Back" is also reachable as "front", for a record that carries
  // only its front face. The build refuses an index in which that would
  // answer for a different, fully served card.
  const alias = (key) => {
    const front = frontOf(key);
    if (front !== key && !fronts.has(front)) fronts.set(front, key);
  };
  for (const [name, row] of Object.entries(isPlainObject(index.partial) ? index.partial : {})) {
    if (!isRow(row)) continue;
    const key = lower(name);
    partial.set(key, row);
    alias(key);
  }
  for (const name of Array.isArray(index.none) ? index.none : []) {
    const key = typeof name === 'string' ? lower(name) : '';
    if (!key || partial.has(key)) continue;
    none.add(key);
    alias(key);
  }
  tables = { partial, none, fronts };
  TABLES.set(index, tables);
  return tables;
};

let loading = null;

/**
 * The shipped index, loaded once. On any failure — the chunk will not load,
 * the file is not an index — an empty index, under which every card is
 * "Not measured"; the failure is not remembered, so a later call asks again.
 */
export const loadSupportIndex = async () => {
  if (!loading) {
    loading = import('../data/engine-support.json')
      .then(module => {
        const index = readIndex(module.default);
        // Fold the names now, while the room is still being laid out, rather
        // than on the first card it asks about.
        if (index) tablesOf(index);
        return index;
      })
      .catch(() => null);
  }
  const index = await loading;
  if (index) return index;
  loading = null;
  return emptyIndex();
};

const listedAt = (tables, key) => {
  if (!key) return null;
  const row = tables.partial.get(key);
  if (row) return { level: 'partial', served: row[0], total: row[1], ...(typeof row[2] === 'string' && row[2] ? { fault: row[2] } : {}) };
  return tables.none.has(key) ? { level: 'none' } : null;
};

/**
 * How much of a card the engine runs, by the index: `full`, `partial` (with
 * the served and total ability rows, and the `fault` when the card is known to
 * play wrongly), `none`, or `unknown` when the card was never measured. Looked up by the full name, then by the front face.
 */
export const supportOf = (card, index) => {
  const tables = tablesOf(index);
  const name = lower(card?.name);
  if (!tables || !name) return { level: 'unknown' };

  const front = lower(card.frontName) || frontOf(name);
  const listed = listedAt(tables, name)
    || (front !== name ? listedAt(tables, front) : null)
    // Only a record with a single name can be a front face standing in for
    // the whole card; "X // Z" is never "X // Y".
    || (name.includes(' // ') ? null : listedAt(tables, tables.fronts.get(front)));
  if (listed) return listed;

  // Absent. That is "engine-run" only for a card the pool held: 'YYYY-MM-DD'
  // strings compare as dates, and a printing with no date proves nothing.
  const poolDate = typeof index.poolDate === 'string' ? index.poolDate : '';
  const releasedAt = typeof card.releasedAt === 'string' ? card.releasedAt : '';
  const measured = card.legalCommander === 'legal' && poolDate !== ''
    && (card.reprint === true || (releasedAt !== '' && releasedAt <= poolDate));
  return { level: measured ? 'full' : 'unknown' };
};

/**
 * A support level as the short tag a planeswalker's prompt carries beside a
 * card: 'engine:full', 'engine:2/3', 'engine:none', 'engine:?'. Takes what
 * `supportOf` returns, or a bare level.
 */
export const supportTag = (support) => {
  const level = typeof support === 'string' ? support : support?.level;
  if (level === 'full') return 'engine:full';
  if (level === 'none') return 'engine:none';
  if (level === 'partial') {
    // A level that travelled without its counts still says what it knows.
    return Number.isInteger(support?.served) && Number.isInteger(support?.total)
      ? `engine:${support.served}/${support.total}`
      : 'engine:partial';
  }
  return 'engine:?';
};
