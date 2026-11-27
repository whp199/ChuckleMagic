// 0.96.0 — the Brew Night table, as plain values: a pack being opened
// (packRevealModel.js) and what a card tile may do (cardActions.js).
//
// No DOM and no React. What is pinned:
//
//   - a pack is sealed, fanned or done from `pack.revealed` and one remembered
//     tear, its cards turn 110 ms apart with a held breath before the last,
//     and a player who asked for less motion gets the whole pack in one step;
//   - a card still face down is in nobody's list and nobody's tally;
//   - packs are never rationed — only a guest's own pack ever leaves the shelf;
//   - one card gets ONE answer from the gate — Add, Add anyway, Lead, in the
//     deck, or a reason and nothing to press — wherever the tile is drawn,
//     and each button says exactly which controller call it stands for.
//
// The cards are the shared pool's real ones; the room is driven through the
// real controller and reducer on the test world, with no network in any of it.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  FAN_STAGGER_MS, FLIP_GAP_MS, HONEST_LINE, HUSH_MS, TEAR_MS, fanLean, fanRows, filterSets, nightPullLine, packChips, packPhase,
  packPullLine, packTimeline, shelfOffers, slotWord, turnedCards
} from '../packRevealModel';
import {
  POOL_FILTERS, POOL_SORTS, ROLE_CHIPS, SEARCH_FORM, TYPE_CHIPS, actionsFor, briefKey, inRuns, poolCards, searchFrom, splitBarred,
  tableIndex, tileNote
} from '../cardActions';
import { createBrewTable } from '../brewTable';
import { personasOf } from '../useHangoutRoom';
import { pullValue } from '../../../services/deckRules';
import { act, roomReducer } from '../../../services/hangoutRoom';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');
const MARAUDER = fixtureCard('Accursed Marauder');       // black, a few cents
const MANUFACTOR = fixtureCard('Academy Manufactor');     // colourless, about nine dollars
const BRAINSTORM = fixtureCard('Brainstorm');             // blue: outside a black-green deck
const MANA_CRYPT = fixtureCard('Mana Crypt');             // banned in Commander
const RAT_COLONY = fixtureCard('Rat Colony');             // a deck may run any number
const HAPATRA = fixtureCard('Hapatra, Vizier of Poisons'); // a rare legend
const GORECLAW = fixtureCard('Goreclaw, Terror of Qal Sisma'); // an uncommon legend
const SWAMP = fixtureCard('Swamp');

const idleClock = { set: () => 0, clear: () => {} };

/** A real table on the test world, with a clock that never fires (nothing here waits on a save). */
const tableFor = (guests = ['liliana', 'nissa', 'jace']) => {
  const world = worldOf();
  const table = createBrewTable({ room: roomFor(guests), deps: world.deps, timers: idleClock });
  const says = (card, options = {}) => actionsFor(card, table.store.getRoom(), { supportOf: table.supportOf, ...options });
  return { table, world, do: table.controller, room: () => table.store.getRoom(), says };
};

