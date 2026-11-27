// 0.96.0 — what each Brew Night guest likes (services/hangoutTaste.js).
//
// A guest reacts to every card that is turned over and votes on every offer,
// and none of it may cost a model call — so the app has to hold each
// planeswalker's opinion itself, as data. An opinion is only worth holding if
// it comes out the same wherever it is asked for, and if it can be argued
// with. These pin both, on real cards: the black-green pool, and twenty-one
// more of the kinds black-green does not play (a burn spell, a counterspell's
// natural enemies, an anthem, a coin flip).
//
//   - the seven are who the roster says they are: Jace ticks a counterspell
//     and Chandra crosses it; Liliana takes a sacrifice outlet and Elspeth
//     will not have one; Saheeli prefers the artifact nobody has heard of;
//   - a score is five terms that can each be measured alone — what they love
//     and hate, their colours, what the deck is short of, staples against
//     deep cuts, and what the player took and passed — and it never leaves
//     −1..1;
//   - a pattern reads a card the way the rest of the room does: reminder
//     text is not rules text (Dash's reminder says "haste"; the card does
//     not), and life drained from somebody is not "lifegain";
//   - a persona the player wrote gets a taste read off its style line and its
//     description, minding who is said to hate what — and one with nothing
//     to read gets no opinions at all, rather than somebody else's.
//
// PURE module, plain tests: no network, no storage, no clock.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  TASTE, NEUTRAL_TASTE, TASTE_WEIGHTS, FEELING_AT,
  tasteOf, scoreCard, tasteReasons, feelingFor, moodFor, tasteGap, tasteLine
} from '../hangoutTaste';
import { OPPONENTS, getOpponent, normalizePersona, personaKnobs } from '../opponents';
import { COLOR_ORDER, FEELINGS, MOODS, ROLES } from '../hangoutTypes';
import { buildSearchQuery, matchesTheme, roleOf, themeByKey } from '../cardQuery';
import { catalogueCard, catalogueFromLegacy, isBasicLand } from '../cardCatalogue';
import { fixtureCards, fixtureRaw } from './hangout-fixture';

