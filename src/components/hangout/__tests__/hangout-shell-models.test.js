// 0.96.0 — the sums behind Brew Night's lobby and its brief (lobbyModel.js,
// briefModel.js). No DOM and no React: these are the small decisions a click
// handler would otherwise make by eye.
//
// What is pinned:
//   - a couch seats three: a fourth guest changes nothing and says why, and a
//     guest the roster does not know never sits down as somebody else;
//   - the three doors are shut, with a reason, until somebody is coming — and
//     none of them is "open packs";
//   - a room is minted from a clock and dice it is HANDED, the same pair
//     making the same room, and the development hook reads its request the
//     way the lobby would have chosen it;
//   - a rule's chip keeps its state in a word as well as a tone, cut to what
//     a 52-pixel bar has room for, with the room's whole sentence as its
//     tooltip — and every preset on the menu is a rule the room accepts,
//     worded by the room;
//   - the probe's sentence begins with what it found.
import { describe, it, expect } from 'vitest';
import {
  LAST_GUESTS_KEY, MAX_GUESTS, agoLabel, couchLine, deckChoices, doorsFor, enterSpecOf, guestsToStore, importSummary, knownGuests,
  listCardCount, listRuleZeroHint, mintRoom, nightTitle, parseGuests, providerPill, roomCardOf, scriptedView, sweptLine, toggleGuest
} from '../lobbyModel';
import {
  BRIEF_FAMILIES, RULE_ZERO_LINE, chipView, copyText, dealCards, editorOf, exceptionsOf, ghostRules, lockedBut, probeLine, redealLine, ruleMenu,
  ruleSource, ruleWith, ruleZeroView, saveTextFile, seatWord, themeChoices, themeRule, tribeRule
} from '../briefModel';
import { chipsOf, ruleZeroOf } from '../useHangoutRoom';
import { BRIEF_PARTS, CONSTRAINT_KINDS, dealBrief, normalizeConstraint } from '../../../services/hangoutConstraints';
import { act, roomReducer, roomSummary } from '../../../services/hangoutRoom';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';
import { START, roomFor } from '../../../services/__tests__/hangout-table-fixture';

const KNOWN = new Set(['jace', 'liliana', 'chandra', 'nissa']);
const isKnown = (id) => KNOWN.has(id);

const MEREN = fixtureCard('Meren of Clan Nel Toth');
const SOL_RING = fixtureCard('Sol Ring');

// A room with a brief, a commander and one card over a dollar added anyway.
const briefedRoom = () => [
  act.briefSet({
    title: 'Pocket Change Graveyard',
    constraints: [
      { kind: 'perCard', params: { max: 1 } },
      { kind: 'budget', params: { total: 50 } },
      { kind: 'theme', params: { key: 'graveyard', goal: 20 } }
    ],
    by: 'brief'
  }),
  act.deckCrown({ cardId: MEREN.id, by: 'player', source: 'player', override: true, cards: [MEREN] }),
  act.deckAdd({ cardId: SOL_RING.id, by: 'player', source: 'player', override: true, cards: [SOL_RING] })
].reduce(roomReducer, roomFor(['liliana', 'nissa']));

describe('the couch', () => {
  it('seats three and no more — a fourth changes nothing and says the couch is full', () => {
    expect(MAX_GUESTS).toBe(3);
    expect(toggleGuest([], 'jace')).toEqual({ guests: ['jace'], full: false });
    expect(toggleGuest(['jace', 'liliana'], 'jace')).toEqual({ guests: ['liliana'], full: false });
    expect(toggleGuest(['jace', 'liliana', 'nissa'], 'chandra')).toEqual({ guests: ['jace', 'liliana', 'nissa'], full: true });
    // Somebody already coming can always stay home, full couch or not.
    expect(toggleGuest(['jace', 'liliana', 'nissa'], 'nissa')).toEqual({ guests: ['jace', 'liliana'], full: false });
    expect(toggleGuest(['jace'], '')).toEqual({ guests: ['jace'], full: false });
  });

  it('remembers the last couch as one flat key, and reads back only what it wrote', () => {
    expect(LAST_GUESTS_KEY).toBe('hangout_last_guests');
    expect(guestsToStore(['liliana', 'nissa'])).toBe('liliana,nissa');
    expect(parseGuests('liliana, nissa,,liliana')).toEqual(['liliana', 'nissa']);
    expect(parseGuests('a,b,c,d')).toEqual(['a', 'b', 'c']);
    expect(parseGuests(null)).toEqual([]);
    expect(parseGuests(42)).toEqual([]);
  });

  it('never seats a guest the roster does not know', () => {
    expect(knownGuests(['liliana', 'somebody-deleted', 'jace'], isKnown)).toEqual(['liliana', 'jace']);
    expect(knownGuests(['nobody'], isKnown)).toEqual([]);
  });

  it('says who is coming, and what to do when nobody is', () => {
    expect(couchLine([])).toMatch(/^Nobody yet — pick one to three/);
    expect(couchLine(['Liliana'])).toBe('Liliana is coming.');
    expect(couchLine(['Liliana', 'Nissa'])).toBe('Liliana and Nissa are coming.');
    expect(couchLine(['Liliana', 'Nissa', 'Jace'])).toBe('Liliana, Nissa and Jace are coming — a full couch.');
  });
});