const keysOf = (verdict) => verdict.actions.map(action => action.key);
const actionOf = (verdict, key) => verdict.actions.find(action => action.key === key);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a pack being opened', () => {
  const pack = (total, revealed = 0) => ({ id: 'p', slots: Array.from({ length: total }, (unused, i) => ({ cardId: `c${i}`, slot: 'theme' })), revealed });

  it('is sealed until it is torn, fanned while a card is still face down, and done when none is', () => {
    expect(packPhase(pack(15))).toBe('sealed');
    expect(packPhase(pack(15), true)).toBe('fanned');
    expect(packPhase(pack(15, 14), true)).toBe('fanned');
    expect(packPhase(pack(15, 15), true)).toBe('done');
    expect(packPhase(pack(15, 99))).toBe('done');
  });

  it('a pack with a card already turned is torn by definition — a reload mid-reveal shows it as it was left', () => {
    expect(packPhase(pack(15, 1), false)).toBe('fanned');
    expect(packPhase(pack(15, 15), false)).toBe('done');
  });

  it('turns the rest 110 ms apart and holds its breath before the last card', () => {
    const steps = packTimeline(15, { from: 6 });
    expect(steps.map(step => step.index)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(steps[1].at - steps[0].at).toBe(FLIP_GAP_MS);
    expect(steps[7].at).toBe(7 * FLIP_GAP_MS);
    // The last one waits a whole hush longer than its place in the queue.
    expect(steps[8].at).toBe(8 * FLIP_GAP_MS + HUSH_MS);
    expect(steps[8].at - steps[7].at).toBeGreaterThan(HUSH_MS);
  });

  it('the hush holds even when the last card is the only one left, and a finished pack has no steps', () => {
    expect(packTimeline(15, { from: 14 })).toEqual([{ at: HUSH_MS, index: 14 }]);
    expect(packTimeline(15, { from: 15 })).toEqual([]);
    expect(packTimeline(0)).toEqual([]);
  });

  it('with reduced motion the whole pack is one step: every card face up at once', () => {
    expect(packTimeline(15, { from: 0, reduced: true })).toEqual([{ at: 0, index: 14 }]);
    expect(packTimeline(15, { from: 9, reduced: true })).toEqual([{ at: 0, index: 14 }]);
  });

  it('fans the backs in rows as even as they can be made, every slot once and in order', () => {
    expect(fanRows(15, 8).map(row => row.length)).toEqual([8, 7]);
    expect(fanRows(14, 8).map(row => row.length)).toEqual([7, 7]);
    expect(fanRows(15, 5).map(row => row.length)).toEqual([5, 5, 5]);
    expect(fanRows(5, 8)).toEqual([[0, 1, 2, 3, 4]]);
    expect(fanRows(0, 8)).toEqual([]);
    expect(fanRows(15, 8).flat()).toEqual(Array.from({ length: 15 }, (unused, i) => i));
  });

  it('leans the backs away from the middle of their row, and the middle one stands straight', () => {
    expect(fanLean(2, 5)).toEqual({ tilt: 0, dip: 0 });
    expect(fanLean(0, 5).tilt).toBe(-fanLean(4, 5).tilt);
    expect(fanLean(0, 5).dip).toBe(fanLean(4, 5).dip);
    expect(fanLean(0, 8).dip).toBeGreaterThan(fanLean(3, 8).dip);
  });

  it('keeps the timings the stylesheet was written to', () => {
    expect([TEAR_MS, FAN_STAGGER_MS, FLIP_GAP_MS, HUSH_MS]).toEqual([420, 28, 110, 500]);
  });

  it('says what a slot was for in a brewer\'s words, and nothing for a slot it has no word for', () => {
    expect(slotWord('deepcut')).toBe('deep cut');
    expect(slotWord('draw')).toBe('card draw');
    expect(slotWord('legend')).toBe('legend');
    expect(slotWord('constructor')).toBe('');
  });
});

describe('what a pack came to', () => {
  it('names the total and the best pull, and says so when the cards carry no price', () => {
    const value = pullValue([MANUFACTOR, MARAUDER, SOL_RING]);
    const line = packPullLine(value);
    expect(line).toMatch(/^This pack: about \$\d+\.\d\d · best pull: Academy Manufactor, \$9\.43$/);
    expect(packPullLine(pullValue([SWAMP]))).toBe('This pack: no prices on record for these cards.');
    expect(packPullLine(pullValue([SWAMP, MARAUDER]))).toMatch(/· 1 card with no price$/);
  });

  it('keeps a running "so far" while the cards turn, and says nothing before one has a price', () => {
    expect(packPullLine(pullValue([MARAUDER]), { soFar: true })).toBe('So far: about $0.36');
    expect(packPullLine(pullValue([]), { soFar: true })).toBe('');
  });

  it('tallies the night in whole dollars once the sum is a sum of approximations', () => {
    expect(nightPullLine({ packs: 0, total: 0, best: null })).toBe('');
    expect(nightPullLine({ packs: 1, total: 0, best: null })).toBe('Tonight: 1 pack');
    expect(nightPullLine({ packs: 6, total: 74.38, best: { name: 'x', usd: 9 } })).toBe('Tonight: 6 packs, about $74 in pulls');
    expect(nightPullLine({ packs: 2, total: 5.89, best: { name: 'x', usd: 2 } })).toBe('Tonight: 2 packs, about $5.89 in pulls');
  });

  it('says under every pack exactly what it is', () => {
    expect(HONEST_LINE).toBe('Simulated pack — a random pool, at odds of the app’s own. Nothing was bought and nothing is won: the prices are what these cards sell for as singles, for interest.');
  });
});

