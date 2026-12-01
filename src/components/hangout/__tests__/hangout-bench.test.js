// 0.96.0 — the Brew Night deck bench (DeckBench.jsx), the finish dialog
// (FinishDialog.jsx) and the sentences both of them say (deckBenchModel.js).
//
// The bench is nearly all numbers and words, so most of what can go wrong in
// it is a number said wrongly: a price without its "about", a card with no
// price counted as free, an engine mark drawn before the index has loaded, a
// stepper on a card the deck may hold once. Those are pinned on the pure
// model. What the components DRAW is pinned on static markup (there is no DOM
// runner): the hooks a browser drive steers by, the two shapes, what is
// disabled when, and the lines the source must never cross.
//
// Every room here is built the way a player builds one — through the night's
// controller, on the shared pool of real cards — never typed in by hand.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import DeckBench from '../DeckBench';
import FinishDialog from '../FinishDialog';
import { createBrewTable } from '../brewTable';
import { useHangoutRoom } from '../useHangoutRoom';
import { HoverPreviewContext } from '../../hoverPreview';
import {
  FULL_DECK, LIGHTS, LIGHT_STATES, ROLE_WORDS, RULE_ZERO_NOTE, aboutUsd, backgroundChoices, basicsReport, benchRows, companyLine, countLine,
  curveBars, engineParts, exceptionNote, fillReport, freshLine, groupRows, issuesByWeight, leaderNotes, lightsOf, mayLeadFromMaybe, maybeRows,
  nameOffersOf, priceLine, roleLabels, ruleZeroNote, saveBlock, typeOfCard, usdFigure, verdictsOf
} from '../deckBenchModel';
import { ROLES } from '../../../services/hangoutTypes';
import { catalogueCard, isBasicLand, priceOf } from '../../../services/cardCatalogue';
import { deckCount, deckLegality, deckStats, skeletonFor } from '../../../services/deckRules';
import { spendOf } from '../../../services/hangoutConstraints';
import { fixtureCard, fixtureCards, fixtureWithin } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const here = dirname(fileURLToPath(import.meta.url));
const source = (file) => readFileSync(join(here, '..', file), 'utf8');

const GUESTS = ['liliana', 'nissa', 'jace'];
const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');
const SWAMP = fixtureCard('Swamp');
const WILSON = fixtureCard('Wilson, Refined Grizzly');
const HAUNTED = fixtureCard('Haunted One');

// A clock nobody turns: the table's autosave never fires in a test.
const stillClock = () => ({ set: () => 0, clear: () => {} });

const tableFor = (guests = GUESTS) => {
  const world = worldOf();
  const table = createBrewTable({ room: roomFor(guests), deps: world.deps, timers: stillClock() });
  return { table, world, do: table.controller, room: () => table.store.getRoom() };
};

// The first card of the pool that suits a test and may sit under Meren.
const pick = (test) => fixtureWithin(['B', 'G']).find(card => card.id !== MEREN.id && !isBasicLand(card) && test(card));

/** A deck part-way: Meren, a handful of spells, five Swamps, two cards set aside. */
const midDeck = async () => {
  const seat = tableFor();
  await seat.do.crown(MEREN);
  await seat.do.add(SOL_RING);
  for (const card of fixtureWithin(['B', 'G']).filter(one => /\bCreature\b/.test(one.typeLine) && one.id !== MEREN.id).slice(0, 6)) {
    await seat.do.add(card);
  }
  await seat.do.add(SWAMP);
  await seat.do.setQty(SWAMP.id, 5);
  await seat.do.bench(pick(card => /\bSorcery\b/.test(card.typeLine)), 'Too slow for this deck?');
  await seat.do.bench(pick(card => /\bInstant\b/.test(card.typeLine)));
  await seat.do.idle();
  return seat;
};

/** A whole legal hundred: Meren, and the room left to finish it. */
const fullDeck = async () => {
  const seat = tableFor();
  await seat.do.crown(MEREN);
  seat.filled = await seat.do.finishForMe();
  seat.basics = await seat.do.fillBasics();
  await seat.do.idle();
  return seat;
};