describe('the three ways in', () => {
  it('are a brief, an idea and a list — shut with a reason until somebody is coming', () => {
    const shut = doorsFor(0);
    expect(shut.map(door => door.entry)).toEqual(['brief', 'free', 'list']);
    expect(shut.every(door => door.disabled && door.why === 'Pick at least one guest first.')).toBe(true);
    const open = doorsFor(2);
    expect(open.every(door => !door.disabled && door.why === '')).toBe(true);
    expect(open.filter(door => door.primary).map(door => door.entry)).toEqual(['brief']);
  });

  it('each says in a line what happens, and none of them sells or opens a pack', () => {
    for (const door of doorsFor(1)) {
      expect(door.line.length).toBeGreaterThan(40);
      expect(`${door.title} ${door.line} ${door.cta}`).not.toMatch(/\b(buy|purchase|booster|pack)\b/i);
    }
  });
});

describe('a saved night as a card', () => {
  it('reads the room summary: a name, the guests, how far, who leads, how long ago', () => {
    const room = briefedRoom();
    const card = roomCardOf(roomSummary(room), { now: START + 3 * 60 * 60 * 1000 });
    expect(card).toMatchObject({
      id: room.id, title: 'Pocket Change Graveyard', guests: ['liliana', 'nissa'], count: 2, progress: '2 of 100', fill: 0.02,
      leader: 'Led by Meren of Clan Nel Toth', when: '3 hours ago'
    });
  });

  it('never shows a blank: an unnamed, leaderless room still reads as a night', () => {
    const card = roomCardOf(roomSummary(roomFor(['jace'])), { now: START });
    expect(card.title).toBe('An unnamed night');
    expect(card.leader).toBe('No commander yet');
    expect(card.progress).toBe('0 of 100');
    expect(card.when).toBe('just now');
  });

  it('counts time in the words a person would use', () => {
    const at = Date.parse('2026-11-27T19:00:00.000Z');
    const ago = (ms) => agoLabel(at - ms, at);
    expect(ago(20 * 1000)).toBe('just now');
    expect(ago(60 * 1000)).toBe('1 minute ago');
    expect(ago(25 * 60 * 1000)).toBe('25 minutes ago');
    expect(ago(60 * 60 * 1000)).toBe('1 hour ago');
    expect(ago(30 * 60 * 60 * 1000)).toBe('yesterday');
    expect(ago(6 * 24 * 60 * 60 * 1000)).toBe('6 days ago');
    expect(ago(40 * 24 * 60 * 60 * 1000)).toBe('2026-10-18');
    expect(agoLabel('not a date', at)).toBe('');
    expect(agoLabel('2026-11-27T18:00:00.000Z', at)).toBe('1 hour ago');
  });
});

describe('minting a room, and the development hook', () => {
  it('the same clock and dice make the same room; different dice, a different one', () => {
    const one = mintRoom({ guests: ['liliana', 'nissa'], now: START, roll: 0.25 });
    const two = mintRoom({ guests: ['liliana', 'nissa'], now: START, roll: 0.25 });
    const other = mintRoom({ guests: ['liliana', 'nissa'], now: START, roll: 0.75 });
    expect(one).toEqual(two);
    expect(other.id).not.toBe(one.id);
    expect(other.seed).not.toBe(one.seed);
    expect(one.id).toMatch(/^room_[0-9a-z]+_[0-9a-z]{6}$/);
    expect(one.guests).toEqual(['liliana', 'nissa']);
    expect(one.view).toBe('packs');
    expect(one.createdAt).toBe(new Date(START).toISOString());
  });

  it('keeps a seed it is given, and never seats more than three', () => {
    const room = mintRoom({ guests: ['a', 'b', 'c', 'd', 'a'], seed: 7, now: START, roll: 0.5 });
    expect(room.seed).toBe(7);
    expect(room.guests).toEqual(['a', 'b', 'c']);
  });

  it('reads a request as the lobby would have chosen it', () => {
    expect(enterSpecOf({ guests: ['liliana', 'ghost', 'jace'], seed: 9, entry: 'brief' }, { isKnown }))
      .toEqual({ ok: true, entry: 'brief', guests: ['liliana', 'jace'], seed: 9, listText: '', room: null });
    // No entry named: the door that deals nothing and fetches nothing.
    expect(enterSpecOf({ guests: ['nissa'] }, { isKnown }).entry).toBe('free');
    expect(enterSpecOf({ guests: ['nissa'], entry: 'list', listText: '1 Sol Ring' }, { isKnown }).listText).toBe('1 Sol Ring');
    // A list is only carried through the list door.
    expect(enterSpecOf({ guests: ['nissa'], entry: 'free', listText: '1 Sol Ring' }, { isKnown }).listText).toBe('');
  });

  it('resumes a saved room handed to it, whatever entry was asked for', () => {
    const room = roomFor(['liliana', 'nissa']);
    const how = enterSpecOf({ room, entry: 'brief', guests: ['jace'] }, { isKnown });
    expect(how).toMatchObject({ ok: true, entry: 'resume', guests: ['liliana', 'nissa'] });
    expect(how.room).toBe(room);
    // "resume" with nothing to resume is not an entry.
    expect(enterSpecOf({ guests: ['jace'], entry: 'resume' }, { isKnown }).entry).toBe('free');
  });

  it('refuses a room with nobody the roster knows in it', () => {
    expect(enterSpecOf({ guests: ['ghost'] }, { isKnown })).toEqual({ ok: false, error: expect.stringMatching(/one to three guests/) });
    expect(enterSpecOf(null, { isKnown }).ok).toBe(false);
  });
});