describe('a card still face down is nobody\'s news', () => {
  it('only turned cards count as opened, each once, in the order they were turned', async () => {
    const { do: go, room } = tableFor();
    const opened = await go.openPack('brew');
    expect(opened.ok).toBe(true);
    // Every card is in the room's pool the moment the pack is dealt…
    expect(room().pool.length).toBe(opened.pack.slots.length);
    // …and none of them has been seen.
    expect(turnedCards(room())).toEqual([]);
    await go.reveal(opened.packId, 4);
    const seen = turnedCards(room());
    expect(seen.map(card => card.id)).toEqual(opened.pack.slots.slice(0, 4).map(slot => slot.cardId));
    await go.revealAll(opened.packId);
    expect(turnedCards(room()).length).toBe(new Set(opened.pack.slots.map(slot => slot.cardId)).size);
  });

  it('the pool view is given the turned cards, so its filters and sorts never show a face-down one', async () => {
    const { do: go, room, table } = tableFor();
    const opened = await go.openPack('brew');
    await go.reveal(opened.packId, 6);
    const seen = turnedCards(room());
    const all = poolCards(room(), seen, POOL_FILTERS, { supportOf: table.supportOf });
    expect(all.total).toBe(6);
    // Newest first by default: the last card turned leads.
    expect(all.cards[0].id).toBe(opened.pack.slots[5].cardId);
    const byName = poolCards(room(), seen, { ...POOL_FILTERS, sort: 'name' }, { supportOf: table.supportOf });
    expect(byName.cards.map(card => card.name)).toEqual([...seen.map(card => card.name)].sort());
    const dearest = poolCards(room(), seen, { ...POOL_FILTERS, sort: 'price' }, { supportOf: table.supportOf });
    const prices = dearest.cards.map(card => card.usd ?? card.usdFoil ?? card.usdEtched).filter(usd => usd !== null && usd !== undefined);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });
});