// The screen's one reading of a table, taken inside a component as the screen takes it.
function Bench({ table, onFinish }) {
  return createElement(DeckBench, { brew: useHangoutRoom(table), onFinish });
}
function Finish({ table, open }) {
  return createElement(FinishDialog, { brew: useHangoutRoom(table), open, onClose: () => {}, onPlayed: () => {} });
}
const draw = (component, props) => renderToStaticMarkup(
  createElement(HoverPreviewContext, { value: () => {} }, createElement(component, props))
);
const count = (html, needle) => html.split(needle).length - 1;

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the two numbers the player watches', () => {
  it('says a price as "about", to the cent only where a rounded dollar would hide the sum', () => {
    expect(aboutUsd(38.2)).toBe('about $38');
    expect(aboutUsd(7.4)).toBe('about $7.40');
    expect(aboutUsd(1204.4)).toBe('about $1,204');
    // Nothing costs "about" nothing.
    expect(aboutUsd(0)).toBe('$0');
    expect(usdFigure(null)).toBe('$0');
  });

  it('reads the budget from the brief’s own chip and goes over the moment the cents do', () => {
    const chips = [{ kind: 'tribe', params: { type: 'zombie', goal: 25 } }, { kind: 'budget', params: { total: 50 } }];
    const inside = priceLine({ total: 38.2, unpriced: [] }, chips);
    expect(inside).toMatchObject({ text: 'about $38 of $50', figure: '$38', of: 'of $50', over: '', tone: undefined, budget: 50 });
    expect(inside.fill).toBeCloseTo(0.764, 3);
    // Forty cents past it rounds to the same dollar — the tone and the words still say so.
    const past = priceLine({ total: 50.4, unpriced: [] }, chips);
    expect(past).toMatchObject({ text: 'about $50 of $50', over: '$0.40 over', tone: 'over', fill: 1 });
    // No budget: no meter to fill, nothing to be over.
    expect(priceLine({ total: 38.2, unpriced: [] }, [])).toMatchObject({ text: 'about $38', of: '', fill: null, budget: null });
  });

  it('names the cards that have no price beside the total instead of counting them as free', () => {
    const three = priceLine({ total: 12, unpriced: ['Fellwar Stone', 'Mind Stone', 'Chaos Warp'] }, []);
    expect(three.unpriced).toEqual({ text: '3 cards have no price', title: 'Fellwar Stone, Mind Stone, Chaos Warp' });
    expect(priceLine({ total: 12, unpriced: ['Mind Stone'] }, []).unpriced.text).toBe('1 card has no price');
    expect(priceLine({ total: 12, unpriced: [] }, []).unpriced).toBeNull();
  });

  it('counts toward a hundred, is done at exactly a hundred and over past it', () => {
    expect(countLine(62)).toEqual({ have: 62, want: FULL_DECK, fill: 0.62, tone: undefined, note: '38 to go' });
    expect(countLine(100)).toMatchObject({ tone: 'done', fill: 1, note: 'a full deck' });
    expect(countLine(103)).toMatchObject({ tone: 'over', fill: 1, note: '3 too many' });
    expect(countLine(undefined).have).toBe(0);
  });

  it('quotes a fresh share only once a ranked spell is in, and the engine split only for levels that hold a card', () => {
    expect(freshLine({ share: 0.7083, staples: 4, deepCuts: 6, unranked: 0, counted: 24 }))
      .toMatchObject({ percent: 71, text: '71% off the beaten path', detail: '4 staples · 6 deep cuts', fill: 0.7083 });
    expect(freshLine({ share: 0, staples: 1, deepCuts: 1, unranked: 2, counted: 3 }).detail).toBe('1 staple · 1 deep cut · 2 unranked');
    expect(freshLine({ share: 0, staples: 0, deepCuts: 0, unranked: 0, counted: 0 })).toMatchObject({ text: 'Nothing ranked yet', fill: 0 });

    expect(engineParts({ full: 92, partial: 6, none: 2, unknown: 0 }).map(part => part.text)).toEqual(['92 engine-run', '6 partly', '2 need the AI judge']);
    expect(engineParts({ full: 0, partial: 0, none: 1, unknown: 3 }).map(part => part.text)).toEqual(['1 needs the AI judge', '3 not measured']);
    expect(engineParts({ full: 1, partial: 0, none: 0, unknown: 0 })[0].mark.letter).toBe('✓');
  });

  it('draws the curve against its own tallest bar, and flat for a deck with no spells', () => {
    const bars = curveBars([0, 4, 8, 6, 2, 1, 0, 3]);
    expect(bars.map(bar => bar.label)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7+']);
    expect(bars.map(bar => bar.fill)).toEqual([0, 0.5, 1, 0.75, 0.25, 0.125, 0, 0.375]);
    expect(curveBars([]).every(bar => bar.fill === 0 && bar.count === 0)).toBe(true);
  });
});

describe('the four lights', () => {
  it('are the service’s own verdicts with its own sentences, in a fixed order, each as a word', async () => {
    const empty = lightsOf(deckLegality(tableFor().room()));
    expect(empty.map(light => light.key)).toEqual(LIGHTS.map(light => light.key));
    expect(empty.map(light => light.word)).toEqual(['Size', 'Singleton', 'Colours', 'Legal']);
    const size = empty.find(light => light.key === 'size');
    expect(size).toMatchObject({ state: 'bad', stateWord: '2 issues', label: 'Size: 2 issues' });
    expect(size.issues[0]).toBe('The deck has no commander yet.');
    expect(empty.filter(light => light.key !== 'size').every(light => light.state === 'ok' && light.stateWord === 'ok' && light.issues.length === 0)).toBe(true);

    const { room } = await fullDeck();
    expect(lightsOf(deckLegality(room())).map(light => light.state)).toEqual(['ok', 'ok', 'ok', 'ok']);
  });

  it('never read a state they cannot understand as a pass', () => {
    const odd = lightsOf({ lights: { size: 'fine', singleton: 'ok' }, issues: [] });
    expect(odd.map(light => light.state)).toEqual(['unverified', 'ok', 'unverified', 'unverified']);
    expect(saveBlock({ legal: false, lights: {}, issues: [] })).toBe('The deck is not a legal Commander deck yet.');
  });

  it('give the reason a deck cannot be saved, and split what blocks from what could not be checked', async () => {
    const { room } = await midDeck();
    const legality = deckLegality(room());
    expect(legality.legal).toBe(false);
    expect(saveBlock(legality)).toBe(legality.issues.find(issue => issue.light === 'size').text);
    const { blocking, unverified } = issuesByWeight(legality, deckStats(room()).count);
    expect(blocking).toHaveLength(1);
    expect(blocking[0].fix).toMatch(/Finish it for me/);
    expect(unverified).toEqual([]);
    // Too many is cut, not filled.
    expect(issuesByWeight({ lights: { size: 'bad' }, issues: [{ code: 'size', light: 'size', text: 'The deck has 103 cards — 3 too many.', cardIds: [] }] }, 103).blocking[0].fix)
      .toBe('Cut it back to a hundred.');
    // A legality nobody has on record is a warning with its own way forward.
    const unsure = issuesByWeight({ lights: { legality: 'unverified' }, issues: [{ code: 'unverified', light: 'legality', text: '1 card has no Commander legality on record: X.', cardIds: ['x'] }] }, 100);
    expect(unsure.blocking).toEqual([]);
    expect(unsure.unverified[0].fix).toMatch(/can still be saved/);
    expect(saveBlock(deckLegality((await fullDeck()).room()))).toBe('');
  });
});

