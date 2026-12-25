// What the engine reads out of a card's text depends on the few fields the
// reader looks at, while a card is a new object each time anything about it
// changes: tapped, damaged, a counter, seen from another seat (mirror.js). The
// same goes for the board and a state. So the first reading is watched, and what
// it gave is given again while the fields it looked at are the same, to the same
// object and to a later copy of it. Nobody lists the fields: a reader that
// starts to look at another one is followed there by itself, and an object that
// was written on in place is read again if it matters.
//
// For readers of ONE card, or of ONE state, and of nothing else. What they give
// is shared: nobody writes on it.

// The same content. Two objects of the table are the same only when they are one object.
const plain = (it) => Array.isArray(it) || Object.getPrototypeOf(it) === Object.prototype;
const isSame = (a, b, objects) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (!plain(a) || !plain(b) || objects && (a.instanceId || b.instanceId)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!isSame(a[i], b[i], objects)) return false;
    return true;
  }
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && isSame(a[key], b[key], objects));
};

// What the reader gets in place of the card or the state. One that lists the
// fields, copies the whole or asks whether a field is there depends on all of them.
// It stands before an empty object: a proxy asks its target about each field it
// gives, and a reader inside a reader would so ask the outer one for them all.
const watched = new WeakMap();
const watch = (it, seen) => {
  const all = () => { if (!seen.all) { seen.all = Object.keys(it); for (const key of seen.all) seen.fields.set(key, it[key]); } };
  const eyes = new Proxy({}, {
    get: (_, key) => { const value = it[key]; if (typeof key === 'string') seen.fields.set(key, value); return value; },
    has: (_, key) => { all(); return key in it; },
    ownKeys: () => { all(); return Reflect.ownKeys(it); },
    getOwnPropertyDescriptor: (_, key) => { all(); const field = Reflect.getOwnPropertyDescriptor(it, key); return field && { ...field, configurable: true }; }
  });
  watched.set(eyes, { it, seen, all });
  return eyes;
};

const readWatched = (read, it) => {
  const seen = { fields: new Map(), all: null }, result = read(watch(it, seen)), values = [...seen.fields.values()];
  return { keys: [...seen.fields.keys()], values, shot: shotOf(values), all: seen.all, result };
};

const holds = ({ keys, values, all }, it, objects) => {
  for (let i = 0; i < keys.length; i++) if (it[keys[i]] !== values[i] && !isSame(it[keys[i]], values[i], objects)) return false;
  return !all || Object.keys(it).length === all.length && all.every(key => Object.hasOwn(it, key));
};

// What a value was when it was read. A reading is given again only if nothing in
// it was written on since: a list that was pushed to is still the same list.
const shots = new WeakMap();
const stillSo = (is, was) => is === was || !!was && typeof was === 'object' && is === was.of && unchanged(is, was);
const unchanged = (value, { keys, values }) => {
  let i = 0;
  if (Array.isArray(value)) {
    for (; i < value.length; i++) if (i >= values.length || !stillSo(value[i], values[i])) return false;
  } else for (const key in value) {
    if (key !== keys[i] || !stillSo(value[key], values[i])) return false;
    i++;
  }
  return i === values.length;
};
const shotOf = (value) => {
  if (!value || typeof value !== 'object') return value;
  let shot = shots.get(value);
  if (!shot || !unchanged(value, shot)) {
    const keys = Array.isArray(value) ? null : Object.keys(value);
    shot = { of: value, keys, values: keys ? keys.map(key => shotOf(value[key])) : value.map(shotOf) };
    shots.set(value, shot);
  }
  return shot;
};

// The cards remembered beside those still in use (the longest unused go), and
// the readings kept of one card: its faces, its levels, the texts it is given.
const CARDS = 1200;
const READINGS = 6;