describe('the header', () => {
  it('names the night: the deck, else the brief, else its leader, else "A new night"', () => {
    const fresh = roomFor(['jace']);
    expect(nightTitle(fresh)).toBe('A new night');
    const crowned = roomReducer(fresh, act.deckCrown({ cardId: MEREN.id, by: 'player', source: 'player', cards: [MEREN] }));
    expect(nightTitle(crowned)).toBe('Meren of Clan Nel Toth');
    expect(nightTitle(briefedRoom())).toBe('Pocket Change Graveyard');
    expect(nightTitle(roomReducer(briefedRoom(), act.deckRename({ name: 'Second Helpings' })))).toBe('Second Helpings');
  });

  it('shortens the provider to its name for the pill', () => {
    expect(providerPill('Practice Mode (built-in AI)')).toBe('Practice Mode');
    expect(providerPill('OpenRouter (google/gemini-3.8-flash)')).toBe('OpenRouter');
    expect(providerPill('Google Gemini')).toBe('Google Gemini');
    expect(providerPill('')).toBe('Not configured');
  });

  it('says why the guests are on their script, and offers only a way back that exists', () => {
    const ai = { calls: 3, cap: 60 };
    expect(scriptedView({ scripted: false, aiConfig: { provider: 'gemini' }, ai })).toEqual({ show: false, label: '', why: '', reconnect: false, more: false });
    expect(scriptedView({ scripted: true, aiConfig: null, ai })).toMatchObject({ show: true, reconnect: false, more: false, why: expect.stringMatching(/^No AI is set up/) });
    expect(scriptedView({ scripted: true, aiConfig: { provider: 'practice' }, ai })).toMatchObject({ reconnect: false, more: false, why: expect.stringMatching(/^Practice Mode/) });
    expect(scriptedView({ scripted: true, aiConfig: { provider: 'gemini' }, ai })).toMatchObject({ reconnect: true, more: false, why: expect.stringMatching(/stopped answering/) });
    expect(scriptedView({ scripted: true, aiConfig: { provider: 'gemini' }, ai: { calls: 60, cap: 60 } }))
      .toMatchObject({ reconnect: false, more: true, why: expect.stringMatching(/60 model calls are used up/) });
    // A model of the player's own is never rationed.
    expect(scriptedView({ scripted: true, aiConfig: { provider: 'custom' }, ai: { calls: 600, cap: 60 } })).toMatchObject({ reconnect: true, more: false });
  });
});

describe('bringing a list', () => {
  it('counts cards, not lines — quantities are read, headings and comments are nobody', () => {
    expect(listCardCount('Commander\n1 Meren of Clan Nel Toth\n\n// Lands\n12 Swamp\n2x Forest\nSol Ring\n# maybe\n')).toBe(16);
    expect(listCardCount('')).toBe(0);
    expect(listCardCount(null)).toBe(0);
  });

  it('lists the Deck Box with counts taken from the lists themselves', () => {
    const decks = [
      { id: 'd1', name: '  Zombies  ', decklistText: '1 Gisa\n30 Swamp', cardCount: 2 },
      { id: 'd2', name: '', decklistText: 'Sol Ring' },
      { id: 'd3', name: 'Empty', decklistText: '   ' },
      null
    ];
    expect(deckChoices(decks)).toEqual([
      { id: 'd1', name: 'Zombies', cards: 31, text: '1 Gisa\n30 Swamp' },
      { id: 'd2', name: 'Unnamed deck', cards: 1, text: 'Sol Ring' }
    ]);
  });

  it('sums up what became of the list in one toast', () => {
    expect(importSummary({ ok: true, added: 97, benched: [], notFound: [] })).toEqual({ text: 'Seated 97 cards from your list.', kind: 'success' });
    expect(importSummary({ ok: true, added: 90, benched: [{ name: 'a', reason: 'b' }], notFound: ['x', 'y'] })).toEqual({
      text: 'Seated 90 cards from your list. 1 card is waiting in Maybe, each with its reason. 2 names could not be found — see the notices.',
      kind: 'info'
    });
    expect(importSummary({ ok: false, added: 0, benched: [], notFound: [], error: 'That list is empty — paste some card names first.' }))
      .toEqual({ text: 'That list is empty — paste some card names first.', kind: 'warn' });
  });
});

