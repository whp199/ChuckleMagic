// 0.96.0 — the Brew Night table as it is first drawn (Stage.jsx and the four
// views under it), and the lines its source must never cross.
//
// There is no DOM runner: each case drives a REAL table on the test world,
// draws the table once to static markup, and reads the markup. Effects do not
// run in such a draw, which is the point — the first frame has to be a
// sensible picture by itself.
//
// What is pinned:
//   - four tabs side by side, and before a commander three doors of equal
//     weight, with ONE way to press "Legends pack";
//   - a sealed pack names none of its cards, a half-turned pack names exactly
//     the turned ones, and a finished one says what it came to;
//   - the hooks a browser drive steers by are on the elements named for them;
//   - nothing here styles a card's picture, borrows a backdrop blur, removes
//     a focus ring, or sets a colour or a layout from an inline style.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import Stage from '../Stage';
import PoolView from '../PoolView';
import SearchView from '../SearchView';
import SpreadView from '../SpreadView';
import { SEARCH_FORM, useCardActions } from '../cardActions';
import { createBrewTable } from '../brewTable';
import { HONEST_LINE } from '../packRevealModel';
import { useHangoutRoom } from '../useHangoutRoom';
import { HoverPreviewContext } from '../../hoverPreview';
import { act } from '../../../services/hangoutRoom';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const here = dirname(fileURLToPath(import.meta.url));
const source = (file) => readFileSync(join(here, '..', file), 'utf8');

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const idleClock = { set: () => 0, clear: () => {} };

const tableFor = (guests = ['liliana', 'nissa', 'jace']) => {
  const world = worldOf();
  const table = createBrewTable({ room: roomFor(guests), deps: world.deps, timers: idleClock });
  return { table, do: table.controller, room: () => table.store.getRoom() };
};

// The table, as the screen seats it: one `brew` read from the table, handed down whole.
function Seated({ table }) {
  return h(Stage, { brew: useHangoutRoom(table) });
}

// One view by itself, showing, with the same tile-dresser the table hands it.
function Viewed({ table, View, extra }) {
  const brew = useHangoutRoom(table);
  const tile = useCardActions(brew);
  return h(View, { brew, tile, active: true, doors: null, onGo: () => {}, ...extra });
}

const draw = (element) => renderToStaticMarkup(h(HoverPreviewContext, { value: () => {} }, element));
const drawTable = (table) => draw(h(Seated, { table }));
const count = (html, piece) => html.split(piece).length - 1;

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the table before anything is on it', () => {
  it('has four tabs side by side, in order, with Packs showing on a new room', () => {
    const html = drawTable(tableFor().table);
    expect(html).toContain('role="tablist"');
    expect([...html.matchAll(/data-cm-brew-tab="(\w+)"/g)].map(found => found[1])).toEqual(['packs', 'spread', 'pool', 'search']);
    expect(count(html, 'role="tab"')).toBe(4);
    expect(count(html, 'aria-selected="true"')).toBe(1);
    expect(html).toMatch(/aria-selected="true"[^>]*data-cm-brew-tab="packs"/);
    expect(count(html, 'role="tabpanel"')).toBe(4);
    expect(html).toContain('data-cm-brew-stage-tab="packs"');
  });

  it('offers three doors, and exactly one way to press the Legends pack', () => {
    const html = drawTable(tableFor().table);
    expect([...html.matchAll(/data-cm-brew-door="(\w+)"/g)].map(found => found[1])).toEqual(['legends', 'ask', 'find']);
    expect(html).toContain('Open a Legends pack');
    expect(html).toContain('Ask the table who should lead');
    expect(html).toContain('Find a commander yourself');
    expect(count(html, 'data-cm-brew-pack-open="legends"')).toBe(1);
    // The rest of the shelf is still one press away, each guest's own pack among it.
    for (const kind of ['brew', 'set', 'shelf']) expect(count(html, `data-cm-brew-pack-open="${kind}"`)).toBe(1);
    expect([...html.matchAll(/data-cm-brew-pack-open="guest" data-by="(\w+)"/g)].map(found => found[1])).toEqual(['liliana', 'nissa', 'jace']);
  });

  it('says what a pack is before one has been opened, and has no card on it yet', () => {
    const html = drawTable(tableFor().table);
    expect(html).toContain(HONEST_LINE);
    expect(html).not.toContain('data-cm-brew-card=');
    expect(html).not.toContain('cm-brew-face');
  });

  it('with a commander and no packs, the shelf is the table: every pack with what it is', async () => {
    const { table, do: go } = tableFor();
    await go.crown(MEREN);
    await go.show('packs');
    const html = drawTable(table);
    expect(html).not.toContain('data-cm-brew-door=');
    expect(html).toContain('Open one, just for fun');
    expect(count(html, 'data-cm-brew-pack-open=')).toBe(7);
    expect(html).toMatch(/data-cm-brew-pack-open="brew"[^>]*data-prominent="true"/);
  });
});