/** `read(card)`, remembered. */
export const rememberReads = (read) => {
  const ofObject = new WeakMap(), ofCard = new Map(), ofPrint = new Map();
  const stillGood = (one, card) => holds(one, card) && unchanged(one.values, one.shot);
  // The last readings under one name, the newest first; the names longest unused go.
  const keep = (known, name, kept) => {
    const readings = known.get(name) || [];
    known.delete(name);
    known.set(name, readings[0] === kept ? readings : [kept, ...readings.filter(one => one !== kept)].slice(0, READINGS));
    if (known.size > CARDS) known.delete(known.keys().next().value);
  };
  const reading = card => {
    const had = ofObject.get(card);
    if (had && stillGood(had, card)) return had;
    const id = card.instanceId || card.name;
    let kept = (ofCard.get(id) || []).find(one => stillGood(one, card));
    // Another card that prints the same: the six hundredth token of a kind is
    // read like the first, unless the reader looked at what tells them apart.
    const print = typeof card.rulesText === 'string' && card.rulesText ? `${card.name}\n${card.rulesText}` : null;
    if (!kept && print) kept = (ofPrint.get(print) || []).find(one => stillGood(one, card));
    kept ||= readWatched(read, card);
    ofObject.set(card, kept);
    keep(ofCard, id, kept);
    if (print) keep(ofPrint, print, kept);
    return kept;
  };
  return card => {
    if (!card || typeof card !== 'object') return read(card);
    // Asked by a reader that is watched itself: the card is read as it is, and
    // the other depends on what was looked at here, not on whose card it was.
    const outer = watched.get(card);
    if (!outer) return reading(card).result;
    const kept = reading(outer.it);
    for (const key of kept.keys) outer.seen.fields.set(key, outer.it[key]);
    if (kept.all) outer.all();
    return kept.result;
  };
};

// The same for a reader of a text and of nothing else (a rules text, one line).
const TEXTS = 4000;

/** `read(text)`, remembered. */
export const rememberText = (read) => {
  const known = new Map();
  return text => {
    let result = known.get(text);
    if (result === undefined && !known.has(text)) {
      if (known.size >= TEXTS) known.clear();
      known.set(text, result = read(text));
    }
    return result;
  };
};
/** `read(rules text)` as a reader of the card, remembered. */
export const rememberRules = (read) => {
  const known = rememberText(read);
  return card => known(String(card?.rulesText || ''));
};

// A seat plans on its own view of the table, a payment is tried on a table
// made for it, a line of the log makes a new state: a few boards take turns.
const BOARDS = 12;

/**
 * `read(state)`, remembered for the state and for the last few boards. With
 * `closely` the same state object is looked through again as well, so that a
 * permanent put into one of its zones in place counts at once.
 */
export const rememberBoards = (read, { closely = false } = {}) => {
  const ofObject = new WeakMap();
  let boards = [];
  const same = ({ keys, values }, state) => {
    for (let i = 0; i < keys.length; i++) if (state[keys[i]] !== values[i]) return false;
    return true;
  };
  return state => {
    const had = ofObject.get(state);
    if (had && !closely && same(had, state)) return had.result;
    const kept = boards.find(one => holds(one, state, true) && unchanged(one.values, one.shot)) || readWatched(read, state);
    if (!closely) ofObject.set(state, { keys: kept.keys, values: kept.keys.map(key => state[key]), result: kept.result });
    if (boards[0] !== kept) boards = [kept, ...boards.filter(one => one !== kept)].slice(0, BOARDS);
    return kept.result;
  };
};

/**
 * `state` with some fields changed, for a reader that goes on with it: the
 * other fields are still read from the state it was given, and so are watched
 * one by one. A plain copy would depend on every field there is.
 */
export const withFields = (state, fields) => new Proxy({}, {
  get: (_, key) => Object.hasOwn(fields, key) ? fields[key] : state[key],
  has: (_, key) => Object.hasOwn(fields, key) || key in state,
  ownKeys: () => [...new Set([...Object.keys(state), ...Object.keys(fields)])],
  getOwnPropertyDescriptor: (_, key) => Object.hasOwn(fields, key) || Object.hasOwn(state, key)
    ? { value: Object.hasOwn(fields, key) ? fields[key] : state[key], writable: true, enumerable: true, configurable: true } : undefined
});