describe('a rule as a chip', () => {
  const chips = () => {
    const room = briefedRoom();
    return Object.fromEntries(chipsOf(room).map(chip => [chip.kind, chip]));
  };

  it('a budget shows what is spent, as a meter and "about" a sum', () => {
    const view = chipView(chips().budget);
    expect(view.label).toBe('$50 deck');
    expect(view.short).toMatch(/^about \$/);
    expect(view.fill).toBeGreaterThan(0);
    expect(view.fill).toBeLessThanOrEqual(1);
    expect(view.tone).toBeUndefined();
    expect(view.word).toBe('holding');
    // The room's whole sentence is the tooltip.
    expect(view.title).toBe(`$50 deck — ${chips().budget.detail}`);
  });

  it('a budget run over says by how much, in words, and never by its border alone', () => {
    const over = chipView({ kind: 'budget', family: 'boundary', label: '$50 deck', detail: 'about $53.10 of $50 — $3.10 over', state: 'over', progress: { have: 53.1, want: 50 } });
    expect(over).toMatchObject({ tone: 'over', word: 'broken', short: '$3.10 over', fill: 1, meterTone: 'over' });
    // Whole dollars from ten up: a chip has room for "about $43", and the tooltip keeps the cents.
    const spent = (have) => chipView({ kind: 'budget', family: 'boundary', label: '$50 deck', detail: '…', state: 'ok', progress: { have, want: 50 } }).short;
    expect(spent(43.14)).toBe('about $43');
    expect(spent(4.2)).toBe('about $4.20');
  });

  it('a theme keeps its name short and counts towards its goal', () => {
    const view = chipView(chips().theme);
    expect(view.label).toBe('Graveyard');
    expect(view.short).toMatch(/^\d+ \/ 20$/);
    expect(view).toMatchObject({ tone: 'short', word: 'not there yet' });
    const met = chipView({ ...chips().theme, state: 'ok', progress: { have: 22, want: 20 } });
    expect(met).toMatchObject({ tone: undefined, word: 'met', fill: 1, meterTone: 'done', short: '22 / 20' });
  });

  it('a rule a card breaks says how many break it; one that holds says nothing more', () => {
    const broken = chipView(chips().perCard);
    expect(chips().perCard.state).toBe('over');
    // Meren and Sol Ring both cost more than a dollar — the commander is held to a price cap too.
    expect(broken).toMatchObject({ label: '$1 a card', tone: 'over', word: 'broken', short: '2 break it', fill: null });
    // Which two is the tooltip's business.
    expect(broken.title).toContain('Sol Ring');
    expect(chipView({ ...chips().perCard, detail: '1 card breaks it: Sol Ring' }).short).toBe('1 breaks it');
    expect(chipView({ kind: 'colors', family: 'boundary', label: 'Mono-black', detail: 'Meren of Clan Nel Toth is black and green — outside it', state: 'over', progress: null }).short).toBe('outside it');
    const holding = chipView({ kind: 'rarity', family: 'twist', label: 'Commons and uncommons', detail: 'every card fits', state: 'ok', progress: null });
    expect(holding).toMatchObject({ short: '', tone: undefined, word: 'holding', fill: null });
    expect(chipView(null)).toBe(null);
  });

  it('says who set a rule', () => {
    const personas = { liliana: { short: 'Liliana', name: 'Liliana Vess' } };
    expect(ruleSource('brief', personas)).toMatch(/brief you shook on/);
    expect(ruleSource('player', personas)).toMatch(/your own/);
    expect(ruleSource('liliana', personas)).toMatch(/^Liliana’s idea/);
    expect(ruleSource('somebody-gone', personas)).toMatch(/^A guest’s idea/);
  });

  it('edits the one number a rule has, inside the room’s own limits', () => {
    const { budget, theme, perCard } = chips();
    expect(editorOf(budget)).toMatchObject({ param: 'total', value: 50, min: 1, max: 100000, unit: '$' });
    expect(editorOf(theme)).toMatchObject({ param: 'goal', value: 20, min: 5, max: 60 });
    expect(editorOf(perCard)).toMatchObject({ param: 'max', value: 1 });
    expect(editorOf({ kind: 'engineOnly', params: {} })).toBe(null);

    expect(ruleWith(budget, '75')).toEqual({ kind: 'budget', params: { total: 75 } });
    expect(ruleWith(budget, '$1,000')).toEqual({ kind: 'budget', params: { total: 1000 } });
    expect(ruleWith(theme, 25)).toEqual({ kind: 'theme', params: { key: 'graveyard', goal: 25 } });
    // Out of range or not a number: the popover says so rather than let the room clamp it.
    expect(ruleWith(theme, 2)).toBe(null);
    expect(ruleWith(budget, 'lots')).toBe(null);
    expect(ruleWith(budget, '')).toBe(null);
    // Whatever it makes, the room keeps as written.
    expect(normalizeConstraint(ruleWith(budget, '75'))).toMatchObject({ kind: 'budget', params: { total: 75 } });
  });
});