describe('a pack on the table', () => {
  it('sealed: a pouch to tear, and not one of its cards named anywhere on the page', async () => {
    const { table, do: go, room } = tableFor();
    const opened = await go.openPack('brew');
    expect(opened.ok).toBe(true);
    const html = drawTable(table);
    expect(html).toContain(`data-cm-brew-pack="${opened.packId}"`);
    expect(html).toContain('data-cm-brew-pack-state="sealed"');
    expect(count(html, 'data-cm-brew-tear')).toBe(1);
    expect(html).toContain('Tear it open');
    expect(html).not.toContain('data-cm-brew-card=');
    expect(html).not.toContain('cm-brew-face');
    for (const slot of opened.pack.slots) expect(html).not.toContain(room().cards[slot.cardId].id);
    // Neither the tally nor the "Opened" tab gives the sealed pack away.
    expect(html).toContain('Tonight: 1 pack<');
    expect(html).not.toContain('cm-brew-stage__count');
    expect(room().pool.length).toBeGreaterThan(0);
  });

  it('half turned: exactly the turned cards are on the page, one back asks to be turned, and the rest can go at once', async () => {
    const { table, do: go } = tableFor();
    const opened = await go.openPack('brew');
    await go.reveal(opened.packId, 3);
    const html = drawTable(table);
    const total = opened.pack.slots.length;
    expect(html).toContain('data-cm-brew-pack-state="fanned"');
    expect(count(html, 'data-cm-brew-card=')).toBe(3);
    expect(count(html, 'data-face="up"')).toBe(3);
    expect(count(html, 'data-face="down"')).toBe(total - 3);
    expect(count(html, 'data-cm-brew-flip-next')).toBe(1);
    expect(count(html, 'data-cm-brew-flip-all')).toBe(1);
    expect(html).toContain(`3 of ${total} turned`);
    expect(html).toContain(`aria-label="Turn the next card: 4 of ${total}"`);
    expect(count(html, 'data-cm-brew-tear')).toBe(0);
  });

  it('done: every card face up with its buttons, what the pack came to, and the honest line under it', async () => {
    const { table, do: go, room } = tableFor();
    await go.crown(MEREN);
    const opened = await go.openPack('brew');
    await go.revealAll(opened.packId);
    const html = drawTable(table);
    const total = opened.pack.slots.length;
    expect(html).toContain('data-cm-brew-pack-state="done"');
    expect(count(html, 'data-face="up"')).toBe(total);
    expect(count(html, 'data-cm-brew-flip-next')).toBe(0);
    expect(html).toMatch(/data-cm-brew-pull[^>]*>.*This pack: about \$\d/s);
    expect(html).toMatch(/Tonight: 1 pack, about \$/);
    expect(html).toContain(HONEST_LINE);
    expect(html).toContain('data-cm-brew-act="add"');
    expect(room().packs[0].revealed).toBe(total);
  });

  it('a guest\'s own pack is brought once: opened, it is off the shelf', async () => {
    const { table, do: go } = tableFor();
    await go.crown(MEREN);
    const opened = await go.openPack('guest', { by: 'nissa' });
    expect(opened.ok).toBe(true);
    const html = drawTable(table);
    expect([...html.matchAll(/data-cm-brew-pack-open="guest" data-by="(\w+)"/g)].map(found => found[1])).toEqual(['liliana', 'jace']);
    expect(html).toContain('Nissa&#x27;s pack');
  });
});