describe('the shelf', () => {
  const personas = personasOf(['liliana', 'nissa', 'jace']);

  it('puts the Legends pack first and prominent before a commander, the Brew pack after', async () => {
    const { do: go, room } = tableFor();
    const before = shelfOffers(room(), personas);
    expect(before.map(offer => offer.key)).toEqual(['legends', 'brew', 'guest:liliana', 'guest:nissa', 'guest:jace', 'set', 'shelf']);
    expect(before.filter(offer => offer.prominent).map(offer => offer.kind)).toEqual(['legends']);
    await go.crown(MEREN);
    const after = shelfOffers(room(), personas);
    expect(after[0].kind).toBe('brew');
    expect(after.filter(offer => offer.prominent).map(offer => offer.kind)).toEqual(['brew']);
    // Still on the shelf: a second commander is a pack away.
    expect(after.some(offer => offer.kind === 'legends')).toBe(true);
  });

  it('a guest brings one pack: it leaves the shelf once opened, and nothing else ever does', async () => {
    const { do: go, room } = tableFor();
    await go.crown(MEREN);
    const opened = await go.openPack('guest', { by: 'nissa' });
    expect(opened.ok).toBe(true);
    for (let n = 0; n < 3; n += 1) await go.openPack('brew');
    const offers = shelfOffers(room(), personas);
    expect(offers.map(offer => offer.key)).toEqual(['brew', 'guest:liliana', 'guest:jace', 'legends', 'set', 'shelf']);
    expect(offers.find(offer => offer.by === 'liliana').label).toBe("Liliana's pack");
  });

  it('tells two packs of a kind apart by a number, newest first', async () => {
    const { do: go, room } = tableFor();
    await go.crown(MEREN);
    await go.openPack('legends');
    const first = await go.openPack('brew');
    const second = await go.openPack('brew');
    expect(first.ok && second.ok).toBe(true);
    await go.revealAll(first.packId);
    const chips = packChips(room());
    expect(chips.map(chip => chip.label)).toEqual(['Brew pack 2', 'Brew pack 1', 'Legends pack']);
    expect(chips.map(chip => chip.done)).toEqual([false, true, false]);
  });

  it('finds a set by a piece of its name or by its code', () => {
    const sets = [{ code: 'mh2', name: 'Modern Horizons 2' }, { code: 'mh3', name: 'Modern Horizons 3' }, { code: 'fdn', name: 'Foundations' }];
    expect(filterSets(sets, '')).toBe(sets);
    expect(filterSets(sets, 'horizons').map(set => set.code)).toEqual(['mh2', 'mh3']);
    expect(filterSets(sets, 'FDN').map(set => set.code)).toEqual(['fdn']);
    expect(filterSets(sets, 'zzz')).toEqual([]);
  });
});