describe('the menu of rules', () => {
  it('has the three families, and every preset is a rule the room accepts in the room’s own words', () => {
    const menu = ruleMenu([]);
    expect(menu.map(family => family.key)).toEqual(['boundary', 'theme', 'twist']);
    expect(BRIEF_FAMILIES.map(family => family.key)).toEqual(Object.keys(BRIEF_PARTS));
    const presets = menu.flatMap(family => family.presets);
    expect(presets.length).toBeGreaterThanOrEqual(12);
    for (const one of presets) {
      const kept = normalizeConstraint({ kind: one.kind, params: one.params });
      expect(kept, one.id).not.toBe(null);
      expect(kept.params, one.id).toEqual(one.params);
      // Worded by the room — or, where the room's wording only counts ("3 cards banned"), named, with the cards as a hint.
      if (one.hint) expect([one.label, one.hint], one.id).toEqual(['No training wheels', expect.stringContaining('Sol Ring')]);
      else expect(one.label, one.id).toBe(CONSTRAINT_KINDS[one.kind].describe(one.params));
      expect(CONSTRAINT_KINDS[one.kind].family, one.id).toBe(menu.find(family => family.presets.includes(one)).key);
      expect(one.on).toBe(false);
    }
    expect(new Set(presets.map(one => one.id)).size).toBe(presets.length);
    // The ones the design names.
    expect(presets.map(one => one.label)).toEqual(expect.arrayContaining([
      '$25 deck', '$50 deck', '$100 deck', '$1 a card', '$2 a card', 'Commons and uncommons', 'No top 1,000', 'Engine-run only',
      'Only what we opened', 'Mana value 4 or less', 'Odd mana values only', 'Even mana values only'
    ]));
  });

  it('marks the preset the room already holds — that one, and no other of its kind', () => {
    const on = ruleMenu(briefedRoom().brief.constraints).flatMap(family => family.presets).filter(one => one.on).map(one => one.id);
    expect(on.sort()).toEqual(['budget-50', 'per-card-1']);
  });

  it('makes a tribe from a word and a theme from the room’s list, and nothing from nonsense', () => {
    expect(tribeRule(' Zombies ')).toEqual({ kind: 'tribe', params: { type: 'Zombies', goal: 25 } });
    expect(normalizeConstraint(tribeRule('zombies'))).not.toBe(null);
    expect(tribeRule('')).toBe(null);
    expect(tribeRule('t:zombie or 1=1')).toBe(null);
    const themes = themeChoices();
    expect(themes.length).toBeGreaterThanOrEqual(20);
    expect(themeRule(themes[0].key)).toEqual({ kind: 'theme', params: { key: themes[0].key, goal: 20 } });
    expect(normalizeConstraint(themeRule(themes[0].key))).not.toBe(null);
    expect(themeRule('not-a-theme')).toBe(null);
  });
});

describe('proposals and exceptions', () => {
  it('a guest’s proposed rule is a ghost until it is answered', () => {
    const room = roomFor(['liliana', 'nissa']);
    const offered = {
      ...room,
      offers: [
        { id: 'o1', by: 'liliana', kind: 'rule', rule: { kind: 'budget', params: { total: 50 }, by: 'liliana' }, why: 'Keep it cheap.', status: 'open', votes: {} },
        { id: 'o2', by: 'nissa', kind: 'rule', rule: { kind: 'tribe', params: { type: 'elf', goal: 25 }, by: 'nissa' }, why: '', status: 'passed', votes: {} },
        { id: 'o3', by: 'nissa', kind: 'add', cardId: SOL_RING.id, why: '', status: 'open', votes: {} }
      ]
    };
    expect(ghostRules(offered)).toEqual([{ offerId: 'o1', by: 'liliana', kind: 'budget', label: '$50 deck', why: 'Keep it cheap.' }]);
    expect(ghostRules(room)).toEqual([]);
  });

  it('counts the cards added anyway that are still in the deck, and names them', () => {
    const room = briefedRoom();
    const exceptions = exceptionsOf(room);
    expect(exceptions.count).toBe(room.brief.exceptions.length);
    expect(exceptions.count).toBeGreaterThanOrEqual(1);
    expect(exceptions.label).toMatch(/^\d+ exceptions?$/);
    expect(exceptions.title).toMatch(/^Added anyway: /);
    expect(exceptions.title).toContain('Sol Ring');
    // Taken out of the deck, it is no longer an exception worth counting.
    const without = roomReducer(room, act.deckRemove({ cardId: SOL_RING.id }));
    const left = exceptionsOf(without);
    expect(left === null || !left.title.includes('Sol Ring')).toBe(true);
    expect(exceptionsOf(roomFor(['jace']))).toBe(null);
  });
});

