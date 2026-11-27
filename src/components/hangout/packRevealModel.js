// src/components/hangout/packRevealModel.js — a pack being opened, as plain
// values: where it is in its little drama, when each card turns, how the
// backs are laid out, and what the pack came to (0.96.0).
//
// THE PROBLEM THIS SOLVES. Opening a pack is the one place in the room where
// the order of things IS the point: sealed, torn, fanned, turned one by one,
// a held breath, the last card. Written into a component, that order lives in
// timers and class names and can only be checked by watching it. Written
// here, it is a list of `{ at, index }` a test can read, and the component
// only has to keep the appointments.
//
// Three things are decided here and nowhere else:
//
//   * WHAT IS FACE UP IS THE ROOM'S, NOT THE SCREEN'S. `pack.revealed` says
//     how many cards have been turned, and a reload mid-reveal shows the pack
//     exactly as it was left. The screen only remembers whether the pouch has
//     been torn — and a pack with a card already turned is torn by definition.
//   * THE LAST CARD WAITS. However the rest are turned, the final one is held
//     back a beat (`HUSH_MS`). A player who wants things to hold still gets
//     one step instead: everything face up, at once.
//   * NOTHING HERE IS WORTH MONEY. The lines a pack ends on say "about", and
//     the sentence under every pack says what it is: a random pool.
//
// Pure: no React, no clock, no storage.

import { formatUsd } from './cardFace';

/** How long the strip takes to peel off the pouch. */
export const TEAR_MS = 420;

/** How far apart the backs rise as the pack fans out. */
export const FAN_STAGGER_MS = 28;

/** How far apart the cards turn when the player asks for the rest of them. */
export const FLIP_GAP_MS = 110;

/** The held breath before the last card. */
export const HUSH_MS = 500;

/** What is said under every pack, word for word. */
// It has to be true beside the pull line above it, which names a price: so it
// says what the price IS (what the real card sells for) and what it is not
// (something the player has paid, or won).
export const HONEST_LINE = 'Simulated pack — a random pool, at odds of the app’s own. Nothing was bought and nothing is won: the prices are what these cards sell for as singles, for interest.';

const slotsOf = (pack) => (Array.isArray(pack?.slots) ? pack.slots : []);
const turnedOf = (pack) => Math.max(0, Math.min(slotsOf(pack).length, Math.floor(Number(pack?.revealed) || 0)));

/**
 * Where a pack is: 'sealed' (the pouch), 'fanned' (torn, some cards still
 * face down) or 'done' (every card face up). `torn` is the screen's own
 * memory of the tear; a pack with a card turned needs none.
 */
export const packPhase = (pack, torn = false) => {
  const total = slotsOf(pack).length;
  const turned = turnedOf(pack);
  if (total > 0 && turned >= total) return 'done';
  if (turned > 0 || torn) return 'fanned';
  return 'sealed';
};

/**
 * When each remaining card turns, for "turn the rest": `[{ at, index }]`,
 * `at` in milliseconds from now and `index` the slot that turns — so the
 * count to reveal at each step is `index + 1`. The cards go `gap` apart and
 * the last one waits `hush` longer. `reduced` is one step: the whole pack.
 */
export const packTimeline = (total, { from = 0, reduced = false, gap = FLIP_GAP_MS, hush = HUSH_MS } = {}) => {
  const count = Math.max(0, Math.floor(Number(total) || 0));
  const start = Math.max(0, Math.min(count, Math.floor(Number(from) || 0)));
  if (start >= count) return [];
  if (reduced) return [{ at: 0, index: count - 1 }];
  const steps = [];
  for (let index = start; index < count; index += 1) {
    const at = (index - start) * gap + (index === count - 1 ? hush : 0);
    steps.push({ at, index });
  }
  return steps;
};

/**
 * The fan as rows of slot indexes, at most `perRow` across and as even as
 * they can be made: fifteen cards at eight across is 8 + 7, fourteen is
 * 7 + 7, never 8 + 6.
 */
