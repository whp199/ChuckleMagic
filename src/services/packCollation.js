// src/services/packCollation.js — what goes in a pack (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night hands cards out in packs because a pack
// is the right size for a decision: about fifteen cards, most of them
// ordinary, one worth waiting for. But the room has no print sheet to copy
// and is not selling anything. Its packs are simulated random pools, so what
// goes in one — and what is turned over LAST — is a choice this app makes. It
// is made here, once, where it can be read against its odds and run ten
// thousand times in a test, rather than in whichever handler needed cards.
//
// Three choices shape every plan below:
//
//   * ONE FROM EACH BAND. The lists a pack is dealt from arrive most played
//     first. Deal from the top and every night opens the same staples; deal
//     evenly and a pack can be four oddities. So a slot that wants k cards
//     cuts its list into k bands and takes one from each: every pack holds a
//     card the table knows and one it does not.
//   * NOTHING TWICE. Commander is a singleton format, so a second copy is a
//     wasted slot. No oracle id appears twice in a pack, and for the packs
//     dealt from a finite list none comes back in a later one: the caller
//     passes the oracle ids it has already opened as `taken`. Basic lands are
//     never dealt at all — the room gives those away.
//   * A LABEL IS A FACT. When a list runs dry its slot borrows a card rather
//     than leaving a hole, and the borrowed card carries the label of the
//     list it really came from. A slot marked `deepcut` holds a card ranked
//     past the line (or never ranked); one marked `ramp` came off the ramp
//     list; the last card of a set pack says `mythic` only when it is one.
//     `short` names the slots whose own list ran out, so the room can say so
//     in its own words. A pool smaller than the plan gives a smaller pack,
//     never an error.
//
// PURE. Cards and a random source in, slots out. No fetch, no storage, no
// clock and no `Math.random()`: the caller seeds `mulberry32` from the room
// (`seedFrom(room.seed, 'pack', n)`), so a room opens the same packs wherever
// it is reloaded and a test can name the card a seed deals. Nothing handed in
// is written to — not the lists, not `taken`.
//
// Every plan answers `{ slots, short, cards }`: the slots in REVEAL order
// (hangoutTypes.js, `PackSlot`), the slots that came up short, and the same
// cards in the same order so the caller has no second lookup to do.

import { isBasicLand, isLand } from './cardCatalogue';

// ─── The random source ──────────────────────────────────────────────────────

/**
 * A stable uint32 from any mix of strings and numbers (a number is read as
 * its decimal text). FNV-1a over the parts, with a boundary hashed after each
 * so ('ab', 'c') and ('a', 'bc') part ways, then an avalanche: FNV's last
 * characters barely reach its high bits, and two seeds that differ only in a
 * trailing pack number should not start out as neighbours.
 */