describe('the three grids', () => {
  it('On the table: what was asked for as the heading, each card with its ref, a held-up card with its guest', async () => {
    const { table, do: go, room } = tableFor();
    await go.crown(MEREN);
    await go.ask('ramp');
    const spread = room().spread;
    expect(spread.cards.length).toBeGreaterThan(0);
    const html = draw(h(Viewed, { table, View: SpreadView }));
    expect(html).toContain(`data-cm-brew-spread="${spread.id}"`);
    expect(html).toMatch(/<h3[^>]*>Ramp<\/h3>/);
    expect(count(html, 'data-cm-brew-ref="')).toBe(spread.cards.length);
    expect(html).toContain('data-cm-brew-ref="c1"');
    expect(count(html, 'data-cm-brew-card=')).toBe(spread.cards.length);
    // Whatever a guest is holding up carries their dot and takes their offer.
    const held = room().offers.filter(offer => offer.status === 'open' && offer.kind === 'add' && spread.cards.some(one => one.cardId === offer.cardId));
    expect(count(html, 'data-state="held"')).toBe(held.length);
    if (held.length) expect(html).toContain('is holding this up');
    expect(html).toContain('data-cm-brew-ask="missing"');
  });

  it('On the table, with nothing dealt: one warm line and what to do next', async () => {
    const { table, do: go } = tableFor();
    await go.crown(MEREN);
    // The table deals for a new commander at once; this is the table after that has been cleared away.
    table.store.dispatch(act.spreadClear());
    const html = draw(h(Viewed, { table, View: SpreadView }));
    expect(html).toContain('Ask for something — or open a pack.');
    expect(html).toContain('Open a pack');
    expect(html).toContain('Search any card');
  });

  it('Opened: only what has been turned over, with the filters and the sort', async () => {
    const { table, do: go } = tableFor();
    await go.crown(MEREN);
    const opened = await go.openPack('brew');
    const before = draw(h(Viewed, { table, View: PoolView }));
    expect(before).toContain('Nothing opened yet.');
    await go.reveal(opened.packId, 5);
    const html = draw(h(Viewed, { table, View: PoolView }));
    expect(html).toMatch(/<h3[^>]*>5 cards<\/h3>/);
    expect(count(html, 'data-cm-brew-card=')).toBe(5);
    expect(html).toContain('data-cm-brew-pool-filter="fits"');
    expect(html).toContain('data-cm-brew-pool-filter="role:ramp"');
    expect(html).toContain('data-cm-brew-pool-sort');
    expect(count(html, 'aria-pressed="false"')).toBeGreaterThan(8);
  });

  it('Any card: a big box, the chips, "within the brief" on — and tiles on their way rather than an empty table', () => {
    const { table } = tableFor();
    const html = draw(h(Viewed, { table, View: SearchView, extra: { form: SEARCH_FORM, onForm: () => {} } }));
    expect(html).toContain('role="search"');
    expect(html).toContain('data-cm-brew-search=');
    expect(html).toContain('cm-brew-field--big');
    for (const chip of ['role:ramp', 'role:draw', 'role:removal', 'role:wipe', 'role:land', 'role:win', 'type:creature', 'commander', 'within']) {
      expect(html).toContain(`data-cm-brew-search-chip="${chip}"`);
    }
    expect(html).toMatch(/aria-pressed="true"[^>]*data-cm-brew-search-chip="within"/);
    expect(html).toMatch(/aria-pressed="false"[^>]*data-cm-brew-search-chip="commander"/);
    expect(html).toContain('cm-brew-grid__ghost');
  });

  it('a view that is not showing draws nothing at all', () => {
    const { table } = tableFor();
    expect(draw(h(Viewed, { table, View: SearchView, extra: { active: false, form: SEARCH_FORM, onForm: () => {} } }))).toBe('');
    expect(draw(h(Viewed, { table, View: PoolView, extra: { active: false } }))).toBe('');
    expect(draw(h(Viewed, { table, View: SpreadView, extra: { active: false } }))).toBe('');
  });

  it('a room left in the deck view is picked up on what the guests dealt, or on the search box', async () => {
    const { table, do: go } = tableFor();
    await go.show('build');
    expect(drawTable(table)).toContain('data-cm-brew-stage-tab="search"');
    await go.crown(MEREN);
    await go.ask('ramp');
    expect(drawTable(table)).toContain('data-cm-brew-stage-tab="spread"');
  });
});

