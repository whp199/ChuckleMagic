// 0.96.0 — the first frame of Brew Night's shell: the lobby, the brief on the
// table, the brief's bar, the screen's frame and the room's own crash
// fallback, drawn to markup with no DOM (effects do not run here, so this is
// also the proof that each draws something sensible before any of them has).
//
// What is pinned:
//   - the lobby opens with the roster, nobody chosen, and three doors that
//     are shut and say why — and with a remembered couch, those guests are
//     MARKED (pressed, and the word "Coming"), never somebody the roster does
//     not know;
//   - a brief being dealt lies face down and says it is being checked; a
//     brief dealt shows its three parts, each with a way to deal it again,
//     the probe's sentence, and a handshake;
//   - the bar says how the deck stands against every rule in words as well
//     as tone, shows a guest's proposal with a tick and a cross, and counts
//     the cards added anyway;
//   - the screen boots to the lobby inside the frame, with the app's
//     disclaimer word for word;
//   - the room's crash fallback offers Reload and Back to home, and nothing
//     that erases anything.
//
// The other three columns are stood in for: this file is about the shell.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

vi.mock('../Couch', async () => {
  const react = await import('react');
  return { default: () => react.createElement('div', { 'data-standin': 'couch' }) };
});
vi.mock('../Stage', async () => {
  const react = await import('react');
  return { default: () => react.createElement('div', { 'data-standin': 'stage' }) };
});
vi.mock('../DeckBench', async () => {
  const react = await import('react');
  return { default: () => react.createElement('div', { 'data-standin': 'bench' }) };
});
vi.mock('../FinishDialog', async () => {
  const react = await import('react');
  return { default: () => react.createElement('div', { 'data-standin': 'finish' }) };
});

import BriefBar, { RuleMenu, RuleZeroPop, RuleZeroSwitch } from '../BriefBar';
import BriefDeal from '../BriefDeal';
import HangoutScreen from '../HangoutScreen';
import Lobby, { ListDialog } from '../Lobby';
import ErrorBoundary from '../../ErrorBoundary';
import { HoverPreviewContext } from '../../hoverPreview';
import { createBrewTable } from '../brewTable';
import { useHangoutRoom } from '../useHangoutRoom';
import { dealBrief } from '../../../services/hangoutConstraints';
import { act } from '../../../services/hangoutRoom';
import { OPPONENTS } from '../../../services/opponents';
import { ruleMenu } from '../briefModel';
import { catalogueCard } from '../../../services/cardCatalogue';
import { fixtureCard, fixtureCards } from '../../../services/__tests__/hangout-fixture';
import { roomFor, worldOf } from '../../../services/__tests__/hangout-table-fixture';

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');

const HOME = readFileSync(fileURLToPath(new URL('../../HomeScreen.jsx', import.meta.url)), 'utf8');

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
const count = (text, needle) => text.split(needle).length - 1;
// Every opening tag that carries an attribute, as text.
const tagsWith = (html, attr) => html.match(new RegExp(`<[a-z0-9]+[^>]*\\s${attr}(?:=|\\s|>)[^>]*>`, 'g')) || [];
const tagOf = (html, attr, value) => tagsWith(html, attr).find(tag => tag.includes(`${attr}="${value}"`)) || '';

// What the lobby reads at its first draw, and nothing else.
const storageWith = (items = {}) => {
  const held = new Map(Object.entries(items));
  return { getItem: (key) => (held.has(key) ? held.get(key) : null), setItem: (key, value) => { held.set(key, String(value)); }, removeItem: (key) => { held.delete(key); } };
};

const draw = (node) => renderToStaticMarkup(createElement(HoverPreviewContext, { value: () => {} }, node));

// A table on the test world, with no clock of its own and no real timers.
const tableFor = (guests = ['liliana', 'nissa']) => createBrewTable({
  room: roomFor(guests),
  deps: worldOf().deps,
  timers: { set: () => 0, clear: () => {} }
});

