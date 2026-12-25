// 0.101.0 — a whole deck against the engine's card list
// (services/deckSupport.js), and the note a deck slot draws from it
// (components/DeckSupportNote.jsx, rendered to static markup).
//
// What must hold: every card is played, listed, not measured or not looked
// up, and the counts add up; nothing is called supported on a guess; the
// commander heads the list, then the worst; and the sentences fit the setup.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { summarizeDeckSupport, supportHeadline, supportMeaning, gapLabel, cardWithCount, cardRun, judgeMode } from '../deckSupport';
import { DeckSupportView } from '../../components/DeckSupportNote';
import { extractCardProperties } from '../scryfall';
import { buildCompleteCard } from '../deckImport';
import { parseDecklist, declaredCommanders } from '../decklist';
import { PRESETS } from '../presetDecks';
import SHIPPED from '../../data/engine-support.json';

const INDEX = {
  app: 'ChuckleMagic', version: '1.0.0', poolDate: '2026-11-11', poolSize: 100,
  partial: { 'Mostly Fine': [3, 4], 'Barely There': [1, 5], 'Fire // Ice': [1, 2], 'Half Commander': [2, 3] },
  none: ['Zero Card', 'Another Zero', 'Front Side // Back Side']
};
const printing = (name, over = {}) => ({ name, legalCommander: 'legal', releasedAt: '2020-01-01', reprint: false, ...over });
const names = (...list) => list.map(name => ({ name }));
const known = (over = {}) => (name) => (name in over ? over[name] : printing(name));
const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

describe('summarizeDeckSupport', () => {
  it('heads the list with the commander, then what the engine plays nothing of, then the smallest share', () => {
    const cards = names('Island', 'Mostly Fine', 'Zero Card', 'Half Commander', 'Barely There', 'Another Zero', 'Sol Ring');
    const summary = summarizeDeckSupport({ cards, leaders: ['Half Commander'], index: INDEX, recordOf: known() });
    expect(summary.gaps.map(g => g.name)).toEqual(['Half Commander', 'Another Zero', 'Zero Card', 'Barely There', 'Mostly Fine']);
    expect(summary.gaps.map(g => g.leader)).toEqual([true, false, false, false, false]);
    expect(summary).toMatchObject({ total: 7, gapCount: 5, unmeasuredCount: 0, uncheckedCount: 0 });
  });

  it('counts copies, so the counts add up to the deck', () => {
    const cards = names(...Array(30).fill('Island'), ...Array(3).fill('Zero Card'), 'New Card', 'New Card', 'Old Cache');
    const recordOf = known({ 'New Card': printing('New Card', { releasedAt: '2027-02-01' }), 'Old Cache': { name: 'Old Cache' } });
    const summary = summarizeDeckSupport({ cards, index: INDEX, recordOf });
    expect(summary).toMatchObject({ total: 36, gapCount: 3, unmeasuredCount: 2, uncheckedCount: 1 });
    expect(summary.gaps.map(cardWithCount)).toEqual(['3 × Zero Card']);
  });

  it('finds a double-faced or split card by its front name, its full name, and before anything is fetched', () => {
    for (const [asked, level] of [['Front Side', 'none'], ['Front Side // Back Side', 'none'], ['Fire', 'partial'], ['Fire // Ice', 'partial']]) {
      const bare = summarizeDeckSupport({ cards: names(asked), index: INDEX });
      expect([asked, bare.gaps.map(g => g.level)]).toEqual([asked, [level]]);
    }
    // The record knows the whole name, and the list then shows it.
    const summary = summarizeDeckSupport({ cards: names('Fire'), leaders: ['Fire'], index: INDEX, recordOf: () => printing('Fire // Ice') });
    expect(summary.gaps).toEqual([{ name: 'Fire // Ice', count: 1, level: 'partial', served: 1, total: 2, leader: true }]);
  });

  it('never calls a card supported on a guess: an old record is "not looked up", a new or banned card "not measured"', () => {
    const recordOf = known({
      'Old Cache': { name: 'Old Cache', typeLine: 'Artifact' },
      'New Card': printing('New Card', { releasedAt: '2027-02-01' }),
      'Banned Card': printing('Banned Card', { legalCommander: 'banned' }),
      'New Reprint': printing('New Reprint', { releasedAt: '2027-02-01', reprint: true })
    });
    const summary = summarizeDeckSupport({ cards: names('Old Cache', 'New Card', 'Banned Card', 'New Reprint'), index: INDEX, recordOf });
    expect(summary.unchecked.map(c => c.name)).toEqual(['Old Cache']);
    expect(summary.unmeasured.map(c => c.name)).toEqual(['Banned Card', 'New Card']);
    expect(summary.gaps).toEqual([]);
    // Nobody has looked anything up yet: a listed card is known, the rest are not.
    const before = summarizeDeckSupport({ cards: names('Zero Card', 'Sol Ring'), index: INDEX });
    expect([before.gapCount, before.uncheckedCount]).toEqual([1, 1]);
  });

  it('an empty deck, a blank name and a missing index are not errors', () => {
    expect(summarizeDeckSupport({ cards: [], index: INDEX }).total).toBe(0);
    expect(summarizeDeckSupport({ cards: names('', '  '), index: INDEX }).total).toBe(0);
    expect(summarizeDeckSupport({ cards: names('Zero Card'), index: null }).uncheckedCount).toBe(1);
  });
});