describe('the list', () => {
  it('is the ninety-nine as rows: no commander, a stepper only where a card may be run twice, basics free', async () => {
    const { room, world } = await midDeck();
    const rows = benchRows(room(), { supportOf: world.deps.supportOf, supportReady: true });
    expect(rows.some(row => row.cardId === MEREN.id)).toBe(false);
    expect(rows.reduce((n, row) => n + row.qty, 0)).toBe(deckStats(room()).count - 1);
    const swamp = rows.find(row => row.cardId === SWAMP.id);
    expect(swamp).toMatchObject({ qty: 5, stepper: true, price: 'free', role: 'land', type: 'land', cost: '' });
    const ring = rows.find(row => row.cardId === SOL_RING.id);
    expect(ring).toMatchObject({ qty: 1, stepper: false, limit: 1, name: 'Sol Ring', cost: '{1}', by: 'player' });
    expect(ring.price).toBe(`$${priceOf(SOL_RING).toFixed(2)}`);
    expect(rows.filter(row => row.stepper)).toEqual([swamp]);
  });

  it('draws no engine mark until the index has loaded, and then only on what the engine does not fully run', async () => {
    const { room, world } = await fullDeck();
    const before = benchRows(room(), { supportOf: world.deps.supportOf, supportReady: false });
    expect(before.every(row => row.mark === null)).toBe(true);
    const after = benchRows(room(), { supportOf: world.deps.supportOf, supportReady: true });
    for (const row of after) {
      const level = world.deps.supportOf(row.card).level;
      if (level === 'full') expect(row.mark, row.name).toBeNull();
      else expect(row.mark.word, row.name).toBeTruthy();
    }
    expect(after.filter(row => row.mark).length).toBe(after.filter(row => world.deps.supportOf(row.card).level !== 'full').length);
  });

  it('groups by the row a card is filed under — lands last — or by what the card is, and counts copies', async () => {
    const { room, world } = await fullDeck();
    const rows = benchRows(room(), { supportOf: world.deps.supportOf, supportReady: true });
    const labels = roleLabels(skeletonFor(room()));
    const byRole = groupRows(rows, { by: 'role', labels });
    expect(byRole[byRole.length - 1]).toMatchObject({ key: 'land', label: 'Lands' });
    expect(byRole.every(group => ROLES.includes(group.key) && group.rows.every(row => row.role === group.key))).toBe(true);
    expect(byRole.reduce((n, group) => n + group.count, 0)).toBe(99);
    // The headings are the skeleton's own, so the list and the rows above it agree.
    for (const group of byRole) expect(group.label).toBe(labels[group.key]);
    expect(labels.draw).toBe('Card draw');
    expect(labels.other).toBe('Everything else');
    // Basics sink to the bottom of the lands: the lands somebody chose are the ones worth reading.
    const lands = byRole[byRole.length - 1].rows;
    const firstBasic = lands.findIndex(row => isBasicLand(row.card));
    expect(firstBasic).toBeGreaterThan(0);
    expect(lands.slice(firstBasic).every(row => isBasicLand(row.card))).toBe(true);

    const byType = groupRows(rows, { by: 'type' });
    expect(byType.map(group => group.key)).toEqual(expect.arrayContaining(['creature', 'land']));
    expect(byType[byType.length - 1].key).toBe('land');
    expect(byType.every(group => group.rows.every(row => typeOfCard(row.card) === group.key))).toBe(true);
    expect(byType.reduce((n, group) => n + group.count, 0)).toBe(99);
    // Within a heading: cheapest spell first.
    const creatures = byType.find(group => group.key === 'creature').rows.map(row => row.mv);
    expect(creatures).toEqual([...creatures].sort((a, b) => a - b));
  });

  it('says so on the row of a card the player added anyway, in the rule’s own words', async () => {
    const seat = tableFor();
    await seat.do.crown(MEREN);
    await seat.do.setRule({ kind: 'perCard', params: { max: 1 } });
    const dear = pick(card => (priceOf(card) ?? 0) > 3);
    const refused = await seat.do.add(dear);
    expect(refused.ok).toBe(false);
    expect(refused.refusal.overridable).toBe(true);
    expect(exceptionNote(seat.room(), dear.id)).toBe('');
    expect((await seat.do.add(dear, { override: true })).ok).toBe(true);
    expect(exceptionNote(seat.room(), dear.id)).toBe('added anyway: $1 a card');
    expect(benchRows(seat.room()).find(row => row.cardId === dear.id).exception).toBe('added anyway: $1 a card');
    expect(exceptionNote(seat.room(), SOL_RING.id)).toBe('');
  });

  it('keeps the Maybe board with each card’s reason', async () => {
    const { room } = await midDeck();
    const rows = maybeRows(room());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ reason: 'Too slow for this deck?' });
    expect(rows[1].reason).toBe('');
    expect(rows.every(row => row.card && row.name && row.price)).toBe(true);
  });

  it('has one short word for every role', () => {
    expect(Object.keys(ROLE_WORDS).sort()).toEqual([...ROLES].sort());
  });
});

describe('a Background’s place', () => {
  it('is offered only beside a commander that chooses one, from the Backgrounds the room holds', async () => {
    const seat = tableFor();
    expect(backgroundChoices(seat.room())).toBeNull();
    await seat.do.crown(MEREN);
    expect(backgroundChoices(seat.room())).toBeNull();

    const other = tableFor();
    await other.do.crown(WILSON);
    // A place to offer, and nobody to take it yet.
    expect(backgroundChoices(other.room())).toEqual([]);
    await other.do.bench(HAUNTED, 'For later.');
    expect(backgroundChoices(other.room()).map(card => card.name)).toEqual(['Haunted One']);
    expect((await other.do.background(HAUNTED.id)).ok).toBe(true);
    expect(backgroundChoices(other.room())).toBeNull();
  });
});

describe('what the long actions came to', () => {
  it('says what "Finish it for me" added and what it could not fill, and leaves the lands to Fill basics', () => {
    const labels = roleLabels([{ role: 'theme', label: 'Zombie tribal', have: 0, want: 25 }]);
    expect(fillReport({ ok: true, added: 58, unfilled: [{ role: 'ramp', missing: 2 }, { role: 'theme', missing: 4 }, { role: 'land', missing: 12 }, { role: 'other', missing: 3 }] }, labels))
      .toBe('Added 58 cards. Could not fill: 2 ramp, 4 zombie tribal, 3 open seats. Fill basics hands out the 12 lands still owed.');
    expect(fillReport({ ok: true, added: 0, unfilled: [] })).toBe('Nothing more on the table fits.');
    expect(fillReport({ ok: true, added: 0, unfilled: [] }, labels, 100)).toBe('The deck is full already — there was nothing to finish.');
    expect(fillReport({ ok: false, error: 'Crown a commander first — the deck is filled round it.' })).toBe('Crown a commander first — the deck is filled round it.');
    expect(basicsReport({ ok: true, added: 12 })).toBe('Added 12 basic lands.');
    expect(basicsReport({ ok: true, added: 0 })).toBe('No basic lands are owed just now.');
    expect(fillReport(null)).toBe('');
  });

  it('reports a real fill honestly: a hundred cards, and the rows the pool could not finish named', async () => {
    const { room, filled, basics } = await fullDeck();
    expect(deckStats(room()).count).toBe(100);
    expect(deckLegality(room()).legal).toBe(true);
    expect(fillReport(filled)).toMatch(new RegExp(`^Added ${filled.added} cards\\.`));
    expect(basicsReport(basics)).toBe(`Added ${basics.added} basic lands.`);
  });
});