describe('whether it can be built', () => {
  it('says what the probe found, starting with the word for it', () => {
    expect(probeLine({ state: 'ok', commanders: 37, cards: 1237 })).toEqual({ tone: 'ok', text: 'Buildable — 37 commanders and about 1,200 cards fit.' });
    expect(probeLine({ state: 'ok', commanders: 1204, cards: 163 }).text).toBe('Buildable — 1,204 commanders and about 160 cards fit.');
    expect(probeLine({ state: 'tight', commanders: 3, cards: null })).toEqual({ tone: 'tight', text: 'Tight — only 3 commanders fit; deal again?' });
    expect(probeLine({ state: 'tight', commanders: 1, cards: null }).text).toBe('Tight — only 1 commander fits; deal again?');
    expect(probeLine({ state: 'tight', commanders: 0, cards: null }).text).toBe('Tight — no commander fits; deal again?');
    expect(probeLine({ state: 'tight', commanders: 40, cards: 96 }).text).toBe('Tight — only 96 cards fit; deal again?');
    expect(probeLine({ state: 'unknown', commanders: null, cards: null })).toMatchObject({ tone: 'unknown', text: expect.stringMatching(/^Could not check \(offline\)/) });
    expect(probeLine({ state: 'checking' })).toEqual({ tone: 'busy', text: 'checking it can be built…' });
    expect(probeLine({ state: 'idle' })).toEqual({ tone: 'idle', text: '' });
    expect(probeLine(undefined)).toEqual({ tone: 'idle', text: '' });
  });

  it('owns up to the deals the table made by itself', () => {
    expect(redealLine(0)).toBe('');
    expect(redealLine(1)).toBe('The table dealt again once to find one that can be built.');
    expect(redealLine(2, 'ok')).toBe('The table dealt again twice to find one that can be built.');
    // It never claims to have found a buildable one when it did not.
    expect(redealLine(2, 'tight')).toBe('The table has already dealt again twice looking for a roomier one.');
    expect(redealLine(2, 'tight')).not.toMatch(/can be built/);
    expect(redealLine(2, 'unknown')).toBe('');
  });
});