describe('what a tile may do', () => {
  it('a card that fits is Add, and Maybe beside it — each a plain call on the controller', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    const verdict = says(MARAUDER);
    expect(verdict).toMatchObject({ standing: 'fits', state: null, stateNote: '' });
    expect(keysOf(verdict)).toEqual(['add', 'maybe']);
    expect(actionOf(verdict, 'add')).toMatchObject({ label: 'Add', primary: true, does: { call: 'add', arg: MARAUDER } });
    expect(actionOf(verdict, 'maybe').does).toEqual({ call: 'bench', arg: MARAUDER });
  });

  it('a Background may stand beside a commander who takes one, and is offered to nobody else', async () => {
    const HAUNTED = fixtureCard('Haunted One');
    const WILSON = fixtureCard('Wilson, Refined Grizzly');
    // Meren chooses no Background: the card is one of the ninety-nine and nothing more.
    const plain = tableFor();
    await plain.do.crown(MEREN);
    expect(keysOf(plain.says(HAUNTED))).toEqual(['add', 'maybe']);
    // Nobody leads yet: there is no one to stand beside.
    expect(keysOf(tableFor().says(HAUNTED))).not.toContain('background');

    const { do: go, says, room } = tableFor();
    await go.crown(WILSON);
    // One in the commander's own colour could also just be one of the ninety-nine.
    const CHEF = fixtureCard('Master Chef');
    expect(keysOf(says(CHEF))).toEqual(['add', 'background', 'maybe']);
    // One outside them has no place in the ninety-nine — but a Background brings
    // its colours with it, so the tile is not a dead "outside the commander's colours".
    const verdict = says(HAUNTED, { roomy: true });
    expect(verdict).toMatchObject({ standing: 'beside', state: null, stateNote: 'a Background for this commander' });
    expect(keysOf(verdict)).toEqual(['background', 'maybe']);
    expect(actionOf(verdict, 'background')).toMatchObject({ label: 'Stand beside', primary: true, does: { call: 'background', arg: HAUNTED } });
    expect(actionOf(says(HAUNTED), 'background').label).toBe('Beside');
    // …and an outside-the-brief search does not hide it with the cards nobody can add.
    expect(splitBarred([HAUNTED, BRAINSTORM], room(), {}).shown).toEqual([HAUNTED]);
    // The button is the controller's own call, and the gate agrees with it.
    const does = actionOf(verdict, 'background').does;
    expect(await go[does.call](does.arg)).toEqual({ ok: true });
    expect(room().deck.backgroundId).toBe(HAUNTED.id);
    expect(says(HAUNTED)).toMatchObject({ standing: 'background', stateNote: 'the deck’s Background' });
  });

  it('a card the brief refuses is struck through with the reason — less the name — and offers Add anyway', async () => {
    const { do: go, says, room } = tableFor();
    await go.crown(MEREN);
    await go.setRule({ kind: 'perCard', params: { max: 1 } });
    const verdict = says(MANUFACTOR);
    expect(verdict.standing).toBe('breaks');
    expect(verdict.state).toBe('out');
    expect(verdict.stateNote).toBe('$9.43 — over the $1-a-card rule.');
    expect(verdict.why).toBe('Academy Manufactor is $9.43 — over the $1-a-card rule.');
    expect(keysOf(verdict)).toEqual(['anyway', 'maybe']);
    expect(actionOf(verdict, 'anyway')).toMatchObject({ label: 'Add anyway', does: { call: 'add', arg: MANUFACTOR, options: { override: true } } });
    // And the controller agrees with the tile, both ways.
    expect((await go.add(MANUFACTOR)).ok).toBe(false);
    expect((await go.add(MANUFACTOR, { override: true })).ok).toBe(true);
    expect(room().brief.exceptions.map(one => one.cardId)).toEqual([MANUFACTOR.id]);
  });

  it('a card Commander itself bars has a few quiet words and nothing to press', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    const outside = says(BRAINSTORM);
    expect(outside).toMatchObject({ standing: 'barred', state: null, stateNote: 'outside the commander’s colours', actions: [] });
    expect(outside.why).toContain('Brainstorm is blue');
    const banned = says(MANA_CRYPT);
    expect(banned).toMatchObject({ standing: 'barred', stateNote: 'Banned in Commander.', actions: [] });
    // "Anyway" is not the player's to say here.
    expect((await go.add(BRAINSTORM, { override: true })).ok).toBe(false);
  });

  it('before a crown a legend leads — and may still simply be added where the gate would let it', async () => {
    const { do: go, says } = tableFor();
    const plain = says(GORECLAW);
    expect(plain.standing).toBe('leader');
    expect(keysOf(plain)).toEqual(['crown', 'add', 'maybe']);
    expect(actionOf(plain, 'crown')).toMatchObject({ label: 'Lead', primary: true, does: { call: 'crown', arg: GORECLAW } });
    expect(actionOf(plain, 'add').primary).toBeUndefined();
    expect(says(GORECLAW, { roomy: true }).actions[0].label).toBe('Lead with this');
    // A commander is excused the rarity rule; the ninety-nine is not.
    await go.setRule({ kind: 'rarity', params: { max: 'uncommon' } });
    expect(keysOf(says(HAPATRA))).toEqual(['crown', 'maybe']);
    expect(keysOf(says(GORECLAW))).toEqual(['crown', 'add', 'maybe']);
    // Once somebody leads, a legend is a card like any other.
    await go.crown(MEREN);
    expect(keysOf(says(GORECLAW))).toEqual(['add', 'maybe']);
    // A card that cannot lead never offers to.
    expect(keysOf(says(SOL_RING))).toEqual(['add', 'maybe']);
  });

  it('a card in the deck says so, and its Remove takes out the copy that is seated — whichever printing was asked about', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    await go.add(SOL_RING);
    const seated = says(SOL_RING);
    expect(seated).toMatchObject({ standing: 'in', state: 'in', stateNote: 'in the deck' });
    expect(keysOf(seated)).toEqual(['remove']);
    const reprint = { ...SOL_RING, id: 'another-printing-of-sol-ring' };
    expect(says(reprint).actions[0].does).toEqual({ call: 'remove', arg: SOL_RING.id });
    const leader = says(MEREN);
    expect(leader).toMatchObject({ standing: 'commander', state: 'in', stateNote: 'leading the deck' });
    expect(leader.actions.map(action => action.label)).toEqual(['Step down']);
  });

  it('a card that lifts the one-copy rule for itself may go in again', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    await go.add(RAT_COLONY);
    const verdict = says(RAT_COLONY);
    expect(keysOf(verdict)).toEqual(['add', 'remove']);
    expect(actionOf(verdict, 'add')).toMatchObject({ label: 'One more', does: { call: 'add', arg: RAT_COLONY.id } });
    await go.add(RAT_COLONY.id);
    expect(says(RAT_COLONY).stateNote).toBe('in the deck ×2');
  });

  it('a full deck is said once, quietly, and keeps Maybe — it is not a fault of the card', async () => {
    const { do: go, table, says } = tableFor();
    await go.crown(MEREN);
    table.store.dispatch(act.deckBasics({ basics: { B: 99 }, cards: [SWAMP] }));
    const verdict = says(MARAUDER);
    expect(verdict).toMatchObject({ standing: 'full', state: null, stateNote: 'the deck is full' });
    expect(keysOf(verdict)).toEqual(['maybe']);
  });

  it('a card a guest is holding up is taken as THEIR offer, with their reason, and passed rather than benched', async () => {
    const { do: go, table, says } = tableFor();
    await go.crown(MEREN);
    table.store.dispatch(act.offersPost({
      offers: [{ id: 'pick-1', by: 'liliana', kind: 'add', cardId: MARAUDER.id, why: 'Everything dies. This helps.', role: 'theme' }],
      cards: [MARAUDER]
    }));
    const verdict = says(MARAUDER);
    expect(verdict).toMatchObject({ standing: 'fits', state: 'held', stateNote: 'Everything dies. This helps.' });
    expect(verdict.offer.by).toBe('liliana');
    expect(keysOf(verdict)).toEqual(['add', 'pass']);
    expect(actionOf(verdict, 'add').does).toEqual({ call: 'take', arg: 'pick-1' });
    expect(actionOf(verdict, 'pass').does).toEqual({ call: 'pass', arg: 'pick-1' });
    // Taken through the offer, the deck remembers whose idea it was.
    await go.take('pick-1');
    expect(table.store.getRoom().deck.entries.find(entry => entry.cardId === MARAUDER.id).by).toBe('liliana');
  });

  it('a legend a guest holds up to lead INSTEAD can be crowned from its tile, through their offer', async () => {
    const { do: go, table, says } = tableFor();
    await go.crown(MEREN);
    expect(keysOf(says(GORECLAW))).toEqual(['add', 'maybe']);
    table.store.dispatch(act.offersPost({
      offers: [{ id: 'nomination-1', by: 'nissa', kind: 'crown', cardId: GORECLAW.id, why: 'Bigger things, sooner.' }],
      cards: [GORECLAW]
    }));
    const verdict = says(GORECLAW);
    expect(verdict).toMatchObject({ standing: 'leader', state: 'held', stateNote: 'Bigger things, sooner.' });
    expect(keysOf(verdict)).toEqual(['crown', 'add', 'pass']);
    expect(actionOf(verdict, 'crown')).toMatchObject({ label: 'Lead instead', does: { call: 'take', arg: 'nomination-1' } });
    // The other button is the player's own hand, not the guest's offer: it is an offer to lead, not to join.
    expect(actionOf(verdict, 'add').does).toEqual({ call: 'add', arg: GORECLAW });
    await go.take('nomination-1');
    expect(table.store.getRoom().deck.commanderId).toBe(GORECLAW.id);
  });

  it('a card on the Maybe board says so and does not offer Maybe twice', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    await go.bench(MARAUDER);
    const verdict = says(MARAUDER);
    expect(verdict.stateNote).toBe('on the Maybe board');
    expect(keysOf(verdict)).toEqual(['add']);
  });

  it('gives one answer wherever the tile is drawn', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    await go.setRule({ kind: 'perCard', params: { max: 1 } });
    const plain = (verdict) => ({ ...verdict, actions: verdict.actions.map(({ key, label, does, primary }) => ({ key, label, does, primary })) });
    for (const card of [MARAUDER, MANUFACTOR, BRAINSTORM, MEREN, GORECLAW]) {
      const answers = ['pack', 'spread', 'pool', 'search'].map(where => plain(says(card, { where })));
      answers.forEach(answer => expect(answer).toEqual(answers[0]));
    }
  });

  it('a click runs the call the button stands for, and without a runner the buttons are inert', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    const run = vi.fn();
    const verdict = says(MARAUDER, { run });
    actionOf(verdict, 'add').onClick();
    expect(run).toHaveBeenCalledWith(MARAUDER, { call: 'add', arg: MARAUDER });
    expect(actionOf(says(MARAUDER), 'add').onClick).toBeUndefined();
  });

  it('the room\'s own refusal of a click wins over the pre-check; a failure that was not a refusal keeps the buttons', async () => {
    const { do: go, says } = tableFor();
    await go.crown(MEREN);
    const refused = says(MARAUDER, { note: { code: 'perCard', reason: 'Accursed Marauder is $0.36 — over the 25¢-a-card rule.', overridable: true } });
    expect(refused).toMatchObject({ standing: 'breaks', state: 'out', stateNote: '$0.36 — over the 25¢-a-card rule.' });
    expect(keysOf(refused)).toEqual(['anyway', 'maybe']);
    const failed = says(MARAUDER, { note: { reason: 'Something at the table went wrong. Nothing was changed.', soft: true } });
    expect(failed).toMatchObject({ standing: 'fits', state: null, stateNote: 'Something at the table went wrong. Nothing was changed.' });
    expect(keysOf(failed)).toEqual(['add', 'maybe']);
  });

  it('drops a leading card name from a reason and leaves any other sentence alone', () => {
    expect(tileNote(MANUFACTOR, 'Academy Manufactor is $9.43 — over the $1-a-card rule.')).toBe('$9.43 — over the $1-a-card rule.');
    expect(tileNote(MANUFACTOR, 'The deck is already at 100 cards.')).toBe('The deck is already at 100 cards.');
    expect(tileNote(null, undefined)).toBe('');
  });

  it('reads the room once for a whole grid', async () => {
    const { do: go, room } = tableFor();
    await go.crown(MEREN);
    await go.add(SOL_RING);
    await go.bench(MARAUDER);
    const index = tableIndex(room());
    expect(index.leaderless).toBe(false);
    expect([...index.seats.values()].map(seat => seat.slot).sort()).toEqual(['commander', 'main']);
    expect(index.maybe.has(MARAUDER.oracleId)).toBe(true);
    expect(tableIndex(roomFor()).leaderless).toBe(true);
  });
});