// The screen's one reading of a table, taken the way a component takes it.
function WithBrew({ table, children }) {
  return children(useHangoutRoom(table));
}
const drawWith = (table, render) => draw(createElement(WithBrew, { table }, render));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night shell test.'); }));
  vi.stubGlobal('localStorage', storageWith());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the lobby, before anything has loaded', () => {
  it('shows the roster with nobody chosen, and three doors shut with the reason', () => {
    const html = draw(createElement(Lobby, { onEnter: () => {} }));
    expect(count(html, 'data-cm-brew-lobby')).toBe(1);
    const tiles = tagsWith(html, 'data-cm-brew-guest');
    expect(tiles.length).toBe(OPPONENTS.length);
    expect(tiles.every(tile => tile.includes('aria-pressed="false"'))).toBe(true);
    for (const persona of OPPONENTS) expect(html).toContain(`data-cm-brew-guest="${persona.id}"`);

    const doors = tagsWith(html, 'data-cm-brew-start');
    expect(doors.map(door => /data-cm-brew-start="([a-z]+)"/.exec(door)[1])).toEqual(['brief', 'free', 'list']);
    expect(doors.every(door => /\sdisabled=""/.test(door) && door.includes('aria-describedby="cm-brew-lobby-couch"'))).toBe(true);
    expect(html).toContain('Nobody yet — pick one to three planeswalkers above.');
    expect(html).not.toContain('data-cm-brew-resume');
    // What the room is, said honestly and up front.
    expect(html).toContain('any card in the game');
    expect(html).toContain('simulated packs');
  });

  it('marks a remembered couch — pressed, and in a word — and opens the doors', () => {
    vi.stubGlobal('localStorage', storageWith({ hangout_last_guests: 'liliana,somebody-deleted,nissa' }));
    const html = draw(createElement(Lobby, { onEnter: () => {} }));
    for (const id of ['liliana', 'nissa']) {
      expect(tagOf(html, 'data-cm-brew-guest', id)).toContain('aria-pressed="true"');
    }
    expect(tagsWith(html, 'data-cm-brew-guest').filter(tile => tile.includes('aria-pressed="true"')).length).toBe(2);
    expect(count(html, '>Coming<')).toBe(2);
    expect(html).toContain('Liliana and Nissa are coming.');
    expect(tagsWith(html, 'data-cm-brew-start').every(door => !/\sdisabled=""/.test(door))).toBe(true);
    // The primary door is the one the table deals.
    expect(tagOf(html, 'data-cm-brew-start', 'brief')).toContain('cm-brew-btn--primary');
    expect(tagOf(html, 'data-cm-brew-start', 'free')).not.toContain('cm-brew-btn--primary');
  });

  it('a browser that will not hand over its storage still gets a lobby', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    const html = draw(createElement(Lobby, { onEnter: () => {} }));
    expect(tagsWith(html, 'data-cm-brew-guest').length).toBe(OPPONENTS.length);
  });

  it('a full couch says so on the tiles that cannot be invited', () => {
    vi.stubGlobal('localStorage', storageWith({ hangout_last_guests: 'liliana,nissa,jace' }));
    const html = draw(createElement(Lobby, { onEnter: () => {} }));
    expect(html).toContain('Liliana, Nissa and Jace are coming — a full couch.');
    expect(count(html, 'data-blocked="true"')).toBe(OPPONENTS.length - 3);
    expect(count(html, '>Couch is full<')).toBe(OPPONENTS.length - 3);
  });
});