export const fanRows = (total, perRow) => {
  const count = Math.max(0, Math.floor(Number(total) || 0));
  const across = Math.max(1, Math.floor(Number(perRow) || 1));
  if (!count) return [];
  const rows = Math.ceil(count / across);
  const base = Math.floor(count / rows);
  const extra = count % rows;
  const out = [];
  let next = 0;
  for (let row = 0; row < rows; row += 1) {
    const size = base + (row < extra ? 1 : 0);
    out.push(Array.from({ length: size }, (unused, i) => next + i));
    next += size;
  }
  return out;
};

/**
 * How a face-down card sits in its row of `count`: turned a little away from
 * the middle and dipped at the ends, like a hand of cards — `{ tilt }` in
 * degrees, `{ dip }` in pixels. A card that has been turned sits straight.
 */
export const fanLean = (position, count) => {
  const off = position - (count - 1) / 2;
  return { tilt: Math.round(off * 2 * 10) / 10, dip: Math.round(off * off * 1.1 * 10) / 10 };
};

// What a slot was for, as a brewer would say it. Slot labels are facts about
// why the card is in the pack, not positions in it.
const SLOT_WORDS = Object.freeze({
  theme: 'on theme', ramp: 'ramp', draw: 'card draw', removal: 'removal', wipe: 'board wipe',
  land: 'land', win: 'way to win', deepcut: 'deep cut', signpost: 'signpost', legend: 'legend',
  common: 'common', uncommon: 'uncommon', rare: 'rare', mythic: 'mythic', special: 'special',
  bonus: 'bonus', wildcard: 'wildcard'
});

/**
 * The cards the table has actually SEEN: every card of every pack that has
 * been turned face up, each once, in the order they were turned. A pack's
 * cards are in the room's pool the moment it is dealt — but a card still face
 * down is nobody's news yet, and neither the list of what was opened nor the
 * night's tally may give it away.
 */
export const turnedCards = (room) => {
  const cards = room?.cards || {};
  const seen = new Set();
  const out = [];
  for (const pack of (Array.isArray(room?.packs) ? room.packs : [])) {
    for (const slot of slotsOf(pack).slice(0, turnedOf(pack))) {
      const card = cards[slot?.cardId];
      if (!card || seen.has(card.id)) continue;
      seen.add(card.id);
      out.push(card);
    }
  }
  return out;
};

/** A slot's label in plain words; '' for one the room has no word for. */
export const slotWord = (slot) => (Object.hasOwn(SLOT_WORDS, slot) ? SLOT_WORDS[slot] : '');

const counted = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "about $74" for a night's tally, "about $12.40" for one pack: cents stop
// meaning anything once the figure is a sum of thirty approximations.
const roughly = (amount) => (amount >= 20 ? `$${Math.round(amount).toLocaleString('en-US')}` : formatUsd(amount));

/**
 * What a pack came to, from `pullValue` of its cards: "This pack: about
 * $12.40 · best pull: Bloodghast, $9.10". A pack whose cards carry no price
 * says so rather than "about $0.00".
 */
export const packPullLine = (value, { soFar = false } = {}) => {
  const lead = soFar ? 'So far' : 'This pack';
  if (!value || !value.best) return soFar ? '' : `${lead}: no prices on record for these cards.`;
  const parts = [`${lead}: about ${formatUsd(value.total)}`];
  if (!soFar) parts.push(`best pull: ${value.best.name}, ${formatUsd(value.best.usd)}`);
  if (!soFar && value.unpriced > 0) parts.push(`${counted(value.unpriced, 'card')} with no price`);
  return parts.join(' · ');
};

/**
 * The night's tally: "Tonight: 6 packs, about $74 in pulls". `pull` is
 * `{ packs, total, best }` — `pullValue` of the cards turned so far, with how
 * many packs have been opened. '' before the first pack.
 */