// 0.97.0 — Rule 0 at the table: the Any-card box and the third door, drawn
// with the switch off (exactly as before) and on.
describe('the Any-card box and Rule 0', () => {
  const searching = (table, form = SEARCH_FORM) => draw(h(Viewed, { table, View: SearchView, extra: { form, onForm: () => {} } }));
  const tagOf = (html, chip) => (html.match(new RegExp(`<button[^>]*data-cm-brew-search-chip="${chip}"[^>]*>`)) || [''])[0];

  it('off: no "Outside the format" chip, the chips say what they always said, and the scope is the Commander list', () => {
    const { table } = tableFor();
    const html = searching(table, { ...SEARCH_FORM, within: false });
    expect(html).not.toContain('data-cm-brew-search-chip="outside"');
    expect(tagOf(html, 'within')).toContain('title="On: the brief&#x27;s rules narrow the search. Off: every Commander-legal card."');
    expect(tagOf(html, 'commander')).not.toContain('title=');
    expect(html).toContain('Searching every Commander-legal card');
    // A chip left pressed is no chip at all while the switch is off.
    expect(searching(table, { ...SEARCH_FORM, outside: true })).not.toContain('data-cm-brew-search-chip="outside"');
  });

  it('on: the chip is there, off until pressed, and every line says the whole game', async () => {
    const { table, do: go } = tableFor();
    await go.setRuleZero(true);
    const html = searching(table, { ...SEARCH_FORM, within: false });
    expect(tagOf(html, 'outside')).toMatch(/aria-pressed="false"/);
    expect(html).toContain('Outside the format');
    expect(tagOf(html, 'within')).toContain('every card in the game');
    expect(tagOf(html, 'commander')).toMatch(/planeswalkers too/);
    expect(html).toContain('Searching every card in the game');
    expect(html).not.toContain('Commander-legal');
    const outside = searching(table, { ...SEARCH_FORM, within: false, outside: true });
    expect(tagOf(outside, 'outside')).toMatch(/aria-pressed="true"/);
    expect(outside).toContain('Searching only cards the format keeps out');
  });

  it('the way to Rule 0 is one button that switches it on, under an empty answer and under a named search', () => {
    const view = source('SearchView.jsx');
    expect(count(view, 'data-cm-brew-rule0-offer=""')).toBe(1);
    expect(view).toContain('onClick={ruleZero}');
    expect(view).toContain('const ruleZero = () => controller.setRuleZero?.(true);');
    // Both places draw the same offer, each only while Rule 0 is off.
    expect(view).toContain('{words.offer ? offerRule0 : null}');
    expect(view).toMatch(/answered && cards\.length > 0 && words\.foot \? <div className="cm-brew-find__foot">\{offerRule0\}<\/div>/);
    // Where the search looks is said in one place, true either way.
    expect(view).not.toContain('every Commander-legal card');
    expect(view).not.toContain('or not legal');
  });

  it('the third door says any card can lead once Rule 0 is on — and the doors stay three, in order', async () => {
    const { table, do: go } = tableFor();
    expect(drawTable(table)).toContain('Search every card that can lead a deck. The whole game is on the table.');
    await go.setRuleZero(true);
    const html = drawTable(table);
    expect([...html.matchAll(/data-cm-brew-door="(\w+)"/g)].map(found => found[1])).toEqual(['legends', 'ask', 'find']);
    expect(html).toContain('Rule 0 is on: any card but a land can lead, if the table agrees.');
    expect(html).not.toContain('Search every card that can lead a deck.');
  });

  it('the table lets go of "Outside the format" when Rule 0 goes off, while drawing', () => {
    const stage = source('Stage.jsx');
    expect(stage).toContain('if (!rule0 && nextForm.outside) nextForm = { ...nextForm, outside: false };');
    // Not chased with an effect: no effect body in the file sets the form.
    const effects = stage.split('useEffect(').slice(1).map(rest => rest.slice(0, rest.indexOf('}, [')));
    expect(effects.length).toBeGreaterThan(0);
    effects.forEach(body => expect(body).not.toContain('setForm'));
  });
});