describe('the finish', () => {
  it('takes as a verdict only what a guest said since the dialog opened, and lists the names on offer', async () => {
    const { room, do: controller } = await fullDeck();
    await controller.sit();
    const opened = room().beat;
    // A greeting is not a verdict, and nothing said before the finish is one.
    expect(verdictsOf(room(), opened)).toEqual({});
    await controller.finish();
    const verdicts = verdictsOf(room(), opened);
    expect(Object.keys(verdicts).sort()).toEqual([...GUESTS].sort());
    expect(Object.values(verdicts).every(line => line.kind === 'say' && line.beat > opened && line.text)).toBe(true);
    // Opened again later, those are yesterday's lines.
    expect(verdictsOf(room(), room().beat)).toEqual({});

    const names = nameOffersOf(room());
    expect(names.length).toBeGreaterThan(0);
    expect(names.every(offer => GUESTS.includes(offer.by) && offer.name)).toBe(true);
    await controller.take(names[0].id);
    expect(room().deck.name).toBe(names[0].name);
    expect(nameOffersOf(room()).some(offer => offer.id === names[0].id)).toBe(false);
  });

  it('says who the deck was built with', () => {
    const personas = { liliana: { short: 'Liliana' }, nissa: { short: 'Nissa' }, jace: { name: 'Jace Beleren' } };
    expect(companyLine({ guests: GUESTS }, personas)).toBe('with Liliana, Nissa and Jace Beleren');
    expect(companyLine({ guests: ['liliana'] }, personas)).toBe('with Liliana');
    expect(companyLine({ guests: [] }, personas)).toBe('');
  });
});

describe('what the bench draws', () => {
  it('is a spine while packs are open: the count, the meters, the name, and one way to open it', () => {
    const { table } = tableFor();
    const html = draw(Bench, { table });
    expect(html).toContain('data-cm-brew-bench=""');
    expect(html).toContain('data-cm-brew-count="0"');
    expect(html).toContain('data-shape="spine"');
    expect(html).toContain('aria-label="No commander yet"');
    expect(html).toContain('Open the deck bench');
    expect(count(html, 'class="cm-brew-meter"')).toBe(2);   // cards and fresh; no budget, so no money meter
    // None of the bench's machinery is drawn in the spine.
    expect(html).not.toContain('data-cm-brew-finish');
    expect(html).not.toContain('data-cm-brew-skeleton');
  });

  it('the spine shows the commander and a money meter once there is a budget', async () => {
    const { table, do: controller } = await midDeck();
    await controller.setRule({ kind: 'budget', params: { total: 50 } });
    await controller.show('packs');
    const html = draw(Bench, { table });
    expect(html).toContain('data-cm-brew-commander="Meren of Clan Nel Toth"');
    expect(html).toContain('data-cm-brew-card="Meren of Clan Nel Toth"');
    expect(count(html, 'class="cm-brew-meter"')).toBe(3);
    expect(html).toContain('of $50');
  });

  it('opens empty with one warm line, every hook in place, and nothing to undo', async () => {
    const { table, do: controller } = tableFor();
    await controller.show('build');
    const html = draw(Bench, { table });
    expect(html).toContain('data-shape="bench"');
    expect(html).toContain('data-cm-brew-commander=""');
    expect(html).toContain('No commander yet — open a Legends pack, or ask the table who should lead.');
    expect(html).toContain('Nothing in the ninety-nine yet.');
    for (const light of ['size', 'singleton', 'identity', 'legality']) expect(html).toContain(`data-cm-brew-light="${light}"`);
    expect(html).toMatch(/data-cm-brew-light="size" data-state="bad"/);
    for (const row of skeletonFor(table.store.getRoom())) expect(html).toContain(`data-cm-brew-skeleton="${row.role}"`);
    expect(html).toMatch(/<button[^>]*data-cm-brew-undo=""[^>]*disabled=""/);
    expect(html).toContain('data-cm-brew-fill-basics=""');
    expect(html).toMatch(/data-cm-brew-finish-for-me=""[^>]*>.*scripted — from what’s on the table/s);
    // Not at a hundred: Finish is there, and is not the primary button.
    expect(html).toMatch(/<button[^>]*class="cm-brew-btn cm-brew-btn--wide"[^>]*data-cm-brew-finish=""/);
    expect(html).toContain('0 of 100');
  });

  it('draws a deck in progress: honest numbers, the caption once, dense rows, the Maybe board', async () => {
    const { table, do: controller, room } = await midDeck();
    await controller.setRule({ kind: 'budget', params: { total: 50 } });
    await controller.show('build');
    const html = draw(Bench, { table });
    const stats = deckStats(room());
    expect(html).toContain(`data-cm-brew-count="${stats.count}"`);
    expect(html).toContain(usdFigure(spendOf(room()).total));
    expect(html).toContain('of $50');
    expect(count(html, 'approximate, from Scryfall’s daily data')).toBe(1);
    // Every card of the ninety-nine is a hover source that is still a button.
    expect(html).toMatch(/<button[^>]*class="cm-brew-bench__card"[^>]*>Sol Ring<\/button>/);
    // One stepper, on the one card the deck may hold more than once.
    expect(count(html, 'aria-label="One more ')).toBe(1);
    expect(html).toContain('aria-label="One more Swamp"');
    // Every row can be re-filed: a chip that opens the roles under it.
    expect(count(html, 'Re-file"')).toBe(benchRows(room()).length);
    expect(html).toContain('aria-label="Remove Sol Ring"');
    // The Maybe board, with a reason and both ways off it.
    expect(html).toContain('Too slow for this deck?');
    expect(count(html, 'from the Maybe board"')).toBe(2);
    expect(html).toMatch(/<button[^>]*data-cm-brew-undo=""(?![^>]*disabled)/);
    // The engine split is drawn: this table's index is loaded.
    expect(html).toContain('engine-run');
  });

  it('makes Finish the primary button at exactly a hundred', async () => {
    const { table, do: controller } = await fullDeck();
    await controller.show('build');
    const html = draw(Bench, { table });
    expect(html).toContain('data-cm-brew-count="100"');
    expect(html).toMatch(/<button[^>]*class="cm-brew-btn cm-brew-btn--wide cm-brew-btn--primary"[^>]*data-cm-brew-finish=""/);
    expect(count(html, 'data-state="ok"')).toBe(4);
  });

  it('offers a Background’s place beside a commander that chooses one', async () => {
    const { table, do: controller } = tableFor();
    await controller.crown(WILSON);
    await controller.show('build');
    const html = draw(Bench, { table });
    expect(html).toContain('cm-brew-bench__bg-slot');
    expect(html).toContain('can have a Background beside it');
    await controller.background(HAUNTED);
    const paired = draw(Bench, { table });
    expect(paired).not.toContain('cm-brew-bench__bg-slot');
    expect(paired).toContain('data-cm-brew-card="Haunted One"');
    expect(paired).toContain('Send Haunted One away');
  });
});

