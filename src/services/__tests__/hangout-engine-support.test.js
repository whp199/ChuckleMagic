// 0.96.0 — the engine index: which cards the rules engine runs.
//
// The index lists only the cards that are NOT fully engine-run, so the whole
// risk is in what it says about a card it does not name. Three things are
// pinned here:
//
//  - THE SHIPPED FILE is an index and nothing more: the engine version and
//    the pool date it needs to be trusted, names in order, under its size
//    bound, and byte for byte what the build script writes.
//  - AN ABSENCE IS ONLY "ENGINE-RUN" FOR A CARD THE POOL HELD. A card printed
//    since, a banned card, a record that never carried a legality: each is
//    "not measured", which is a different word from "works".
//  - THE BUILD takes the level from a card's ability rows and asks the card's
//    bucket only when there are none, and refuses a report it could not turn
//    into an honest index.
//
// The levels are read off real rows of a real coverage report (0.95.0, the
// pool of 2026-11-11) and real cards; `fixtures/hangout-engine-support.json`
// holds the rows and two cards the shared pool lacks.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { SUPPORT_LABELS, loadSupportIndex, supportOf, supportTag } from '../engineSupport';
import { MIN_POOL_SIZE, buildSupportIndex, levelOf, refusalOf, serializeSupportIndex, spellsToAsk } from '../../../scripts/build-engine-support.mjs';
import { isUnreadAbility, isUnreadSpell } from '../../engine/unreadEffects';
import { compileAbilities } from '../../engine/abilities';
import { castableFaces, faceForCast } from '../../engine/castFaces';
import { catalogueCard, catalogueFromLegacy } from '../cardCatalogue';
import { extractCardProperties } from '../scryfall';
import { fixtureCard, fixtureCards, fixtureRaw } from './hangout-fixture';

const SHIPPED_FILE = new URL('../../data/engine-support.json', import.meta.url);
const SHIPPED_TEXT = readFileSync(SHIPPED_FILE, 'utf8');
const SHIPPED = JSON.parse(SHIPPED_TEXT);

const KNOWN = JSON.parse(readFileSync(new URL('../../../scripts/known-faults.json', import.meta.url), 'utf8'));

const REAL = JSON.parse(readFileSync(new URL('./fixtures/hangout-engine-support.json', import.meta.url), 'utf8'));
/** A real card the shared pool lacks: a first printing released two days after the pool date. */
const laterCard = (name) => catalogueCard(REAL.cards.find(card => card.name === name));
/** A card as the match cache hands it back: no price, no rank, no legality, no printing. */
const legacyCard = (name) => catalogueFromLegacy(extractCardProperties(fixtureRaw().find(card => card.name === name)));
const rowFor = (name) => ({ ...REAL.rows.find(row => row.name === name) });
const report = (rows = REAL.rows) => [{ deck: 'EDHREC top 40000 (most-played first)', perCard: rows.map(row => ({ ...row })) }];
const POOL = { version: '0.95.0', poolDate: '2026-11-11', minPoolSize: 0 };
const indexOf = (options = {}) => buildSupportIndex(report(), { ...POOL, ...options });

const STARSCREAM = 'Starscream, Power Hungry // Starscream, Seeker Leader';
const LEVELS = ['full', 'partial', 'none', 'unknown'];
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