describe('the sentences', () => {
  const of = (cards, extra = {}) => summarizeDeckSupport({ cards: names(...cards), index: INDEX, recordOf: known(), ...extra });
  it('says how many, and that the commander is one of them', () => {
    expect(supportHeadline(of(['Zero Card', 'Sol Ring', 'Island']))).toBe('1 of 3 cards is not fully supported');
    expect(supportHeadline(of(['Zero Card', 'Mostly Fine', 'Island'], { leaders: ['Zero Card'] }))).toBe('2 of 3 cards are not fully supported, including the commander');
    expect(supportHeadline(of(['Zero Card', 'Mostly Fine', 'Island'], { leaders: ['Zero Card', 'Mostly Fine'] }))).toBe('2 of 3 cards are not fully supported, including both commanders');
  });
  it('is calm about a deck with no gaps, and claims nothing while cards are still being looked up', () => {
    expect(supportHeadline(of(['Sol Ring', 'Island']))).toBe('The rules engine plays all 2 cards itself.');
    expect(supportHeadline(of(['Sol Ring', 'Island']), { final: false })).toBe('');
    expect(supportHeadline(of(['Zero Card', 'Island']), { final: false })).toBe('1 of 2 cards is not fully supported so far');
    expect(supportHeadline(summarizeDeckSupport({ cards: [], index: INDEX }))).toBe('');
  });
  it('keeps "not measured" its own answer', () => {
    const recordOf = known({ 'New Card': printing('New Card', { releasedAt: '2027-02-01' }) });
    expect(supportHeadline(of(['New Card', 'Island'], { recordOf }))).toBe('1 of 2 cards is not measured');
    expect(supportHeadline(of(['New Card', 'Zero Card', 'Island'], { recordOf }))).toBe('1 of 3 cards is not fully supported; 1 not measured');
    expect(supportHeadline(of(['Old Cache', 'Zero Card'], { recordOf: () => null }))).toBe('1 of 2 cards is not fully supported; 1 could not be checked');
  });
  it('with no connection, says the cards could not be checked — not that anything is wrong with them', () => {
    const summary = of(Array.from({ length: 30 }, (_, i) => `Card ${i + 10}`), { recordOf: () => null });
    expect(supportHeadline(summary)).toBe('30 of 30 cards could not be checked');
    expect(cardRun(summary.unchecked)).toBe('Card 10, Card 11, Card 12, Card 13, Card 14, Card 15, Card 16, Card 17, Card 18, Card 19, Card 20, Card 21 and 18 more');
    expect(cardRun([{ name: 'A', count: 1 }, { name: 'B', count: 3 }])).toBe('A, 3 × B');
  });
  it('says what a gap means in the current setup', () => {
    expect(judgeMode(null)).toBe('none');
    expect(judgeMode({ provider: 'practice', apiKey: 'kept' })).toBe('practice');
    expect(judgeMode({ provider: 'custom' })).toBe('ai');
    expect(supportMeaning('ai')).toBe('The AI judge will rule on what the engine does not play.');
    expect(supportMeaning('practice')).toBe('In Practice Mode, what the engine does not play does nothing on its own.');
    expect(supportMeaning('none')).toBe('No AI is connected, so what the engine does not play does nothing on its own.');
  });
  it('labels a card the judge must rule on as Brew Night does, and a partly served one by its share', () => {
    expect(gapLabel({ level: 'none' })).toBe('Needs the AI judge');
    expect(gapLabel({ level: 'partial', served: 2, total: 3 })).toBe('Engine runs 2 of 3 parts');
  });
  it('says of a card known to play wrongly what goes wrong, in place of a share of its parts', () => {
    const index = { ...INDEX, partial: { ...INDEX.partial, 'Odd Counter': [1, 2, 'Nobody is asked to pay.'] } };
    const { gaps } = summarizeDeckSupport({ cards: names('Odd Counter', 'Island'), index, recordOf: known() });
    expect(gaps).toEqual([{ name: 'Odd Counter', count: 1, level: 'partial', served: 1, total: 2, fault: 'Nobody is asked to pay.', leader: false }]);
    expect(gapLabel(gaps[0])).toBe('Known fault: Nobody is asked to pay.');
  });
});