const EXTRA = JSON.parse(readFileSync(new URL('./fixtures/hangout-taste.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const POOL = fixtureCards();
const EVERY = [...POOL, ...EXTRA];
const GUESTS = Object.keys(TASTE);

/** One real card from either pool, by its full or front-face name. */
const card = (name) => {
  const found = EVERY.find(c => c.name === name || c.frontName === name);
  if (!found) throw new Error(`Neither pool has a card named "${name}".`);
  return found;
};

/** A taste with nothing in it but what a test puts there. */
const plain = (more = {}) => ({ ...NEUTRAL_TASTE, ...more });

const filed = (cards, role) => cards.map(c => ({ cardId: c.id, qty: 1, role, by: 'player', why: '', beat: 0 }));

/** A room as the reducer keeps one, holding only what a taste reads. */
const roomWith = ({ entries = [], constraints = [], steer = {}, commander = null, cards = POOL } = {}) => ({
  v: 1,
  id: 'room-1',
  guests: [...GUESTS],
  brief: { title: 'A test brief', constraints, exceptions: [], probe: { state: 'idle', commanders: null, cards: null } },
  cards: Object.fromEntries(cards.map(c => [c.id, c])),
  deck: { name: '', commanderId: commander ? commander.id : null, backgroundId: null, entries },
  steer: { likes: [], dislikes: [], rankFloor: 0, ...steer }
});

const EMPTY_ROOM = roomWith();
const ofRole = (role) => POOL.filter(c => roleOf(c) === role && !isBasicLand(c));

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !(value instanceof RegExp) && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

describe('TASTE — the seven at the table', () => {
  it('has a taste for every built-in planeswalker and for nobody else', () => {
    expect(GUESTS.sort()).toEqual(OPPONENTS.map(o => o.id).sort());
  });

  it('gives each of them the roster\'s own colours, in WUBRG order', () => {
    for (const persona of OPPONENTS) {
      const { colors } = TASTE[persona.id];
      expect([...colors].sort(), persona.id).toEqual([...persona.colors].sort());
      expect(colors, persona.id).toEqual(COLOR_ORDER.filter(c => colors.includes(c)));
    }
  });

  it('carries the numbers each was given', () => {
    expect(TASTE.jace).toMatchObject({ deferent: 0.8, stubborn: 0.2, deepCut: 0.3 });
    expect(TASTE.liliana.stubborn).toBe(0.7);
    expect(TASTE.chandra).toMatchObject({ stubborn: 0.9, deferent: 0.1, deepCut: 0.6 });
    expect(TASTE.nissa.stubborn).toBe(0.5);
    expect(TASTE.teferi).toMatchObject({ deepCut: 0.2, deferent: 0.7 });
    expect(TASTE.saheeli.deepCut).toBe(0.9);
    expect(TASTE.elspeth.stubborn).toBe(0.6);
  });

  it('agrees with the roster wherever the roster sets a knob of its own', () => {
    const set = OPPONENTS.filter(o => typeof o.grudge === 'number' || typeof o.politics === 'number');
    expect(set.map(o => o.id).sort()).toEqual(['chandra', 'jace']);
    for (const persona of set) {
      expect(TASTE[persona.id].stubborn, persona.id).toBe(personaKnobs(persona).grudge);
      expect(TASTE[persona.id].deferent, persona.id).toBe(personaKnobs(persona).politics);
    }
  });

  it('names what each loves and hates in words the rest of the room knows', () => {
    const KEYS = ['theme', 'role', 'type', 'tribe', 'text', 'maxMv', 'minMv', 'minPower'];
    for (const id of GUESTS) {
      const taste = TASTE[id];
      expect(taste.loves.length, id).toBeGreaterThanOrEqual(3);
      for (const pattern of [...taste.loves, ...taste.hates]) {
        const where = `${id}: ${pattern.label}`;
        expect(pattern.label, where).toMatch(/\S/);
        expect(pattern.weight, where).toBeGreaterThan(0);
        expect(pattern.weight, where).toBeLessThanOrEqual(1);
        expect(KEYS.some(key => pattern[key] !== undefined), where).toBe(true);
        if (pattern.theme) expect(themeByKey(pattern.theme)?.key, where).toBe(pattern.theme);
        // `roleOf` never files a card under 'theme', and 'other' is no role to love.
        if (pattern.role) expect(ROLES.filter(r => r !== 'theme' && r !== 'other'), where).toContain(pattern.role);
        for (const key of ['text', 'except']) {
          if (pattern[key] === undefined) continue;
          expect(pattern[key], where).toBeInstanceOf(RegExp);
          // A RegExp that remembers where it stopped answers every second card wrongly.
          expect(pattern[key].flags, where).not.toMatch(/[gy]/);
        }
      }
      // Nobody loves and hates the same thing.
      const loved = new Set(taste.loves.map(p => p.label));
      expect(taste.hates.filter(p => loved.has(p.label)), id).toEqual([]);
    }
  });

  it('finds every love and every hate on some real card, and none of them on every card', () => {
    for (const id of GUESTS) {
      const seen = { loves: new Map(), hates: new Map() };
      for (const c of EVERY) {
        const reasons = tasteReasons(c, TASTE[id]);
        for (const side of ['loves', 'hates']) for (const label of reasons[side]) seen[side].set(label, (seen[side].get(label) || 0) + 1);
      }
      for (const side of ['loves', 'hates']) {
        for (const pattern of TASTE[id][side]) {
          const count = seen[side].get(pattern.label) || 0;
          expect(count, `${id} ${side} ${pattern.label}`).toBeGreaterThan(0);
          expect(count, `${id} ${side} ${pattern.label}`).toBeLessThan(EVERY.length / 2);
        }
      }
    }
  });

  it('gives each a pack of their own to ask for, in the query builder\'s terms', () => {
    const clauses = ['id<=bg'];
    const bare = buildSearchQuery({}, clauses);
    for (const id of GUESTS) {
      const ask = TASTE[id].lovesAsk;
      expect(Object.keys(ask).every(key => ['theme', 'tribe', 'type', 'text'].includes(key)), id).toBe(true);
      const query = buildSearchQuery(ask, clauses);
      expect(query.startsWith('legal:commander id<=bg '), id).toBe(true);
      expect(query, id).not.toBe(bare);
      if (ask.theme) expect(query, id).toContain(themeByKey(ask.theme).tag || themeByKey(ask.theme).text);
    }
    expect(buildSearchQuery(TASTE.jace.lovesAsk, clauses)).toContain(' t:instant ');
    expect(buildSearchQuery(TASTE.teferi.lovesAsk, clauses)).toContain(' o:"flash" ');
    expect(TASTE.liliana.lovesAsk).toEqual({ theme: 'graveyard' });
    expect(TASTE.chandra.lovesAsk).toEqual({ theme: 'burn' });
    expect(TASTE.nissa.lovesAsk).toEqual({ theme: 'landfall' });
    expect(TASTE.saheeli.lovesAsk).toEqual({ theme: 'artifacts' });
    expect(TASTE.elspeth.lovesAsk).toEqual({ theme: 'tokens' });
  });

  it('is frozen all the way down', () => {
    expect(Object.isFrozen(TASTE)).toBe(true);
    for (const taste of [...Object.values(TASTE), NEUTRAL_TASTE]) {
      expect(Object.isFrozen(taste)).toBe(true);
      for (const part of [taste.colors, taste.loves, taste.hates, taste.lovesAsk]) expect(Object.isFrozen(part)).toBe(true);
      for (const pattern of [...taste.loves, ...taste.hates]) expect(Object.isFrozen(pattern)).toBe(true);
    }
  });
});

describe('the seven, on real cards', () => {
  // Taste alone: no room, so nothing the deck needs and nothing the player said.
  it.each([
    // Jace: cards, counterspells and instants; cool on the combat step.
    ['jace', 'Counterspell', 'love'],
    ['jace', 'Brainstorm', 'love'],
    ['jace', 'Rhystic Study', 'love'],
    ['jace', 'Opt', 'love'],
    ['jace', 'Swords to Plowshares', 'want'],
    ['jace', 'Craterhoof Behemoth', 'meh'],
    ['jace', 'Goblin Guide', 'nope'],
    // Liliana: the graveyard and whatever feeds it; no time for life gained for its own sake.
    ['liliana', 'Reanimate', 'love'],
    ['liliana', 'Animate Dead', 'love'],
    ['liliana', 'Viscera Seer', 'love'],
    ['liliana', 'Blood Artist', 'love'],
    ['liliana', 'Eternal Witness', 'want'],
    ['liliana', 'Cultivate', 'meh'],
    ['liliana', 'Soul Warden', 'nope'],
    ['liliana', 'Tamiyo\'s Safekeeping', 'nope'],
    // Chandra: fire and speed; a counterspell is somebody saying no.
    ['chandra', 'Lightning Bolt', 'love'],
    ['chandra', 'Goblin Guide', 'love'],
    ['chandra', 'Zurgo Bellstriker', 'want'],
    ['chandra', 'Cultivate', 'meh'],
    ['chandra', 'Counterspell', 'nope'],
    ['chandra', 'Negate', 'nope'],
    // Nissa: lands, what fetches them, what they pay for.
    ['nissa', 'Cultivate', 'love'],
    ['nissa', 'Lotus Cobra', 'love'],
    ['nissa', 'Avenger of Zendikar', 'love'],
    ['nissa', 'Command Tower', 'want'],
    ['nissa', 'Ghalta, Primal Hunger', 'want'],
    ['nissa', 'Reanimate', 'meh'],
    ['nissa', 'Armageddon', 'nope'],
    // Teferi: answers, at the moment of his choosing; nothing left to chance.
    ['teferi', 'Cyclonic Rift', 'love'],
    ['teferi', 'Swords to Plowshares', 'love'],
    ['teferi', 'Venser, Shaper Savant', 'love'],
    ['teferi', 'Opposition Agent', 'want'],
    ['teferi', 'Reanimate', 'meh'],
    ['teferi', 'Krark\'s Thumb', 'nope'],
    // Saheeli: artifacts, a second copy of anything, and the card nobody plays.
    ['saheeli', 'Prototype Portal', 'love'],
    ['saheeli', 'Mirrorworks', 'love'],
    ['saheeli', 'Saheeli, Sublime Artificer', 'love'],
    ['saheeli', 'Sol Ring', 'want'],
    ['saheeli', 'Cultivate', 'meh'],
    ['saheeli', 'Nature\'s Claim', 'nope'],
    // Elspeth: an army and its banner; she does not spend her own soldiers.
    ['elspeth', 'Intangible Virtue', 'love'],
    ['elspeth', 'Captain of the Watch', 'love'],
    ['elspeth', 'Glorious Anthem', 'want'],
    ['elspeth', 'Avenger of Zendikar', 'want'],
    ['elspeth', 'Reanimate', 'meh'],
    ['elspeth', 'Viscera Seer', 'nope'],
    ['elspeth', 'Phyrexian Tower', 'nope'],
    ['elspeth', 'Exsanguinate', 'nope']
  ])('%s on %s: %s', (id, name, feeling) => {
    expect(feelingFor(scoreCard(card(name), TASTE[id]))).toBe(feeling);
  });

  it('adds up the way the header says, to the third decimal', () => {
    // Jace and Counterspell: a counterspell (.7) that is an instant (.4) is
    // loved 1 − .3 × .6 = .82; times .65. His own colour, +.1. A staple, to a
    // guest who leans .4 toward staples, +.2 × .4.
    expect(scoreCard(card('Counterspell'), TASTE.jace)).toBe(0.713);
    // Chandra and the same card: cheap (.2) against a counterspell (.9), so
    // (.2 − .9) × .65; not her colour, −.05; a staple, and she leans the
    // other way, −.2 × .2.
    expect(scoreCard(card('Counterspell'), TASTE.chandra)).toBe(-0.545);
    // Elspeth and Viscera Seer: "Sacrifice a creature:" (.7 × .65), black,
    // and a staple she would otherwise trust.
    expect(scoreCard(card('Viscera Seer'), TASTE.elspeth)).toBe(-0.425);
  });

  it('never has all seven agree about a card one of them loves or refuses', () => {
    let argued = 0;
    for (const c of EVERY) {
      const feelings = GUESTS.map(id => feelingFor(scoreCard(c, TASTE[id])));
      if (!feelings.includes('love') && !feelings.includes('nope')) continue;
      argued += 1;
      expect(new Set(feelings).size, c.name).toBeGreaterThan(1);
    }
    // And there is plenty to argue about.
    expect(argued).toBeGreaterThan(100);
  });

  it('gives every guest something to love and something to refuse in the pools', () => {
    for (const id of GUESTS) {
      const feelings = EVERY.map(c => feelingFor(scoreCard(c, TASTE[id])));
      expect(feelings.filter(f => f === 'love').length, id).toBeGreaterThanOrEqual(2);
      expect(feelings.filter(f => f === 'nope').length, id).toBeGreaterThanOrEqual(1);
      // Most cards are nobody's business: a tick has to mean something.
      expect(feelings.filter(f => f === 'meh').length, id).toBeGreaterThan(EVERY.length / 2);
    }
  });
});

describe('what a pattern reads', () => {
  it('does not read reminder text: Dash\'s reminder says "haste", the card does not', () => {
    const zurgo = card('Zurgo Bellstriker');
    expect(zurgo.rulesText).toMatch(/\(You may cast this spell for its dash cost\. If you do, it gains haste/);
    expect(tasteReasons(zurgo, TASTE.chandra).loves).toEqual(['cheap spells']);
    // The same card with the brackets taken off its reminder is the mistake they prevent.
    const unbracketed = { ...zurgo, rulesText: zurgo.rulesText.replace(/[()]/g, '') };
    expect(tasteReasons(unbracketed, TASTE.chandra).loves).toEqual(['haste', 'cheap spells']);
    // A card that says it outright.
    expect(card('Goblin Guide').rulesText).toMatch(/^Haste\n/);
    expect(tasteReasons(card('Goblin Guide'), TASTE.chandra).loves).toEqual(['haste', 'cheap spells']);
  });

  it('tells life drained from somebody from life gained for its own sake', () => {
    // Both are on the lifegain theme, as the meter counts it…
    for (const name of ['Blood Artist', 'Soul Warden', 'Gray Merchant of Asphodel', 'Tamiyo\'s Safekeeping']) expect(matchesTheme(card(name), 'lifegain'), name).toBe(true);
    // …and only the two that take nothing from anybody are what Liliana scorns.
    expect(tasteReasons(card('Soul Warden'), TASTE.liliana).hates).toEqual(['lifegain']);
    expect(tasteReasons(card('Tamiyo\'s Safekeeping'), TASTE.liliana).hates).toEqual(['lifegain']);
    expect(tasteReasons(card('Blood Artist'), TASTE.liliana).hates).toEqual([]);
    expect(tasteReasons(card('Gray Merchant of Asphodel'), TASTE.liliana).hates).toEqual([]);
    expect(tasteReasons(card('Sanguine Bond'), TASTE.liliana).hates).toEqual([]);
  });

  it('tells a counterspell from a counter a creature wears', () => {
    for (const name of ['Counterspell', 'Negate', 'Swan Song', 'Arcane Denial', 'An Offer You Can\'t Refuse']) {
      expect(tasteReasons(card(name), TASTE.chandra).hates, name).toEqual(['counterspells']);
    }
    // One that puts counters ON a creature and then counters a spell, in an unusual wording.
    expect(card('Repulsive Mutation').rulesText).toMatch(/^Put X \+1\/\+1 counters on target creature you control\. Then counter up to one target spell/);
    expect(tasteReasons(card('Repulsive Mutation'), TASTE.chandra).hates).toEqual(['counterspells']);
    // "+1/+1 counter", "can't be countered": neither says no to anybody.
    for (const name of ['Hardened Scales', 'Forgotten Ancient', 'The Ozolith', 'Supreme Verdict', 'Carrion Feeder']) {
      expect(tasteReasons(card(name), TASTE.chandra).hates, name).toEqual([]);
    }
  });

  it('tells a card that spends its own creatures from one that dies doing its duty, and from an edict', () => {
    const spends = (name) => tasteReasons(card(name), TASTE.elspeth).hates.includes('cards that spend their own creatures');
    for (const name of ['Viscera Seer', 'Ashnod\'s Altar', 'Phyrexian Altar', 'Diabolic Intent', 'Deadly Dispute', 'Yawgmoth, Thran Physician']) expect(spends(name), name).toBe(true);
    // "Sacrifice this creature" is the creature's own choice.
    expect(card('Sakura-Tribe Elder').rulesText).toMatch(/^Sacrifice this creature:/);
    expect(spends('Sakura-Tribe Elder')).toBe(false);
    // "Each player sacrifices" is not hers to refuse on those grounds.
    expect(card('Plaguecrafter').rulesText).toMatch(/each player sacrifices a creature/);
    expect(spends('Plaguecrafter')).toBe(false);
    expect(spends('Grave Pact')).toBe(false);
  });

  it('tells a win fought for from a win on a technicality', () => {
    for (const name of ['Craterhoof Behemoth', 'Overwhelming Stampede', 'Beastmaster Ascension']) {
      expect(roleOf(card(name)), name).toBe('win');
      expect(tasteReasons(card(name), TASTE.elspeth).loves, name).toContain('wins earned in combat');
      expect(tasteReasons(card(name), TASTE.elspeth).hates, name).toEqual([]);
    }
    for (const name of ['Exsanguinate', 'Torment of Hailfire', 'Triumph of the Hordes']) {
      expect(roleOf(card(name)), name).toBe('win');
      expect(tasteReasons(card(name), TASTE.elspeth).hates, name).toEqual(['wins nobody can block']);
      expect(tasteReasons(card(name), TASTE.elspeth).loves, name).not.toContain('wins earned in combat');
    }
  });

  it('reads a type off any face, and a land off its own type line', () => {
    // An instant with a land on its back is both things, as Scryfall's `t:` reads it.
    const fell = card('Fell the Profane');
    expect(fell.typeLine).toBe('Instant');
    expect(tasteReasons(fell, TASTE.jace).loves).toEqual(['instants']);
    expect(tasteReasons(fell, TASTE.nissa).loves).toEqual(['lands']);
    // A whole word of the type line: a Sorcery is not an instant.
    expect(tasteReasons(card('Cultivate'), TASTE.jace).loves).toEqual([]);
  });

  it('asks every key of a pattern at once', () => {
    const big = plain({ loves: [{ label: 'big creatures', type: 'creature', minPower: 5, weight: 1 }] });
    expect(tasteReasons(card('Ghalta, Primal Hunger'), big).loves).toEqual(['big creatures']);     // 12/12
    expect(tasteReasons(card('Llanowar Elves'), big).loves).toEqual([]);                           // a creature, 1/1
    expect(tasteReasons(card('The Great Henge'), big).loves).toEqual([]);                          // no power at all
    // "*" is not a number.
    expect(card('Ashaya, Soul of the Wild').power).toBe('*');
    expect(tasteReasons(card('Ashaya, Soul of the Wild'), big).loves).toEqual([]);
  });

  it('never counts a land as a cheap spell or a dear one', () => {
    const cheap = plain({ loves: [{ label: 'cheap', maxMv: 2, weight: 1 }], hates: [{ label: 'dear', minMv: 7, weight: 1 }] });
    expect(tasteReasons(card('Sol Ring'), cheap)).toEqual({ loves: ['cheap'], hates: [] });
    expect(tasteReasons(card('Cultivate'), cheap)).toEqual({ loves: [], hates: [] });
    expect(tasteReasons(card('Avenger of Zendikar'), cheap)).toEqual({ loves: [], hates: ['dear'] });
    expect(card('Command Tower').cmc).toBe(0);
    expect(tasteReasons(card('Command Tower'), cheap)).toEqual({ loves: [], hates: [] });
  });

  it('matches nothing with a pattern that says nothing', () => {
    const empty = plain({
      loves: [{ label: 'nothing', weight: 1 }, { label: 'only an exception', except: /a/, weight: 1 }, { label: 'not a pattern', text: 'haste', weight: 1 }, null, 'draw']
    });
    for (const c of EVERY) expect(tasteReasons(c, empty).loves, c.name).toEqual([]);
    expect(scoreCard(card('Goblin Guide'), empty)).toBe(0);
  });

  it('names its reasons strongest first, and only the ones that hold', () => {
    expect(tasteReasons(card('Brainstorm'), TASTE.jace)).toEqual({ loves: ['card draw', 'instants'], hates: [] });
    expect(tasteReasons(card('Captain of the Watch'), TASTE.elspeth).loves).toEqual(['tokens', 'anthems', 'Soldiers']);
    expect(tasteReasons(card('Toski, Bearer of Secrets'), TASTE.jace)).toEqual({ loves: ['card draw'], hates: ['combat'] });
    expect(tasteReasons(card('Demonic Tutor'), TASTE.jace)).toEqual({ loves: [], hates: [] });
    // By weight, not by the order a taste happens to list them in.
    const backwards = plain({
      loves: [{ label: 'instants', type: 'instant', weight: 0.2 }, { label: 'card draw', role: 'draw', weight: 0.9 }],
      hates: [{ label: 'cheap', maxMv: 2, weight: 0.1 }, { label: 'blue', text: /^Instant\n/, weight: 0.8 }]
    });
    expect(tasteReasons(card('Brainstorm'), backwards)).toEqual({ loves: ['card draw', 'instants'], hates: ['blue', 'cheap'] });
    expect(tasteReasons(null, TASTE.jace)).toEqual({ loves: [], hates: [] });
    expect(tasteReasons(card('Brainstorm'), null)).toEqual({ loves: [], hates: [] });
  });
});

describe('scoreCard — one number, five terms', () => {
  it('stays inside −1..1 for every guest, every card and every room', () => {
    const rooms = [
      undefined,
      EMPTY_ROOM,
      roomWith({ entries: [...filed(ofRole('ramp').slice(0, 15), 'ramp'), ...filed(ofRole('land').slice(0, 30), 'land')] }),
      roomWith({
        constraints: [{ kind: 'theme', params: { key: 'graveyard', goal: 20 }, by: 'brief' }],
        steer: { likes: POOL.slice(0, 40).map(c => c.oracleId), dislikes: POOL.slice(40, 80).map(c => c.oracleId), rankFloor: 4000 }
      })
    ];
    for (const room of rooms) {
      for (const id of GUESTS) {
        for (const c of EVERY) {
          const score = scoreCard(c, TASTE[id], room);
          expect(Number.isFinite(score), `${id} ${c.name}`).toBe(true);
          expect(score, `${id} ${c.name}`).toBeGreaterThanOrEqual(-1);
          expect(score, `${id} ${c.name}`).toBeLessThanOrEqual(1);
          expect(FEELINGS).toContain(feelingFor(score));
        }
      }
    }
  });

  it('clamps a card that is everything a guest wants, and one that is everything they do not', () => {
    const cultivate = card('Cultivate');
    const keen = plain({ colors: ['G'], loves: [{ label: 'ramp', role: 'ramp', weight: 1 }], deepCut: 0, stubborn: 0, deferent: 1 });
    const liked = roomWith({ steer: { likes: [cultivate.oracleId] } });
    // .65 + .1 + .25 + .2 + .5: more than a whole.
    expect(scoreCard(cultivate, keen, liked)).toBe(1);
    const sour = plain({ colors: ['W'], hates: [{ label: 'ramp', role: 'ramp', weight: 1 }], deepCut: 1, stubborn: 0, deferent: 1 });
    const passed = roomWith({ entries: filed(ofRole('ramp').slice(0, 20), 'ramp'), steer: { dislikes: [cultivate.oracleId], rankFloor: 2000 } });
    expect(scoreCard(cultivate, sour, passed)).toBe(-1);
  });

  it('is the same number every time, and writes to nothing it is handed', () => {
    const room = deepFreeze(roomWith({
      entries: filed(ofRole('draw').slice(0, 4), 'draw'),
      constraints: [{ kind: 'tribe', params: { type: 'Zombie', goal: 12 }, by: 'player' }],
      steer: { likes: [card('Reanimate').oracleId], rankFloor: 2000 }
    }));
    const cards = deepFreeze(EVERY.map(c => ({ ...c })));
    for (const id of GUESTS) {
      const first = cards.map(c => scoreCard(c, TASTE[id], room));
      expect(cards.map(c => scoreCard(c, TASTE[id], room)), id).toEqual(first);
    }
  });

  it('shrugs at a basic land, whoever is asked and whatever the room says', () => {
    const forest = card('Forest');
    const room = roomWith({ steer: { likes: [forest.oracleId] } });
    for (const name of ['Forest', 'Swamp', 'Island', 'Snow-Covered Swamp', 'Wastes']) {
      for (const id of GUESTS) expect(scoreCard(card(name), TASTE[id], room), `${id} ${name}`).toBe(0);
    }
    // Not because it is a land: Nissa wants the ones the room does not hand out.
    expect(scoreCard(card('Overgrown Tomb'), TASTE.nissa)).toBeGreaterThan(FEELING_AT.want);
  });

  it('answers 0 or a number, never an error, for a card or a taste or a room with pieces missing', () => {
    const tower = card('Command Tower');
    expect(scoreCard(null, TASTE.jace)).toBe(0);
    expect(scoreCard(undefined, TASTE.jace, EMPTY_ROOM)).toBe(0);
    expect(scoreCard('Sol Ring', TASTE.jace)).toBe(0);
    expect(scoreCard({}, TASTE.jace, EMPTY_ROOM)).toBe(0);
    expect(scoreCard({ name: 'Half a card', typeLine: 'Creature' }, TASTE.nissa, EMPTY_ROOM)).toBe(0);
    for (const taste of [null, undefined, {}, 'jace', { loves: 'everything', hates: 7, colors: 'blue', deepCut: 'very' }]) {
      expect(scoreCard(tower, taste), String(taste)).toBe(0);
    }
    for (const room of [null, {}, { deck: null }, { deck: {} }, { deck: { entries: 'none' }, brief: { constraints: 'none' }, steer: 'left' }, { deck: { entries: [null, {}, { role: 'land' }] }, cards: null, brief: { constraints: [null, {}, { kind: 'theme' }, { kind: 'tribe', params: {} }] }, steer: {} }]) {
      expect(Number.isFinite(scoreCard(tower, TASTE.nissa, room))).toBe(true);
    }
  });

  describe('what they love and hate', () => {
    it('compounds two loves rather than adding them, and never past the whole', () => {
      const brainstorm = card('Brainstorm');
      const draw = { label: 'card draw', role: 'draw', weight: 0.6 };
      const instants = { label: 'instants', type: 'instant', weight: 0.5 };
      expect(scoreCard(brainstorm, plain({ loves: [draw] }))).toBe(0.39);                // .6 × .65
      expect(scoreCard(brainstorm, plain({ loves: [instants] }))).toBe(0.325);           // .5 × .65
      expect(scoreCard(brainstorm, plain({ loves: [draw, instants] }))).toBe(0.52);      // (1 − .4 × .5) × .65
      expect(scoreCard(brainstorm, plain({ loves: [draw, { ...instants, weight: 1 }] }))).toBe(TASTE_WEIGHTS.fondness);
    });

    it('sets a love against a hate on the same card', () => {
      const brainstorm = card('Brainstorm');
      const draw = { label: 'card draw', role: 'draw', weight: 0.6 };
      const instants = { label: 'instants', type: 'instant', weight: 0.6 };
      expect(scoreCard(brainstorm, plain({ loves: [draw], hates: [instants] }))).toBe(0);
      expect(scoreCard(brainstorm, plain({ hates: [draw] }))).toBe(-0.39);
      // A weight is clamped to 0..1, and one that is no number weighs nothing.
      expect(scoreCard(brainstorm, plain({ loves: [{ ...draw, weight: 7 }] }))).toBe(TASTE_WEIGHTS.fondness);
      expect(scoreCard(brainstorm, plain({ loves: [{ ...draw, weight: 'lots' }] }))).toBe(0);
    });
  });

  describe('their colours', () => {
    const black = plain({ colors: ['B'] });

    it('warms to a card in their colours and cools, by half as much, on one outside them', () => {
      expect(scoreCard(card('Reanimate'), black)).toBe(TASTE_WEIGHTS.colour);                                   // mono-black
      expect(scoreCard(card('Cultivate'), black)).toBe(-TASTE_WEIGHTS.colour * TASTE_WEIGHTS.offColour);       // mono-green
      expect(scoreCard(card('Assassin\'s Trophy'), black)).toBe(0.025);                                         // half and half
    });

    it('reads colour identity, which is what a land has', () => {
      expect(card('Overgrown Tomb').colors).toEqual([]);
      expect(card('Overgrown Tomb').colorIdentity).toEqual(['B', 'G']);
      expect(scoreCard(card('Overgrown Tomb'), black)).toBe(0.025);
      expect(scoreCard(card('Bojuka Bog'), black)).toBe(0.1);
      expect(scoreCard(card('Supreme Verdict'), plain({ colors: ['W', 'U'] }))).toBe(0.1);
    });

    it('has no view on a colourless card, and none at all from a guest with no colours', () => {
      expect(scoreCard(card('Sol Ring'), black)).toBe(0);
      expect(scoreCard(card('Command Tower'), black)).toBe(0);
      for (const name of ['Reanimate', 'Cultivate', 'Counterspell', 'Lightning Bolt']) expect(scoreCard(card(name), plain())).toBe(0);
    });
  });

  describe('what the deck is short of', () => {
    const pliant = plain({ stubborn: 0 });
    const cultivate = card('Cultivate');
    const ramp = ofRole('ramp').filter(c => c.id !== cultivate.id);

    it('wants a card most when its row is empty, and less with every card filed there', () => {
      expect(roleOf(cultivate)).toBe('ramp');
      expect(scoreCard(cultivate, pliant)).toBe(0);                                       // no room, no need
      expect(scoreCard(cultivate, pliant, EMPTY_ROOM)).toBe(TASTE_WEIGHTS.need);
      expect(scoreCard(cultivate, pliant, roomWith({ entries: filed(ramp.slice(0, 2), 'ramp') }))).toBe(0.2);    // 8 of 10 still wanted
      expect(scoreCard(cultivate, pliant, roomWith({ entries: filed(ramp.slice(0, 6), 'ramp') }))).toBe(0.1);
      expect(scoreCard(cultivate, pliant, roomWith({ entries: filed(ramp.slice(0, 10), 'ramp') }))).toBe(0);     // the row is full
    });

    it('goes off a card for a row filled past its target', () => {
      // Sixteen of ten: six past, as a share of the target, at half weight.
      expect(scoreCard(cultivate, pliant, roomWith({ entries: filed(ramp.slice(0, 16), 'ramp') }))).toBe(-0.075);
      // And no further than twice the target.
      const flooded = roomWith({ entries: filed(ramp.slice(0, 30), 'ramp') });
      expect(ramp.length).toBeGreaterThanOrEqual(30);
      expect(scoreCard(cultivate, pliant, flooded)).toBe(-TASTE_WEIGHTS.need * TASTE_WEIGHTS.overfull);
    });

    it('counts a row the way the room filed it, quantities included', () => {
      // The same ten cards, filed under Other by the player's own hand: the ramp row is empty again.
      expect(scoreCard(cultivate, pliant, roomWith({ entries: filed(ramp.slice(0, 10), 'other') }))).toBe(TASTE_WEIGHTS.need);
      const tower = card('Command Tower');
      const basics = [{ cardId: card('Forest').id, qty: 20, role: 'land', by: 'player', why: '', beat: 0 }];
      // 17 of 37 still wanted, and a land's need counts half.
      expect(scoreCard(tower, pliant, roomWith({ entries: basics }))).toBe(0.057);
    });

    it('wants a land half as much as anything else the deck needs', () => {
      expect(scoreCard(card('Command Tower'), pliant, EMPTY_ROOM)).toBe(TASTE_WEIGHTS.need * TASTE_WEIGHTS.landNeed);
    });

    it('has no row for a card that fills none', () => {
      expect(roleOf(card('Eternal Witness'))).toBe('other');
      expect(scoreCard(card('Eternal Witness'), pliant, EMPTY_ROOM)).toBe(0);
    });

    it('moves a stubborn guest less than a pliant one', () => {
      expect(scoreCard(cultivate, plain({ stubborn: 1 }), EMPTY_ROOM)).toBe(0.1);         // .25 × (1 − .6)
      expect(scoreCard(cultivate, plain({ stubborn: 0.5 }), EMPTY_ROOM)).toBe(0.175);
      // Chandra is the most stubborn of the seven and Jace the least: the same empty row moves him twice as far.
      const moved = (id) => scoreCard(cultivate, TASTE[id], EMPTY_ROOM) - scoreCard(cultivate, TASTE[id]);
      expect(moved('jace')).toBeCloseTo(0.22, 10);
      expect(moved('chandra')).toBeCloseTo(0.115, 10);
    });

    it('wants a card that moves the brief\'s theme meter, until the meter is full', () => {
      const supplier = card('Stitcher\'s Supplier');
      expect(supplier.typeLine).toBe('Creature — Zombie');
      expect(roleOf(supplier)).toBe('other');
      const zombies = (goal) => [{ kind: 'tribe', params: { type: 'Zombies', goal }, by: 'brief' }];
      const two = filed([card('Carrion Feeder'), card('Rotting Rats')], 'theme');
      expect(scoreCard(supplier, pliant, EMPTY_ROOM)).toBe(0);
      expect(scoreCard(supplier, pliant, roomWith({ constraints: zombies(4) }))).toBe(0.25);
      expect(scoreCard(supplier, pliant, roomWith({ constraints: zombies(4), entries: two }))).toBe(0.125);
      // The commander is part of the deck the meter counts: Jarad is a Zombie Elf.
      const jarad = card('Jarad, Golgari Lich Lord');
      expect(scoreCard(supplier, pliant, roomWith({ constraints: zombies(4), entries: two, commander: jarad }))).toBe(0.063);
      expect(scoreCard(supplier, pliant, roomWith({ constraints: zombies(3), entries: two, commander: jarad }))).toBe(0);
      // A card that is not a Zombie is not wanted any more for the rule.
      expect(scoreCard(card('Eternal Witness'), pliant, roomWith({ constraints: zombies(4) }))).toBe(0);
    });

    it('takes the larger of a card\'s row and a meter it moves', () => {
      const merchant = card('Gray Merchant of Asphodel');
      expect(roleOf(merchant)).toBe('win');
      const wins = filed(ofRole('win').filter(c => c.id !== merchant.id).slice(0, 3), 'win');
      expect(scoreCard(merchant, pliant, roomWith({ entries: wins }))).toBe(0);
      const rule = [{ kind: 'tribe', params: { type: 'zombie', goal: 10 }, by: 'brief' }];
      expect(scoreCard(merchant, pliant, roomWith({ entries: wins, constraints: rule }))).toBe(0.25);
      // A theme rule is read the same way.
      const graveyard = [{ kind: 'theme', params: { key: 'Graveyard', goal: 10 }, by: 'brief' }];
      expect(matchesTheme(card('Reanimate'), 'graveyard')).toBe(true);
      expect(scoreCard(card('Reanimate'), pliant, roomWith({ constraints: graveyard }))).toBe(0.25);
      expect(scoreCard(card('Cultivate'), pliant, roomWith({ constraints: graveyard, entries: filed(ramp.slice(0, 10), 'ramp') }))).toBe(0);
    });

    it('ignores a rule that is not a meter', () => {
      const supplier = card('Stitcher\'s Supplier');
      const rules = [
        { kind: 'tribe', params: { type: 'Zombie' }, by: 'brief' },                  // no goal
        { kind: 'tribe', params: { type: 'Zombie', goal: 0 }, by: 'brief' },
        { kind: 'tribe', params: { type: 'creatures', goal: 20 }, by: 'brief' },     // a card type is not a tribe
        { kind: 'theme', params: { key: 'no such theme', goal: 20 }, by: 'brief' },
        { kind: 'budget', params: { total: 50 }, by: 'brief' },
        { kind: 'perCard', params: { max: 1, goal: 20 }, by: 'brief' }
      ];
      expect(scoreCard(supplier, pliant, roomWith({ constraints: rules }))).toBe(0);
    });
  });

  describe('staples and deep cuts', () => {
    const seeker = plain({ deepCut: 1 });
    const truster = plain({ deepCut: 0 });

    it('gives a staple and a deep cut the whole of the term, with opposite signs', () => {
      expect(card('Sol Ring').edhrecRank).toBe(1);
      expect(card('Acridian').edhrecRank).toBeGreaterThan(5000);
      expect(scoreCard(card('Sol Ring'), seeker)).toBe(-TASTE_WEIGHTS.depth);
      expect(scoreCard(card('Acridian'), seeker)).toBe(TASTE_WEIGHTS.depth);
      expect(scoreCard(card('Sol Ring'), truster)).toBe(TASTE_WEIGHTS.depth);
      expect(scoreCard(card('Acridian'), truster)).toBe(-TASTE_WEIGHTS.depth);
    });

    it('turns over at the line where "fresh" begins', () => {
      const sample = card('Eternal Witness');
      const ranked = (edhrecRank) => scoreCard({ ...sample, edhrecRank }, seeker);
      expect(ranked(300)).toBe(-0.2);
      expect(ranked(1000)).toBe(0);
      expect(ranked(5000)).toBe(0.2);
      expect(ranked(900)).toBe(-0.018);
      expect(ranked(1100)).toBe(0.012);
      // Halfway on a logarithmic scale, either side of the line.
      expect(ranked(Math.sqrt(300 * 1000))).toBe(-0.1);
      expect(ranked(Math.sqrt(1000 * 5000))).toBe(0.1);
    });

    it('never ranks a more-played card above a less-played one for a guest who seeks, nor below for one who trusts', () => {
      const ranked = POOL.filter(c => Number.isFinite(c.edhrecRank) && !isBasicLand(c)).sort((a, b) => a.edhrecRank - b.edhrecRank);
      expect(ranked.length).toBeGreaterThan(350);
      for (let i = 1; i < ranked.length; i += 1) {
        expect(scoreCard(ranked[i], seeker), ranked[i].name).toBeGreaterThanOrEqual(scoreCard(ranked[i - 1], seeker));
        expect(scoreCard(ranked[i], truster), ranked[i].name).toBeLessThanOrEqual(scoreCard(ranked[i - 1], truster));
      }
    });

    it('means nothing to a guest in the middle', () => {
      for (const c of POOL) expect(scoreCard(c, plain({ deepCut: 0.5 })), c.name).toBe(0);
    });

    it('calls a card nobody has ranked a deep cut only when it knows that is why', () => {
      // Looked for, legal, and without a rank: nobody plays it.
      const sticker = card('Ancestral Hot Dog Minotaur');
      expect(sticker).toMatchObject({ edhrecRank: null, legalCommander: 'legal', known: { rank: true } });
      expect(scoreCard(sticker, seeker)).toBe(0.2);
      // Banned: nobody MAY play it, which is a different thing.
      const crypt = card('Mana Crypt');
      expect(crypt).toMatchObject({ edhrecRank: null, legalCommander: 'banned', known: { rank: true } });
      expect(scoreCard(crypt, seeker)).toBe(0);
      // Read back from the match cache, where a rank was never kept: unknown, so neither.
      const cached = catalogueFromLegacy(card('Acridian'));
      expect(cached).toMatchObject({ edhrecRank: null, known: { rank: false } });
      expect(scoreCard(cached, seeker)).toBe(0);
      expect(scoreCard(cached, truster)).toBe(0);
      // Legal, but from a source that carried neither a rank nor a price: still unknown.
      const { edhrec_rank: rank, prices, ...trimmed } = fixtureRaw().find(raw => raw.name === 'Acridian');
      expect(rank).toBeGreaterThan(5000);
      expect(prices).toBeTruthy();
      const unranked = catalogueCard(trimmed);
      expect(unranked).toMatchObject({ edhrecRank: null, legalCommander: 'legal', known: { rank: false } });
      expect(scoreCard(unranked, seeker)).toBe(0);
    });

    it('is what separates Saheeli\'s two artifacts and leaves Teferi trusting the one everybody plays', () => {
      // Both are colourless artifacts and nothing else to her.
      const known = card('Sol Ring');
      const unknown = card('Bubble Matrix');
      expect(unknown.edhrecRank).toBeGreaterThan(5000);
      expect(tasteReasons(known, TASTE.saheeli).loves).toEqual(['artifacts']);
      expect(tasteReasons(unknown, TASTE.saheeli).loves).toEqual(['artifacts']);
      expect(scoreCard(unknown, TASTE.saheeli) - scoreCard(known, TASTE.saheeli)).toBeCloseTo(0.32, 10);     // .8 × .2, twice
      expect(scoreCard(unknown, TASTE.teferi) - scoreCard(known, TASTE.teferi)).toBeCloseTo(-0.24, 10);     // −.6 × .2, twice
    });
  });

  describe('what the player took and passed', () => {
    const witness = card('Eternal Witness');

    it('warms to a card the player took and cools on one they passed, more the more a guest defers', () => {
      const took = roomWith({ steer: { likes: [witness.oracleId] } });
      const passed = roomWith({ steer: { dislikes: [witness.oracleId] } });
      expect(scoreCard(witness, plain({ deferent: 0 }), took)).toBe(0.15);
      expect(scoreCard(witness, plain({ deferent: 1 }), took)).toBe(0.5);
      expect(scoreCard(witness, plain({ deferent: 0 }), passed)).toBe(-0.15);
      expect(scoreCard(witness, plain({ deferent: 1 }), passed)).toBe(-0.5);
      // Jace follows the player; Chandra does not much care.
      expect(scoreCard(witness, TASTE.jace, passed) - scoreCard(witness, TASTE.jace, EMPTY_ROOM)).toBeCloseTo(-0.43, 10);
      expect(scoreCard(witness, TASTE.chandra, passed) - scoreCard(witness, TASTE.chandra, EMPTY_ROOM)).toBeCloseTo(-0.185, 10);
    });

    it('knows the card by its oracle id, whichever printing is in hand', () => {
      const reprint = { ...witness, id: 'another-printing', set: 'xyz' };
      const took = roomWith({ steer: { likes: [witness.oracleId] } });
      expect(scoreCard(reprint, plain({ deferent: 1 }), took)).toBe(0.5);
      // And not by the printing's own id.
      expect(scoreCard(witness, plain({ deferent: 1 }), roomWith({ steer: { likes: [witness.id] } }))).toBe(0);
      expect(scoreCard({ ...witness, oracleId: '' }, plain({ deferent: 1 }), roomWith({ steer: { likes: [''] } }))).toBe(0);
    });

    it('calls a card both taken and passed neither', () => {
      const both = roomWith({ steer: { likes: [witness.oracleId], dislikes: [witness.oracleId] } });
      expect(scoreCard(witness, plain({ deferent: 1 }), both)).toBe(0);
    });

    it('cools on a card more played than the "weirder" the player asked for', () => {
      expect(witness.edhrecRank).toBe(115);
      const deferent = plain({ deferent: 1 });
      expect(scoreCard(witness, deferent, roomWith({ steer: { rankFloor: 0 } }))).toBe(0);
      expect(scoreCard(witness, deferent, roomWith({ steer: { rankFloor: 2000 } }))).toBe(-0.25);     // half a pass
      expect(scoreCard(witness, deferent, roomWith({ steer: { rankFloor: 100 } }))).toBe(0);          // weird enough already
      // A card whose rank nobody knows is not called plain.
      expect(scoreCard(card('Ancestral Hot Dog Minotaur'), deferent, roomWith({ steer: { rankFloor: 20000 } }))).toBe(0);
      // Taken, but plainer than asked for: half a take.
      expect(scoreCard(witness, deferent, roomWith({ steer: { likes: [witness.oracleId], rankFloor: 2000 } }))).toBe(0.25);
    });
  });
});

describe('feelingFor — a score as a feeling', () => {
  it('draws its three lines exactly where it says', () => {
    expect(FEELING_AT).toEqual({ love: 0.55, want: 0.15, meh: -0.25 });
    expect(feelingFor(1)).toBe('love');
    expect(feelingFor(0.55)).toBe('love');
    expect(feelingFor(0.549)).toBe('want');
    expect(feelingFor(0.15)).toBe('want');
    expect(feelingFor(0.149)).toBe('meh');
    expect(feelingFor(0)).toBe('meh');
    expect(feelingFor(-0.25)).toBe('meh');
    expect(feelingFor(-0.251)).toBe('nope');
    expect(feelingFor(-1)).toBe('nope');
  });

  it('shrugs at anything that is not a score', () => {
    for (const value of [NaN, undefined, null, '0.9', {}, []]) expect(feelingFor(value)).toBe('meh');
    expect(feelingFor(Infinity)).toBe('love');
    expect(feelingFor(-Infinity)).toBe('nope');
  });

  it('only ever says one of the four a taste can feel — a laugh is a model\'s to give', () => {
    const said = new Set();
    for (let score = -1; score <= 1; score += 0.01) said.add(feelingFor(score));
    expect([...said].sort()).toEqual(['love', 'meh', 'nope', 'want']);
    for (const feeling of said) expect(FEELINGS).toContain(feeling);
  });
});

describe('moodFor — how a guest is taking the whole view', () => {
  it.each([
    // One card: the mood is the feeling.
    [[0.7], 'keen'],
    [[0.2], 'keen'],
    [[0], 'idle'],
    [[-0.1], 'idle'],
    [[-0.6], 'sour'],
    // Something loved…
    [[0.7, 0.1, 0, -0.1], 'keen'],
    [[0.7, 0.3, -0.6], 'keen'],            // two wanted against one refused
    [[0.7, -0.6], 'amused'],               // …beside as much refused
    [[0.7, -0.6, -0.6, 0], 'amused'],
    // Something wanted, nothing loved.
    [[0.2, 0.3, 0], 'keen'],
    [[0.2, 0.2, -0.6], 'keen'],
    [[0.2, -0.6], 'wary'],
    [[0.2, -0.6, -0.6], 'wary'],
    // Nothing wanted.
    [[0, 0.1, -0.2], 'idle'],
    [[0, 0, 0, -0.6], 'wary'],             // one refusal in four
    [[0, -0.6], 'sour'],                   // half the view
    [[-0.6, -0.6, -0.6], 'sour']
  ])('%j → %s', (scores, mood) => {
    expect(moodFor(scores)).toBe(mood);
  });

  it('is idle with nothing in view', () => {
    expect(moodFor([])).toBe('idle');
    expect(moodFor()).toBe('idle');
    expect(moodFor(null)).toBe('idle');
    expect(moodFor([NaN, undefined, null, 'keen'])).toBe('idle');
  });

  it('takes one score as a view of one card, and skips what is not a score', () => {
    expect(moodFor(0.7)).toBe('keen');
    expect(moodFor(-0.6)).toBe('sour');
    expect(moodFor([NaN, 0.7, 'x'])).toBe('keen');
  });

  it('only ever names a mood the room has, for any guest looking at any fifteen cards', () => {
    const seen = new Set();
    for (const id of GUESTS) {
      for (let from = 0; from + 15 <= EVERY.length; from += 15) {
        const mood = moodFor(EVERY.slice(from, from + 15).map(c => scoreCard(c, TASTE[id], EMPTY_ROOM)));
        expect(MOODS, id).toContain(mood);
        seen.add(mood);
      }
      for (const c of EVERY) seen.add(moodFor([scoreCard(c, TASTE[id])]));
    }
    // The real pools are enough to put the table in more than one mood.
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
});

describe('tasteGap — how far apart two guests are on a card', () => {
  it('is the distance between their scores, whichever way round they are asked', () => {
    for (const name of ['Counterspell', 'Viscera Seer', 'Cultivate', 'Sol Ring', 'Lightning Bolt', 'Prototype Portal']) {
      for (const a of GUESTS) {
        for (const b of GUESTS) {
          const gap = tasteGap(card(name), TASTE[a], TASTE[b], EMPTY_ROOM);
          expect(gap, `${name} ${a} ${b}`).toBeCloseTo(Math.abs(scoreCard(card(name), TASTE[a], EMPTY_ROOM) - scoreCard(card(name), TASTE[b], EMPTY_ROOM)), 10);
          expect(gap).toBe(tasteGap(card(name), TASTE[b], TASTE[a], EMPTY_ROOM));
          expect(gap).toBeGreaterThanOrEqual(0);
          if (a === b) expect(gap).toBe(0);
        }
      }
    }
  });

  it('is wide where two of the seven would argue and narrow where they would not', () => {
    // An aside is worth making from 0.35 up.
    expect(tasteGap(card('Counterspell'), TASTE.jace, TASTE.chandra)).toBe(1.258);
    expect(tasteGap(card('Viscera Seer'), TASTE.liliana, TASTE.elspeth)).toBeGreaterThan(0.9);
    expect(tasteGap(card('Prototype Portal'), TASTE.saheeli, TASTE.teferi)).toBeGreaterThan(0.7);
    expect(tasteGap(card('Armageddon'), TASTE.nissa, TASTE.elspeth)).toBeGreaterThan(0.35);
    // Jace and Teferi both hold up a counterspell; nobody much minds a tutor.
    expect(tasteGap(card('Counterspell'), TASTE.jace, TASTE.teferi)).toBeLessThan(0.35);
    expect(tasteGap(card('Demonic Tutor'), TASTE.nissa, TASTE.elspeth)).toBeLessThan(0.1);
  });

  it('looks at the same room for both', () => {
    const cultivate = card('Cultivate');
    // Neither loves it; what parts them in an empty deck is how stubborn each is.
    const without = tasteGap(cultivate, TASTE.jace, TASTE.chandra);
    const within = tasteGap(cultivate, TASTE.jace, TASTE.chandra, EMPTY_ROOM);
    expect(within).not.toBe(without);
    expect(within).toBeCloseTo(Math.abs(scoreCard(cultivate, TASTE.jace, EMPTY_ROOM) - scoreCard(cultivate, TASTE.chandra, EMPTY_ROOM)), 10);
  });
});

describe('tasteOf — whose taste', () => {
  it('hands back the table itself for each of the seven, by record or by id', () => {
    for (const persona of OPPONENTS) {
      expect(tasteOf(persona), persona.id).toBe(TASTE[persona.id]);
      expect(tasteOf(getOpponent(persona.id)), persona.id).toBe(TASTE[persona.id]);
      expect(tasteOf(persona.id), persona.id).toBe(TASTE[persona.id]);
    }
  });

  it('lets a record that sets its own knobs keep them, on the table\'s own loves', () => {
    const softened = tasteOf({ ...getOpponent('liliana'), grudge: 0.1, politics: 0.9 });
    expect(softened).toMatchObject({ stubborn: 0.1, deferent: 0.9, deepCut: TASTE.liliana.deepCut });
    expect(softened.loves).toBe(TASTE.liliana.loves);
    expect(softened.hates).toBe(TASTE.liliana.hates);
    expect(Object.isFrozen(softened)).toBe(true);
    // Out of range is clamped, as the roster clamps it; not a number is not a setting.
    expect(tasteOf({ ...getOpponent('liliana'), grudge: 7 }).stubborn).toBe(1);
    expect(tasteOf({ ...getOpponent('liliana'), grudge: 'very', politics: '' })).toBe(TASTE.liliana);
  });

  it('is neutral and colourless when there is nothing to read', () => {
    expect(NEUTRAL_TASTE).toEqual({ colors: [], loves: [], hates: [], deepCut: 0.5, stubborn: 0.5, deferent: 0.5, lovesAsk: {} });
    for (const nobody of [null, undefined, 7, '', 'nobody', {}, [], { id: 'custom-x' }]) expect(tasteOf(nobody)).toBe(NEUTRAL_TASTE);
    // The record the editor makes from a name alone, and the one a character card makes.
    expect(normalizePersona({ name: 'Nobody' }).style).toBe('Custom persona');
    expect(tasteOf(normalizePersona({ name: 'Nobody' }))).toBe(NEUTRAL_TASTE);
    expect(tasteOf(normalizePersona({ name: 'A Baker', style: 'Character card', description: 'A cheerful baker from a small town who likes long walks and never hurries.' }))).toBe(NEUTRAL_TASTE);
    // Tags that are about the character, not the deck.
    expect(tasteOf(normalizePersona({ name: 'Tagged', style: 'Female · Fantasy · Slice of Life' }))).toBe(NEUTRAL_TASTE);
    // A neutral guest still has the one opinion the deck gives them.
    expect(scoreCard(card('Cultivate'), NEUTRAL_TASTE, EMPTY_ROOM)).toBe(0.175);
    expect(feelingFor(scoreCard(card('Cultivate'), NEUTRAL_TASTE, EMPTY_ROOM))).toBe('want');
    expect(scoreCard(card('Counterspell'), NEUTRAL_TASTE)).toBe(0);
  });

  it('reads a custom persona\'s colours from the record', () => {
    expect(tasteOf(normalizePersona({ name: 'A', colors: ['G', 'B'] })).colors).toEqual(['B', 'G']);
    expect(tasteOf(normalizePersona({ name: 'B', colors: ['u', 'U', 'X', 7, 'W'] })).colors).toEqual(['W', 'U']);
    expect(tasteOf(normalizePersona({ name: 'C', colors: [] })).colors).toEqual([]);
  });

  it('reads colours named as Magic\'s when the record lists none — and not the colour of anybody\'s hair', () => {
    const colours = (description, more = {}) => tasteOf(normalizePersona({ name: 'Reader', description, ...more })).colors;
    expect(colours('She has long black hair, green eyes and a red cloak.')).toEqual([]);
    expect(colours('A mono-red pyromancer.')).toEqual(['R']);
    expect(colours('He plays a black-green deck and little else.')).toEqual(['B', 'G']);
    expect(colours('White and blue spells, held until the last moment.')).toEqual(['W', 'U']);
    expect(colours('Draws on blue mana. Her hair is red.')).toEqual(['U']);
    expect(colours('A Golgari guildmage.')).toEqual(['B', 'G']);
    expect(colours('Once of the Jeskai.')).toEqual(['W', 'U', 'R']);
    expect(colours('Plays five-colour good stuff.')).toEqual(['W', 'U', 'B', 'R', 'G']);
    expect(colours('', { style: 'Izzet · spellslinger' })).toEqual(['U', 'R']);
    // What the record lists wins over what the prose says.
    expect(colours('A mono-red pyromancer.', { colors: ['G'] })).toEqual(['G']);
  });

  it('reads the archetype words of a style line', () => {
    const style = (line) => tasteOf(normalizePersona({ name: 'Styled', style: line }));
    const labels = (taste) => taste.loves.map(p => p.label);
    expect(labels(style('Reanimator · sacrifice'))).toEqual(['reanimation', 'sacrifice']);
    expect(labels(style('Aggro · burn'))).toEqual(['haste', 'burn', 'cheap spells', 'anything that deals damage']);
    expect(labels(style('Tokens, anthems'))).toEqual(['tokens', 'anthems']);
    expect(labels(style('Ramp/landfall'))).toEqual(['ramp', 'landfall']);
    expect(labels(style('+1/+1 counters'))).toEqual(['+1/+1 counters']);
    expect(labels(style('Dragons & treasure'))).toEqual(['Dragons', 'treasure']);
    // "Control" is three things: what it means, and what comes with it.
    const control = style('Control');
    expect(control.loves.map(p => [p.label, p.weight])).toEqual([['removal', 0.7], ['board wipes', 0.49], ['counterspells', 0.49]]);
    expect(labels(style('Superfriends · Group hug · Enchantress'))).toEqual(['planeswalkers', 'group hug', 'enchantments']);
    expect(labels(style('Lifegain and blink'))).toEqual(['lifegain', 'blink']);
    // A phrase that is none of the reader's own words may still be a theme, by
    // any name the query builder knows it by — whole, or either side of an "and".
    expect(themeByKey('etb')?.key).toBe('blink');
    expect(labels(style('ETB · Power matters'))).toEqual(['blink', 'cards that count power']);
    expect(labels(style('Spells matter and pingers'))).toEqual(['spellslinging', 'burn']);
    expect(style('No ETB').hates.map(p => p.label)).toEqual(['blink']);
    // Never a word picked out of a phrase: "life" is an alias of lifegain, and this is a genre.
    expect(themeByKey('life')?.key).toBe('lifegain');
    expect(style('Slice of Life')).toBe(NEUTRAL_TASTE);
    // "No" on a style line is the whole remark.
    const no = style('Burn · no counterspells');
    expect(labels(no)).toEqual(['burn', 'anything that deals damage']);
    expect(no.hates.map(p => p.label)).toEqual(['counterspells']);
  });

  it('reads the seven\'s own style lines as the seven are', () => {
    // A check on the word lists: each built-in's style line, read as if a
    // stranger had written it, names something that built-in's table loves.
    for (const persona of OPPONENTS) {
      const read = tasteOf(normalizePersona({ name: 'Stranger', style: persona.style, colors: persona.colors }));
      const table = new Set(TASTE[persona.id].loves.map(p => p.label));
      expect(read.loves.some(p => table.has(p.label)), `${persona.id}: ${persona.style}`).toBe(true);
      expect(read.colors).toEqual(TASTE[persona.id].colors);
    }
  });

  it('trusts a word on the style line more than one in the description, and reads a common word only there', () => {
    const styled = tasteOf(normalizePersona({ name: 'S', style: 'Graveyard' }));
    const described = tasteOf(normalizePersona({ name: 'D', description: 'She tends a graveyard.' }));
    expect(styled.loves.map(p => [p.label, p.weight])).toEqual([['the graveyard', 0.7]]);
    expect(described.loves.map(p => [p.label, p.weight])).toEqual([['the graveyard', 0.5]]);
    // "Control", "an aura", "walls": archetypes on a style line, plain English in a sentence.
    expect(tasteOf(normalizePersona({ name: 'P', description: 'Always in control, with an aura of menace, behind high walls.' }))).toBe(NEUTRAL_TASTE);
    expect(tasteOf(normalizePersona({ name: 'Q', style: 'Auras · Walls' })).loves.map(p => p.label)).toEqual(['auras', 'cards that count toughness']);
  });

  it('minds who is said to hate what', () => {
    const read = tasteOf(normalizePersona({
      name: 'Sarkhan',
      description: 'A dragon-obsessed shaman. He hates counterspells and board wipes, but loves dragons and anything with haste.'
    }));
    expect(read.loves.map(p => p.label)).toEqual(['Dragons', 'Shamans', 'haste']);
    expect(read.hates.map(p => p.label)).toEqual(['counterspells', 'board wipes']);
    // A hate does not leak into the next sentence.
    const next = tasteOf(normalizePersona({ name: 'N', description: 'She despises lifegain. Zombies do her bidding.' }));
    expect(next.loves.map(p => p.label)).toEqual(['Zombies']);
    expect(next.hates.map(p => p.label)).toEqual(['lifegain']);
    // "Never plays" is a dislike though it ends in a word for liking.
    const never = tasteOf(normalizePersona({ name: 'V', description: 'A patient druid who never plays land destruction.' }));
    expect(never.loves.map(p => p.label)).toEqual(['Druids']);
    expect(never.hates.map(p => p.label)).toEqual(['land destruction']);
  });

  it('does not make a collector of a slayer', () => {
    const hunter = tasteOf(normalizePersona({ name: 'Vex', description: 'A grim vampire hunter who collects strange, forgotten artifacts.' }));
    expect(hunter.hates.map(p => p.label)).toEqual(['Vampires']);
    expect(hunter.loves.map(p => p.label)).toEqual(['artifacts']);
    const lord = tasteOf(normalizePersona({ name: 'Sorin', description: 'An ancient vampire lord.' }));
    expect(lord.loves.map(p => p.label)).toEqual(['Vampires']);
    expect(lord.hates).toEqual([]);
  });

  it('leans toward the odd or the proven when the description says so', () => {
    const lean = (description) => tasteOf(normalizePersona({ name: 'L', description })).deepCut;
    expect(lean('She collects strange, forgotten things.')).toBe(0.8);
    expect(lean('Ruthless and efficient; plays the staples.')).toBe(0.2);
    expect(lean('An eccentric who is nonetheless ruthlessly efficient.')).toBe(0.5);
    expect(lean('Likes dragons.')).toBe(0.5);
  });

  it('takes stubborn and deferent from the persona\'s own knobs', () => {
    const fierce = tasteOf(normalizePersona({ name: 'Fierce', style: 'Aggro · burn', grudge: 0.95, politics: 0.05 }));
    expect(fierce).toMatchObject({ stubborn: 0.95, deferent: 0.05 });
    // The roster fills in the middle for a persona that sets neither.
    expect(tasteOf(normalizePersona({ name: 'Mild', style: 'Aggro · burn' }))).toMatchObject({ stubborn: 0.5, deferent: 0.5 });
    // Knobs alone are something to read.
    const knobs = tasteOf(normalizePersona({ name: 'Knobs', grudge: 1 }));
    expect(knobs).not.toBe(NEUTRAL_TASTE);
    expect(knobs).toMatchObject({ colors: [], loves: [], hates: [], stubborn: 1 });
  });

  it('stops reading before a long description has made a guest love everything', () => {
    const long = tasteOf(normalizePersona({
      name: 'Long',
      description: 'Raised by wolves in the frozen north, she carries her mother\'s sword and a pouch of dice. A scholar of forgotten lore, ' +
        'she commands an army of skeletons, hoards treasure and copies what works. She distrusts wizards and their fire, has no patience for healers, ' +
        'no time for thieves or pirates, and looks down on goblins, rats and zombies.'
    }));
    expect(long.loves.map(p => p.label)).toEqual(['Wolves', 'snow', 'equipment', 'chaos', 'card draw', 'Skeletons']);
    // Heaviest first: what merely comes with burn gives way to a fourth thing said outright.
    expect(long.hates.map(p => p.label)).toEqual(['spellslinging', 'burn', 'lifegain', 'theft']);
    expect(long.deepCut).toBe(0.8);
  });

  it('deals a custom guest\'s own pack from the first thing they love that one search can find', () => {
    const ask = (more) => tasteOf(normalizePersona({ name: 'Asker', ...more })).lovesAsk;
    const clauses = ['id<=bg'];
    const bare = buildSearchQuery({}, clauses);
    const asks = [
      [{ style: 'Reanimator' }, { theme: 'reanimation' }],
      [{ style: 'Dragons' }, { tribe: 'dragon' }],
      [{ style: 'Lands' }, { type: 'land' }],
      [{ style: 'Instants' }, { type: 'instant' }],
      [{ style: 'Control' }, { text: 'destroy target' }],
      [{ style: 'Card draw' }, { text: 'draw a card' }],
      [{ style: 'Ramp' }, { text: 'search your library for a basic land' }],
      [{ style: 'Board wipes' }, { text: 'destroy all' }],
      [{ style: 'Counterspells' }, { text: 'counter target spell' }],
      [{ style: 'Tempo' }, { text: 'flash' }],
      [{ style: 'Aggro' }, { text: 'haste' }],
      [{ style: 'Anthems' }, { text: 'creatures you control get' }],
      // Big creatures are not one search; the next love as heavy is.
      [{ style: 'Big creatures · treasure' }, { theme: 'treasure' }],
      [{ style: 'Big creatures' }, { theme: 'stompy' }],
      [{ style: 'Combo · treasure' }, { theme: 'treasure' }]
    ];
    for (const [persona, expected] of asks) {
      expect(ask(persona), persona.style).toEqual(expected);
      const query = buildSearchQuery(expected, clauses);
      expect(query, persona.style).not.toBe(bare);
      // What the reader asks for survives the builder whole: nothing in it is search syntax.
      if (expected.text) expect(query, persona.style).toContain(` o:"${expected.text}" `);
    }
    // Loving only what no single search finds, or nothing, asks for nothing in particular.
    expect(ask({ style: 'Combo' })).toEqual({});
    expect(ask({ style: 'No counterspells' })).toEqual({});
  });

  it('reads a roster entry that has no table here from its colours, style and prompt', () => {
    // An eighth built-in is one entry in the roster; it must not come out as nobody.
    const ajani = {
      id: 'ajani', name: 'Ajani Goldmane', short: 'Ajani', colors: ['G', 'W'], style: 'Lifegain · +1/+1 counters',
      prompt: 'You are playing as Ajani Goldmane — a healer and a mentor who makes every soldier beside him stronger.'
    };
    const read = tasteOf(ajani);
    expect(read.colors).toEqual(['W', 'G']);
    expect(read.loves.map(p => [p.label, p.weight])).toEqual([['lifegain', 0.7], ['+1/+1 counters', 0.7], ['Soldiers', 0.5]]);
    expect(read.lovesAsk).toEqual({ theme: 'lifegain' });
    expect(feelingFor(scoreCard(card('Soul Warden'), read))).toBe('love');
    expect(feelingFor(scoreCard(card('Soul Warden'), TASTE.liliana))).toBe('nope');
  });

  it('scores real cards with what it read', () => {
    const sarkhan = tasteOf(normalizePersona({ name: 'Sarkhan', style: 'Dragons', description: 'Mono-red. Loves dragons and haste; hates counterspells.' }));
    expect(sarkhan.colors).toEqual(['R']);
    expect(card('Shivan Dragon').typeLine).toBe('Creature — Dragon');
    expect(tasteReasons(card('Shivan Dragon'), sarkhan).loves).toEqual(['Dragons']);
    expect(feelingFor(scoreCard(card('Shivan Dragon'), sarkhan))).toBe('love');             // .7 × .65 + .1
    expect(feelingFor(scoreCard(card('Goblin Guide'), sarkhan))).toBe('want');              // haste, from the description
    expect(feelingFor(scoreCard(card('Counterspell'), sarkhan))).toBe('nope');
    expect(feelingFor(scoreCard(card('Cultivate'), sarkhan))).toBe('meh');
  });

  it('reads the same record the same way, once', () => {
    const persona = normalizePersona({ name: 'Twice', style: 'Aggro · burn', description: 'Hates lifegain.' });
    expect(tasteOf(persona)).toBe(tasteOf(persona));
    // An equal record is read to an equal taste.
    expect(tasteOf(normalizePersona({ name: 'Twice', style: 'Aggro · burn', description: 'Hates lifegain.' }))).toEqual(tasteOf(persona));
    const read = tasteOf(persona);
    expect(Object.isFrozen(read)).toBe(true);
    for (const part of [read.colors, read.loves, read.hates, read.lovesAsk, ...read.loves, ...read.hates]) expect(Object.isFrozen(part)).toBe(true);
  });

  it('never throws, whatever is in the record', () => {
    const odd = [
      { id: 'custom-odd', custom: true, style: 7, description: { text: 'burn' }, colors: 'WU', grudge: 'x' },
      { id: 'jace', custom: true, style: 'Dragons' },
      { style: '···,,,&&', description: '....!!!???' },
      { style: 'no', description: 'hates' },
      { description: 'x'.repeat(20000) },
      Object.freeze({ id: 'custom-frozen', style: 'Burn' })
    ];
    for (const record of odd) expect(() => tasteOf(record)).not.toThrow();
    // A custom record that borrows a built-in's id is still read as written.
    expect(tasteOf(odd[1]).loves.map(p => p.label)).toEqual(['Dragons']);
    expect(tasteOf(odd[0]).colors).toEqual(['W', 'U']);
  });
});

describe('tasteLine — a taste in plain words', () => {
  it('says who the seven are', () => {
    expect(tasteLine(TASTE.jace)).toBe('Blue. Loves card draw, counterspells and instants. Cool on combat. Trusts the cards everyone plays. Lets a pick go easily. Follows the player\'s lead.');
    expect(tasteLine(TASTE.chandra)).toBe('Red. Loves burn, haste, anything that deals damage and cheap spells. Hates counterspells. Cool on spells that cost seven or more. Defends a pick hard. Argues with the player.');
    expect(tasteLine(TASTE.saheeli)).toBe('Blue and red. Loves copies, artifacts and tokens. Hates artifact removal. Hunts for the cards nobody plays.');
    expect(tasteLine(TASTE.nissa)).toBe('Green. Loves ramp, landfall, lands and big creatures. Hates land destruction.');
  });

  it('says only what the taste holds, for every one of them', () => {
    for (const id of GUESTS) {
      const line = tasteLine(TASTE[id]);
      expect(line.length, id).toBeLessThanOrEqual(240);
      expect(line, id).toMatch(/\.$/);
      expect(line, id).not.toMatch(/undefined|null|NaN|\.\.| {2}/);
      // Every love it names is one of theirs, and the strongest is named first.
      const top = [...TASTE[id].loves].sort((a, b) => b.weight - a.weight)[0];
      expect(line, id).toContain(`Loves ${top.label}`);
      // And nobody else's: a label of another guest's that is no part of one of their own.
      const own = [...TASTE[id].loves, ...TASTE[id].hates].map(p => p.label);
      for (const other of GUESTS.filter(g => g !== id)) {
        for (const pattern of TASTE[other].loves) {
          if (!own.some(label => label.includes(pattern.label))) expect(line, `${id} is not ${other}`).not.toContain(pattern.label);
        }
      }
    }
  });

  it('has a line for a guest with no opinions, and for whatever else it is handed', () => {
    expect(tasteLine(NEUTRAL_TASTE)).toBe('No strong likes or dislikes.');
    for (const nothing of [null, undefined, {}, 'jace', 7]) expect(tasteLine(nothing)).toBe('No strong likes or dislikes.');
    expect(tasteLine({ colors: ['G', 'W'] })).toBe('White and green.');
    // Strongest first, and no more than four of anything.
    const many = { loves: ['a', 'b', 'c', 'd', 'e', 'f'].map((label, i) => ({ label, role: 'draw', weight: 0.1 + i * 0.1 })) };
    expect(tasteLine(many)).toBe('Loves f, e, d and c.');
    expect(tasteLine({ hates: [{ label: 'lifegain', theme: 'lifegain', weight: 0.2 }], stubborn: 1 })).toBe('Cool on lifegain. Defends a pick hard.');
  });
});