describe('the shipped engine index', () => {
  it('says which engine it measured and on what day, and holds nothing else', () => {
    expect(Object.keys(SHIPPED)).toEqual(['app', 'version', 'poolDate', 'poolSize', 'partial', 'none']);
    expect(SHIPPED.app).toBe('ChuckleMagic');
    expect(SHIPPED.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(SHIPPED.poolDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(`${SHIPPED.poolDate}T00:00:00Z`).toISOString().slice(0, 10)).toBe(SHIPPED.poolDate);
  });

  it('is under 600 KB', () => {
    expect(readFileSync(SHIPPED_FILE).length).toBeLessThan(600 * 1000);
  });

  it('covers the whole Commander pool, most of which it has no need to name', () => {
    const listed = Object.keys(SHIPPED.partial).length + SHIPPED.none.length;
    expect(SHIPPED.poolSize).toBeGreaterThanOrEqual(MIN_POOL_SIZE);
    expect(listed).toBeGreaterThan(0);
    expect(listed).toBeLessThan(SHIPPED.poolSize / 2);
  });

  it('gives a partly served card its served and total rows: some of them, never all, and a known fault its sentence', () => {
    for (const [name, row] of Object.entries(SHIPPED.partial)) {
      const [served, total, fault] = row;
      const sound = (row.length === 2 || (row.length === 3 && typeof fault === 'string' && fault.trim() === fault && fault !== '')) && Number.isInteger(served) && Number.isInteger(total) && served > 0 && served < total;
      expect(sound, `${name}: ${JSON.stringify(row)}`).toBe(true);
    }
  });

  it('holds every card of the list of known faults, each with its sentence', () => {
    for (const [name, fault] of Object.entries(KNOWN)) {
      expect(fault, name).toMatch(/^[A-Z"“].{10,160}[.”"]$/);
      expect(SHIPPED.partial[name]?.[2] || (SHIPPED.none.includes(name) ? fault : `${name} is not in the index`), name).toBe(fault);
    }
    const told = Object.entries(SHIPPED.partial).filter(([, row]) => row.length === 3).map(([name]) => name);
    expect(told.filter(name => !(name in KNOWN))).toEqual([]);
    expect(Object.keys(KNOWN)).toEqual(Object.keys(KNOWN).sort(byCodeUnit));
  });

  it('names no card twice, in either list or across the two', () => {
    const names = [...Object.keys(SHIPPED.partial), ...SHIPPED.none].map(name => name.toLowerCase());
    expect(names.every(name => name.trim() === name && name !== '')).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keeps its names in plain order, so the diff between two releases lists the cards that moved", () => {
    expect(Object.keys(SHIPPED.partial)).toEqual(Object.keys(SHIPPED.partial).sort(byCodeUnit));
    expect(SHIPPED.none).toEqual([...SHIPPED.none].sort(byCodeUnit));
  });

  it('is, byte for byte, what the build script writes for it', () => {
    expect(serializeSupportIndex(SHIPPED)).toBe(SHIPPED_TEXT);
  });

  it('loads as that index, once', async () => {
    const index = await loadSupportIndex();
    expect(index).toEqual(SHIPPED);
    expect(await loadSupportIndex()).toBe(index);
  });

  it('calls Sol Ring, Command Tower and the basic lands engine-run', async () => {
    const index = await loadSupportIndex();
    for (const name of ['Sol Ring', 'Command Tower', 'Swamp', 'Forest', 'Wastes']) {
      expect(supportOf(fixtureCard(name), index), name).toEqual({ level: 'full' });
    }
  });

  it('gives every card of the pool a level it has a label and a tag for', async () => {
    const index = await loadSupportIndex();
    const seen = new Set();
    for (const card of fixtureCards()) {
      const support = supportOf(card, index);
      seen.add(support.level);
      expect(LEVELS, card.name).toContain(support.level);
      expect(typeof SUPPORT_LABELS[support.level]).toBe('string');
      expect(supportTag(support)).toMatch(/^engine:(full|none|\?|\d+\/\d+)$/);
      if (support.level === 'partial') expect(support.served).toBeLessThan(support.total);
    }
    // The pool holds two banned cards, which no index vouches for.
    expect(seen.has('full')).toBe(true);
    expect(seen.has('unknown')).toBe(true);
  });
});

describe('loadSupportIndex — when the file cannot be had', () => {
  const EMPTY = { app: 'ChuckleMagic', version: null, poolDate: null, poolSize: 0, partial: {}, none: [] };

  afterEach(() => {
    vi.doUnmock('../../data/engine-support.json');
    vi.resetModules();
  });

  it('answers an empty index when the chunk will not load, under which every card is not measured', async () => {
    vi.resetModules();
    vi.doMock('../../data/engine-support.json', () => { throw new Error('Loading chunk failed'); });
    const fresh = await import('../engineSupport');
    const index = await fresh.loadSupportIndex();
    expect(index).toEqual(EMPTY);
    for (const name of ['Sol Ring', 'Master Chef', STARSCREAM]) {
      expect(fresh.supportOf(fixtureCard(name), index)).toEqual({ level: 'unknown' });
    }
  });

  it.each([
    ['a list', []],
    ["another app's file", { ...indexOf(), app: 'SomethingElse' }],
    ['an index with no pool date', { ...indexOf(), poolDate: undefined }],
    ['an index whose pool date is not a date', { ...indexOf(), poolDate: 'last Wednesday' }],
    ['an index whose lists are the wrong way round', { ...indexOf(), partial: ['Broodlord'], none: { 'Master Chef': true } }],
    ['nothing at all', null]
  ])('answers an empty index for a file that holds %s', async (_label, contents) => {
    vi.resetModules();
    vi.doMock('../../data/engine-support.json', () => ({ default: contents }));
    const fresh = await import('../engineSupport');
    expect(await fresh.loadSupportIndex()).toEqual(EMPTY);
  });

  it('does not remember a failure: the next call asks again', async () => {
    vi.resetModules();
    let broken = true;
    vi.doMock('../../data/engine-support.json', () => {
      if (broken) throw new Error('Loading chunk failed');
      return { default: indexOf() };
    });
    const fresh = await import('../engineSupport');
    expect(await fresh.loadSupportIndex()).toEqual(EMPTY);
    broken = false;
    const index = await fresh.loadSupportIndex();
    expect(index).toEqual(indexOf());
    expect(fresh.supportOf(fixtureCard('Broodlord'), index)).toEqual({ level: 'partial', served: 1, total: 2 });
  });
});

describe('supportOf — a card the index names', () => {
  const index = indexOf();

  it('reads a partly served card with its served and total rows', () => {
    expect(supportOf(fixtureCard(STARSCREAM), index)).toEqual({ level: 'partial', served: 4, total: 7 });
    expect(supportOf(fixtureCard('Broodlord'), index)).toEqual({ level: 'partial', served: 1, total: 2 });
    expect(supportOf(fixtureCard('Lovestruck Beast'), index)).toEqual({ level: 'partial', served: 2, total: 3 });
  });

  it('reads a card no rung serves as needing the judge', () => {
    expect(supportOf(fixtureCard('Master Chef'), index)).toEqual({ level: 'none' });
    expect(supportOf(fixtureCard('Carnivorous Canopy'), index)).toEqual({ level: 'none' });
  });

  it('keeps a listed card at its level whatever the date on the printing', () => {
    const janeway = laterCard('Captain Kathryn Janeway');
    expect([janeway.releasedAt, janeway.reprint]).toEqual(['2026-11-13', false]);
    expect(supportOf(janeway, index)).toEqual({ level: 'partial', served: 1, total: 2 });
  });

  it('reads a listed card off a record that carries nothing but its name', () => {
    expect(supportOf(legacyCard('Master Chef'), index)).toEqual({ level: 'none' });
    expect(supportOf({ name: 'Broodlord' }, index)).toEqual({ level: 'partial', served: 1, total: 2 });
  });

  it('finds a card whatever the case of its name', () => {
    expect(supportOf({ name: STARSCREAM.toUpperCase() }, index)).toEqual({ level: 'partial', served: 4, total: 7 });
    expect(supportOf({ name: '  master chef ' }, index)).toEqual({ level: 'none' });
  });

  it('finds a two-faced card by its front face when that is all the record carries', () => {
    expect(supportOf({ name: 'Starscream, Power Hungry' }, index)).toEqual({ level: 'partial', served: 4, total: 7 });
    expect(supportOf({ name: 'Lovestruck Beast' }, index)).toEqual({ level: 'partial', served: 2, total: 3 });
    // The back face alone is not a name anybody files a card under.
    expect(supportOf({ name: 'Starscream, Seeker Leader' }, index)).toEqual({ level: 'unknown' });
  });

  it('never takes one two-faced card for another that only shares its front face', () => {
    // No such pair is printed today; the record is made up to say what would
    // happen if one were. Its own name is not listed, so it is not Starscream.
    const other = { ...fixtureCard(STARSCREAM), name: 'Starscream, Power Hungry // Starscream, Air Commander' };
    expect(supportOf(other, index)).toEqual({ level: 'full' });
  });

  it('reads an index that files a two-faced card under its front face alone', () => {
    const fronted = { ...index, partial: { 'Starscream, Power Hungry': [4, 7] }, none: ['Lovestruck Beast'] };
    expect(supportOf(fixtureCard(STARSCREAM), fronted)).toEqual({ level: 'partial', served: 4, total: 7 });
    expect(supportOf(fixtureCard('Lovestruck Beast'), fronted)).toEqual({ level: 'none' });
  });
});

describe('supportOf — a card the index does not name', () => {
  const index = indexOf();

  it('calls it engine-run when the pool held it', () => {
    for (const name of ['Sol Ring', 'Meren of Clan Nel Toth', 'Nazgûl', 'Banner of Kinship', 'Malakir Rebirth']) {
      expect(supportOf(fixtureCard(name), index), name).toEqual({ level: 'full' });
    }
  });

  it('counts a reprint dated after the pool as the old card it is', () => {
    const tomb = fixtureCard('Overgrown Tomb');
    expect([tomb.releasedAt, tomb.reprint]).toEqual(['2026-11-13', true]);
    expect(supportOf(tomb, index)).toEqual({ level: 'full' });
    // The same printing, were it the card's first, would prove nothing.
    expect(supportOf({ ...tomb, reprint: false }, index)).toEqual({ level: 'unknown' });
  });

  it('does not vouch for a new card printed after the pool date', () => {
    // The report did measure this one, and found both its rows served: the
    // pool caught it two days before its release. The index cannot tell that
    // absence from a card it never saw, so it says the lesser thing.
    const entity = laterCard('Crystalline Entity');
    expect([entity.releasedAt, entity.reprint, entity.legalCommander]).toEqual(['2026-11-13', false, 'legal']);
    expect(levelOf(rowFor('Crystalline Entity'))).toBe('full');
    expect(supportOf(entity, index)).toEqual({ level: 'unknown' });
  });

  it('counts a card released on the pool date itself as measured', () => {
    const entity = laterCard('Crystalline Entity');
    expect(supportOf(entity, indexOf({ poolDate: '2026-11-12' }))).toEqual({ level: 'unknown' });
    expect(supportOf(entity, indexOf({ poolDate: '2026-11-13' }))).toEqual({ level: 'full' });
    expect(supportOf(entity, indexOf({ poolDate: '2027-01-01' }))).toEqual({ level: 'full' });
  });

  it('does not vouch for a card that is not Commander-legal, however old', () => {
    for (const name of ['Mana Crypt', 'Dockside Extortionist']) {
      const card = fixtureCard(name);
      expect([card.legalCommander, card.reprint]).toEqual(['banned', true]);
      expect(supportOf(card, index), name).toEqual({ level: 'unknown' });
    }
  });

  it('does not vouch for a record that never carried a legality or a date', () => {
    expect(supportOf(legacyCard('Sol Ring'), index)).toEqual({ level: 'unknown' });
    expect(supportOf({ name: 'Sol Ring' }, index)).toEqual({ level: 'unknown' });
    expect(supportOf({ ...fixtureCard('Sol Ring'), reprint: false, releasedAt: '' }, index)).toEqual({ level: 'unknown' });
    expect(supportOf({ ...fixtureCard('Sol Ring'), reprint: false, releasedAt: undefined }, index)).toEqual({ level: 'unknown' });
  });

  it('has no answer without an index, a pool date or a card', () => {
    const ring = fixtureCard('Sol Ring');
    for (const noIndex of [null, undefined, {}, [], 'index', { ...index, poolDate: null }, { ...index, poolDate: 20261111 }]) {
      expect(supportOf(ring, noIndex)).toEqual({ level: 'unknown' });
    }
    for (const noCard of [null, undefined, {}, { name: '' }, { name: '   ' }]) {
      expect(supportOf(noCard, index)).toEqual({ level: 'unknown' });
    }
  });

  it('still reads the listed cards from an index with no pool date', () => {
    expect(supportOf(fixtureCard('Master Chef'), { ...index, poolDate: null })).toEqual({ level: 'none' });
  });

  it('passes over an entry that is not a pair of counts rather than reading it', () => {
    const damaged = { ...index, partial: { ...index.partial, Broodlord: 'half' }, none: [...index.none, null, 7] };
    expect(supportOf(fixtureCard('Broodlord'), damaged)).toEqual({ level: 'full' });
    expect(supportOf(fixtureCard(STARSCREAM), damaged)).toEqual({ level: 'partial', served: 4, total: 7 });
  });

  it('answers with a new object every time and changes neither the card nor the index', () => {
    const frozenIndex = Object.freeze({ ...index, partial: Object.freeze({ ...index.partial }), none: Object.freeze([...index.none]) });
    const card = Object.freeze(fixtureCard(STARSCREAM));
    const first = supportOf(card, frozenIndex);
    first.level = 'full';
    expect(supportOf(card, frozenIndex)).toEqual({ level: 'partial', served: 4, total: 7 });
    expect(supportOf(Object.freeze(fixtureCard('Sol Ring')), frozenIndex)).not.toBe(supportOf(Object.freeze(fixtureCard('Sol Ring')), frozenIndex));
  });
});

describe('the labels and the prompt tag', () => {
  it('words the four levels as what the classifier found, no more', () => {
    expect(SUPPORT_LABELS).toEqual({
      full: 'Engine-run', partial: 'Partly engine-run', none: 'Needs the AI judge', unknown: 'Not measured'
    });
    expect(Object.isFrozen(SUPPORT_LABELS)).toBe(true);
  });

  it('tags a real card of each level', () => {
    const index = indexOf();
    expect(supportTag(supportOf(fixtureCard('Sol Ring'), index))).toBe('engine:full');
    expect(supportTag(supportOf(fixtureCard(STARSCREAM), index))).toBe('engine:4/7');
    expect(supportTag(supportOf(fixtureCard('Master Chef'), index))).toBe('engine:none');
    expect(supportTag(supportOf(fixtureCard('Mana Crypt'), index))).toBe('engine:?');
  });

  it('takes a bare level, and says what it knows of a partial that lost its counts', () => {
    expect(['full', 'partial', 'none', 'unknown'].map(supportTag)).toEqual(['engine:full', 'engine:partial', 'engine:none', 'engine:?']);
    expect(supportTag({ level: 'partial' })).toBe('engine:partial');
    expect(supportTag({ level: 'partial', served: 2, total: 3 })).toBe('engine:2/3');
  });

  it('tags anything it does not recognise as not measured', () => {
    for (const nothing of [null, undefined, {}, '', 'mostly', { level: 'excellent' }, 3]) expect(supportTag(nothing)).toBe('engine:?');
  });
});

describe('build-engine-support — a report row as a level', () => {
  it.each([
    ['Sol Ring', 'full'],
    [STARSCREAM, 'partial'],
    ['Master Chef', 'none'],
    // Every row served under a card bucket that says "nothing at all".
    ['Banner of Kinship', 'full'],
    ['Demonlord of Ashmouth', 'partial'],
    // An executable bucket and not one row served.
    ["Sojourner's Companion", 'none'],
    // No rows at all: the bucket is all there is to go on.
    ['Memnite', 'full'],
    ['Inside Information', 'none']
  ])('%s is %s', (name, level) => {
    expect(levelOf(rowFor(name))).toBe(level);
  });

  it('knows every bucket the coverage report files a card under, and which of them run', () => {
    // The script carries a copy of the report's bucket table, and a copy
    // drifts. This reads the table itself and holds the two in step: a bucket
    // added there and not here fails now, not on release day.
    const source = readFileSync(new URL('../../../scripts/coverage-report.mjs', import.meta.url), 'utf8');
    const table = source.slice(source.indexOf('const BUCKETS = ['), source.indexOf('const EXECUTABLE = '));
    const buckets = [...table.matchAll(/^\s*\['(\w+)', '[^\n]*', (true|false)\],?$/gm)].map(match => [match[1], match[2] === 'true']);
    expect(buckets.length).toBeGreaterThanOrEqual(20);
    expect(buckets.filter(([, runs]) => !runs).map(([bucket]) => bucket))
      .toEqual(['abilityCostOnly', 'staticPartial', 'spellParsedNoEmit', 'spellRefused', 'silent']);
    for (const [bucket, runs] of buckets) {
      const row = { name: 'Memnite', bucket, served: 0, total: 0 };
      expect(levelOf(row), bucket).toBe(runs ? 'full' : 'none');
      expect(() => buildSupportIndex(report([row]), POOL), bucket).not.toThrow();
    }
  });

  it('lets the rows decide and asks the bucket only when there are none', () => {
    expect(rowFor('Banner of Kinship')).toMatchObject({ bucket: 'silent', served: 2, total: 2 });
    expect(rowFor("Sojourner's Companion")).toMatchObject({ bucket: 'statics', served: 0, total: 1 });
    expect(rowFor('Memnite')).toMatchObject({ bucket: 'keywords', served: 0, total: 0 });
    expect(rowFor('Inside Information')).toMatchObject({ bucket: 'spellRefused', served: 0, total: 0 });
  });
});

describe('build-engine-support — a report as the index', () => {
  it('lists the cards that are not fully served, in order, and counts the pool', () => {
    expect(indexOf()).toEqual({
      app: 'ChuckleMagic',
      version: '0.95.0',
      poolDate: '2026-11-11',
      poolSize: 18,
      partial: {
        Broodlord: [1, 2],
        'Captain Kathryn Janeway': [1, 2],
        'Demonlord of Ashmouth': [2, 3],
        "Lovestruck Beast // Heart's Desire": [2, 3],
        [STARSCREAM]: [4, 7]
      },
      none: ['Carnivorous Canopy', 'Inside Information', 'Master Chef', "Sojourner's Companion"]
    });
    expect(Object.keys(indexOf().partial)).toEqual(Object.keys(indexOf().partial).sort(byCodeUnit));
  });

  it('gives the same index whatever order the report ranks the cards in', () => {
    expect(serializeSupportIndex(buildSupportIndex(report([...REAL.rows].reverse()), POOL))).toBe(serializeSupportIndex(indexOf()));
  });

  it('reads the first deck of a report that holds several', () => {
    const several = [report()[0], { deck: 'another deck', perCard: [{ ...rowFor('Sol Ring'), served: 0 }] }];
    expect(buildSupportIndex(several, POOL)).toEqual(indexOf());
  });

  it('writes one card to a line and reads back as itself', () => {
    const text = serializeSupportIndex(indexOf());
    expect(JSON.parse(text)).toEqual(indexOf());
    expect(text.split('\n')).toEqual([
      '{"app":"ChuckleMagic","version":"0.95.0","poolDate":"2026-11-11","poolSize":18,',
      '"partial":{',
      '"Broodlord":[1,2],',
      '"Captain Kathryn Janeway":[1,2],',
      '"Demonlord of Ashmouth":[2,3],',
      '"Lovestruck Beast // Heart\'s Desire":[2,3],',
      `"${STARSCREAM}":[4,7]`,
      '},',
      '"none":[',
      '"Carnivorous Canopy",',
      '"Inside Information",',
      '"Master Chef",',
      '"Sojourner\'s Companion"',
      ']}',
      ''
    ]);
  });

  it('writes an index with nothing to list as a file that still parses', () => {
    const served = buildSupportIndex(report([rowFor('Sol Ring'), rowFor('Swamp')]), POOL);
    expect(served).toMatchObject({ poolSize: 2, partial: {}, none: [] });
    expect(JSON.parse(serializeSupportIndex(served))).toEqual(served);
  });

  it('carries nothing of the report across but names and counts', () => {
    const text = serializeSupportIndex(buildSupportIndex([{ ...report()[0], source: 'wherever the report was read from' }], POOL));
    expect(text).not.toMatch(/DEAD|EDHREC|wherever|bucket|silent/);
  });

  it('refuses a report narrower than the pool, under which an unmeasured card would read as engine-run', () => {
    expect(MIN_POOL_SIZE).toBe(30000);
    expect(() => buildSupportIndex(report(), { version: '0.95.0', poolDate: '2026-11-11' }))
      .toThrow('The report covers 18 cards, not the Commander pool (at least 30000). A card outside it would read as engine-run.');
  });

  it.each([
    ['an object', {}],
    ['an empty list', []],
    ['a deck with no rows', [{ deck: 'the pool' }]],
    ['nothing', undefined]
  ])('refuses %s as not a coverage report', (_label, notAReport) => {
    expect(() => buildSupportIndex(notAReport, POOL)).toThrow(/not a coverage-report --json file/);
  });

  it.each(['11/11/2026', '2026-11-1', '2026-02-31', '2026-13-01', '', undefined, 20261111])('refuses %s as a pool date', (poolDate) => {
    expect(() => buildSupportIndex(report(), { ...POOL, poolDate })).toThrow(/--pool-date must be the day the pool was fetched/);
  });

  it('refuses to build an index that does not say which engine was measured', () => {
    expect(() => buildSupportIndex(report(), { ...POOL, version: '' })).toThrow(/version of the engine/);
    expect(() => buildSupportIndex(report(), { ...POOL, version: undefined })).toThrow(/version of the engine/);
  });

  it('refuses a bucket it has never heard of rather than guess that it runs', () => {
    const rows = [rowFor('Sol Ring'), { ...rowFor('Memnite'), bucket: 'phasingExecutes' }];
    expect(() => buildSupportIndex(report(rows), POOL)).toThrow('The report files Memnite under "phasingExecutes", a bucket this script does not know.');
    expect(() => buildSupportIndex(report([{ ...rowFor('Sol Ring'), bucket: undefined }]), POOL)).toThrow(/bucket this script does not know/);
  });

  it.each([
    ['more rows served than it has', { served: 3, total: 2 }],
    ['half a row', { served: 0.5, total: 2 }],
    ['a negative count', { served: -1, total: 2 }],
    ['no total', { total: undefined }],
    ['counts written as text', { served: '1', total: '2' }]
  ])('refuses a row with %s', (_label, counts) => {
    expect(() => buildSupportIndex(report([{ ...rowFor('Broodlord'), ...counts }]), POOL))
      .toThrow("The report's row for Broodlord has no usable served/total counts.");
  });

  it('refuses a row with no name, and a card listed twice in any case', () => {
    expect(() => buildSupportIndex(report([{ ...rowFor('Broodlord'), name: '  ' }]), POOL)).toThrow('The report has a row with no card name.');
    expect(() => buildSupportIndex(report([rowFor('Broodlord'), { ...rowFor('Broodlord'), name: 'BROODLORD' }]), POOL))
      .toThrow('The report lists BROODLORD twice.');
  });

  it("refuses an index in which a listed card's front face would answer for a fully served card of that name", () => {
    // No such pair is printed today. The second row is made up to say what
    // the build does on the day one is.
    const namesake = { name: 'Starscream, Power Hungry', bucket: 'keywords', served: 1, total: 1, by: ['keywords'] };
    expect(() => buildSupportIndex(report([rowFor(STARSCREAM), namesake]), POOL))
      .toThrow(`${STARSCREAM} would answer for Starscream, Power Hungry, which is fully served`);
    // Were the namesake listed too, each is found under its own name first.
    const listed = buildSupportIndex(report([rowFor(STARSCREAM), { ...namesake, served: 0 }]), POOL);
    expect(supportOf({ name: 'Starscream, Power Hungry' }, listed)).toEqual({ level: 'none' });
    expect(supportOf(fixtureCard(STARSCREAM), listed)).toEqual({ level: 'partial', served: 4, total: 7 });
  });
});

describe('build-engine-support — a spell the engine refuses whole', () => {
  // Rows as a pool report writes them, and the cards' real text.
  const row = (name, bucket, total) => ({ name, bucket, served: total, total });
  const rows = [row('Blood for Bones', 'spellRefused', 3), row('Hidden Strings', 'spellRefused', 1), row('Dark Intimations', 'spellRefused', 2), row('Divination', 'spellExecutes', 1)];
  const engine = { isUnreadSpell, isUnreadAbility, compileAbilities, castableFaces, faceForCast };
  const spell = (name, typeLine, manaCost, rulesText, more = {}) => ({ instanceId: `probe_${name}`, owner: 'player', name, typeLine, manaCost, rulesText, keywords: [], colors: [], ...more });
  const bones = spell('Blood for Bones', 'Sorcery', '{3}{B}', "As an additional cost to cast this spell, sacrifice a creature.\nReturn a creature card from your graveyard to the battlefield, then return another creature card from your graveyard to your hand.");
  const strings = spell('Hidden Strings', 'Sorcery', '{1}{U}', "You may tap or untap target permanent, then you may tap or untap another target permanent.\nCipher (Then you may exile this spell card encoded on a creature you control. Whenever that creature deals combat damage to a player, its controller may cast a copy of the encoded card without paying its mana cost.)");
  const tactics = spell('Guerrilla Tactics', 'Instant', '{1}{R}', 'Guerrilla Tactics deals 2 damage to any target.\nWhen a spell or ability an opponent controls causes you to discard this card, it deals 4 damage to any target.');
  const intimations = spell('Dark Intimations', 'Sorcery', '{2}{U}{B}{R}', 'Each opponent sacrifices a creature or planeswalker of their choice, then discards a card. You return a creature or planeswalker card from your graveyard to your hand, then draw a card.\nWhen you cast a Bolas planeswalker spell, exile this card from your graveyard. That planeswalker enters with an additional loyalty counter on it.');
  const divination = spell('Divination', 'Sorcery', '{2}{U}', 'Draw two cards.');

  it('is asked of the engine itself, and what works without a cast is not lost', () => {
    expect(refusalOf(bones, engine)).toBe('all');
    expect(refusalOf(strings, engine)).toBe('all');
    expect(refusalOf(intimations, engine)).toBe('some');
    // A cast of Guerrilla Tactics deals its damage; the line about discarding it is a row of its own.
    expect(refusalOf(tactics, engine)).toBeNull();
    expect(refusalOf(divination, engine)).toBeNull();
    // Cycling is used from the hand: the card still does that.
    expect(refusalOf({ ...strings, rulesText: `${strings.rulesText}\nCycling {2} ({2}, Discard this card: Draw a card.)` }, engine)).toBe('some');
  });
  it('is never left out of the index, where it would read as engine-run', () => {
    const refused = new Map([bones, strings, intimations, divination].map(card => [card.name, refusalOf(card, engine)]));
    const index = buildSupportIndex(report(rows), { ...POOL, refused });
    expect(index).toMatchObject({ poolSize: 4, partial: { 'Dark Intimations': [1, 2] }, none: ['Blood for Bones', 'Hidden Strings'] });
    expect(supportOf({ name: 'Hidden Strings' }, index).level).toBe('none');
    // One served row is still two parts when only one of them works.
    expect(buildSupportIndex(report([row('Hidden Strings', 'spellExecutes', 1)]), { ...POOL, refused: new Map([['Hidden Strings', 'some']]) }).partial).toEqual({ 'Hidden Strings': [1, 2] });
  });
  it('names a card known to play wrongly though every row is served, with the sentence that says how', () => {
    const known = { 'Sol Ring': 'It makes no mana.', Broodlord: 'Its counters are lost.', 'Master Chef': 'Nothing works.' };
    const index = buildSupportIndex(report(), { ...POOL, known });
    expect(index.partial['Sol Ring']).toEqual([1, 2, 'It makes no mana.']);
    expect(index.partial.Broodlord).toEqual([1, 2, 'Its counters are lost.']);
    expect(index.none).toContain('Master Chef');
    expect(supportOf(fixtureCard('Sol Ring'), index)).toEqual({ level: 'partial', served: 1, total: 2, fault: 'It makes no mana.' });
    expect(serializeSupportIndex(index)).toContain('"Sol Ring":[1,2,"It makes no mana."]');
    expect(indexOf({ known: {} })).toEqual(indexOf());
  });
  it('refuses a known fault for a card it cannot find, and one that says nothing', () => {
    expect(() => indexOf({ known: { 'Sol Rinng': 'It makes no mana.' } })).toThrow(/names Sol Rinng, which the report does not have/);
    expect(() => indexOf({ known: { 'sol ring': 'It makes no mana.' } })).toThrow(/under that name/);
    expect(() => indexOf({ known: { 'Sol Ring': ' ' } })).toThrow(/does not say what is wrong with Sol Ring/);
  });
  it('moves no card that is listed already', () => {
    expect(buildSupportIndex(report(), { ...POOL, refused: new Map([['Broodlord', 'all'], ['Master Chef', 'some']]) })).toEqual(indexOf());
  });
  it('asks about the instants and sorceries the rows call full, on any face, and no others', () => {
    const cards = [{ name: 'Sol Ring', type_line: 'Artifact' }, { name: 'Many Partings', type_line: 'Sorcery' }, { name: 'Bonecrusher Giant // Stomp', type_line: 'Creature — Giant // Instant — Adventure' },
      { name: 'Carnivorous Canopy', type_line: 'Sorcery' }];
    const asked = [row('Sol Ring', 'mana', 1), row('Many Partings', 'spellExecutes', 1), row('Bonecrusher Giant // Stomp', 'spellExecutes', 3), rowFor('Carnivorous Canopy')];
    expect(spellsToAsk(report(asked), cards).map(card => card.name)).toEqual(['Many Partings', 'Bonecrusher Giant // Stomp']);
    expect(() => spellsToAsk(report(asked), cards.slice(0, 1))).toThrow(/The card list has no Many Partings, which the report measured/);
  });
});