describe('a brief on the table', () => {
  const controller = { dealBrief: () => Promise.resolve({ ok: true }), acceptBrief: () => {}, skipBrief: () => {} };

  it('lies face down while it is being checked, and nothing can be shaken on', () => {
    const html = draw(createElement(BriefDeal, { brew: { controller, pendingBrief: null } }));
    const parts = tagsWith(html, 'data-cm-brew-brief-part');
    expect(parts.map(part => /data-cm-brew-brief-part="([a-z]+)"/.exec(part)[1])).toEqual(['boundary', 'theme', 'twist']);
    expect(parts.every(part => part.includes('data-face="down"'))).toBe(true);
    expect(html).toContain('checking it can be built…');
    expect(html).toContain('cm-brew-dots');
    expect(html).toContain('aria-busy="true"');
    expect(tagsWith(html, 'data-cm-brew-brief-accept')[0]).toMatch(/\sdisabled=""/);
    expect(tagsWith(html, 'data-cm-brew-brief-redeal').every(button => /\sdisabled=""/.test(button))).toBe(true);
  });

  it('turns up as three parts, each with its rules and a way to deal it again', () => {
    const dealt = dealBrief(7, { locked: { boundary: 'pocket-change', theme: 'zombies', twist: 'no-staples' } });
    const pendingBrief = { ...dealt, probe: { state: 'ok', commanders: 37, cards: 1237 }, redeals: 1 };
    const html = draw(createElement(BriefDeal, { brew: { controller, pendingBrief } }));

    expect(html).toContain('Pocket Change Zombies');
    expect(tagsWith(html, 'data-cm-brew-brief-part').every(part => part.includes('data-face="up"'))).toBe(true);
    for (const said of ['Pocket Change', 'Zombies', 'No Staples', '$1 a card', 'Zombie tribal — 25 or more', 'No top 300']) expect(html).toContain(said);
    for (const family of ['boundary', 'theme', 'twist']) {
      expect(tagOf(html, 'data-cm-brew-brief-redeal', family)).not.toMatch(/\sdisabled=""/);
    }
    expect(html).toContain('Buildable — 37 commanders and about 1,200 cards fit.');
    expect(html).toContain('data-cm-brew-brief-probe="ok"');
    expect(html).toContain('dealt again once');
    expect(tagsWith(html, 'data-cm-brew-brief-accept')[0]).not.toMatch(/\sdisabled=""/);
    expect(html).toContain('Shake on it');
    expect(html).toContain('Skip the brief');
    expect(html).toContain('aria-busy="false"');
  });

  it('says so when the brief is tight, or could not be checked', () => {
    const dealt = dealBrief(7);
    const tight = draw(createElement(BriefDeal, { brew: { controller, pendingBrief: { ...dealt, probe: { state: 'tight', commanders: 3, cards: null }, redeals: 2 } } }));
    expect(tight).toContain('Tight — only 3 commanders fit; deal again?');
    expect(tight).toContain('data-cm-brew-brief-probe="tight"');
    const blind = draw(createElement(BriefDeal, { brew: { controller, pendingBrief: { ...dealt, probe: { state: 'unknown', commanders: null, cards: null }, redeals: 0 } } }));
    expect(blind).toContain('Could not check (offline)');
    // Not being able to check is not a reason to refuse the handshake.
    expect(tagsWith(blind, 'data-cm-brew-brief-accept')[0]).not.toMatch(/\sdisabled=""/);
  });
});