describe('lines the source does not cross', () => {
  const JSX = ['Stage.jsx', 'PackStage.jsx', 'SpreadView.jsx', 'PoolView.jsx', 'SearchView.jsx'];
  const CSS = ['Stage.css', 'PackStage.css'];

  it('an inline style only ever sets a custom property', () => {
    for (const file of JSX) {
      const styles = [...source(file).matchAll(/style=\{([^\n]*?)\}(?=[\s>/])/g)].map(found => found[1]);
      for (const style of styles) {
        // With the quoted names and template strings taken out, no bare property name may be left.
        const bare = style.replace(/'[^']*'/g, "''").replace(/`[^`]*`/g, '``');
        expect(bare, `${file}: ${style}`).not.toMatch(/[{,]\s*[A-Za-z][\w]*\s*:/);
        expect(style, `${file}: ${style}`).toMatch(/'--[\w-]+'/);
      }
    }
  });

  it('no rule touches a card\'s picture, blurs a backdrop, removes a focus ring or brings a colour of its own', () => {
    for (const file of CSS) {
      const css = source(file).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css, file).not.toContain('cm-brew-face__img');
      expect(css, file).not.toMatch(/backdrop-filter/);
      expect(css, file).not.toMatch(/(?<![\w-])filter\s*:/);
      expect(css, file).not.toMatch(/outline\s*:\s*(?:none|0)\b/);
      expect(css, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, file).not.toMatch(/\brgba?\(/);
    }
  });

  it('every keyframe is the room\'s own, and every animation names one that exists', () => {
    const shared = source('brew.css');
    const known = new Set([...CSS.map(source), shared].flatMap(css => [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(found => found[1])));
    for (const file of CSS) {
      const css = source(file).replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, name] of css.matchAll(/@keyframes\s+([\w-]+)/g)) expect(name, file).toMatch(/^cmBrew[A-Z]/);
      for (const [, value] of css.matchAll(/animation\s*:\s*([^;}]+)/g)) {
        const name = value.trim().split(/\s+/)[0];
        expect(known.has(name), `${file}: animation ${name}`).toBe(true);
      }
    }
  });

  it('only transform and opacity are ever animated', () => {
    for (const file of CSS) {
      const css = source(file).replace(/\/\*[\s\S]*?\*\//g, '');
      for (const [, body] of css.matchAll(/@keyframes\s+[\w-]+\s*\{((?:[^{}]*\{[^{}]*\})+)\s*\}/g)) {
        const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map(found => found[1]);
        expect(props.filter(prop => prop !== 'transform' && prop !== 'opacity'), `${file}: ${body.trim().slice(0, 60)}`).toEqual([]);
      }
    }
  });

  it('the pouch is drawn, not borrowed: the one picture in the Packs tab is a set\'s icon in the list of sets', () => {
    const packs = source('PackStage.jsx');
    expect(count(packs, '<img')).toBe(1);
    expect(packs).toMatch(/<img src=\{set\.iconSvgUri\} alt="" width="16" height="16"/);
    const pouch = packs.slice(packs.indexOf('function Pouch('), packs.indexOf('// A pack named in a sentence'));
    expect(pouch).not.toContain('<img');
    for (const file of ['Stage.jsx', 'SpreadView.jsx', 'PoolView.jsx', 'SearchView.jsx']) expect(source(file), file).not.toContain('<img');
  });

  it('a face-down card\'s tile is not mounted: the face is drawn only when the room says it is up', () => {
    const packs = source('PackStage.jsx');
    expect(packs).toContain('{up ? <div className="cm-brew-pack__up"><CardFace {...face} /></div> : null}');
    expect(packs).toContain('const up = index < turned && Boolean(card);');
    // Turning is the controller's: the screen keeps no count of its own.
    expect(packs).not.toMatch(/useState\([^)]*revealed/);
    expect(count(packs, 'controller.reveal(')).toBeGreaterThanOrEqual(3);
  });

  it('every tile\'s buttons come from the one place', () => {
    for (const file of ['PackStage.jsx', 'SpreadView.jsx', 'PoolView.jsx', 'SearchView.jsx']) {
      const text = source(file);
      expect(text, file).not.toMatch(/controller\.(?:add|crown|bench|remove|take|pass)\(/);
      expect(text, file).not.toContain('admitCard');
      expect(text, file).toMatch(/\btile\(/);
    }
    expect(count(source('Stage.jsx'), 'useCardActions(brew)')).toBe(1);
  });
});