describe('what the finish dialog draws', () => {
  it('is an empty dialog until it is opened', () => {
    const { table } = tableFor();
    const html = draw(Finish, { table, open: false });
    expect(html).toMatch(/^<dialog[^>]*class="cm-brew-finish"[^>]*><\/dialog>$/);
  });

  it('will not save a deck that is not legal, and says why in the service’s own sentence', async () => {
    const { table, room } = await midDeck();
    const html = draw(Finish, { table, open: true });
    const why = saveBlock(deckLegality(room()));
    expect(html).toContain(`Not ready to save yet. ${why}`);
    expect(html).toMatch(/<button[^>]*data-cm-brew-save=""[^>]*disabled=""/);
    expect(html).toMatch(/<button[^>]*data-cm-brew-play=""[^>]*disabled=""/);
    expect(html).toContain('Before it can be saved');
    // Short of a hundred, nobody is asked to pronounce on it: the dialog says what is missing instead.
    expect(html).toContain('data-cm-brew-finish-early');
    expect(html).toContain(`Not a hundred yet — ${deckCount(room())} of 100.`);
    expect(html).not.toContain('waiting their turn…');
    expect(html).not.toContain('data-cm-brew-verdict');
    expect(html).toContain('Keep building');
  });

  it('gives every guest a place to speak once the deck is whole, before anybody has', async () => {
    const { table } = await fullDeck();
    const html = draw(Finish, { table, open: true });
    expect(html).not.toContain('data-cm-brew-finish-early');
    expect(count(html, 'data-cm-brew-verdict=')).toBe(GUESTS.length);
    expect(count(html, 'waiting their turn…')).toBe(GUESTS.length);
  });

  it('offers both ways out with a legal deck, and says "Saved" only when the room says so', async () => {
    const { table, do: controller } = await fullDeck();
    const before = draw(Finish, { table, open: true });
    expect(before).toMatch(/<button[^>]*data-cm-brew-save=""(?![^>]*disabled)/);
    expect(before).toMatch(/<button[^>]*data-cm-brew-play=""(?![^>]*disabled)/);
    expect(before).toContain('Play it now — against us');
    expect(before).not.toContain('Saved — it is on your Deck Box shelf.');
    expect(before).not.toContain('Before it can be saved');

    expect((await controller.save()).ok).toBe(true);
    const after = draw(Finish, { table, open: true });
    expect(after).toContain('Saved — it is on your Deck Box shelf.');
    expect(after).toMatch(/<button[^>]*data-cm-brew-save=""[^>]*disabled=""/);
    // A new name is a changed deck: the room forgets the save, and so does the dialog.
    await controller.rename('Second Thoughts');
    const renamed = draw(Finish, { table, open: true });
    expect(renamed).toContain('Second Thoughts');
    expect(renamed).not.toContain('Saved — it is on your Deck Box shelf.');
  });

  it('does not call a deck legal when one of its cards could not be checked', async () => {
    const { table, do: controller, room } = await fullDeck();
    expect(draw(Finish, { table, open: true })).toContain('A legal Commander deck.');
    // One card swapped for a record whose legality nobody knows — as a card read back from the match cache is.
    const out = room().deck.entries.find(seat => !isBasicLand(room().cards[seat.cardId]));
    const unknown = { ...room().cards[out.cardId], id: 'unknown-legality', oracleId: 'unknown-legality-oracle', name: 'Card Of Unknown Standing', frontName: 'Card Of Unknown Standing', legalCommander: null };
    await controller.remove(out.cardId);
    expect((await controller.add(unknown, { override: true })).ok).toBe(true);
    const legality = deckLegality(room());
    expect(legality).toMatchObject({ legal: true, lights: { legality: 'unverified' } });
    const html = draw(Finish, { table, open: true });
    // "Legal" is a claim. Unknown is not a pass, and the dialog does not make the claim.
    expect(html).not.toContain('A legal Commander deck.');
    expect(html).toContain('data-cm-brew-finish-unverified');
    expect(html).toContain('Nothing against it — but not everything could be checked.');
    expect(html).toContain('Could not be checked');
    // It can still be saved: unknown is not a refusal either.
    expect(html).not.toMatch(/<button[^>]*data-cm-brew-save=""[^>]*disabled=""/);
  });

  it('shows the names on offer as chips beside who offered them', async () => {
    const { table, do: controller, room } = await fullDeck();
    await controller.finish();
    const html = draw(Finish, { table, open: true });
    for (const offer of nameOffersOf(room())) expect(html).toContain(offer.name);
    expect(count(html, 'cm-brew-finish__name ')).toBe(nameOffersOf(room()).length);
  });
});