export const seedFrom = (...parts) => {
  let h = 0x811c9dc5;
  const mix = (code) => { h = Math.imul(h ^ code, 0x01000193); };
  for (const part of parts) {
    const text = String(part ?? '');
    for (let i = 0; i < text.length; i += 1) mix(text.charCodeAt(i));
    mix(0x1f);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

/** Mulberry32: a small seeded generator — the same sequence in [0, 1) for the same seed, on every engine. */
export const mulberry32 = (seed) => {
  let a = Number(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// A caller that forgets the random source still gets a pack — the same one
// every time, which is a bug it can see rather than one it cannot.
const rngOf = (rng) => (typeof rng === 'function' ? rng : mulberry32(0));

// An injected source is trusted to be seeded, not to be well behaved: a 1, a
// NaN or a negative would index past a list, so anything outside [0, 1) reads
// as 0 and the pack is still a pack.
const unit = (rng) => {
  const u = Number(rng());
  return u >= 0 && u < 1 ? u : 0;
};

const indexFrom = (rng, length) => Math.floor(unit(rng) * length);

const shuffled = (cards, rng) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = indexFrom(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// ─── What a pack may deal ───────────────────────────────────────────────────

// Singleton is counted on the oracle id, so that is what a pack must not
// repeat. A record without one (a card read back from an old cache) falls
// back to its own id rather than colliding with every other such card.
const keyOf = (card) => card?.oracleId || card?.id || '';

const listOf = (value) => (Array.isArray(value) ? value : []);

const countOf = (n, fallback) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback);

// What is still on offer in a list: real records only (a slot carries a card
// id, so a card without one cannot be dealt), never a basic land, never a
// card in `gone`, and each card once however often the list repeats it.
const openCards = (list, gone) => {
  const seen = new Set();
  return listOf(list).filter((card) => {
    const key = keyOf(card);
    if (!key || !card.id || isBasicLand(card) || gone.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// One card from each of `count` equal bands of a list, the most played band
// first. A list no longer than the count is dealt whole.
const drawBands = (cards, count, rng) => {
  if (cards.length <= count) return [...cards];
  return Array.from({ length: count }, (_, band) => {
    const from = Math.floor((band * cards.length) / count);
    const to = Math.floor(((band + 1) * cards.length) / count);
    return cards[from + indexFrom(rng, to - from)];
  });
};

const packOf = (entries, short) => ({
  slots: entries.map(({ card, slot }) => ({ cardId: card.id, slot })),
  short,
  cards: entries.map(({ card }) => card)
});

// ─── The Brew pack ──────────────────────────────────────────────────────────

/** A Brew pack's fifteen slots in REVEAL order: the role slots, then the deep cut, and the signpost last. */
export const BREW_SLOTS = Object.freeze([
  'theme', 'theme', 'theme', 'theme',
  'ramp', 'ramp', 'draw', 'draw', 'removal', 'removal',
  'wipe', 'land', 'win',
  'deepcut', 'signpost'
]);

// The line a deep cut is past. `deckRules.js` draws the same line when it
// counts a deck's deep cuts; a caller holding that constant can pass it as
// `deepRank`, and the default here is the same number.
const DEEP_CUT_PAST = 5000;

const BREW_ORDER = [...new Set(BREW_SLOTS)];

// The slots that have a list of their own — every one but the deep cut, which
// is found among the others' cards — and the positions each fills.
const LIST_SLOTS = BREW_ORDER.filter(slot => slot !== 'deepcut');
const LIST_GROUPS = LIST_SLOTS.map(slot => ({
  slot,
  at: BREW_SLOTS.flatMap((name, index) => (name === slot ? [index] : []))
}));
const DEEP_AT = BREW_SLOTS.indexOf('deepcut');

// Who lends once the theme list has nothing left. The nonland roles take
// turns, so a pack with four holes gets one card from each of four lists and
// not four from the first; lands, and then the signposts, lend only when
// every other list is empty — a pack padded with lands is a poor pack.
const LENDER_ROTA = ['ramp', 'draw', 'removal', 'wipe', 'win'];
const LAST_LENDERS = ['land', 'signpost'];

const ownLists = (lists) => Object.fromEntries(LIST_SLOTS.map(slot => [slot, listOf(lists?.[slot])]));

// The plan behind both the Brew pack and a guest's pack.
//   own          the list each slot is dealt from, by slot name
//   deepFrom     the lists the deep cut is looked for in first
//   deepElse     where it is looked for when those hold none
//   themeLenders the lists a short slot borrows from before anyone else's,
//                each dealt under the label 'theme'
const collate = ({ own, deepFrom, deepElse = [], themeLenders, taken, rng, deepRank }) => {
  const next = rngOf(rng);
  const past = Number.isFinite(deepRank) ? deepRank : DEEP_CUT_PAST;
  const gone = new Set(taken || []);
  const placed = BREW_SLOTS.map(() => null);
  const short = new Set();
  const open = (list) => openCards(list, gone);
  const put = (at, card, slot) => {
    placed[at] = { card, slot };
    gone.add(keyOf(card));
  };
  const one = (list) => {
    const cards = open(list);
    return cards.length > 0 ? cards[indexFrom(next, cards.length)] : null;
  };

  // 1. Every list fills its own slots, the list with the LEAST TO SPARE
  // first. A card two lists share (a wipe that is also a theme card) then
  // goes to the list that cannot do without it, rather than leaving that list
  // short while the other had forty more. The sort is stable, so lists with
  // the same to spare keep the reveal order.
  const groups = LIST_GROUPS
    .map(group => ({ ...group, spare: open(own[group.slot]).length - group.at.length }))
    .sort((a, b) => a.spare - b.spare);
  for (const { slot, at } of groups) {
    const picks = drawBands(open(own[slot]), at.length, next);
    picks.forEach((card, i) => put(at[i], card, slot));
    if (picks.length < at.length) short.add(slot);
  }

  // 2. The deep cut: a card ranked past the line, or not ranked at all, from
  // whatever the lists still hold. A spell before a land — "a land nobody
  // plays" is not the card this slot is for — but a land before nothing.
  const deepCut = (lists) => {
    const deep = open(lists.flat()).filter(card => !Number.isFinite(card.edhrecRank) || card.edhrecRank > past);
    const spells = deep.filter(card => !isLand(card));
    const from = spells.length > 0 ? spells : deep;
    return from.length > 0 ? from[indexFrom(next, from.length)] : null;
  };
  let deep = deepCut(deepFrom);
  if (!deep) {
    short.add('deepcut');
    deep = deepCut(deepElse);
  }
  if (deep) put(DEEP_AT, deep, 'deepcut');

  // 3. A hole borrows: from the theme, then from the other roles in turn,
  // then from anything left. The card is labelled with the list that LENT
  // it — a borrowed card filed as "ramp" or "deep cut" would be the app
  // saying something about a card that is not true.
  let turn = 0;
  const borrow = () => {
    for (const list of themeLenders) {
      const card = one(list);
      if (card) return { card, slot: 'theme' };
    }
    for (let step = 0; step < LENDER_ROTA.length; step += 1) {
      const slot = LENDER_ROTA[(turn + step) % LENDER_ROTA.length];
      const card = one(own[slot]);
      if (card) {
        turn += step + 1;
        return { card, slot };
      }
    }
    for (const slot of LAST_LENDERS) {
      const card = one(own[slot]);
      if (card) return { card, slot };
    }
    return null;
  };
  placed.forEach((entry, at) => {
    if (entry) return;
    short.add(BREW_SLOTS[at]);
    const lent = borrow();
    if (lent) put(at, lent.card, lent.slot);
  });

  // A hole nothing could fill closes up: the pack is smaller and whatever was
  // dealt for the last position it reached is still turned over last.
  return packOf(placed.filter(Boolean), BREW_ORDER.filter(slot => short.has(slot)));
};

/**
 * A Brew pack from the room's role lists `{ theme, ramp, draw, removal, wipe,
 * land, win, signpost }` (each most played first; any may be short or
 * missing): fifteen cards in `BREW_SLOTS` order, none of them in `taken`.
 */
export const planBrewPack = ({ lists, taken = new Set(), rng, deepRank = DEEP_CUT_PAST } = {}) => {
  const own = ownLists(lists);
  return collate({ own, deepFrom: Object.values(own), themeLenders: [own.theme], taken, rng, deepRank });
};

/**
 * The pack a guest brings: a Brew pack whose four theme slots and deep cut
 * come from `loves`, that guest's own list. When it runs out the room's theme
 * list lends first; a deep cut it does not hold is found among the others.
 */
export const planGuestPack = ({ lists, loves, taken = new Set(), rng, deepRank = DEEP_CUT_PAST } = {}) => {
  const room = ownLists(lists);
  const own = { ...room, theme: listOf(loves) };
  return collate({
    own,
    deepFrom: [own.theme],
    deepElse: Object.values(room),
    themeLenders: [own.theme, room.theme],
    taken,
    rng,
    deepRank
  });
};

// ─── The legends pack ───────────────────────────────────────────────────────

/**
 * `n` commander candidates, one from each band of the whole list — the fifth
 * most played legend and the five-hundredth get the same chance to be met —
 * turned over in a shuffled order, since none of them is the lesser pick.
 */
export const planLegendsPack = ({ candidates, taken = new Set(), rng, n = 5 } = {}) => {
  const next = rngOf(rng);
  const want = countOf(n, 5);
  const picks = shuffled(drawBands(openCards(candidates, new Set(taken || [])), want, next), next);
  return packOf(picks.map(card => ({ card, slot: 'legend' })), picks.length < want ? ['legend'] : []);
};

// ─── The set pack ───────────────────────────────────────────────────────────

/**
 * HOUSE ODDS. One collation for every set: seven commons, three uncommons,
 * two wildcards of any rarity at these weights, one land slot, and one rare
 * that is a mythic one time in eight. These numbers are this app's own
 * approximation of how a pack feels to open. They are not any product's
 * published collation, and a pack dealt from them simulates a random pool,
 * not a booster anyone could buy.
 */
export const SET_PACK = Object.freeze({
  commons: 7,
  uncommons: 3,
  wildcards: 2,
  wildcardWeights: Object.freeze({ common: 0.58, uncommon: 0.30, rare: 0.10, mythic: 0.02 }),
  mythicOneIn: 8
});

const RARITIES = ['common', 'uncommon', 'rare', 'mythic'];

// Scryfall also files cards as 'special' and 'bonus' (a timeshifted sheet, a
// masters set's showpieces). No card in a pool is left undealable: those sit
// with the rares. A record with no rarity at all claims the least it can.
const bucketOf = (card) => {
  if (card.rarity === 'uncommon' || card.rarity === 'rare' || card.rarity === 'mythic') return card.rarity;
  return card.rarity === 'special' || card.rarity === 'bonus' ? 'rare' : 'common';
};

const isLegendaryCreature = (card) => /\bLegendary\b/.test(card.typeLine || '') && /\bCreature\b/.test(card.typeLine || '');

/**
 * One simulated pack from a set's booster pool, fourteen cards at the house
 * odds (`SET_PACK`), the rare last. With replacement ACROSS packs — two packs
 * of a set can share a common, as two real ones do — and never within one.
 */
export const openSetPack = ({ pool, rng } = {}) => {
  const next = rngOf(rng);
  const gone = new Set();
  const short = new Set();

  // The pool lists PRINTINGS, and each one is its own entry here: a card the
  // set prints twice is twice as likely to be opened. `gone` is still keyed
  // on the oracle id, so dealing one printing retires its siblings for the
  // rest of this pack — no printing twice, and no card twice either.
  const ids = new Set();
  const printings = listOf(pool).filter((card) => {
    if (!keyOf(card) || !card.id || isBasicLand(card) || ids.has(card.id)) return false;
    ids.add(card.id);
    return true;
  });
  const buckets = Object.fromEntries(RARITIES.map(rarity => [rarity, printings.filter(card => bucketOf(card) === rarity)]));
  const left = (cards) => cards.filter(card => !gone.has(keyOf(card)));
  const take = (cards) => {
    const live = left(cards);
    if (live.length === 0) return null;
    const card = live[indexFrom(next, live.length)];
    gone.add(keyOf(card));
    return card;
  };
  // The first of these rarities that still has a card, labelled as what it is.
  const takeFirst = (rarities) => {
    for (const rarity of rarities) {
      const card = take(buckets[rarity]);
      if (card) return { card, slot: rarity };
    }
    return null;
  };

  // Dealt showpiece first and laid out afterwards, so in a thin pool it is
  // the commons that go without and not the card the pack is opened for.
  //
  // The rare: the roll is only made when the set has mythics at all, so a
  // set without them never spends its one-in-eight on nothing.
  const upgraded = buckets.mythic.length > 0 && unit(next) < 1 / SET_PACK.mythicOneIn;
  const rare = takeFirst(upgraded ? ['mythic', 'rare', 'uncommon', 'common'] : ['rare', 'mythic', 'uncommon', 'common']);
  if (!rare || (rare.slot !== 'rare' && rare.slot !== 'mythic')) short.add('rare');

  // The land slot: a legendary creature or a nonbasic land — the two things a
  // Commander table looks for in a set first — and a common where the set has
  // neither. That common is the plan, not a shortfall.
  const feature = take(printings.filter(card => isLegendaryCreature(card) || isLand(card)));
  const land = feature
    ? { card: feature, slot: isLegendaryCreature(feature) ? 'legend' : 'land' }
    : takeFirst(['common', 'uncommon', 'rare', 'mythic']);
  if (!land || (!feature && land.slot !== 'common')) short.add('land');

  // A rarity that runs out borrows from its nearest neighbour first.
  const fill = (count, own, lenders) => Array.from({ length: count }, () => {
    const got = takeFirst([own, ...lenders]);
    if (!got || got.slot !== own) short.add(own);
    return got;
  });
  const uncommons = fill(SET_PACK.uncommons, 'uncommon', ['common', 'rare', 'mythic']);
  const commons = fill(SET_PACK.commons, 'common', ['uncommon', 'rare', 'mythic']);

  // The wildcards go last because they can be anything: the weights are
  // shared out among the rarities that still have a card to give.
  const wildcards = Array.from({ length: SET_PACK.wildcards }, () => {
    const live = RARITIES.filter(rarity => left(buckets[rarity]).length > 0);
    if (live.length === 0) {
      short.add('wildcard');
      return null;
    }
    const total = live.reduce((sum, rarity) => sum + SET_PACK.wildcardWeights[rarity], 0);
    let roll = unit(next) * total;
    const rarity = live.find((name) => {
      roll -= SET_PACK.wildcardWeights[name];
      return roll < 0;
    }) || live[live.length - 1];
    return { card: take(buckets[rarity]), slot: 'wildcard' };
  });

  return packOf(
    [...commons, ...uncommons, ...wildcards, land, rare].filter(Boolean),
    ['common', 'uncommon', 'wildcard', 'land', 'rare'].filter(slot => short.has(slot))
  );
};

// ─── The shelf pack ─────────────────────────────────────────────────────────

const SHELF_ORDER = { common: 0, uncommon: 1, rare: 2, mythic: 3 };

/**
 * `n` cards off the shelf — the cards the app already holds, for a night when
 * the catalogue cannot be reached. An even draw with no slots to fill, turned
 * over rarest last; each card is labelled with its own rarity ('wildcard'
 * where it has none of the four). `short` is `['shelf']` when the shelf had
 * fewer than `n` left.
 */
export const shelfPack = ({ cards, taken = new Set(), rng, n = 15 } = {}) => {
  const next = rngOf(rng);
  const want = countOf(n, 15);
  const picks = shuffled(openCards(cards, new Set(taken || [])), next).slice(0, want);
  // The sort is stable: within a rarity the shuffled order stands.
  const entries = picks
    .map(card => ({ card, slot: RARITIES.includes(card.rarity) ? card.rarity : 'wildcard' }))
    .sort((a, b) => SHELF_ORDER[bucketOf(a.card)] - SHELF_ORDER[bucketOf(b.card)]);
  return packOf(entries, picks.length < want ? ['shelf'] : []);
};
