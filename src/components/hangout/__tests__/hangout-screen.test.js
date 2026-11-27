// 0.96.0 — the whole Brew Night room on one screen: the header and the
// brief's bar, the couch, the table, the deck bench and the finish dialog,
// drawn TOGETHER from one real table at three points of one night.
//
// Each column has tests of its own, and each of those stands the other
// columns in. This is the one place nothing is stood in: the room the screen
// really composes (`HangoutRoom`, HangoutScreen.jsx) is drawn to markup from
// a table played through the real controller on the test world — no network,
// no model, no storage — when the guests have just sat down, in the middle
// of the night (a brief shaken on, a commander crowned, a pack half turned,
// cards held up on the couch), and with the deck a legal hundred.
//
// What is pinned at each point:
//   - every hook a browser drive finds the room by (`data-cm-brew-*`) that
//     can be reached in that state — and, for a few, that it is NOT there
//     when it should not be (a sealed pack names none of its cards);
//   - the app's disclaimer, word for word as the home screen prints it;
//   - one polite live region, however many columns have something to say;
//   - no card picture carrying a style of any kind.
//
// And the seams — the places where one column's work reaches another's:
//   - the couch and the table give ONE answer about a card a guest is holding
//     up, whatever has happened to the deck since it was offered;
//   - while the night's first brief is being dealt, neither the couch nor
//     the header says "nothing here yet";
//   - the screen says where cards went when a rule or a new commander swept
//     them out of the deck;
//   - under a brief that rules out the most-played cards, the player's own
//     search inside it starts past them, not on a page of refusals;
//   - the room's shared pop-in class means one thing in every stylesheet, the
//     hairline between the table and the bench is drawn once, and High
//     Contrast keeps a switched-on chip readable everywhere.
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import FinishDialog from '../FinishDialog';
import { HangoutRoom } from '../HangoutScreen';
import { HoverPreviewContext } from '../../hoverPreview';
import { createBrewTable } from '../brewTable';
import { actionsFor, pastRankFloor, rankFloorOf, startPageOf } from '../cardActions';
import { refusalOf } from '../couchModel';
import { nameOffersOf, verdictsOf } from '../deckBenchModel';
import { scriptedView, sweptLine } from '../lobbyModel';
import { useHangoutRoom } from '../useHangoutRoom';
import { catalogueCard } from '../../../services/cardCatalogue';
import { deckCount, deckLegality } from '../../../services/deckRules';
import { admitCard, commanderOf } from '../../../services/hangoutConstraints';
import { openOffers } from '../../../services/hangoutRoom';
import { fixtureCard, fixtureCards } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const GUESTS = ['liliana', 'nissa', 'jace'];
// The brief of the night: a hundred dollars for the whole deck, built round
// the graveyard; the twist is left to the deal.
const BRIEF = Object.freeze({ boundary: 'hundred', theme: 'graveyard' });
const PRACTICE = Object.freeze({ provider: 'practice', apiKey: '' });
const LONG = 60000;

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const HOME = read('../../HomeScreen.jsx');
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const count = (text, needle) => text.split(needle).length - 1;
// Every opening tag that carries an attribute, as text; and the values it is given.
const tagsWith = (html, attr) => html.match(new RegExp(`<[a-z0-9]+[^>]*\\s${attr}(?:=|\\s|>)[^>]*>`, 'g')) || [];
const valuesOf = (html, attr) => tagsWith(html, attr).map(tag => new RegExp(`\\s${attr}="([^"]*)"`).exec(tag)?.[1] ?? '');
const tagOf = (html, attr, value) => tagsWith(html, attr).find(tag => tag.includes(`${attr}="${value}"`)) || '';

// The pool with pictures: the shared fixture carries none, and "no card
// picture is ever styled" says nothing about a screen that draws no pictures.
const pictured = () => fixtureCards().map(card => ({
  ...card,
  images: { thumb: `https://cards.example/thumb/${card.id}.jpg`, grid: `https://cards.example/grid/${card.id}.jpg`, display: `https://cards.example/display/${card.id}.jpg` }
}));

// A table on the test world, with a clock nobody turns: nothing is saved by a timer.
const tableFor = () => {
  const world = worldOf({ cards: pictured(), profile: { name: 'Brewer' } });
  const table = createBrewTable({ room: roomFor(GUESTS), deps: world.deps, timers: { set: () => 0, clear: () => {} } });
  return { table, world, do: table.controller, room: () => table.store.getRoom() };
};

// The composed room, as the screen mounts it.
const drawRoom = (table, { dealing = false } = {}) => renderToStaticMarkup(createElement(HoverPreviewContext, { value: () => {} },
  createElement(HangoutRoom, {
    table, dealing, aiConfig: PRACTICE, hovered: null, setHovered: () => {}, onLeave: () => {}, onOpenSetup: () => {}, onOpenPreferences: () => {}
  })));

// The finish dialog, open, on the same table (it opens from a click, so the room's first frame never holds it open).
function Finish({ table }) {
  return createElement('div', { className: 'cm-brew' }, createElement(FinishDialog, { brew: useHangoutRoom(table), open: true, onClose: () => {}, onPlayed: () => {} }));
}
const drawFinish = (table) => renderToStaticMarkup(createElement(HoverPreviewContext, { value: () => {} }, createElement(Finish, { table })));