describe('the note', () => {
  const draw = (cards, props = {}, extra = {}) => renderToStaticMarkup(createElement(DeckSupportView, {
    summary: summarizeDeckSupport({ cards: names(...cards), index: INDEX, recordOf: known(), ...extra }),
    judge: 'practice', final: true, resolved: true, open: false, onToggle() {}, ...props
  }));
  it('closed: the count and what it means; open: every card, in order', () => {
    const deck = ['Island', 'Mostly Fine', 'Zero Card'];
    const closed = draw(deck, {}, { leaders: ['Mostly Fine'] });
    expect(closed).toContain('2 of 3 cards are not fully supported, including the commander');
    expect(closed).toContain('In Practice Mode, what the engine does not play does nothing on its own.');
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).not.toContain('Zero Card');
    const open = draw(deck, { open: true, judge: 'ai' }, { leaders: ['Mostly Fine'] });
    expect(open).toContain('The AI judge will rule on what the engine does not play.');
    expect(open).toContain('<li><span>Mostly Fine<em>Commander</em></span><span>Engine runs 3 of 4 parts</span></li><li><span>Zero Card</span><span>Needs the AI judge</span></li>');
    expect(open).toContain('It does not prove that every interaction works.');
  });
  it('a deck with no gaps gets one plain line: no button, no list, no warning about a mode', () => {
    const html = draw(['Sol Ring', 'Island']);
    expect(html).toBe('<p class="deck-support" data-cm-deck-support="full">The rules engine plays all 2 cards itself.</p>');
  });
  it('draws nothing while there is nothing to say yet', () => {
    expect(draw(['Sol Ring'], { final: false }, { recordOf: () => null })).toBe('');
  });
  it('is under the deck in the duel’s slots and in a pod’s cards, and Start does not read it', () => {
    expect(read('../../components/SeatCard.jsx')).toContain('<DeckSupportNote s={s} judge={judge} />');
    const home = read('../../components/HomeScreen.jsx');
    expect(home.split('judge={judge}').length - 1).toBe(3);                    // you, the opponent, the pod's cards
    expect(home).toContain('const ready = Object.keys(sides).every(id => sides[id].status === \'ready\');');
    // The index is its own chunk, asked for after the first frame.
    expect(read('../../components/DeckSupportNote.jsx')).not.toMatch(/import .*engine-support\.json/);
  });
});

describe('the records it reads', () => {
  const raw = { id: 'x', name: 'Any Card', type_line: 'Artifact', oracle_text: '', legalities: { commander: 'legal' }, released_at: '2024-05-01', reprint: true };
  it('a card fetched from now on says which printing it is, and a card at the table does not carry that', () => {
    const record = extractCardProperties(raw);
    expect(record).toMatchObject({ legalCommander: 'legal', releasedAt: '2024-05-01', reprint: true });
    expect(summarizeDeckSupport({ cards: names('Any Card'), index: INDEX, recordOf: () => record })).toMatchObject({ gapCount: 0, unmeasuredCount: 0, uncheckedCount: 0 });
    expect(Object.keys(buildCompleteCard('Any Card', record)).filter(key => ['legalCommander', 'releasedAt', 'reprint'].includes(key))).toEqual([]);
  });
});

describe('every preset against the shipped index', () => {
  it.each(Object.keys(PRESETS))('%s: the names alone already find its gaps, and with printings every card is answered for', (key) => {
    const cards = parseDecklist(PRESETS[key].decklist).map(name => ({ name }));
    const leaders = declaredCommanders(PRESETS[key].decklist);
    const before = summarizeDeckSupport({ cards, leaders, index: SHIPPED });
    const after = summarizeDeckSupport({ cards, leaders, index: SHIPPED, recordOf: (name) => printing(name) });
    expect(after.total).toBe(cards.length);
    expect(after.gaps).toEqual(before.gaps);
    expect([after.unmeasuredCount, after.uncheckedCount]).toEqual([0, 0]);
    expect(after.gapCount).toBeLessThan(after.total / 2);
  });
});

describe('topping up a cache from an older version', () => {
  let api, cache;
  const key = (name) => 'scryfall_card_v3_' + name.toLowerCase().replace(/[^a-z0-9]/g, '');
  beforeEach(async () => {
    vi.useFakeTimers(); vi.resetModules(); cache = new Map();
    vi.stubGlobal('localStorage', { getItem: name => cache.get(name) ?? null, setItem: (name, value) => cache.set(name, value), removeItem: name => cache.delete(name) });
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => ({ ok: true, status: 200, json: async () => ({
      data: JSON.parse(init.body).identifiers.map(({ name }) => ({ id: name, name, type_line: 'Artifact', legalities: { commander: 'legal' }, released_at: '2020-01-01' })), not_found: [] }) })));
    api = await import('../scryfall');
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const warm = async (...args) => { const pending = api.warmMatchCache(...args); await vi.runAllTimersAsync(); return pending; };

  it('asks again only for the records with no printing, and only when asked to', async () => {
    cache.set(key('Old Cache'), JSON.stringify({ name: 'Old Cache', typeLine: 'Artifact', imageUrl: '' }));
    cache.set(key('New Cache'), JSON.stringify({ ...printing('New Cache'), typeLine: 'Artifact', imageUrl: '' }));
    await warm(['Old Cache', 'New Cache']);
    expect(fetch).not.toHaveBeenCalled();
    expect(await warm(['Old Cache', 'New Cache'], { printing: true })).toEqual({ ok: true, notFound: [], fetched: 1 });
    expect(JSON.parse(fetch.mock.calls[0][1].body).identifiers).toEqual([{ name: 'Old Cache' }]);
    expect(api.hasPrinting(api.readCachedCard('Old Cache'))).toBe(true);
    await warm(['Old Cache', 'New Cache'], { printing: true });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