describe('which opened cards the pool shows', () => {
  it('filters by what fits, what is not in the deck, a job and a type', async () => {
    const { do: go, room, table } = tableFor();
    await go.crown(MEREN);
    await go.add(SOL_RING);
    const opened = [SOL_RING, MARAUDER, MANUFACTOR, BRAINSTORM, SWAMP];
    const show = (filters) => poolCards(room(), opened, { ...POOL_FILTERS, ...filters }, { supportOf: table.supportOf }).cards.map(card => card.name);
    expect(show({}).length).toBe(5);
    expect(show({ loose: true })).not.toContain('Sol Ring');
    expect(show({ fits: true })).not.toContain('Brainstorm');
    expect(show({ fits: true })).toContain('Sol Ring');
    expect(show({ role: 'land' })).toEqual(['Swamp']);
    expect(show({ type: 'Creature' }).sort()).toEqual(['Academy Manufactor', 'Accursed Marauder']);
    await go.setRule({ kind: 'perCard', params: { max: 1 } });
    expect(show({ fits: true })).not.toContain('Academy Manufactor');
  });

  it('offers the sorts and chips the views draw', () => {
    expect(POOL_SORTS.map(sort => sort.key)).toEqual(['opened', 'rank', 'price', 'mv', 'name']);
    expect(ROLE_CHIPS.map(role => role.label)).toEqual(['Ramp', 'Card draw', 'Removal', 'Board wipes', 'Lands', 'Ways to win']);
    expect(TYPE_CHIPS).toContain('Creature');
  });
});