// What must hold of the composed room whatever state the night is in.
const everyRoom = (html, { guests = GUESTS } = {}) => {
  // The frame, and the three columns in it.
  expect(count(html, 'data-cm-brew=""')).toBe(1);
  expect(valuesOf(html, 'data-cm-brew-view')[0]).toMatch(/^(packs|build)$/);
  expect(count(html, 'data-cm-brew-exit')).toBe(1);
  expect(count(html, 'data-cm-brew-couch')).toBe(1);
  expect(count(html, 'data-cm-brew-bench=""')).toBe(1);
  expect(tagsWith(html, 'data-cm-brew-bench')[0]).toMatch(/data-cm-brew-count="\d+"/);
  expect(count(html, 'data-cm-brew-commander=')).toBe(1);
  // Everybody is on the couch, each with a mood in a word.
  expect(valuesOf(html, 'data-cm-brew-seat')).toEqual(guests);
  for (const tag of tagsWith(html, 'data-cm-brew-seat')) expect(tag).toMatch(/data-cm-brew-mood="(keen|wary|amused|sour|idle)"/);
  // The player can always talk, and always read the whole night back.
  expect(count(html, 'data-cm-brew-say')).toBe(1);
  expect(count(html, 'data-cm-brew-send')).toBe(1);
  expect(valuesOf(html, 'data-cm-brew-quick')).toEqual(['missing', 'weirder', 'cheaper', 'surprise']);
  expect(count(html, 'data-cm-brew-log=""')).toBe(1);
  // One polite live region for the whole room.
  expect(count(html, 'aria-live="polite"')).toBe(1);
  // The app's own footer, word for word, and what a pack and a price are.
  const said = oneLine(/(ChuckleMagic is an unofficial[\s\S]*?Card data and images from Scryfall\.)/.exec(HOME)[1]);
  expect(said.length).toBeGreaterThan(200);
  const text = oneLine(html.replace(/&#x27;/g, '\''));
  expect(text).toContain(said);
  expect(text).toContain('Packs are simulated: a random pool. Prices are approximate, from Scryfall\'s daily data.');
  // No card picture is styled, anywhere in the room.
  for (const tag of html.match(/<img[^>]*class="cm-brew-(?:face__img|zoom)[^>]*>/g) || []) expect(tag).not.toContain('style=');
  // One hover zoom at most, and the finish dialog shut.
  expect(count(html, '<dialog')).toBe(1);
  expect(count(html, 'data-cm-brew-save')).toBe(0);
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night screen test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night screen test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the whole room, at three points of one night', () => {
  // One night, played once; each point is kept as the markup it drew.
  const night = {};

  beforeAll(async () => {
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night screen test.'); }));
    vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night screen test touched localStorage.'); } }));
    const seat = tableFor();
    const { table } = seat;
    const controller = seat.do;

    // 1. Everybody sits down.
    await controller.sit();
    night.sat = { html: drawRoom(table), room: seat.room() };
    night.dealing = { html: drawRoom(table, { dealing: true }) };

    // A brief on the table, not yet shaken on.
    await controller.dealBrief({ locked: BRIEF });
    night.briefed = { html: drawRoom(table), pending: table.signals.get().pendingBrief };
    await controller.acceptBrief();

    // 2. Mid-night: a Legends pack turned, its nomination crowned, the cards
    // the table then deals left held up; a Brew pack sealed, then five turned.
    const legends = await controller.openPack('legends');
    await controller.revealAll(legends.packId);
    const nomination = openOffers(seat.room()).find(offer => offer.kind === 'crown');
    await controller.take(nomination.id);
    const brew = await controller.openPack('brew');
    night.sealed = { html: drawRoom(table), room: seat.room(), packId: brew.packId };
    await controller.reveal(brew.packId, 5);
    await controller.idle();
    night.mid = { html: drawRoom(table), room: seat.room(), packId: brew.packId };
    // A guest answering: the seat says so while the turn is in flight.
    table.signals.set({ turn: { guestId: 'nissa', phase: 'dealing', role: 'lead' } });
    night.thinking = { html: drawRoom(table) };
    table.signals.set({ turn: null });
    await controller.show('build');
    night.build = { html: drawRoom(table), room: seat.room() };

    // 3. A full deck: the rest turned, everything held up taken, the room
    // left to finish it and hand out the lands.
    await controller.revealAll(brew.packId);
    for (const offer of openOffers(seat.room()).filter(one => one.kind === 'add')) await controller.take(offer.id);
    night.filled = await controller.finishForMe();
    night.basics = await controller.fillBasics();
    await controller.idle();
    night.full = { html: drawRoom(table), room: seat.room() };
    const beat = seat.room().beat;
    await controller.finish();
    night.finish = { html: drawFinish(table), room: seat.room(), beat };
    night.table = table;
    night.world = seat.world;
    vi.unstubAllGlobals();
  }, LONG);

  it('just sat down: three guests who have said hello, an empty table with three doors, a deck that is a spine', () => {
    const { html, room } = night.sat;
    everyRoom(html);
    expect(valuesOf(html, 'data-cm-brew-view')).toEqual(['packs']);
    // Each guest's greeting is at their face.
    expect(valuesOf(html, 'data-cm-brew-line')).toEqual(GUESTS);
    expect(room.transcript.map(line => line.kind)).toEqual(['greeting', 'greeting', 'greeting']);
    // The table: four ways in, none of them the main one, and three doors while nobody leads.
    expect(valuesOf(html, 'data-cm-brew-tab')).toEqual(['packs', 'spread', 'pool', 'search']);
    expect(valuesOf(html, 'data-cm-brew-door')).toEqual(['legends', 'ask', 'find']);
    // Every pack on the shelf can be opened from here, each guest's own among them.
    expect([...new Set(valuesOf(html, 'data-cm-brew-pack-open'))].sort()).toEqual(['brew', 'guest', 'legends', 'set', 'shelf']);
    expect(count(html, 'data-cm-brew-pack-open="guest"')).toBe(GUESTS.length);
    // The deck: nothing in it, nobody leading it, drawn as a spine with one way to open it.
    expect(tagsWith(html, 'data-cm-brew-bench')[0]).toContain('data-cm-brew-count="0"');
    expect(tagsWith(html, 'data-cm-brew-bench')[0]).toContain('data-shape="spine"');
    expect(valuesOf(html, 'data-cm-brew-commander')).toEqual(['']);
    expect(count(html, 'data-cm-brew-bench-open')).toBe(1);
    // No brief yet, so no rule in the bar — and the bar says so and offers one.
    expect(count(html, 'data-cm-brew-rule="')).toBe(0);
    expect(html).toContain('No rules yet');
    expect(count(html, 'data-cm-brew-rule-add')).toBe(1);
    // Nothing is held up, nothing has been opened, nobody is thinking.
    for (const absent of ['data-cm-brew-offer=', 'data-cm-brew-pack=', 'data-cm-brew-tear', 'data-cm-brew-flip-next', 'data-cm-brew-thinking', 'data-cm-brew-card=']) {
      expect(html, absent).not.toContain(absent);
    }
    // With nobody holding anything the couch says what is worth asking next.
    expect(count(html, 'data-cm-brew-nudge="lead"')).toBe(1);
  });

  it('while the first brief is being dealt, the brief has the table and nobody says "nothing here yet"', () => {
    const { html } = night.dealing;
    everyRoom(html);
    // The three cards lie face down in the table's place.
    expect(valuesOf(html, 'data-cm-brew-brief-part')).toEqual(['boundary', 'theme', 'twist']);
    expect(tagsWith(html, 'data-cm-brew-brief-part').every(tag => tag.includes('data-face="down"'))).toBe(true);
    expect(tagsWith(html, 'data-cm-brew-brief-accept')[0]).toContain('disabled');
    expect(html).not.toContain('data-cm-brew-stage');
    // The couch does not suggest asking who should lead, and the bar does not say there are no rules.
    expect(html).not.toContain('data-cm-brew-nudge');
    expect(html).not.toContain('No rules yet');
    expect(html).toContain('A brief is being dealt');
  });

  it('a brief dealt and not yet shaken on: three cards face up, each with its own way back, and a handshake', () => {
    const { html, pending } = night.briefed;
    everyRoom(html);
    expect(pending.title).toBeTruthy();
    expect(html).toContain(pending.title);
    expect(tagsWith(html, 'data-cm-brew-brief-part').every(tag => tag.includes('data-face="up"'))).toBe(true);
    expect(valuesOf(html, 'data-cm-brew-brief-redeal')).toEqual(['boundary', 'theme', 'twist', 'all']);
    expect(tagsWith(html, 'data-cm-brew-brief-accept')).toHaveLength(1);
    expect(tagsWith(html, 'data-cm-brew-brief-accept')[0]).not.toContain('disabled');
    expect(html).not.toContain('data-cm-brew-stage');
    expect(html).not.toContain('data-cm-brew-nudge');
    expect(html).toContain('A brief is on the table');
  });

  it('a pack just dealt is sealed: one way to tear it, and none of its cards named in the page', () => {
    const { html, room, packId } = night.sealed;
    everyRoom(html);
    const pack = room.packs.find(one => one.id === packId);
    expect(pack.revealed).toBe(0);
    expect(tagOf(html, 'data-cm-brew-pack', packId)).toContain('data-cm-brew-pack-state="sealed"');
    expect(count(html, 'data-cm-brew-tear')).toBe(1);
    expect(html).not.toContain('data-cm-brew-flip-next');
    // The stage itself draws no tile at all while the pouch is shut…
    const stage = html.slice(html.indexOf('data-cm-brew-stage'), html.indexOf('data-cm-brew-bench'));
    expect(count(stage, 'data-cm-brew-card=')).toBe(0);
    // …and "Opened" counts only what has been turned over: the Legends pack's five.
    expect(tagOf(html, 'data-cm-brew-tab', 'pool')).toBeTruthy();
    const opened = /data-cm-brew-tab="pool"[^>]*>.*?<span class="cm-brew-stage__count">(\d+)<\/span>/s.exec(html)?.[1];
    expect(Number(opened)).toBe(room.packs[0].slots.length);
  });

  it('mid-night: the brief in the header, a commander on the spine, a pack half turned, cards held up with two answers each', () => {
    const { html, room, packId } = night.mid;
    everyRoom(html);
    expect(valuesOf(html, 'data-cm-brew-view')).toEqual(['packs']);
    // The brief shaken on is the header's chips, one a rule.
    const rules = room.brief.constraints.map(rule => rule.kind);
    expect(rules.length).toBeGreaterThan(1);
    expect(valuesOf(html, 'data-cm-brew-rule').sort()).toEqual([...rules].sort());
    expect(html).toContain(room.brief.title);
    // Somebody leads, and the three doors are gone.
    const leader = commanderOf(room);
    expect(leader).toBeTruthy();
    expect(valuesOf(html, 'data-cm-brew-commander')).toEqual([leader.name]);
    expect(html).not.toContain('data-cm-brew-door');
    expect(tagsWith(html, 'data-cm-brew-bench')[0]).toContain(`data-cm-brew-count="${deckCount(room)}"`);
    // The pack on the table: five of its cards face up as tiles, the next back a button, and a way to turn the rest.
    const pack = room.packs.find(one => one.id === packId);
    expect(pack.revealed).toBe(5);
    expect(tagOf(html, 'data-cm-brew-pack', packId)).toContain('data-cm-brew-pack-state="fanned"');
    expect(count(html, 'data-cm-brew-slot=')).toBe(pack.slots.length);
    expect(count(html, 'data-face="up"')).toBe(5);
    expect(count(html, 'data-cm-brew-flip-next')).toBe(1);
    expect(count(html, 'data-cm-brew-flip-all')).toBe(1);
    expect(html).not.toContain('data-cm-brew-tear');
    const stage = html.slice(html.indexOf('data-cm-brew-stage'), html.indexOf('data-cm-brew-bench'));
    expect(valuesOf(stage, 'data-cm-brew-card').sort()).toEqual(pack.slots.slice(0, 5).map(slot => room.cards[slot.cardId].name).sort());
    // A card still face down is nowhere on the table.
    for (const slot of pack.slots.slice(5)) expect(stage).not.toContain(`data-cm-brew-card="${room.cards[slot.cardId].name}"`);
    // Every tile's buttons come from the one set the room allows.
    const acts = valuesOf(stage, 'data-cm-brew-act');
    expect(acts.length).toBeGreaterThan(0);
    for (const act of acts) expect(['add', 'maybe', 'pass', 'crown', 'remove', 'anyway']).toContain(act);
    // The night keeps its tally, and the honest line is under the pack.
    expect(count(html, 'data-cm-brew-night')).toBe(1);
    expect(html).toContain('Simulated pack — a random pool, at odds of the app’s own.');
    // On the couch: every open offer, each with a Take and a Pass.
    const open = openOffers(room);
    expect(open.length).toBeGreaterThan(0);
    const couch = html.slice(html.indexOf('data-cm-brew-couch'), html.indexOf('data-cm-brew-stage'));
    expect(valuesOf(couch, 'data-cm-brew-offer').sort()).toEqual(open.map(offer => offer.id).sort());
    for (const tag of tagsWith(couch, 'data-cm-brew-offer')) expect(tag).toContain('data-cm-brew-offer-status="open"');
    expect(count(couch, 'data-cm-brew-take=')).toBe(open.length);
    expect(count(couch, 'data-cm-brew-pass=')).toBe(open.length);
    expect(couch).not.toContain('data-cm-brew-nudge');
    // Card pictures are drawn — and (everyRoom) none of them is styled.
    expect(count(html, 'class="cm-brew-face__img"')).toBeGreaterThan(5);
  });

  it('a guest answering says so at their seat, in place of their last line', () => {
    const { html } = night.thinking;
    everyRoom(html);
    expect(valuesOf(html, 'data-cm-brew-thinking')).toEqual(['nissa']);
    expect(valuesOf(html, 'data-cm-brew-line')).toEqual(['liliana', 'jace']);
    expect(html).toContain('dealing cards…');
  });

  it('the build view opens the bench: the skeleton to ask from, four lights, the four actions', () => {
    const { html, room } = night.build;
    everyRoom(html);
    expect(valuesOf(html, 'data-cm-brew-view')).toEqual(['build']);
    expect(tagsWith(html, 'data-cm-brew-bench')[0]).toContain('data-shape="bench"');
    expect(valuesOf(html, 'data-cm-brew-commander')).toEqual([commanderOf(room).name]);
    // A row to ask for every part of the skeleton — the theme's among them.
    expect(valuesOf(html, 'data-cm-brew-skeleton')).toEqual(expect.arrayContaining(['land', 'ramp', 'draw', 'removal', 'wipe', 'win', 'theme']));
    // The lights, each in a word; a deck of a few cards is not a hundred, and says so.
    expect(valuesOf(html, 'data-cm-brew-light')).toEqual(['size', 'singleton', 'identity', 'legality']);
    for (const tag of tagsWith(html, 'data-cm-brew-light')) expect(tag).toMatch(/data-state="(ok|bad|unverified)"/);
    expect(tagOf(html, 'data-cm-brew-light', 'size')).toContain('data-state="bad"');
    for (const hook of ['data-cm-brew-fill-basics', 'data-cm-brew-finish-for-me', 'data-cm-brew-undo', 'data-cm-brew-finish']) expect(tagsWith(html, hook), hook).toHaveLength(1);
    expect(tagsWith(html, 'data-cm-brew-finish')[0]).not.toContain('cm-brew-btn--primary');
    expect(html).not.toContain('data-cm-brew-bench-open');
  });

  it('a full deck: a hundred cards, four lights at ok, Finish leading — and the room saying what it did', () => {
    const { html, room } = night.full;
    everyRoom(html);
    expect(night.filled.ok).toBe(true);
    expect(night.basics.ok).toBe(true);
    expect(deckCount(room)).toBe(100);
    expect(deckLegality(room).legal).toBe(true);
    expect(tagsWith(html, 'data-cm-brew-bench')[0]).toContain('data-cm-brew-count="100"');
    for (const tag of tagsWith(html, 'data-cm-brew-light')) expect(tag).toContain('data-state="ok"');
    expect(tagsWith(html, 'data-cm-brew-finish')[0]).toContain('cm-brew-btn--primary');
    // The list under the commander is the ninety-nine.
    const listed = (html.match(/class="cm-brew-bench__qty"[^>]*>(\d+)</g) || []).reduce((n, tag) => n + Number(/>(\d+)<$/.exec(tag)[1]), 0);
    expect(listed).toBe(99);
    // "Finished for you…" is the app's own voice: a notice on the couch, not a bubble.
    expect(count(html, 'data-cm-brew-notice=')).toBeGreaterThan(0);
    expect(html).toContain('Finished for you');
    // Every rule of the brief is still a chip, and the header is where they are.
    expect(valuesOf(html, 'data-cm-brew-rule').length).toBe(room.brief.constraints.length);
  });

  it('the finish dialog on that deck: a verdict’s place for each guest, a name from each, Save and Play both open', () => {
    const { html, room, beat } = night.finish;
    expect(valuesOf(html, 'data-cm-brew-verdict')).toEqual(GUESTS);
    // Each of them said something of the deck once the finish was asked for (a
    // verdict is "said since the dialog opened", so this first frame, drawn
    // after the fact, shows the three places and not yet the lines).
    expect(Object.keys(verdictsOf(room, beat)).sort()).toEqual([...GUESTS].sort());
    const names = nameOffersOf(room);
    expect(names.length).toBeGreaterThan(0);
    expect(valuesOf(html, 'data-cm-brew-name')).toEqual(names.map(offer => offer.id));
    expect(tagsWith(html, 'data-cm-brew-save')).toHaveLength(1);
    expect(tagsWith(html, 'data-cm-brew-save')[0]).not.toContain('disabled');
    expect(tagsWith(html, 'data-cm-brew-play')).toHaveLength(1);
    expect(tagsWith(html, 'data-cm-brew-play')[0]).not.toContain('disabled');
    expect(html).toContain('A legal Commander deck.');
    // The dialog's lights are its own: a drive looking for the bench's four never finds eight.
    expect(html).not.toContain('data-cm-brew-light');
  });

  it('asked for names a second time, the dialog still offers one a guest — the newest', async () => {
    const { table } = night;
    const before = nameOffersOf(table.store.getRoom());
    await table.controller.finish();
    const room = table.store.getRoom();
    const open = room.offers.filter(offer => offer.status === 'open' && offer.kind === 'name');
    expect(open.length).toBeGreaterThan(before.length);
    const names = nameOffersOf(room);
    expect(names.length).toBeLessThanOrEqual(GUESTS.length);
    expect(new Set(names.map(offer => offer.by)).size).toBe(names.length);
    for (const name of names) expect(open.filter(offer => offer.by === name.by).pop().id).toBe(name.id);
    expect(count(drawFinish(table), 'data-cm-brew-name=')).toBe(names.length);
  });
});

describe('where one column’s work reaches another’s', () => {
  // The table's answer and the couch's, about one held-up card, as one word each.
  const TABLE_SAYS = { fits: 'take', leader: 'take', full: 'take', breaks: 'anyway', barred: 'no', in: 'no', commander: 'no', background: 'no' };
  const couchSays = (refusal) => (refusal === null ? 'take' : refusal.anyway === 'override' ? 'anyway' : 'no');

  // A night as far as a commander and a hand of cards held up for the deck.
  const heldUp = async () => {
    const seat = tableFor();
    await seat.do.sit();
    const legends = await seat.do.openPack('legends');
    await seat.do.revealAll(legends.packId);
    await seat.do.take(openOffers(seat.room()).find(offer => offer.kind === 'crown').id);
    await seat.do.ask('ramp');
    await seat.do.idle();
    return seat;
  };
  const answers = (seat) => openOffers(seat.room())
    .filter(offer => (offer.kind === 'add' || offer.kind === 'crown') && seat.room().cards[offer.cardId])
    .map(offer => {
      const card = seat.room().cards[offer.cardId];
      const supportOf = seat.world.deps.supportOf;
      return {
        offer,
        card,
        couch: couchSays(refusalOf(offer, { room: seat.room(), supportOf })),
        table: TABLE_SAYS[actionsFor(card, seat.room(), { supportOf }).standing]
      };
    });

  it('the couch and the table agree about every card a guest is holding up', async () => {
    const seat = await heldUp();
    const held = answers(seat);
    expect(held.length).toBeGreaterThan(1);
    for (const one of held) expect(one.couch, one.card.name).toBe(one.table);
    expect(held.some(one => one.couch === 'take')).toBe(true);
  }, LONG);

  it('and still agree after another commander is crowned: a card outside the new colours is offered by neither', async () => {
    const seat = await heldUp();
    // A mono-black commander, by the player's own hand: every green card still held up is shut out.
    const konrad = fixtureCard('Syr Konrad, the Grim');
    expect((await seat.do.crown(konrad, { override: true })).ok).toBe(true);
    await seat.do.idle();
    const room = seat.room();
    const held = answers(seat);
    for (const one of held) expect(one.couch, one.card.name).toBe(one.table);
    const stale = held.filter(one => one.offer.kind === 'add' && !admitCard(one.card, room, { source: 'player', supportOf: seat.world.deps.supportOf }).ok);
    expect(stale.length).toBeGreaterThan(0);

    // On the screen: the pick is still held up, says why it no longer fits, and has no "Take".
    const html = drawRoom(seat.table);
    everyRoom(html);
    const couch = html.slice(html.indexOf('data-cm-brew-couch'), html.indexOf('data-cm-brew-stage'));
    expect(couch).toContain('No longer fits.');
    for (const { offer } of stale) {
      const tag = tagOf(couch, 'data-cm-brew-offer', offer.id);
      expect(tag).toContain('data-cm-brew-offer-status="open"');
      expect(tag).toContain('data-refused="true"');
      const drawn = couch.slice(couch.indexOf(tag), couch.indexOf('data-cm-brew-pass', couch.indexOf(tag)));
      expect(drawn).not.toContain('data-cm-brew-take');
    }
    // "Take all" would take only what can still be taken.
    const takeable = held.filter(one => one.offer.kind === 'add' && one.couch === 'take').length;
    expect(count(couch, 'data-cm-brew-take=""')).toBe(held.filter(one => one.couch === 'take').length);
    expect(takeable).toBeLessThan(held.filter(one => one.offer.kind === 'add').length);
  }, LONG);

  it('and after a rule is tightened: what now breaks it is "anyway" in both places', async () => {
    const seat = await heldUp();
    await seat.do.setRule({ kind: 'perCard', params: { max: 0.05 } });
    const held = answers(seat);
    for (const one of held) expect(one.couch, one.card.name).toBe(one.table);
    expect(held.some(one => one.couch === 'anyway')).toBe(true);
    const couch = drawRoom(seat.table);
    expect(count(couch, 'data-cm-brew-take="anyway"')).toBe(held.filter(one => one.couch === 'anyway').length);
  }, LONG);

  it('a full deck is not held against the cards still on offer', async () => {
    const seat = await heldUp();
    await seat.do.finishForMe();
    await seat.do.fillBasics();
    await seat.do.idle();
    expect(deckCount(seat.room())).toBe(100);
    const waiting = openOffers(seat.room()).filter(offer => offer.kind === 'add');
    for (const offer of waiting) {
      const card = seat.room().cards[offer.cardId];
      const asked = admitCard(card, seat.room(), { source: 'player', supportOf: seat.world.deps.supportOf });
      if (!asked.ok && asked.code === 'full') expect(refusalOf(offer, { room: seat.room(), supportOf: seat.world.deps.supportOf })).toBe(null);
    }
  }, LONG);

  it('the header says "Practice Mode" once: the pill, with the reason in its tooltip, and no second chip', async () => {
    // The brief's chips need the middle of a one-line header; in Practice Mode the "Scripted lines" chip only repeated the pill.
    expect(scriptedView({ scripted: true, aiConfig: PRACTICE, ai: { calls: 0, cap: 60 } })).toMatchObject({ show: false, why: expect.stringMatching(/^Practice Mode/) });
    const seat = tableFor();
    await seat.do.sit();
    const html = drawRoom(seat.table);
    expect(html).not.toContain('data-cm-brew-scripted');
    const pill = tagsWith(html, 'data-cm-brew-provider')[0];
    expect(pill).toContain('your guests answer from their script');
    expect(html).toContain('Practice Mode');
    // A table whose model went quiet still gets the chip, and the way back.
    expect(scriptedView({ scripted: true, aiConfig: { provider: 'gemini' }, ai: { calls: 3, cap: 60 } })).toMatchObject({ show: true, reconnect: true });
    expect(scriptedView({ scripted: true, aiConfig: null, ai: { calls: 0, cap: 60 } })).toMatchObject({ show: true });
  });

  it('says so, and offers the way back, when one guest\'s model has gone quiet under a table that has not', () => {
    const personas = { liliana: { short: 'Liliana' }, nissa: { short: 'Nissa' } };
    const hosted = { provider: 'openrouter' };
    // Nobody demoted, the table on its model: nothing to say.
    expect(scriptedView({ scripted: false, aiConfig: hosted, ai: { calls: 2, cap: 60, demoted: [] }, personas })).toMatchObject({ show: false });
    const one = scriptedView({ scripted: false, aiConfig: hosted, ai: { calls: 2, cap: 60, demoted: ['liliana'] }, personas });
    expect(one).toMatchObject({ show: true, reconnect: true, more: false, label: 'Liliana: scripted' });
    expect(one.why).toContain('Liliana’s model failed twice running');
    const two = scriptedView({ scripted: false, aiConfig: hosted, ai: { calls: 2, cap: 60, demoted: ['liliana', 'nissa'] }, personas });
    expect(two).toMatchObject({ show: true, reconnect: true, label: 'Some scripted' });
    expect(two.why).toContain('Liliana and Nissa’s model failed');
    // In Practice Mode there is no model to have gone quiet.
    expect(scriptedView({ scripted: false, aiConfig: PRACTICE, ai: { demoted: ['liliana'] }, personas })).toMatchObject({ show: false });
  });

  it('says where cards went when a rule swept them out of the deck — and only then', async () => {
    const seat = tableFor();
    await seat.do.crown(fixtureCard('Meren of Clan Nel Toth'));
    await seat.do.add(fixtureCard('Sol Ring'));
    await seat.do.add(fixtureCard('Eternal Witness'));
    const before = seat.room();
    // A rule the deck breaks: the card is held to it at once and goes to the Maybe board.
    await seat.do.setRule({ kind: 'banned', params: { names: ['Sol Ring'] } });
    const swept = seat.room();
    expect(deckCount(swept)).toBe(deckCount(before) - 1);
    expect(sweptLine(before, swept)).toBe('1 card no longer fits the brief. It is waiting in Maybe, each with its reason — open the deck to see.');
    // Something unrelated afterwards is nobody's news…
    await seat.do.rename('A name');
    expect(sweptLine(swept, seat.room())).toBe('');
    // …nor is a card the player sets aside by hand (it was never in the deck)…
    const aside = seat.room();
    await seat.do.bench(fixtureCard('Sakura-Tribe Elder'), 'Later, perhaps.');
    expect(seat.room().maybe.length).toBe(aside.maybe.length + 1);
    expect(sweptLine(aside, seat.room())).toBe('');
    // …nor a rule that sweeps nothing.
    const kept = seat.room();
    await seat.do.setRule({ kind: 'budget', params: { total: 500 } });
    expect(sweptLine(kept, seat.room())).toBe('');
    expect(sweptLine(null, kept)).toBe('');
    expect(sweptLine(kept, kept)).toBe('');
  });

  it('and when another commander is crowned: the old one, and whatever falls outside the new colours', async () => {
    const seat = tableFor();
    await seat.do.crown(fixtureCard('Meren of Clan Nel Toth'));
    await seat.do.add(fixtureCard('Eternal Witness'));
    await seat.do.add(fixtureCard('Sakura-Tribe Elder'));
    const before = seat.room();
    // Mono-black: Meren steps down, and the two green cards go with her.
    expect((await seat.do.crown(fixtureCard('Syr Konrad, the Grim'), { override: true })).ok).toBe(true);
    const after = seat.room();
    const gone = after.maybe.filter(item => [before.deck.commanderId, ...before.deck.entries.map(entry => entry.cardId)].includes(item.cardId)).length;
    expect(gone).toBeGreaterThan(1);
    expect(sweptLine(before, after)).toBe(`${gone} cards stepped out with the change of commander. They are waiting in Maybe, each with its reason — open the deck to see.`);
  });

  it('a list brought in says what became of it once: the card it could not seat was never swept', async () => {
    const seat = tableFor();
    const before = seat.room();
    // A commander, a card inside its colours, and a card outside them — which goes straight to the Maybe board.
    const stranger = fixtureCards().find(card => card.legalCommander === 'legal' && !card.colorIdentity.every(colour => ['B', 'G'].includes(colour)));
    const done = await seat.do.importList(`1 Meren of Clan Nel Toth\n1 Sol Ring\n1 ${stranger.name}`);
    await seat.do.idle();
    const after = seat.room();
    expect(done.ok).toBe(true);
    expect(after.deck.commanderId).toBeTruthy();
    // The commander changed and the Maybe board grew in one step — and still nothing left the deck.
    expect(after.maybe.map(item => item.cardId)).toEqual([stranger.id]);
    expect(sweptLine(before, after)).toBe('');
  });
});

describe('the brief’s "no top N" rule and the player’s own search', () => {
  // A page of a search, most played first: ranks `from` … `to`, evenly spread over 175 cards.
  const pageOf = (from, to, size = 175) => Array.from({ length: size }, (unused, i) => ({ id: `c${from}-${i}`, edhrecRank: Math.round(from + ((to - from) * i) / (size - 1)) }));
  const briefed = (minRank) => ({ brief: { constraints: minRank ? [{ kind: 'deepCuts', params: { minRank }, by: 'brief' }] : [] } });

  it('reads the line a brief draws, and none where it draws none', () => {
    expect(rankFloorOf(briefed(1000))).toBe(1000);
    expect(rankFloorOf(briefed(0))).toBe(0);
    expect(rankFloorOf({ brief: { constraints: [{ kind: 'budget', params: { total: 50 } }] } })).toBe(0);
    expect(rankFloorOf(null)).toBe(0);
  });

  it('starts past a first page that lies wholly inside the line', () => {
    // A wide identity: the first 175 answers are the 250 most-played cards. Rank 1,000 is four pages in.
    expect(startPageOf(briefed(1000), pageOf(1, 250), { total: 15000 })).toBe(5);
    // A narrower one: one page reaches rank 600, so the second page is where the brief begins.
    expect(startPageOf(briefed(1000), pageOf(2, 600), { total: 6000 })).toBe(2);
    // Never past the last page there is.
    expect(startPageOf(briefed(1000), pageOf(1, 250), { total: 400 })).toBe(3);
    expect(startPageOf(briefed(1000), pageOf(1, 250), { total: 175 })).toBe(1);
  });

  it('starts at the top when there is nothing to skip', () => {
    // The page already reaches past the line: some of it can be added, and the rest says why not.
    expect(startPageOf(briefed(1000), pageOf(1, 1400), { total: 3000 })).toBe(1);
    expect(startPageOf(briefed(300), pageOf(1, 450), { total: 9000 })).toBe(1);
    // No such rule; a search outside the brief; an empty answer; cards with no rank on record.
    expect(startPageOf(briefed(0), pageOf(1, 250), { total: 15000 })).toBe(1);
    expect(startPageOf(briefed(1000), pageOf(1, 250), { total: 15000, free: true })).toBe(1);
    expect(startPageOf(briefed(1000), [], { total: 0 })).toBe(1);
    expect(startPageOf(briefed(1000), [{ id: 'a', edhrecRank: null }, { id: 'b' }], { total: 900 })).toBe(1);
  });

  it('leaves out the near side of the page the line falls in — by the gate’s own reading of the rule', () => {
    const page = pageOf(717, 1075);
    const kept = pastRankFloor(page, 1000);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(page.length);
    expect(kept.every(card => card.edhrecRank > 1000)).toBe(true);
    expect(page.filter(card => card.edhrecRank <= 1000).length + kept.length).toBe(page.length);
    // Exactly what the room's gate would let in under that rule, card for card.
    const room = { ...roomFor(GUESTS), brief: { ...roomFor(GUESTS).brief, constraints: [{ kind: 'deepCuts', params: { minRank: 1000 }, by: 'player' }] } };
    const pool = fixtureCards().filter(card => card.legalCommander === 'legal');
    expect(pool.some(card => Number.isFinite(card.edhrecRank) && card.edhrecRank <= 1000)).toBe(true);
    expect(pastRankFloor(pool, 1000).map(card => card.id)).toEqual(pool.filter(card => admitCard(card, room, { source: 'player' }).ok).map(card => card.id));
    // A card nobody has ranked is not held to the line, and no line keeps everything.
    expect(pastRankFloor([{ id: 'a', edhrecRank: null }, { id: 'b', edhrecRank: 5 }], 1000).map(card => card.id)).toEqual(['a']);
    expect(pastRankFloor(page, 0)).toHaveLength(page.length);
  });

  it('is asked by the Any-card view of every first page, and said to the player when it skips', () => {
    const view = read('../SearchView.jsx');
    expect(view).toContain('startPageOf(roomNow.current, answer.cards, { total: answer.total, free: question.free })');
    expect(view).toContain('pastRankFloor(deeper.cards, floor)');
    expect(view).toContain('data-cm-brew-search-skipped');
    // The deeper page failing leaves the first one standing: never a blank table.
    expect(view).toMatch(/if \(!deeper\?\.ok \|\| !\(deeper\.cards \|\| \[\]\)\.length\) \{\s*show\(answer, page, 0\);/);
  });
});

describe('lines the four stylesheets keep between them', () => {
  const dir = fileURLToPath(new URL('..', import.meta.url));
  const sheets = readdirSync(dir).filter(file => file.endsWith('.css'));
  const code = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
  const sheet = (file) => code(readFileSync(`${dir}/${file}`, 'utf8'));

  it('the shared pop-in class means one thing: only the base stylesheet lays it out', () => {
    expect(sheets.length).toBeGreaterThan(8);
    for (const file of sheets) {
      // A rule whose SUBJECT is the bare class (not a scoped tweak such as `strong.cm-brew-pop` under a parent).
      const bare = sheet(file).match(/(?:^|[},])\s*\.cm-brew-pop\s*[{,]/g) || [];
      expect(bare.length, file).toBe(file === 'brew.css' ? 1 : 0);
    }
    expect(sheet('brew.css')).toMatch(/\.cm-brew-pop \{ animation: cmBrewPop [^}]*\}/);
    // The brief bar's popovers have a class of their own.
    expect(sheet('BriefBar.css')).toMatch(/\.cm-brew-rulepop \{[^}]*position: fixed;/);
    expect(read('../BriefBar.jsx')).not.toMatch(/cm-brew-pop(?!-trigger)\b/);
    // And the three places that pop in still wear the shared one.
    expect(read('../Seat.jsx')).toContain('cm-brew-seat__feel cm-brew-pop');
    expect(read('../DeckBench.jsx')).toContain('\'cm-brew-pop\'');
    expect(read('../FinishDialog.jsx')).toContain('cm-brew-finish__title cm-brew-pop');
  });

  it('the hairline between the table and the bench is drawn once', () => {
    const frame = sheet('HangoutScreen.css');
    expect(frame).not.toMatch(/\.cm-brew-room__bench[^{]*\{[^}]*border-left/);
    expect(sheet('DeckBench.css')).toMatch(/\.cm-brew-bench \{[^}]*border-left: 1px solid var\(--brew-line\);/);
    expect(frame).toMatch(/\.cm-brew-room__couch \{[^}]*border-right: 1px solid var\(--brew-line\);/);
  });

  it('High Contrast keeps a switched-on chip filled, in the base and so in every column', () => {
    const base = sheet('brew.css');
    const dark = base.indexOf(':root[data-theme="high-contrast"] .cm-brew-chip,');
    const filled = base.indexOf(':root[data-theme="high-contrast"] button.cm-brew-chip[aria-pressed="true"] { background: var(--button-fill); }');
    expect(dark).toBeGreaterThan(-1);
    // After the rule that darkens every chip, and at least as specific: it wins.
    expect(filled).toBeGreaterThan(dark);
  });

  it('the room asks for a slanted face: the app loads no italic and switches synthesis off', () => {
    expect(read('../../../index.css')).toMatch(/font-synthesis: none/);
    expect(sheet('brew.css')).toMatch(/\.cm-brew \{[^}]*font-synthesis: style;/);
    // Italics are used across the columns, so the base is the place for it.
    const slanted = sheets.filter(file => /font-style: italic/.test(sheet(file)));
    expect(slanted.length).toBeGreaterThan(2);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// The owner's own case, composed: Rule 0 on, Tasha leading, a banned card in
// the ninety-nine. Every column says it in its own place — the header's tag,
// the bench's light and notes, the finish dialog's verdict — and switching it
// off is told, like any other change that swept cards out of the deck.

describe('the whole room under Rule 0', () => {
  const RULE0 = JSON.parse(read('../../../services/__tests__/fixtures/hangout-rule0.json')).cards.map(catalogueCard);
  const TASHA = RULE0.find(one => one.name === 'Tasha, Unholy Archmage');
  const LOTUS = RULE0.find(one => one.name === 'Black Lotus');

  const widerTable = () => {
    const world = worldOf({ cards: [...pictured(), ...RULE0], profile: { name: 'Brewer' } });
    const table = createBrewTable({ room: roomFor(GUESTS), deps: world.deps, timers: { set: () => 0, clear: () => {} } });
    return { table, do: table.controller, room: () => table.store.getRoom() };
  };

  const tashaNight = async () => {
    const seat = widerTable();
    await seat.do.setRuleZero(true);
    await seat.do.crown(TASHA);
    await seat.do.add(LOTUS);
    await seat.do.add(fixtureCard('Sol Ring'));
    await seat.do.add(fixtureCard('Swamp'));
    await seat.do.setQty(fixtureCard('Swamp').id, 97);
    await seat.do.show('build');
    await seat.do.idle();
    return seat;
  };

  it('says Rule 0 in the header, on the bench and in the finish dialog — and is still the same room', async () => {
    const seat = await tashaNight();
    const html = drawRoom(seat.table);
    everyRoom(html);
    expect(tagsWith(html, 'data-cm-brew-rule0')[0]).toContain('data-cm-brew-rule0-count="2"');
    expect(count(html, 'data-cm-brew-rule="')).toBe(0);
    expect(tagOf(html, 'data-cm-brew-light', 'legality')).toContain('data-state="rule0"');
    expect(html).toContain('data-cm-brew-rule0-seat="commander"');
    expect(html).toContain(`data-cm-brew-rule0-row="${LOTUS.id}"`);
    expect(valuesOf(html, 'data-cm-brew-commander')).toEqual(['Tasha, Unholy Archmage']);

    const finish = drawFinish(seat.table);
    expect(finish).toContain('A Rule 0 deck — legal once your table agrees to 2 cards:');
    expect(finish).not.toContain('A legal Commander deck.');
    expect(finish).toMatch(/<button[^>]*data-cm-brew-save=""(?![^>]*disabled)/);
    expect(finish).toMatch(/<button[^>]*data-cm-brew-play=""(?![^>]*disabled)/);
  });

  it('switched off, the cards it let in step out, and the screen says so', async () => {
    const seat = await tashaNight();
    const before = seat.room();
    const done = await seat.do.setRuleZero(false);
    expect(done).toMatchObject({ ok: true, on: false, moved: 2 });
    const after = seat.room();
    expect(commanderOf(after)).toBeNull();
    expect(sweptLine(before, after)).toBe('2 cards stepped out with Rule 0 — they are on the Maybe board.');
    const html = drawRoom(seat.table);
    everyRoom(html);
    expect(tagsWith(html, 'data-cm-brew-rule0')).toEqual([]);
    // Switching it back on moves nothing, and says nothing.
    const off = seat.room();
    await seat.do.setRuleZero(true);
    expect(sweptLine(off, seat.room())).toBe('');
  });
});