describe('the brief’s bar', () => {
  it('with no rules says so, and offers the way to add one', () => {
    const html = drawWith(tableFor(), (brew) => createElement(BriefBar, { brew }));
    expect(html).toContain('No rules yet');
    expect(count(html, 'data-cm-brew-rule-add')).toBe(1);
    expect(tagsWith(html, 'data-cm-brew-rule').length).toBe(0);
  });

  it('says how the deck stands against each rule, in words as well as tone', async () => {
    const table = tableFor();
    const { controller } = table;
    await controller.setRule({ kind: 'budget', params: { total: 50 } });
    await controller.setRule({ kind: 'perCard', params: { max: 1 } });
    await controller.setRule({ kind: 'theme', params: { key: 'graveyard', goal: 20 } });
    await controller.crown(MEREN, { override: true });
    await controller.add(SOL_RING, { override: true });
    table.store.dispatch(act.offersPost({
      offers: [{
        id: 'offer-rule', beat: 2, by: 'liliana', kind: 'rule', cardId: null, rule: { kind: 'rarity', params: { max: 'uncommon' }, by: 'liliana' },
        name: null, why: 'Rares are for people with no imagination.', role: null, votes: {}, status: 'open', refusal: null
      }]
    }));

    const html = drawWith(table, (brew) => createElement(BriefBar, { brew }));
    const chips = tagsWith(html, 'data-cm-brew-rule');
    expect(chips.map(chip => /data-cm-brew-rule="([a-zA-Z]+)"/.exec(chip)[1])).toEqual(['budget', 'perCard', 'theme']);

    // The budget holds: a meter and "about" a sum.
    expect(tagOf(html, 'data-cm-brew-rule', 'budget')).toContain('data-state="ok"');
    expect(html).toMatch(/about \$\d/);
    // A dollar a card is broken by both cards: toned, AND said.
    const over = tagOf(html, 'data-cm-brew-rule', 'perCard');
    expect(over).toContain('data-tone="over"');
    expect(over).toContain('Sol Ring');   // the room's whole sentence is the tooltip
    expect(html).toContain('2 break it');
    expect(html).toContain(', broken');
    // The theme is not there yet: dashed, AND counted.
    expect(tagOf(html, 'data-cm-brew-rule', 'theme')).toContain('data-tone="short"');
    expect(html).toMatch(/\d+ \/ 20/);
    expect(html).toContain(', not there yet');

    // A guest's proposal: dashed, with a tick and a cross that are buttons.
    expect(tagOf(html, 'data-cm-brew-rule-ghost', 'rarity')).toContain('data-tone="ghost"');
    expect(html).toContain('Commons and uncommons?');
    expect(tagOf(html, 'data-cm-brew-rule-take', 'offer-rule')).toMatch(/^<button/);
    expect(tagOf(html, 'data-cm-brew-rule-pass', 'offer-rule')).toMatch(/^<button/);

    // The cards added anyway are counted.
    expect(html).toMatch(/data-cm-brew-exceptions="\d+"/);
    expect(html).toMatch(/\d+ exceptions?</);
    // Nothing is open at the first draw.
    expect(html).not.toContain('role="dialog"');
  });

  it('with a brief waiting on the table, points at it instead', async () => {
    const table = tableFor();
    await table.controller.dealBrief();
    const html = drawWith(table, (brew) => createElement(BriefBar, { brew }));
    expect(html).toContain('A brief is on the table');
  });
});