describe('lines the source does not cross', () => {
  const files = ['DeckBench.jsx', 'FinishDialog.jsx'];
  const sheets = ['DeckBench.css', 'FinishDialog.css'];

  it('sets no inline style but a custom property', () => {
    for (const file of files) {
      const styles = source(file).match(/style=\{\{[^}]*\}\}/g) || [];
      expect(styles.length, file).toBeGreaterThan(0);
      for (const style of styles) expect(style, file).toMatch(/^style=\{\{ '--[a-z-]+': [^,]+ \}\}$/);
    }
  });

  it('draws card pictures only through CardFace, and never styles one', () => {
    for (const file of files) expect(source(file), file).not.toMatch(/<img\b/);
    for (const sheet of sheets) {
      expect(source(sheet), sheet).not.toMatch(/\bimg\b/);
      expect(source(sheet), sheet).not.toMatch(/cm-brew-face__img/);
    }
  });

  it('keeps to the theme: no colour of its own, no backdrop-filter, no hidden focus ring, only the room’s keyframes', () => {
    for (const sheet of sheets) {
      const css = source(sheet).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css, sheet).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, sheet).not.toMatch(/backdrop-filter/);
      expect(css, sheet).not.toMatch(/outline:\s*(none|0)\b/);
      for (const [, name] of css.matchAll(/animation:\s*([A-Za-z]+)/g)) expect(name, sheet).toMatch(/^cmBrew(Rise|Pop|Emote|Dot|Sweep)$/);
      expect(css, sheet).not.toMatch(/@keyframes/);
      // A dialog given a `display` of its own would show while closed.
      if (sheet === 'FinishDialog.css') expect(css).not.toMatch(/\.cm-brew-finish\s*\{[^}]*display:/);
    }
  });

  it('asks for the verdicts from an effect, once an opening, and never persists the room itself', () => {
    const dialog = source('FinishDialog.jsx');
    // One call in the code (the header comment names it too), behind the guard on the opening's number.
    expect(count(dialog, 'controller.finish().then(')).toBe(1);
    // …and never for a deck opened short of a hundred.
    expect(dialog).toContain('if (early || asked.current === n) return;');
    expect(dialog).toContain('showModal()');
    for (const file of files) expect(source(file), file).not.toMatch(/\.persist\(/);
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// A deck the table agrees to is neither broken nor unknown. The bench gives
// it a light state of its own that counts CARDS, a bucket of its own in the
// finish dialog, a note on the row of each card in by it (and under the
// commander, who has no row), and a way back to the crown for a commander a
// list benched. With the switch off the same deck is simply not legal — and
// the way out names Rule 0 as one of the two.

const RULE0 = JSON.parse(readFileSync(new URL('../../../services/__tests__/fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const outsider = (name) => RULE0.find(one => one.name === name);
const TASHA = outsider('Tasha, Unholy Archmage');
const LOTUS = outsider('Black Lotus');

/** A table whose world also holds the cards the format keeps out. */
const widerTable = () => {
  const world = worldOf({ cards: [...fixtureCards(), ...RULE0] });
  const table = createBrewTable({ room: roomFor(GUESTS), deps: world.deps, timers: stillClock() });
  return { table, world, do: table.controller, room: () => table.store.getRoom() };
};

/** Tasha leading a hundred under Rule 0: Black Lotus, Sol Ring and ninety-seven Swamps. */
const tashaDeck = async () => {
  const seat = widerTable();
  await seat.do.setRuleZero(true);
  expect((await seat.do.crown(TASHA)).ok).toBe(true);
  expect((await seat.do.add(LOTUS)).ok).toBe(true);
  await seat.do.add(SOL_RING);
  await seat.do.add(SWAMP);
  await seat.do.setQty(SWAMP.id, 97);
  await seat.do.idle();
  return seat;
};

/** The same room with the switch put off and nothing swept, as an odd save might hold it. */
const switchedOff = (room) => ({ ...room, brief: { ...room.brief, rule0: false } });

describe('Rule 0 on the bench', () => {
  it('lights the legality light by Rule 0, counting cards and not sentences', async () => {
    const { room } = await tashaDeck();
    expect(deckCount(room())).toBe(100);
    const legality = deckLegality(room());
    const lights = lightsOf(legality);
    expect(lights.map(light => light.state)).toEqual(['ok', 'ok', 'ok', 'rule0']);
    const legal = lights.find(light => light.key === 'legality');
    // Three sentences (Tasha twice, the Lotus once) and two cards.
    expect(legal.issues).toHaveLength(3);
    expect(legal).toMatchObject({ stateWord: '2 by Rule 0', label: 'Legal: 2 by Rule 0' });
    expect(legal.issues.every(text => text.startsWith('Rule 0: '))).toBe(true);
    // One card in for two reasons is still one card.
    const one = lightsOf({ lights: { legality: 'rule0' }, issues: [
      { code: 'rule0', light: 'legality', text: 'Rule 0: A.', cardIds: ['a'] }, { code: 'rule0', light: 'legality', text: 'Rule 0: B.', cardIds: ['a'] }
    ] });
    expect(one[3].stateWord).toBe('1 by Rule 0');
    // A light made bad by something else counts what is wrong, not what the table agreed to.
    const mixed = lightsOf({ lights: { legality: 'bad' }, issues: [
      { code: 'rule0', light: 'legality', text: 'Rule 0: A.', cardIds: ['a'] }, { code: 'missing', light: 'legality', text: 'B has no card record.', cardIds: ['b'] }
    ] });
    expect(mixed[3].stateWord).toBe('1 issue');
    expect(LIGHT_STATES).toEqual(['ok', 'bad', 'unverified', 'rule0']);
  });

  it('puts Rule 0 sentences in a bucket of their own, with the table as the way forward, and saves the deck', async () => {
    const { room } = await tashaDeck();
    const legality = deckLegality(room());
    const weighed = issuesByWeight(legality, 100);
    expect(weighed.blocking).toEqual([]);
    expect(weighed.unverified).toEqual([]);
    expect(weighed.rule0.map(issue => issue.text)).toEqual(legality.issues.map(issue => issue.text));
    expect(weighed.rule0.every(issue => issue.fix === 'Your table has to agree to it.')).toBe(true);
    expect(saveBlock(legality)).toBe('');
    // A Rule 0 sentence is never the reason a deck is held back, even on a light that is bad for something else.
    expect(saveBlock({
      legal: false, lights: { legality: 'bad' },
      issues: [{ code: 'rule0', light: 'legality', text: 'Rule 0: Black Lotus is banned in Commander.', cardIds: ['l'] }, { code: 'missing', light: 'legality', text: '1 card in the deck has no card record.', cardIds: ['m'] }]
    })).toBe('1 card in the deck has no card record.');
  });

  it('with the switch off, holds the same deck back and names Rule 0 as one way out', async () => {
    const { room } = await tashaDeck();
    const legality = deckLegality(switchedOff(room()));
    expect(legality.legal).toBe(false);
    expect(saveBlock(legality)).toBe('Tasha, Unholy Archmage cannot lead a deck.');
    const { blocking, rule0 } = issuesByWeight(legality, 100);
    expect(rule0).toEqual([]);
    expect(blocking.map(issue => issue.fix)).toEqual([
      'Crown a card that can lead a deck — or, if your table allows it, switch on Rule 0.',
      'Take it out — or, if your table allows it, switch on Rule 0.',
      'Take it out — or, if your table allows it, switch on Rule 0.'
    ]);
    expect(lightsOf(legality)[3]).toMatchObject({ state: 'bad', stateWord: '3 issues' });
  });

  it('notes a card in by Rule 0 on its row, and the commander under its face — never while the switch is off', async () => {
    const { room } = await tashaDeck();
    const rows = benchRows(room());
    expect(rows.find(row => row.cardId === LOTUS.id).rule0).toBe('Rule 0 — banned in Commander');
    expect(rows.find(row => row.cardId === SOL_RING.id).rule0).toBe('');
    // A Rule 0 card is not an exception to the brief.
    expect(rows.find(row => row.cardId === LOTUS.id).exception).toBe('');
    expect(leaderNotes(room())).toEqual({
      commander: 'Rule 0 — an Arena-only card, not legal in Commander; not a card the rules let lead',
      background: ''
    });
    expect(ruleZeroNote(room(), TASHA, 'main')).toBe('Rule 0 — an Arena-only card, not legal in Commander');
    const off = switchedOff(room());
    expect(benchRows(off).every(row => row.rule0 === '')).toBe(true);
    expect(leaderNotes(off)).toEqual({ commander: '', background: '' });
  });

  it('offers Lead from the Maybe board while nobody leads and the gate would crown the card', async () => {
    const seat = widerTable();
    await seat.do.bench(TASHA, 'From the list.');
    await seat.do.bench(MEREN, 'Maybe her instead?');
    await seat.do.bench(SOL_RING);
    const leads = () => Object.fromEntries(maybeRows(seat.room()).map(row => [row.name, row.lead]));
    // Off: Tasha cannot lead; Meren can; Sol Ring is no commander at all.
    expect(leads()).toEqual({ 'Tasha, Unholy Archmage': false, 'Meren of Clan Nel Toth': true, 'Sol Ring': false });
    // The refusal says there is a way in.
    const refused = await seat.do.add(TASHA.id);
    expect(refused.ok).toBe(false);
    expect(refused.refusal.waivable).toBe(true);
    await seat.do.setRuleZero(true);
    expect(leads()).toEqual({ 'Tasha, Unholy Archmage': true, 'Meren of Clan Nel Toth': true, 'Sol Ring': true });
    expect((await seat.do.crown(TASHA.id)).ok).toBe(true);
    // Somebody leads: the board offers the crown to nobody.
    expect(maybeRows(seat.room()).every(row => row.lead === false)).toBe(true);
    expect(mayLeadFromMaybe(seat.room(), null)).toBe(false);
  });
});

describe('what the bench draws under Rule 0', () => {
  it('a Rule 0 deck: the light in its own state and word, the commander marked, the card’s row noted', async () => {
    const { table, do: controller } = await tashaDeck();
    await controller.show('build');
    const html = draw(Bench, { table });
    expect(html).toMatch(/data-cm-brew-light="legality" data-state="rule0"/);
    expect(html).toContain('aria-label="Legal: 2 by Rule 0"');
    expect(html).toContain('data-cm-brew-rule0-seat="commander"');
    expect(html).toContain('Rule 0 — an Arena-only card, not legal in Commander; not a card the rules let lead');
    expect(html).toContain(`data-cm-brew-rule0-row="${LOTUS.id}"`);
    expect(html).toContain('Rule 0 — banned in Commander');
    expect(count(html, 'data-cm-brew-rule0-row=')).toBe(1);
    // A Rule 0 deck at a hundred is a finished deck: Finish leads.
    expect(html).toMatch(/<button[^>]*class="cm-brew-btn cm-brew-btn--wide cm-brew-btn--primary"[^>]*data-cm-brew-finish=""/);
  });

  it('an ordinary deck draws none of it', async () => {
    const { table, do: controller } = await fullDeck();
    await controller.show('build');
    const html = draw(Bench, { table });
    expect(html).not.toMatch(/data-cm-brew-rule0/);
    expect(html).not.toContain('Rule 0');
  });

  it('a commander the list benched gets a Lead on the Maybe board once Rule 0 is on', async () => {
    const seat = widerTable();
    await seat.do.bench(TASHA, 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.');
    await seat.do.show('build');
    expect(draw(Bench, { table: seat.table })).not.toContain('data-cm-brew-maybe-lead');
    await seat.do.setRuleZero(true);
    const html = draw(Bench, { table: seat.table });
    expect(html).toContain(`data-cm-brew-maybe-lead="${TASHA.id}"`);
    expect(html).toContain('aria-label="Lead the deck with Tasha, Unholy Archmage"');
  });

  it('wires the refusal Rule 0 would lift to the switch, and the Lead to the crown', () => {
    const bench = source('DeckBench.jsx');
    expect(bench).toContain("waivable: result.refusal?.waivable === true");
    expect(bench).toContain('{note.waivable ? <RuleZeroOffer brew={brew} onDone={onDismiss} /> : null}');
    expect(bench).toContain('data-cm-brew-rule0-offer=""');
    expect(bench).toContain('Rule 0 would let it in.');
    expect(bench).toContain('brew.controller.setRuleZero(true).then(onDone)');
    expect(bench).toContain("const call = how === 'lead' ? controller.crown : controller.add;");
    expect(RULE_ZERO_NOTE).toBe('In by Rule 0 — your table has to agree to each.');
  });

  it('has an icon for every light state, and draws an unknown one as unknown rather than crashing', () => {
    for (const file of ['DeckBench.jsx', 'FinishDialog.jsx']) {
      const icons = /const LIGHT_ICONS = \{([^}]*)\};/.exec(source(file))[1];
      for (const state of LIGHT_STATES) expect(icons, `${file}: ${state}`).toMatch(new RegExp(`\\b${state}: [A-Z]\\w*`));
      expect(source(file), file).toContain('const iconOf = (state) => LIGHT_ICONS[state] || CircleHelp;');
      expect(source(file), file).not.toContain('LIGHT_ICONS[light.state]');
    }
  });
});

describe('what the finish dialog says of a Rule 0 deck', () => {
  it('not "a legal Commander deck": legal once the table agrees, the cards and why, the ask — and both ways out open', async () => {
    const { table } = await tashaDeck();
    const html = draw(Finish, { table, open: true });
    expect(html).not.toContain('A legal Commander deck.');
    expect(html).toContain('data-cm-brew-finish-rule0=""');
    expect(html).toContain('A Rule 0 deck — legal once your table agrees to 2 cards:');
    expect(html).toContain('<strong>Commander: Tasha, Unholy Archmage</strong>');
    expect(html).toContain('an Arena-only card, not legal in Commander; not a card the rules let lead');
    expect(html).toContain('<strong>Black Lotus</strong>');
    expect(html).toContain('banned in Commander');
    expect(html).toContain('data-cm-brew-finish-ask=""');
    expect(html).toContain('Copy the ask');
    expect(html).not.toContain('data-cm-brew-finish-unverified');
    expect(html).not.toContain('Before it can be saved');
    expect(html).not.toContain('Not ready to save yet');
    expect(html).toMatch(/<button[^>]*data-cm-brew-save=""(?![^>]*disabled)/);
    expect(html).toMatch(/<button[^>]*data-cm-brew-play=""(?![^>]*disabled)/);
    // The legality light says it in its own word, with its own icon.
    expect(html).toMatch(/<li data-light="legality" data-state="rule0">/);
    expect(html).toContain('2 by Rule 0');
  });

  it('says both truths when a card in it could not be checked as well', async () => {
    const { table, do: controller, room } = await tashaDeck();
    await controller.setQty(SWAMP.id, 96);
    const unknown = { ...SOL_RING, id: 'unknown-legality', oracleId: 'unknown-legality-oracle', name: 'Card Of Unknown Standing', frontName: 'Card Of Unknown Standing', legalCommander: null };
    expect((await controller.add(unknown, { override: true })).ok).toBe(true);
    // The light the two share shows Rule 0; the service still says something was not checked.
    expect(deckLegality(room())).toMatchObject({ legal: true, unverified: true, lights: { legality: 'rule0' } });
    const html = draw(Finish, { table, open: true });
    expect(html).not.toContain('A legal Commander deck.');
    expect(html).toContain('data-cm-brew-finish-unverified');
    expect(html).toContain('data-cm-brew-finish-rule0=""');
    expect(html).toContain('Could not be checked');
    expect(html).toMatch(/<button[^>]*data-cm-brew-save=""(?![^>]*disabled)/);
  });

  it('with the switch off, the same deck cannot be saved, and the way out names Rule 0', async () => {
    const { table, room } = await tashaDeck();
    table.store.dispatch({ type: 'room/hydrate', room: switchedOff(room()) });
    const html = draw(Finish, { table, open: true });
    expect(html).not.toContain('data-cm-brew-finish-rule0');
    expect(html).toContain('Not ready to save yet. Tasha, Unholy Archmage cannot lead a deck.');
    expect(html).toContain('switch on Rule 0');
    expect(html).toMatch(/<button[^>]*data-cm-brew-save=""[^>]*disabled=""/);
    expect(html).toMatch(/<button[^>]*data-cm-brew-play=""[^>]*disabled=""/);
  });

  it('an ordinary legal deck is still "a legal Commander deck", with no Rule 0 block', async () => {
    const { table } = await fullDeck();
    const html = draw(Finish, { table, open: true });
    expect(html).toContain('A legal Commander deck.');
    expect(html).not.toContain('data-cm-brew-finish-rule0');
    expect(html).not.toContain('Rule 0');
  });

  it('copies the ask through the clipboard helper, and shows the text when it cannot', () => {
    const dialog = source('FinishDialog.jsx');
    expect(dialog).toContain('copyText(ask).then(done => setCopied({ ask, done }))');
    expect(dialog).toContain("{said === false ? <pre className=\"cm-brew-finish__ask-text\">{view.ask}</pre> : null}");
    expect(dialog).toContain('Copied — paste it to your table.');
  });
});

// ─── Taking the list elsewhere (0.99.1) ─────────────────────────────────────

describe('the finish dialog hands the list over for a deck site or a shop', () => {
  it('offers the list for Moxfield by default, to copy or save, for a finished deck', async () => {
    const { table } = await fullDeck();
    const html = draw(Finish, { table, open: true });
    expect(html).toContain('data-cm-brew-export=""');
    expect(html).toContain('Take the list elsewhere');
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*data-cm-brew-export-format="moxfield"/);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*data-cm-brew-export-format="shopping"/);
    expect(html).toContain('data-cm-brew-export-copy=""');
    expect(html).toContain('data-cm-brew-export-save=""');
    expect(html).toContain('For a deck site — the commander under its own header.');
    // The basics switch is the shop's, and the shop is not chosen yet.
    expect(html).not.toContain('data-cm-brew-export-basics');
    // Nothing on this deck is Rule 0, and the export does not say it is.
    expect(html).not.toContain('Rule 0');
  });

  it('is there for an unfinished deck too, and not for an empty one', async () => {
    const { table } = await midDeck();
    expect(draw(Finish, { table, open: true })).toContain('data-cm-brew-export=""');
    const { table: empty } = tableFor();
    expect(draw(Finish, { table: empty, open: true })).not.toContain('data-cm-brew-export');
  });

  it('copies through the clipboard helper and saves through the file helper, showing the text when either cannot', () => {
    const dialog = source('FinishDialog.jsx');
    expect(dialog).toContain('copyText(text).then(ok => setDone({ text, how: \'copy\', ok }))');
    expect(dialog).toContain('saveTextFile(exportFileName(room, format), text)');
    expect(dialog).toContain('{said && !said.ok ? <pre className="cm-brew-finish__ask-text">{text}</pre> : null}');
    expect(dialog).toContain('exportText(room, { format, basics: !(shopping && skipBasics) })');
  });
});