export const nightPullLine = (pull) => {
  const packs = Math.max(0, Math.floor(Number(pull?.packs) || 0));
  if (!packs) return '';
  if (!pull.best) return `Tonight: ${counted(packs, 'pack')}`;
  return `Tonight: ${counted(packs, 'pack')}, about ${roughly(pull.total)} in pulls`;
};

// What each pack on the shelf is, in a line.
const SHELF_BLURBS = Object.freeze({
  legends: 'Five legends that fit the brief. One of them might lead.',
  brew: 'Fifteen cards for this deck: theme, ramp, draw, removal — and a deep cut.',
  guest: 'What they would bring to this deck.',
  set: 'Fourteen cards from any set you name.',
  shelf: 'From the cards the app already holds. Works offline.'
});

/**
 * The packs on offer, in shelf order: `[{ key, kind, by, label, short, blurb,
 * prominent }]`. Before a commander is crowned the Legends pack comes first
 * and is the prominent one; after, the Brew pack is. Each guest brings ONE
 * pack of their own — it leaves the shelf once it has been opened. Nothing
 * else ever leaves it: packs are not rationed.
 */
export const shelfOffers = (room, personas = {}) => {
  const crowned = Boolean(room?.deck?.commanderId);
  const opened = new Set((Array.isArray(room?.packs) ? room.packs : []).filter(pack => pack?.kind === 'guest').map(pack => pack.by));
  const legends = { key: 'legends', kind: 'legends', by: null, label: 'Legends pack', short: 'Legends', blurb: SHELF_BLURBS.legends, prominent: !crowned };
  const brew = { key: 'brew', kind: 'brew', by: null, label: 'Brew pack', short: 'Brew', blurb: SHELF_BLURBS.brew, prominent: crowned };
  const guests = (Array.isArray(room?.guests) ? room.guests : [])
    .filter(id => personas[id] && !opened.has(id))
    .map(id => {
      const name = personas[id].short || personas[id].name;
      return { key: `guest:${id}`, kind: 'guest', by: id, label: `${name}'s pack`, short: `${name}'s`, blurb: `What ${name} would bring to this deck.`, prominent: false };
    });
  const set = { key: 'set', kind: 'set', by: null, label: 'Set pack', short: 'A set…', blurb: SHELF_BLURBS.set, prominent: false };
  const shelf = { key: 'shelf', kind: 'shelf', by: null, label: 'Shelf pack', short: 'Shelf', blurb: SHELF_BLURBS.shelf, prominent: false };
  return crowned ? [brew, ...guests, legends, set, shelf] : [legends, brew, ...guests, set, shelf];
};

/**
 * The night's packs as chips, newest first: `[{ id, label, done }]`. Two
 * packs of a kind are told apart by a number — "Brew pack 2" — counted in
 * the order they were opened.
 */
export const packChips = (room) => {
  const packs = Array.isArray(room?.packs) ? room.packs : [];
  const totals = new Map();
  packs.forEach(pack => totals.set(pack.label, (totals.get(pack.label) || 0) + 1));
  const seen = new Map();
  return packs.map(pack => {
    const nth = (seen.get(pack.label) || 0) + 1;
    seen.set(pack.label, nth);
    return { id: pack.id, label: totals.get(pack.label) > 1 ? `${pack.label} ${nth}` : pack.label, done: packPhase(pack) === 'done' };
  }).reverse();
};

/** The sets whose name or code holds what was typed, in the order given; all of them for nothing typed. */
export const filterSets = (sets, typed) => {
  const list = Array.isArray(sets) ? sets : [];
  const want = String(typed ?? '').trim().toLowerCase();
  if (!want) return list;
  return list.filter(set => String(set?.name || '').toLowerCase().includes(want) || String(set?.code || '').toLowerCase() === want
    || String(set?.code || '').toLowerCase().startsWith(want));
};