describe('a brief as three cards', () => {
  it('face down with nothing dealt: the three families, in order, and nothing else', () => {
    const cards = dealCards(null);
    expect(cards.map(card => [card.family, card.label, card.key])).toEqual([['boundary', 'Boundary', null], ['theme', 'Theme', null], ['twist', 'Twist', null]]);
    expect(cards.every(card => card.title === '' && card.rules.length === 0 && card.line.length > 10)).toBe(true);
  });

  it('face up: each part with its title, its blurb and its rules in the room’s words', () => {
    const brief = dealBrief(7, { locked: { boundary: 'pocket-change', theme: 'zombies', twist: 'no-staples' } });
    const cards = dealCards({ ...brief, probe: { state: 'ok', commanders: 10, cards: 400 }, redeals: 0 });
    expect(cards.map(card => card.key)).toEqual(['pocket-change', 'zombies', 'no-staples']);
    expect(cards[0]).toMatchObject({ title: 'Pocket Change', rules: ['$1 a card'], blurb: expect.stringMatching(/dollar/) });
    expect(cards[1]).toMatchObject({ title: 'Zombies', rules: ['Zombie tribal — 25 or more'] });
    expect(cards[2]).toMatchObject({ title: 'No Staples', rules: ['No top 300'] });
  });

  it('dealing one again keeps the other two', () => {
    const brief = dealBrief(7);
    const locked = lockedBut(brief.parts, 'theme');
    expect(Object.keys(locked).sort()).toEqual(['boundary', 'twist']);
    expect(locked.boundary).toBe(brief.parts.boundary);
    expect(locked.twist).toBe(brief.parts.twist);
    // And the room deals round them: the two kept, come what may.
    const again = dealBrief(99, { locked });
    expect(again.parts.boundary.key).toBe(brief.parts.boundary.key);
    expect(again.parts.twist.key).toBe(brief.parts.twist.key);
    expect(lockedBut(null, 'theme')).toEqual({});
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// The table's switch is not a rule of the brief: it is no preset and no
// family, it counts no exception, and the header says what it is letting in
// and what switching it off will do before it does it.

describe('Rule 0 in the header', () => {
  const brewRule0 = {
    on: true,
    count: 2,
    cards: [
      { cardId: 't', name: 'Tasha, Unholy Archmage', slot: 'commander', shorts: ['an Arena-only card, not legal in Commander', 'not a card the rules let lead'] },
      { cardId: 'l', name: 'Black Lotus', slot: 'main', shorts: ['banned in Commander'] }
    ],
    ask: 'Rule 0 ask — Secret Santa\nCommander: Tasha, Unholy Archmage — …'
  };

  it('is a tag that counts the cards in by it, and says beforehand what switching it off moves', () => {
    const view = ruleZeroView(brewRule0);
    expect(view).toMatchObject({
      on: true, count: 2, label: 'Rule 0 · 2', ask: brewRule0.ask, offLine: '2 cards will step out to the Maybe board.',
      title: 'The table plays Rule 0: 2 cards are in by its leave.'
    });
    expect(view.cards).toEqual([
      { cardId: 't', name: 'Tasha, Unholy Archmage', slot: 'commander', line: 'an Arena-only card, not legal in Commander; not a card the rules let lead' },
      { cardId: 'l', name: 'Black Lotus', slot: 'main', line: 'banned in Commander' }
    ]);
    expect(ruleZeroView({ ...brewRule0, count: 1, cards: brewRule0.cards.slice(1) })).toMatchObject({
      label: 'Rule 0 · 1', offLine: '1 card will step out to the Maybe board.', title: 'The table plays Rule 0: 1 card is in by its leave.'
    });
    // On with nothing in by it: the bare word, and nothing to warn of.
    expect(ruleZeroView({ on: true, count: 0, cards: [], ask: '' })).toMatchObject({ on: true, count: 0, label: 'Rule 0', offLine: '', ask: '' });
    // `ruleZeroOf` is what the hook hands every screen: one entry a card, a commander's two reasons together, the ask ready.
    const led = { deck: { name: '', commanderId: 't', backgroundId: null, entries: [{ cardId: 'l', qty: 1, role: 'ramp' }] },
      brief: { title: '', constraints: [], exceptions: [], rule0: true },
      cards: {
        t: { id: 't', name: 'Tasha, Unholy Archmage', typeLine: 'Legendary Planeswalker — Tasha', legalCommander: 'not_legal', digital: true, games: ['arena'], colorIdentity: ['U', 'B'] },
        l: { id: 'l', name: 'Black Lotus', typeLine: 'Artifact', legalCommander: 'banned', colorIdentity: [] }
      } };
    const read = ruleZeroOf(led);
    expect(read.on).toBe(true);
    expect(read.count).toBe(2);
    expect(read.cards).toEqual([
      { cardId: 't', name: 'Tasha, Unholy Archmage', slot: 'commander', shorts: ['an Arena-only card, not legal in Commander', 'not a card the rules let lead'] },
      { cardId: 'l', name: 'Black Lotus', slot: 'main', shorts: ['banned in Commander'] }
    ]);
    expect(read.ask.split('\n')[0]).toBe('Rule 0 ask — Tasha, Unholy Archmage');
    // With the switch off the same deck is not "in by leave": nothing to list, nothing to ask.
    expect(ruleZeroOf({ ...led, brief: { ...led.brief, rule0: false } })).toEqual({ on: false, count: 0, cards: [], ask: '' });
    // Off (or not there at all): nothing to draw, whatever it was handed.
    expect(ruleZeroView({ ...brewRule0, on: false })).toMatchObject({ on: false, count: 0, cards: [], ask: '', offLine: '' });
    expect(ruleZeroView(undefined)).toMatchObject({ on: false, count: 0 });
    expect(seatWord('commander')).toBe('Commander');
    expect(seatWord('background')).toBe('Background');
    expect(seatWord('main')).toBe('');
  });

  it('says in one plain sentence what the table is agreeing to', () => {
    expect(RULE_ZERO_LINE).toMatch(/banned, Arena-only/);
    expect(RULE_ZERO_LINE).toMatch(/any card but a land may lead/);
    expect(RULE_ZERO_LINE).toMatch(/table has to agree/);
    expect(RULE_ZERO_LINE).toMatch(/colour identity, one copy of a card and a hundred cards still hold/);
    expect(RULE_ZERO_LINE).not.toMatch(/illegal/i);
  });

  it('is not one of the brief’s families or presets', () => {
    expect(ruleMenu([]).map(family => family.key)).toEqual(['boundary', 'theme', 'twist']);
    const presets = ruleMenu([]).flatMap(family => family.presets);
    expect(presets.some(one => /rule ?0/i.test(`${one.id} ${one.kind} ${one.label}`))).toBe(false);
  });

  it('counts no card in by Rule 0 as an exception to the brief', () => {
    const room = roomFor(['liliana']);
    const seated = { ...room, brief: { ...room.brief, rule0: true }, deck: { ...room.deck, entries: [{ cardId: SOL_RING.id, qty: 1, role: 'ramp', by: 'player' }] }, cards: { [SOL_RING.id]: SOL_RING } };
    expect(exceptionsOf(seated)).toBe(null);
  });

  it('copies the ask where there is a clipboard, and fails soft where there is none', async () => {
    const written = [];
    expect(await copyText('the ask', { writeText: (text) => { written.push(text); return Promise.resolve(); } })).toBe(true);
    expect(written).toEqual(['the ask']);
    expect(await copyText('the ask', { writeText: () => Promise.reject(new Error('denied')) })).toBe(false);
    expect(await copyText('the ask', { writeText: () => { throw new Error('no'); } })).toBe(false);
    expect(await copyText('the ask', null)).toBe(false);
    // No navigator in a node test: the default reaches for nothing and says so.
    expect(await copyText('the ask')).toBe(false);
    expect(await copyText('', { writeText: () => Promise.resolve() })).toBe(false);
  });

  it('hands a list over as a file through a clicked link, and fails soft with no page to do it on (0.99.1)', async () => {
    const made = [];
    const revoked = [];
    const doc = { createElement: (tag) => { const link = { tag, click() { made.push({ ...this }); } }; return link; } };
    const urls = { createObjectURL: (blob) => { made.push(blob); return 'blob:list'; }, revokeObjectURL: (url) => revoked.push(url) };
    expect(saveTextFile('Rats.txt', '1 Sol Ring', doc, urls)).toBe(true);
    const [blob, link] = made;
    expect(await blob.text()).toBe('1 Sol Ring\n');
    expect(blob.type).toMatch(/^text\/plain/);
    expect(link).toMatchObject({ tag: 'a', href: 'blob:list', download: 'Rats.txt' });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(revoked).toEqual(['blob:list']);
    expect(saveTextFile('Rats.txt', '', doc, urls)).toBe(false);
    expect(saveTextFile('', '1 Sol Ring', doc, urls)).toBe(false);
    expect(saveTextFile('Rats.txt', '1 Sol Ring', null, urls)).toBe(false);
    expect(saveTextFile('Rats.txt', '1 Sol Ring', { createElement: () => { throw new Error('no'); } }, urls)).toBe(false);
    // No document in a node test: the default reaches for nothing and says so.
    expect(saveTextFile('Rats.txt', '1 Sol Ring')).toBe(false);
  });
});

describe('Rule 0 at the lobby door', () => {
  it('mints a room with Rule 0 on only when asked, and the same room as ever when not', () => {
    const plain = mintRoom({ guests: ['liliana'], now: START, roll: 0.25 });
    expect(plain.brief.rule0).toBe(false);
    expect(mintRoom({ guests: ['liliana'], now: START, roll: 0.25, rule0: false })).toEqual(plain);
    const byLeave = mintRoom({ guests: ['liliana'], now: START, roll: 0.25, rule0: true });
    expect(byLeave.brief.rule0).toBe(true);
    expect({ ...byLeave, brief: { ...byLeave.brief, rule0: false } }).toEqual(plain);
    // Anything but exactly true is off.
    expect(mintRoom({ guests: ['liliana'], now: START, roll: 0.25, rule0: 'yes' }).brief.rule0).toBe(false);
  });

  it('lets the development hook ask for it, and never for a room being resumed', () => {
    expect(enterSpecOf({ guests: ['nissa'], entry: 'list', listText: '1 Sol Ring', rule0: true }, { isKnown }))
      .toEqual({ ok: true, entry: 'list', guests: ['nissa'], seed: null, listText: '1 Sol Ring', room: null, rule0: true });
    expect(enterSpecOf({ guests: ['nissa'] }, { isKnown })).not.toHaveProperty('rule0');
    expect(enterSpecOf({ room: roomFor(['nissa']), rule0: true }, { isKnown })).not.toHaveProperty('rule0');
  });

  it('hints at the switch for a list that names its own commander, and never flips it', () => {
    const tagged = '1 Tasha, Unholy Archmage *CMDR*\n1 Black Lotus\n97 Swamp';
    expect(listRuleZeroHint(tagged)).toBe('This list names Tasha, Unholy Archmage to lead it. If that needs Rule 0 — banned, Arena-only, or not a card that may lead — switch it on before you bring the list in.');
    expect(listRuleZeroHint('Commander\n1 Tasha, Unholy Archmage\n\nDeck\n1 Sol Ring')).toMatch(/^This list names Tasha, Unholy Archmage to lead it\./);
    // Already on, or a list that names nobody: nothing to say.
    expect(listRuleZeroHint(tagged, true)).toBe('');
    expect(listRuleZeroHint('1 Sol Ring\n1 Meren of Clan Nel Toth')).toBe('');
    expect(listRuleZeroHint('')).toBe('');
    expect(listRuleZeroHint(null)).toBe('');
  });

  it('marks a saved night that plays Rule 0', () => {
    const room = roomFor(['jace']);
    expect(roomCardOf(roomSummary(room), { now: START }).rule0).toBe(false);
    expect(roomCardOf(roomSummary(room), { now: START, rule0: true }).rule0).toBe(true);
  });
});

describe('Rule 0 switched off, in the toast', () => {
  const at = (rule0, { commanderId = null, entries = [], maybe = [] } = {}) => ({
    deck: { commanderId, backgroundId: null, entries }, maybe, brief: { constraints: [], rule0 }
  });

  it('says how many cards stepped out with it — the commander among them — and where they are', () => {
    const before = at(true, { commanderId: 't', entries: [{ cardId: 'l' }, { cardId: 's' }] });
    const after = at(false, { entries: [{ cardId: 's' }], maybe: [{ cardId: 't' }, { cardId: 'l' }] });
    expect(sweptLine(before, after)).toBe('2 cards stepped out with Rule 0 — they are on the Maybe board.');
    const one = at(false, { commanderId: 't', entries: [{ cardId: 's' }], maybe: [{ cardId: 'l' }] });
    expect(sweptLine(before, one)).toBe('1 card stepped out with Rule 0 — it is on the Maybe board.');
  });

  it('says nothing when it moved nothing, or when it was switched on', () => {
    expect(sweptLine(at(true, { entries: [{ cardId: 's' }] }), at(false, { entries: [{ cardId: 's' }] }))).toBe('');
    expect(sweptLine(at(false, { entries: [{ cardId: 's' }] }), at(true, { entries: [{ cardId: 's' }] }))).toBe('');
  });
});