describe('what the Any-card box asks for', () => {
  it('starts inside the brief, with nothing typed', () => {
    expect(SEARCH_FORM).toEqual({ text: '', role: '', type: '', commander: false, within: true });
    expect(searchFrom(SEARCH_FORM)).toMatchObject({ ask: {}, free: false });
  });

  it('turns the form into the controller\'s ask, and the same question into the same key', () => {
    const quest = searchFrom({ text: '  zombie   lord ', role: 'removal', type: 'Creature', commander: true, within: false });
    expect(quest.ask).toEqual({ text: 'zombie lord', role: 'removal', type: 'creature', commander: true });
    expect(quest.free).toBe(true);
    expect(searchFrom({ ...SEARCH_FORM, text: 'zombie' }).key).toBe(searchFrom({ ...SEARCH_FORM, text: ' zombie ' }).key);
    expect(searchFrom({ ...SEARCH_FORM, text: 'zombie' }).key).not.toBe(searchFrom({ ...SEARCH_FORM, text: 'zombie', within: false }).key);
  });

  it('a search inside the brief goes stale when the commander or a rule changes; one outside it does not', async () => {
    const { do: go, room } = tableFor();
    const bare = briefKey(room(), false);
    await go.crown(MEREN);
    const crowned = briefKey(room(), false);
    expect(crowned).not.toBe(bare);
    await go.setRule({ kind: 'perCard', params: { max: 1 } });
    expect(briefKey(room(), false)).not.toBe(crowned);
    expect(briefKey(room(), true)).toBe('');
  });

  it('the controller answers the form\'s question from the whole pool, inside the brief or out', async () => {
    const { do: go } = tableFor();
    await go.setRule({ kind: 'perCard', params: { max: 1 } });
    const within = searchFrom({ ...SEARCH_FORM, text: 'zombie' });
    const inside = await go.search(within.ask, { free: within.free });
    const outside = await go.search(within.ask, { free: true });
    expect(inside.ok && outside.ok).toBe(true);
    expect(outside.total).toBeGreaterThan(inside.total);
    expect(inside.cards.every(card => [card.usd, card.usdFoil, card.usdEtched].some(usd => usd !== null && usd <= 1))).toBe(true);
  });

  it('sets aside what Commander bars, so a page outside the brief is not a page of cards nobody may add', async () => {
    const { do: go, room, table } = tableFor();
    await go.crown(MEREN);
    const { shown, barred } = splitBarred([MARAUDER, BRAINSTORM, MANA_CRYPT, MANUFACTOR], room(), { supportOf: table.supportOf });
    expect(shown.map(card => card.name)).toEqual(['Accursed Marauder', 'Academy Manufactor']);
    expect(barred.map(card => card.name)).toEqual(['Brainstorm', 'Mana Crypt']);
  });

  it('cuts a long grid into runs', () => {
    expect(inRuns([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(inRuns([], 24)).toEqual([]);
    expect(inRuns(null)).toEqual([]);
  });
});

describe('the reducer and the tile agree on a pack', () => {
  it('a pack opened twice over is still one pool of distinct cards', () => {
    const cards = [MARAUDER, SOL_RING];
    const pack = (id) => ({ id, kind: 'shelf', label: 'Shelf pack', by: null, setCode: null, seed: 1, slots: cards.map(card => ({ cardId: card.id, slot: 'common' })), revealed: 0 });
    let room = roomReducer(roomFor(), act.packOpen({ pack: pack('a'), cards }));
    room = roomReducer(room, act.packOpen({ pack: pack('b'), cards }));
    room = roomReducer(room, act.packReveal({ packId: 'a', count: 2 }));
    room = roomReducer(room, act.packReveal({ packId: 'b', count: 1 }));
    expect(turnedCards(room).map(card => card.name)).toEqual(['Accursed Marauder', 'Sol Ring']);
  });
});