describe('the screen', () => {
  const props = { aiConfig: { provider: 'practice' }, onExit: () => {}, onOpenPreferences: () => {}, onOpenSetup: () => {} };

  it('boots to the lobby, inside the frame', () => {
    const html = draw(createElement(HangoutScreen, props));
    expect(count(html, 'data-cm-brew=""')).toBe(1);
    expect(html).toContain('cm-brew-screen');
    expect(count(html, 'data-cm-brew-lobby')).toBe(1);
    expect(count(html, 'data-cm-brew-exit')).toBe(1);
    // No room, so none of the room's columns and no view.
    expect(html).not.toContain('data-standin');
    expect(html).not.toContain('data-cm-brew-view');
    expect(html).toContain('Practice Mode');
    expect(html).not.toContain('Practice Mode (built-in AI)</');
  });

  it('says when no AI is set up, by name and not by a dot alone', () => {
    const html = draw(createElement(HangoutScreen, { ...props, aiConfig: null }));
    expect(tagsWith(html, 'data-cm-brew-provider')[0]).toContain('data-set="no"');
    expect(html).toContain('Not configured');
  });

  it('carries the app’s disclaimer word for word, and what a pack and a price are', () => {
    const html = oneLine(draw(createElement(HangoutScreen, props)).replace(/&#x27;/g, '\''));
    const said = oneLine(/(ChuckleMagic is an unofficial[\s\S]*?Card data and images from Scryfall\.)/.exec(HOME)[1]);
    expect(said.length).toBeGreaterThan(200);
    expect(html).toContain(said);
    expect(html).toContain('Packs are simulated: a random pool. Prices are approximate, from Scryfall\'s daily data.');
  });
});

describe('the room’s crash fallback', () => {
  const fallen = (variant, onExit = () => {}) => {
    const boundary = new ErrorBoundary({ variant, onExit, children: null });
    boundary.state = { hasError: true, error: new Error('the lantern went out'), errorInfo: null, copied: false };
    return { boundary, html: renderToStaticMarkup(boundary.render()) };
  };

  it('says the room is saved, and offers Reload and Back to home only', () => {
    const { html } = fallen('hangout');
    expect(html).toContain('Brew Night hit a snag.');
    expect(html).toContain('Your room is saved as of the last change.');
    expect(html).toContain('the lantern went out');
    expect(html.match(/<button/g).length).toBe(2);
    expect(tagsWith(html, 'data-cm-brew-error-reload').length).toBe(1);
    expect(tagsWith(html, 'data-cm-brew-error-home').length).toBe(1);
    for (const never of ['Reset Cache', 'Full reset', 'erases', 'Copy Diagnostics']) expect(html).not.toContain(never);
  });

  it('goes home through the screen’s own exit, and stands the boundary back up', () => {
    const onExit = vi.fn();
    const { boundary } = fallen('hangout', onExit);
    const set = vi.fn();
    boundary.setState = set;
    boundary.handleExit();
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith({ hasError: false, error: null, errorInfo: null });
  });

  it('leaves the table’s own fallback as it was', () => {
    const { html } = fallen(undefined);
    expect(html).toContain('Spellcasting Interrupted (Runtime Error)');
    expect(html).toContain('Reset Cache &amp; Reload');
    expect(html).toContain('Full reset');
    expect(html).not.toContain('Brew Night');
  });

  it('draws its children when nothing has gone wrong', () => {
    const boundary = new ErrorBoundary({ variant: 'hangout', children: 'the room' });
    expect(boundary.render()).toBe('the room');
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// The table's switch sits in the "+ rule" menu as a section of its own, and
// while it is on the bar says so with a tag that counts what it lets in. It
// is never a rule chip or a preset: the counts the drive and the other tests
// steer by do not move.

const RULE0 = JSON.parse(readFileSync(fileURLToPath(new URL('../../../services/__tests__/fixtures/hangout-rule0.json', import.meta.url)), 'utf8')).cards.map(catalogueCard);
const TASHA = RULE0.find(one => one.name === 'Tasha, Unholy Archmage');
const LOTUS = RULE0.find(one => one.name === 'Black Lotus');

const widerTable = () => createBrewTable({
  room: roomFor(['liliana', 'nissa']),
  deps: worldOf({ cards: [...fixtureCards(), ...RULE0] }).deps,
  timers: { set: () => 0, clear: () => {} }
});

/** Rule 0 on, Tasha leading, Black Lotus and Sol Ring in. */
const ruleZeroTable = async () => {
  const table = widerTable();
  await table.controller.setRuleZero(true);
  await table.controller.crown(TASHA);
  await table.controller.add(LOTUS);
  await table.controller.add(SOL_RING);
  return table;
};

describe('Rule 0 in the brief’s bar', () => {
  it('says nothing of it while it is off', () => {
    const html = drawWith(tableFor(), (brew) => createElement(BriefBar, { brew }));
    expect(tagsWith(html, 'data-cm-brew-rule0')).toEqual([]);
    expect(html).not.toContain('Rule 0');
  });

  it('while it is on, a tag that counts the cards in by it — and is no rule chip', async () => {
    const table = await ruleZeroTable();
    const html = drawWith(table, (brew) => createElement(BriefBar, { brew }));
    const [tag] = tagsWith(html, 'data-cm-brew-rule0');
    expect(tag).toMatch(/^<button/);
    expect(tag).toContain('data-cm-brew-rule0-count="2"');
    expect(tag).toContain('aria-haspopup="dialog"');
    expect(tag).toContain('aria-expanded="false"');
    expect(tag).toContain('data-cm-brew-pop-trigger=""');
    expect(tag).toContain('title="The table plays Rule 0: 2 cards are in by its leave."');
    expect(html).toContain('Rule 0 · 2');
    // Not a rule, not an exception.
    expect(tagsWith(html, 'data-cm-brew-rule').length).toBe(0);
    expect(tagsWith(html, 'data-cm-brew-exceptions').length).toBe(0);
    expect(html).toContain('No rules yet');
    // The bare word while nothing needs it.
    const bare = widerTable();
    await bare.controller.setRuleZero(true);
    const quiet = drawWith(bare, (brew) => createElement(BriefBar, { brew }));
    expect(tagsWith(quiet, 'data-cm-brew-rule0')[0]).toContain('data-cm-brew-rule0-count="0"');
    expect(quiet).toMatch(/>Rule 0<\/button>/);
  });

  it('the menu holds the switch in a section of its own after the families, and the presets are as they were', async () => {
    const off = drawWith(tableFor(), (brew) => createElement(RuleMenu, { brew, onClose: () => {} }));
    const presets = ruleMenu([]).flatMap(family => family.presets);
    expect(tagsWith(off, 'data-cm-brew-rule-preset').length).toBe(presets.length);
    const toggles = tagsWith(off, 'data-cm-brew-rule0-toggle');
    expect(toggles).toHaveLength(1);
    expect(toggles[0]).toMatch(/^<button/);
    expect(toggles[0]).toContain('aria-pressed="false"');
    expect(toggles[0]).not.toMatch(/data-cm-brew-rule-preset|data-cm-brew-rule=/);
    expect(off).toContain('aria-label="The table"');
    // After every family.
    expect(off.indexOf('aria-label="The table"')).toBeGreaterThan(off.indexOf('aria-label="Twist"'));
    expect(off).toContain('Your table has to agree to them');

    const on = widerTable();
    await on.controller.setRuleZero(true);
    const html = drawWith(on, (brew) => createElement(RuleZeroSwitch, { brew }));
    expect(tagsWith(html, 'data-cm-brew-rule0-toggle')[0]).toContain('aria-pressed="true"');
  });

  it('the tag opens the cards with their reasons, the ask to copy, and the way off with its warning', async () => {
    const table = await ruleZeroTable();
    const html = drawWith(table, (brew) => createElement(RuleZeroPop, { brew, onClose: () => {} }));
    expect(html).toContain('Rule 0 is on');
    expect(html).toContain('<strong>Commander: Tasha, Unholy Archmage</strong>');
    expect(html).toContain('an Arena-only card, not legal in Commander; not a card the rules let lead');
    expect(html).toContain('<strong>Black Lotus</strong>');
    expect(html).toContain('banned in Commander');
    expect(tagsWith(html, 'data-cm-brew-rule0-card').length).toBe(2);
    expect(tagsWith(html, 'data-cm-brew-rule0-ask')[0]).toMatch(/^<button/);
    expect(html).toContain('2 cards will step out to the Maybe board.');
    const off = tagsWith(html, 'data-cm-brew-rule0-off')[0];
    expect(off).toMatch(/^<button/);
    expect(off).toContain('title="2 cards will step out to the Maybe board."');
    // Nothing to ask for, nothing to copy — and nothing to warn of.
    const bare = widerTable();
    await bare.controller.setRuleZero(true);
    const quiet = drawWith(bare, (brew) => createElement(RuleZeroPop, { brew, onClose: () => {} }));
    expect(tagsWith(quiet, 'data-cm-brew-rule0-ask')).toEqual([]);
    expect(quiet).not.toContain('will step out');
    expect(tagsWith(quiet, 'data-cm-brew-rule0-off').length).toBe(1);
  });
});

describe('Rule 0 at the list door', () => {
  it('the list dialog has one quiet switch, off, and no hint before anything is pasted', () => {
    const html = draw(createElement(ListDialog, { onClose: () => {}, onBring: () => {} }));
    const toggles = tagsWith(html, 'data-cm-brew-lobby-rule0');
    expect(toggles).toHaveLength(1);
    expect(toggles[0]).toMatch(/^<button/);
    expect(toggles[0]).toContain('aria-pressed="false"');
    expect(html).toContain('This list needs Rule 0');
    expect(html).not.toContain('data-cm-brew-lobby-rule0-hint');
  });

  it('the lobby itself draws no Rule 0 before a saved night says it plays it', () => {
    const html = draw(createElement(Lobby, { onEnter: () => {} }));
    expect(html).not.toContain('Rule 0');
  });
});
