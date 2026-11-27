// 0.96.0 — the Brew Night guest who answers when no model does
// (services/hangoutPractice.js).
//
// Practice Mode is the whole mode: with no provider connected, and whenever a
// provider fails, a guest's answer comes from here. It is written as the same
// raw reply a model writes, so that it goes through the same normaliser and
// the same gate — which is only worth anything if the reply is one a model
// could have written and one the gate will not refuse. Pinned here, on the
// real cards of the black-green pool:
//
//   - the SHAPE: five keys, at most four actions, cards named by the refs on
//     the table, a line of the right kind for the moment and never an
//     unfilled slot;
//   - the CHOICE: a guest holds up what THEY want — Liliana the reanimation,
//     Nissa the ramp — the engine-run cards first, one deep cut among them,
//     three at most unless they were asked; with no commander, the best
//     legend on the table is put forward and nothing that would not survive
//     it;
//   - the GATE: no pick is ever one the room would refuse a guest, under any
//     rule of the brief — while a look at a forbidden card is still allowed;
//   - the RESTRAINT: a full row is full, however much a guest loves ramp;
//   - the EARS: a typed message becomes the rules it proposes and the cards
//     it asks for, and a search only when the table is bare;
//   - the ASIDE: one muttered line and a cross, about the card of the lead's
//     this guest likes least;
//   - the NIGHT: a table of scripted guests, through the real gate, brings a
//     deck to a legal hundred — and does it the same way twice.
//
// PURE module, plain tests: every room is frozen, and nothing may write to it.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PRACTICE_LIMITS, practiceStep } from '../hangoutPractice';
import { guestReaction, pickAside, planBeat } from '../hangoutDirector';
import { HANGOUT_LINES, NEUTRAL_LINES, RULE_ZERO_NOTE, RULE_ZERO_TAIL, lineFor } from '../hangoutLines';
import { FEELING_AT, feelingFor, scoreCard, tasteOf } from '../hangoutTaste';
import { CONSTRAINT_KINDS, admitCard, outsideFormat } from '../hangoutConstraints';
import { runWalkerTurn } from '../hangoutAi';
import { cardLine } from '../hangoutTools';
import { autoFill, balanceBasics, deckCount, deckLegality, deckNameOf, skeletonFor } from '../deckRules';
import { matchesTheme, roleOf } from '../cardQuery';
import { mulberry32, planBrewPack, planLegendsPack, seedFrom } from '../packCollation';
import { OPPONENTS, normalizePersona } from '../opponents';
import { BASIC_FOR, FEELINGS, MOODS } from '../hangoutTypes';
import { catalogueCard, isBasicLand, isLand, priceOf } from '../cardCatalogue';
import { canLeadDeck } from '../../engine/commanderPermission';
import { fixtureCard, fixtureCards, fixtureWithin } from './hangout-fixture';

const frozen = (value) => {
  if (value && typeof value === 'object' && !(value instanceof RegExp) && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
};

/** One real card by its full or front-face name, frozen. */
const card = (name) => frozen(fixtureCard(name));
const cards = (...names) => names.map(card);

const PERSONAS = frozen(Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona])));
const SEVEN = Object.keys(PERSONAS);
const CUSTOM = frozen(normalizePersona({ name: 'Morwen Vale', style: 'Reanimator', description: 'She raises the dead and hates lifegain.' }));
const personaOf = (id) => PERSONAS[id] || (id === CUSTOM.id ? CUSTOM : id);

const rule = (kind, params = {}, by = 'brief') => ({ kind, params, by });
const said = (from, beat, kind = 'say', text = 'A line.') => ({ id: `${from}-${beat}-${kind}`, beat, from, to: null, kind, text, cardIds: [] });
const offerOf = (by, kind, one, more = {}) => ({
  id: `offer-${by}-${kind}-${one?.id || ''}`, beat: 1, by, kind, cardId: one ? one.id : null, rule: null, name: null,
  why: '', role: null, votes: {}, status: 'open', refusal: null, ...more
});

/**
 * A room as the reducer would hold it. `main` items are a card (filed under
 * the role its own words give it) or `[card, qty, role]`; `spread` is the
 * list of cards lying on the table (with `ask`, what they were dealt for,
 * `fresh`, the ones marked as deep cuts, and `source`).
 */
const roomOf = ({
  guests = ['liliana', 'jace', 'nissa'], commander = null, main = [], rules = [], title = '', name = '',
  spread = null, ask = null, fresh = [], source = 'scryfall',
  transcript = [], offers = [], dislikes = [], known = [], beat = 3, seed = 7
} = {}) => {
  const held = {};
  const keep = (one) => {
    held[one.id] = one;
    return one.id;
  };
  known.forEach(keep);
  const entries = main.map((item) => {
    const [one, qty = 1, role = roleOf(one)] = Array.isArray(item) ? item : [item];
    return { cardId: keep(one), qty, role, by: 'player', why: '', beat: 0 };
  });
  const dealt = spread
    ? { id: 'spread-1', beat, ask, source, cards: spread.map((one, i) => ({ ref: `c${i + 1}`, cardId: keep(one), fresh: fresh.includes(one) })) }
    : null;
  return frozen({
    v: 1, id: 'room-1', seed, createdAt: '2026-11-27T00:00:00.000Z', updatedAt: '2026-11-27T00:00:00.000Z', beat, view: 'packs',
    guests,
    brief: { title, constraints: rules, exceptions: [], probe: { state: 'idle', commanders: null, cards: null } },
    cards: held, packs: [], pool: [], spread: dealt,
    deck: { name, commanderId: commander ? keep(commander) : null, backgroundId: null, entries },
    maybe: [], offers, transcript, wishes: [],
    steer: { likes: [], dislikes, rankFloor: 0 },
    ai: { calls: 0, cap: 60, scripted: true, fails: {}, demoted: [] },
    refusal: null, undo: [], saved: null
  });
};

/** The engine index answering "engine-run" for everything, and one that answers by name. */
const ALL_FULL = () => ({ level: 'full' });
const supportBy = (levels) => (one) => ({ level: levels[one.frontName] || 'full' });

/** One scripted reply as the lead, with the persona's own record and the room's own spread. */
const lead = (room, id, trigger, ctx = {}) => practiceStep(room, id, trigger, {
  role: 'lead', spread: room.spread, persona: personaOf(id), supportOf: ALL_FULL, ...ctx
});

const toolsOf = (reply, tool) => reply.actions.filter(action => action.tool === tool);
const byRef = (room, spread = room.spread) => Object.fromEntries((spread?.cards || []).map(slot => [slot.ref, room.cards[slot.cardId]]));
/** The cards a reply holds up, in order, as records. */
const picked = (room, reply) => toolsOf(reply, 'pick').flatMap(action => action.args.cards.map(ref => byRef(room)[ref]));
const pickedNames = (room, reply) => picked(room, reply).map(one => one.frontName);
const crowned = (room, reply) => toolsOf(reply, 'crown').map(action => byRef(room)[action.args.card])[0] || null;
const looks = (room, reply) => toolsOf(reply, 'react').map(action => [byRef(room)[action.args.card].frontName, action.args.feeling]);

/** Every line a persona's script can say of one kind with these slots filled. */
const sayable = (id, kind, slots = {}) => new Set(Array.from({ length: 300 }, (_unused, seed) => lineFor(personaOf(id), kind, seed, slots)).filter(Boolean));

const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;
const scoreFor = (one, id, room) => scoreCard(one, tasteOf(personaOf(id)), room);

const MEREN = card('Meren of Clan Nel Toth');
const KONRAD = card('Syr Konrad, the Grim');
const ANIMATE_DEAD = card('Animate Dead');
const VICTIMIZE = card('Victimize');
const DREAD_RETURN = card('Dread Return');
const BLOOD_ARTIST = card('Blood Artist');
const CULTIVATE = card('Cultivate');
const COUNTERSPELL = card('Counterspell');
const GREAVES = card('Lightning Greaves');

/** A pack with something for Liliana, something for Nissa, something for Jace and a card outside the colours. */
const PACK = frozen([
  ANIMATE_DEAD, CULTIVATE, card('Night\'s Whisper'), VICTIMIZE, card('Sol Ring'), DREAD_RETURN, card('Go for the Throat'),
  GREAVES, BLOOD_ARTIST, card('Putrefy'), COUNTERSPELL, card('Llanowar Elves'), card('Skullclamp'), card('Basilica Stalker'), card('Sign in Blood')
]);

/** The black-green pool, most played first. */
const POOL = frozen(fixtureWithin(['B', 'G']));
const ofRole = (role) => POOL.filter(one => roleOf(one) === role && one.id !== MEREN.id);

const TOOLS = ['pick', 'crown', 'rule', 'react', 'name', 'search'];

/** Everything about a reply that has to hold whatever it is a reply to. */
const expectWellFormed = (room, reply, where, spread = room.spread) => {
  expect(Object.keys(reply).sort(), where).toEqual(['actions', 'mood', 'remember', 'say', 'to']);
  expect(typeof reply.say, where).toBe('string');
  expect(reply.say, where).not.toMatch(/[{}]/);
  expect(wordsIn(reply.say), where).toBeLessThanOrEqual(45);
  expect(MOODS, where).toContain(reply.mood);
  expect(reply.remember === null || (typeof reply.remember === 'string' && wordsIn(reply.remember) <= 15), where).toBe(true);
  expect(Array.isArray(reply.actions), where).toBe(true);
  expect(reply.actions.length, where).toBeLessThanOrEqual(PRACTICE_LIMITS.actions);
  const refs = byRef(room, spread);
  const held = [];
  for (const action of reply.actions) {
    expect(TOOLS, where).toContain(action.tool);
    if (action.tool === 'pick') {
      expect(action.args.cards.length, where).toBeGreaterThan(0);
      for (const ref of action.args.cards) expect(refs[ref], `${where}: ${ref}`).toBeDefined();
      held.push(...action.args.cards);
      expect(wordsIn(action.args.why), where).toBeLessThanOrEqual(20);
      expect(action.args.why, where).toMatch(/^[A-Z].*\.$/);
    }
    if (action.tool === 'crown') {
      expect(refs[action.args.card], where).toBeDefined();
      expect(action.args.why, where).toMatch(/^[A-Z].*\.$/);
    }
    if (action.tool === 'react') {
      expect(refs[action.args.card], where).toBeDefined();
      expect(FEELINGS, where).toContain(action.args.feeling);
    }
    if (action.tool === 'name') expect(action.args.name.length, where).toBeLessThanOrEqual(40);
  }
  // No card is held up twice, and never more than a reply may carry.
  expect(new Set(held).size, where).toBe(held.length);
  expect(held.length, where).toBeLessThanOrEqual(PRACTICE_LIMITS.picks);
  expect(toolsOf(reply, 'crown').length, where).toBeLessThanOrEqual(1);
};

describe('the limits a scripted reply keeps to', () => {
  it('carries four actions and six cards at most, three when nobody asked, and a forty-letter name', () => {
    expect(PRACTICE_LIMITS).toEqual({ actions: 4, picks: 6, packPicks: 3, nameChars: 40, rememberWords: 15 });
    expect(Object.isFrozen(PRACTICE_LIMITS)).toBe(true);
  });
});

describe('practiceStep — the shape of a reply', () => {
  const room = roomOf({ commander: MEREN, spread: PACK, source: 'pack', title: 'Two-Dollar Graveyard', rules: [rule('theme', { key: 'graveyard', goal: 20 })] });
  const triggers = [
    { kind: 'greet' }, { kind: 'brief' }, { kind: 'pack' }, { kind: 'ask', role: 'ramp' }, { kind: 'crown', cardId: MEREN.id },
    { kind: 'message', text: 'more removal please' }, { kind: 'message', text: 'hello there' },
    { kind: 'message', text: 'mono black zombies under $50, only commons' }, { kind: 'finish' }
  ];

  it('is the reply a model writes — five keys, a line, a mood and at most four actions — for every guest and every moment', () => {
    for (const id of [...SEVEN, CUSTOM.id]) {
      for (const trigger of triggers) {
        const reply = lead(room, id, trigger);
        const where = `${id} on ${trigger.kind} ${trigger.text || ''}`;
        expectWellFormed(room, reply, where);
        expect(reply.say.trim(), where).not.toBe('');
        expect(reply.to, where).toBe('player');
      }
    }
  });

  it('never proposes a cut, and never changes anything it was handed', () => {
    // The rooms, cards, triggers and personas here are frozen: a write would throw.
    for (const id of SEVEN) {
      for (const trigger of triggers.map(frozen)) expect(toolsOf(lead(room, id, trigger), 'cut')).toEqual([]);
    }
  });

  it('says the same thing for the same room, guest and moment, word for word', () => {
    for (const id of [...SEVEN, CUSTOM.id]) {
      for (const trigger of triggers) expect(JSON.stringify(lead(room, id, trigger)), `${id} ${trigger.kind}`).toBe(JSON.stringify(lead(room, id, trigger)));
    }
  });

  it('answers with nothing but its guest id, a trigger and a room to go on', () => {
    for (const trigger of triggers) {
      const reply = practiceStep(room, 'liliana', trigger);
      expectWellFormed(room, reply, trigger.kind);
      // With no context the persona is the roster's and the spread is the room's.
      expect(reply.say).toBe(practiceStep(room, 'liliana', trigger, { persona: PERSONAS.liliana, spread: room.spread }).say);
    }
    for (const nothing of [undefined, null, {}]) {
      const reply = practiceStep(nothing, 'liliana', { kind: 'pack' });
      expect(reply.actions).toEqual([]);
      expect(reply.say).not.toBe('');
    }
    expect(practiceStep(room, 'liliana', undefined).say).not.toBe('');
    // A guest nobody can name still gets the plain voice, at every moment.
    for (const trigger of triggers) {
      const reply = practiceStep(room, undefined, trigger);
      expectWellFormed(room, reply, `nobody on ${trigger.kind}`);
      expect(reply.say).not.toBe('');
    }
  });

  it('does not say a line the table has heard in the last dozen', () => {
    for (const id of [...SEVEN, CUSTOM.id]) {
      const heard = [];
      for (let turn = 0; turn < 5; turn += 1) {
        const again = roomOf({ commander: MEREN, spread: PACK, source: 'pack', transcript: heard.map((text, i) => said(id, i, 'say', text)) });
        const reply = lead(again, id, { kind: 'greet' });
        expect(heard, `${id} turn ${turn}`).not.toContain(reply.say);
        heard.push(reply.say);
      }
    }
  });
});

describe('practiceStep — the moments with no cards in them', () => {
  it('greets in the guest\'s own voice, by name when the player has given one', () => {
    const room = roomOf();
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'greet' });
      expect(HANGOUT_LINES[id].greeting, id).toContain(reply.say);
      expect(reply).toMatchObject({ to: 'player', mood: 'idle', remember: null, actions: [] });
      const named = lead(room, id, { kind: 'greet' }, { profile: { name: 'Robin' } });
      expect(HANGOUT_LINES[id].greeting.map(line => line.replace('{player}', 'Robin')), id).toContain(named.say);
    }
    // Somebody across a whole night of greetings is greeted by name.
    const greetings = Array.from({ length: 40 }, (_unused, beat) => lead(roomOf({ beat }), 'jace', { kind: 'greet' }, { profile: { name: 'Robin' } }).say);
    expect(greetings.some(line => line.includes('Robin'))).toBe(true);
  });

  it('gives a persona the player wrote the plain voice, and nobody\'s catchphrases', () => {
    const reply = lead(roomOf({ guests: [CUSTOM.id] }), CUSTOM.id, { kind: 'greet' });
    expect(NEUTRAL_LINES.greeting).toContain(reply.say);
    expect(SEVEN.flatMap(id => HANGOUT_LINES[id].greeting)).not.toContain(reply.say);
  });

  it('pitches the brief by its title, in the mood the brief puts that guest in', () => {
    const graveyard = roomOf({ title: 'Two-Dollar Graveyard', rules: [rule('perCard', { max: 2 }), rule('theme', { key: 'graveyard', goal: 20 })] });
    for (const id of SEVEN) {
      const reply = lead(graveyard, id, { kind: 'brief' });
      expect(sayable(id, 'brief', { rule: 'Two-Dollar Graveyard' }), id).toContain(reply.say);
      expect(reply.mood, id).toBe(guestReaction(graveyard, { kind: 'brief' }, PERSONAS[id]).mood);
      expect(reply.actions, id).toEqual([]);
    }
    expect(lead(graveyard, 'liliana', { kind: 'brief' }).mood).toBe('keen');
    const lifegain = roomOf({ title: 'Fifty-Dollar Lifegain', rules: [rule('theme', { key: 'lifegain', goal: 20 })] });
    expect(lead(lifegain, 'liliana', { kind: 'brief' }).mood).toBe('sour');
  });

  it('names a brief with no title by its first rule, and one with no rules not at all', () => {
    const untitled = roomOf({ rules: [rule('perCard', { max: 1 })] });
    expect(CONSTRAINT_KINDS.perCard.describe({ max: 1 })).toBe('$1 a card');
    const lines = new Set(Array.from({ length: 30 }, (_unused, beat) => lead(roomOf({ rules: untitled.brief.constraints, beat }), 'jace', { kind: 'brief' }).say));
    expect([...lines].some(line => line.includes('“$1 a card”'))).toBe(true);
    for (const line of lines) expect(sayable('jace', 'brief', { rule: '$1 a card' })).toContain(line);
    const bare = lead(roomOf(), 'jace', { kind: 'brief' });
    expect(sayable('jace', 'brief', {})).toContain(bare.say);
    expect(bare.say).not.toMatch(/“”/);
  });
});

describe('practiceStep — a pack on the table', () => {
  const room = roomOf({ commander: MEREN, spread: PACK, source: 'pack' });

  it('holds up the three cards its guest wants most', () => {
    // Liliana: bringing creatures back, three ways.
    expect(pickedNames(room, lead(room, 'liliana', { kind: 'pack' }))).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
    // Nissa: the land first, then what the land can pay for.
    expect(pickedNames(room, lead(room, 'nissa', { kind: 'pack' }))).toEqual(['Cultivate', 'Llanowar Elves', 'Sol Ring']);
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'pack' });
      const wanted = PACK
        .filter(one => admitCard(one, room, { source: 'guest', supportOf: ALL_FULL }).ok && scoreFor(one, id, room) >= FEELING_AT.want)
        .sort((a, b) => scoreFor(b, id, room) - scoreFor(a, id, room) || a.edhrecRank - b.edhrecRank);
      // The same three, whichever offer each went into: an offer gathers the cards of one row.
      expect(new Set(pickedNames(room, reply)), id).toEqual(new Set(wanted.slice(0, 3).map(one => one.frontName)));
      expect(picked(room, reply).length, id).toBe(Math.min(wanted.length, PRACTICE_LIMITS.packPicks));
      expect(picked(room, reply)[0], id).toBe(wanted[0]);
    }
  });

  it('names a card that was dealt no ref by its exact front-face name', () => {
    const unreffed = { ...room.spread, cards: room.spread.cards.map(({ cardId, fresh }) => ({ cardId, fresh })) };
    const reply = lead(room, 'liliana', { kind: 'pack' }, { spread: unreffed });
    expect(toolsOf(reply, 'pick')[0].args.cards).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
    expect(toolsOf(reply, 'react')[0].args.card).toBe('Victimize');
  });

  it('says a line about the first card it holds up', () => {
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'pack' });
      const [top] = picked(room, reply);
      expect(sayable(id, 'pack', { card: top.name }), id).toContain(reply.say);
      expect(reply.say, id).toContain(top.frontName);
    }
  });

  it('says the line for the last card turned when that is the card it wants first', () => {
    const lastIsBest = roomOf({ commander: MEREN, spread: [CULTIVATE, GREAVES, VICTIMIZE], source: 'pack' });
    const reply = lead(lastIsBest, 'liliana', { kind: 'pack' });
    expect(pickedNames(lastIsBest, reply)[0]).toBe('Victimize');
    expect(sayable('liliana', 'rare', { card: 'Victimize' })).toContain(reply.say);
    expect(sayable('liliana', 'pack', { card: 'Victimize' })).not.toContain(reply.say);
  });

  it('files each card under the row its own words give it, and gives a reason that is true of it', () => {
    const reply = lead(room, 'nissa', { kind: 'pack' });
    expect(toolsOf(reply, 'pick')).toEqual([
      { tool: 'pick', args: { cards: ['c2', 'c12', 'c5'], why: 'The deck is short of ramp.', role: 'ramp' } }
    ]);
    // No row is short of these three; what they share is what she is known to like.
    const lil = lead(room, 'liliana', { kind: 'pack' });
    expect(toolsOf(lil, 'pick')).toEqual([
      { tool: 'pick', args: { cards: ['c4', 'c1', 'c6'], why: 'The graveyard: what I like in a deck.', role: 'other' } }
    ]);
    // On a brief with a theme, a card with no job of its own goes in the theme row.
    const themed = roomOf({ commander: MEREN, spread: PACK, source: 'pack', rules: [rule('theme', { key: 'graveyard', goal: 20 })] });
    for (const one of [VICTIMIZE, ANIMATE_DEAD, DREAD_RETURN]) expect(matchesTheme(one, 'graveyard'), one.name).toBe(true);
    expect(toolsOf(lead(themed, 'liliana', { kind: 'pack' }), 'pick')).toEqual([
      { tool: 'pick', args: { cards: ['c4', 'c1', 'c6'], why: 'On theme: Graveyard.', role: 'theme' } }
    ]);
  });

  it('files an on-theme card that has a job under the job, and calls an offer on theme only when all of it is', () => {
    const graveyard = [rule('theme', { key: 'graveyard', goal: 20 })];
    const analyst = card('Aftermath Analyst');
    expect([matchesTheme(analyst, 'graveyard'), roleOf(analyst)]).toEqual([true, 'ramp']);
    const withJob = roomOf({ commander: MEREN, spread: [analyst, GREAVES], source: 'pack', rules: graveyard });
    // The theme row counts it wherever it is filed; the ramp row only if it is filed there.
    expect(toolsOf(lead(withJob, 'nissa', { kind: 'pack' }), 'pick')).toEqual([
      { tool: 'pick', args: { cards: ['c1'], why: 'The deck is short of ramp.', role: 'ramp' } }
    ]);
    // Saheeli's last two share an offer; only one of them is a graveyard card.
    const themed = roomOf({ commander: MEREN, spread: PACK, source: 'pack', rules: graveyard });
    const shared = toolsOf(lead(themed, 'saheeli', { kind: 'pack' }), 'pick').find(action => !action.args.role);
    expect(shared.args.cards.map(ref => matchesTheme(byRef(themed)[ref], 'graveyard'))).toEqual([false, true]);
    expect(shared.args.why).toBe('The best of this pack.');
  });

  it('puts cards for different rows in different offers while there is room, then one with no row named', () => {
    // Teferi's three are two kill spells and a mana rock: two rows, two offers.
    const teferi = lead(room, 'teferi', { kind: 'pack' });
    expect(teferi.actions).toEqual([
      { tool: 'pick', args: { cards: ['c10', 'c7'], why: 'The deck is short of removal.', role: 'removal' } },
      { tool: 'pick', args: { cards: ['c5'], why: 'The deck is short of ramp.', role: 'ramp' } },
      { tool: 'react', args: { card: 'c11', feeling: 'love' } },
      { tool: 'react', args: { card: 'c14', feeling: 'meh' } }
    ]);
    // Chandra's three are filed under three rows, and two seats are kept for
    // the looks: the last two share an offer that names no row, with a reason
    // that is true of both.
    const chandra = lead(room, 'chandra', { kind: 'pack' });
    expect(picked(room, chandra).map(roleOf)).toEqual(['other', 'ramp', 'draw']);
    expect(toolsOf(chandra, 'pick')).toEqual([
      { tool: 'pick', args: { cards: ['c8'], why: 'Haste and cheap spells: what I like in a deck.', role: 'other' } },
      { tool: 'pick', args: { cards: ['c5', 'c13'], why: 'Cheap spells: what I like in a deck.' } }
    ]);
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'pack' });
      for (const action of toolsOf(reply, 'pick')) {
        const filed = new Set(action.args.cards.map(ref => roleOf(byRef(room)[ref])));
        if (action.args.role) expect(filed, id).toEqual(new Set([action.args.role]));
        else expect(filed.size, id).toBeGreaterThan(1);
      }
      expect(reply.actions.map(action => action.tool).slice(-2), id).toEqual(['react', 'react']);
    }
  });

  it('looks at the best and the worst of the table by its own score, and never shrugs at its own pick', () => {
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'pack' });
      const scores = PACK.map(one => scoreFor(one, id, room));
      const [best, worst] = looks(room, reply);
      expect(scoreFor(card(best[0]), id, room), id).toBe(Math.max(...scores));
      expect(best[1], id).toBe(feelingFor(Math.max(...scores)));
      const unheld = PACK.filter(one => !picked(room, reply).includes(one));
      expect(scoreFor(card(worst[0]), id, room), id).toBe(Math.min(...unheld.map(one => scoreFor(one, id, room))));
      expect(worst[1], id).toBe(feelingFor(scoreFor(card(worst[0]), id, room)));
      expect(pickedNames(room, reply), id).not.toContain(worst[0]);
    }
    // Chandra will not have a counterspell in the deck, whoever asks.
    expect(looks(room, lead(room, 'chandra', { kind: 'pack' }))[1]).toEqual(['Counterspell', 'nope']);
    expect(looks(room, lead(room, 'jace', { kind: 'pack' }))[0]).toEqual(['Counterspell', 'love']);
  });

  it('takes the mood the director gave it for the same pack', () => {
    for (const id of SEVEN) {
      const event = { kind: 'pack', cardIds: PACK.map(one => one.id) };
      expect(lead(room, id, { kind: 'pack' }).mood, id).toBe(guestReaction(room, event, PERSONAS[id]).mood);
    }
    // A ten-dollar pull is in this one, and Chandra would not play it: amused, not converted.
    const rich = roomOf({ commander: MEREN, spread: [...PACK.slice(0, 5), card('Rhystic Study')], source: 'pack' });
    expect(lead(rich, 'chandra', { kind: 'pack' }).mood).toBe('amused');
  });

  it('holds up the one card it would settle for when it wants none of them, and nothing at all when it would cross every one', () => {
    const dull = roomOf({ commander: MEREN, spread: cards('Lightning Greaves', 'Basilica Stalker', 'Champion of Rhonas'), source: 'pack' });
    for (const one of dull.spread.cards) expect(scoreFor(dull.cards[one.cardId], 'liliana', dull)).toBeLessThan(FEELING_AT.want);
    const reply = lead(dull, 'liliana', { kind: 'pack' });
    expect(pickedNames(dull, reply)).toEqual(['Lightning Greaves']);
    expect(toolsOf(reply, 'pick')[0].args.why).toBe('The pick of this pack.');
    // Chandra crosses every counterspell: there is nothing here she would
    // offer, and nothing kind she could say about the card it ended on.
    const blue = roomOf({ guests: ['chandra'], spread: cards('Counterspell', 'An Offer You Can\'t Refuse', 'Arcane Denial'), source: 'pack' });
    const none = lead(blue, 'chandra', { kind: 'pack' });
    expect(new Set(blue.spread.cards.map(slot => scoreFor(blue.cards[slot.cardId], 'chandra', blue))).size).toBe(1);
    // One look does for three cards she thinks exactly as little of.
    expect(none.actions).toEqual([{ tool: 'react', args: { card: 'c1', feeling: 'nope' } }]);
    expect(sayable('chandra', 'nothing', {})).toContain(none.say);
    expect(none.mood).toBe('sour');
  });

  it('remarks on the card a pack ended on when the deck has no seat left for any of it', () => {
    const ramp = ofRole('ramp');
    const full = roomOf({ commander: MEREN, spread: ramp.slice(12, 15), source: 'pack', main: ramp.slice(0, 10) });
    const last = ramp[14];
    const reply = lead(full, 'nissa', { kind: 'pack' });
    expect(toolsOf(reply, 'pick')).toEqual([]);
    expect(sayable('nissa', 'rare', { card: last.name })).toContain(reply.say);
    // A remark is not an offer, and a pack is not a search: she only looks.
    expect(reply.actions.map(action => action.tool)).toEqual(['react', 'react']);
    expect(looks(full, reply)[0][1]).toBe('love');
  });
});

describe('practiceStep — whose taste it is', () => {
  const room = roomOf({ commander: MEREN, spread: PACK, source: 'pack' });

  it('chooses for a persona the player wrote by the taste read off its record', () => {
    // "Reanimator", and a description that raises the dead.
    const reply = lead(room, CUSTOM.id, { kind: 'pack' });
    expect(pickedNames(room, reply)).toEqual(['Animate Dead', 'Dread Return', 'Victimize']);
    // With only an id the roster does not know there is nothing to read: no
    // opinions of its own, and so the cards the deck is short of.
    const blind = practiceStep(room, CUSTOM.id, { kind: 'pack' }, { role: 'lead', spread: room.spread, supportOf: ALL_FULL });
    for (const one of picked(room, blind)) expect(['ramp', 'draw', 'removal'], one.name).toContain(roleOf(one));
    expect(picked(room, blind).length).toBe(3);
  });

  it('reads the room\'s own spread when it is handed none', () => {
    const lastIsBest = roomOf({ commander: MEREN, spread: [CULTIVATE, GREAVES, VICTIMIZE], source: 'pack' });
    const reply = practiceStep(lastIsBest, 'liliana', { kind: 'pack' });
    expect(reply.actions[0]).toEqual({ tool: 'pick', args: { cards: ['c3'], why: 'Sacrifice and the graveyard: what I like in a deck.', role: 'other' } });
    // It knows which card the pack ended on, which only the spread can tell it.
    expect(sayable('liliana', 'rare', { card: 'Victimize' })).toContain(reply.say);
    // And a spread it IS handed is the one it reads, whatever the room holds.
    expect(practiceStep(lastIsBest, 'liliana', { kind: 'pack' }, { spread: null }).actions).toEqual([]);
  });
});

describe('practiceStep — the engine-run cards first', () => {
  const room = roomOf({ commander: MEREN, spread: PACK, source: 'pack' });

  it('puts an engine-run card it wants ahead of one it wants more that the engine cannot run', () => {
    const supportOf = supportBy({ Victimize: 'none', 'Animate Dead': 'none', 'Dread Return': 'partial', 'Blood Artist': 'full' });
    const reply = lead(room, 'liliana', { kind: 'pack' }, { supportOf });
    // By taste alone she holds up Victimize, Animate Dead and Dread Return,
    // and likes every one of them better than a card that only draws two.
    const whisper = card('Night\'s Whisper');
    for (const loved of [VICTIMIZE, ANIMATE_DEAD, DREAD_RETURN, BLOOD_ARTIST]) expect(scoreFor(loved, 'liliana', room)).toBeGreaterThan(scoreFor(whisper, 'liliana', room));
    expect(scoreFor(whisper, 'liliana', room)).toBeGreaterThanOrEqual(FEELING_AT.want);
    // The preference is hard: every engine-run card she wants comes before the first that is not.
    expect(pickedNames(room, reply)).toEqual(['Blood Artist', 'Night\'s Whisper', 'Sign in Blood']);
    for (const one of picked(room, reply)) expect(supportOf(one).level, one.name).toBe('full');
    // Her favourite is still her favourite: the look goes where the pick could not.
    expect(looks(room, reply)[0]).toEqual(['Victimize', 'love']);
  });

  it('treats a card nobody has measured like one the engine half runs, and still prefers it to one it cannot run', () => {
    const levels = { 'Blood Artist': 'full', 'Animate Dead': 'unknown', 'Dread Return': 'partial' };
    const supportOf = (one) => ({ level: levels[one.frontName] || 'none' });
    // Engine-run, then the two in the middle by how much she wants them, and
    // Victimize — the card she wants most — not at all: the engine cannot run it.
    expect(pickedNames(room, lead(room, 'liliana', { kind: 'pack' }, { supportOf }))).toEqual(['Blood Artist', 'Animate Dead', 'Dread Return']);
  });

  it('never lets an engine-run card it does not want jump the queue', () => {
    const supportOf = (one) => ({ level: one.frontName === 'Lightning Greaves' || one.frontName === 'Basilica Stalker' ? 'full' : 'none' });
    const reply = lead(room, 'liliana', { kind: 'pack' }, { supportOf });
    expect(pickedNames(room, reply)).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
  });

  it('chooses the same cards with no index at all as with one that says nothing', () => {
    expect(pickedNames(room, lead(room, 'liliana', { kind: 'pack' }, { supportOf: undefined })))
      .toEqual(pickedNames(room, lead(room, 'liliana', { kind: 'pack' }, { supportOf: () => ({ level: 'unknown' }) })));
  });
});

describe('practiceStep — one card nobody plays', () => {
  const fiend = card('Fiend of the Shadows');
  const champion = card('Champion of Rhonas');
  const spread = [VICTIMIZE, ANIMATE_DEAD, DREAD_RETURN, BLOOD_ARTIST, fiend, champion];

  it('holds up a marked deep cut in place of its third pick, when the deep cut is no worse than a shrug', () => {
    const room = roomOf({ commander: MEREN, spread, fresh: [fiend, champion], source: 'pack' });
    const lil = tasteOf(PERSONAS.liliana);
    expect(scoreCard(fiend, lil, room)).toBeGreaterThanOrEqual(0);
    expect(scoreCard(fiend, lil, room)).toBeLessThan(FEELING_AT.want);
    expect(scoreCard(champion, lil, room)).toBeLessThan(0);
    const reply = lead(room, 'liliana', { kind: 'pack' });
    expect(pickedNames(room, reply)).toEqual(['Victimize', 'Animate Dead', 'Fiend of the Shadows']);
    expect(picked(room, reply).length).toBe(PRACTICE_LIMITS.packPicks);
  });

  it('holds it up beside its other picks when it has fewer than three', () => {
    const room = roomOf({ commander: MEREN, spread: [VICTIMIZE, ANIMATE_DEAD, fiend], fresh: [fiend], source: 'pack' });
    expect(pickedNames(room, lead(room, 'liliana', { kind: 'pack' }))).toEqual(['Victimize', 'Animate Dead', 'Fiend of the Shadows']);
  });

  it('holds up no deep cut it would cross, and adds none when one of its picks already is one', () => {
    const sour = roomOf({ commander: MEREN, spread, fresh: [champion], source: 'pack' });
    expect(pickedNames(sour, lead(sour, 'liliana', { kind: 'pack' }))).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
    const already = roomOf({ commander: MEREN, spread, fresh: [ANIMATE_DEAD, fiend], source: 'pack' });
    expect(pickedNames(already, lead(already, 'liliana', { kind: 'pack' }))).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
    const unmarked = roomOf({ commander: MEREN, spread, source: 'pack' });
    expect(pickedNames(unmarked, lead(unmarked, 'liliana', { kind: 'pack' }))).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
  });

  it('has a guest who hunts for such cards talk about that one, and a guest who does not talk about their first pick', () => {
    const room = roomOf({ commander: MEREN, spread, fresh: [fiend], source: 'pack' });
    // Saheeli leans all the way toward the cards nobody plays; Liliana a little the other way.
    const saheeli = lead(room, 'saheeli', { kind: 'pack' });
    const odd = picked(room, saheeli).find(one => one.id === fiend.id);
    expect(odd).toBeDefined();
    expect(sayable('saheeli', 'fresh', { card: fiend.name })).toContain(saheeli.say);
    const liliana = lead(room, 'liliana', { kind: 'pack' });
    expect(sayable('liliana', 'pack', { card: 'Victimize' })).toContain(liliana.say);
  });
});

describe('practiceStep — a commander first', () => {
  const legends = [MEREN, KONRAD, card('Wilson, Refined Grizzly'), card('Kozilek, the Great Distortion'), card('Hapatra, Vizier of Poisons')];

  it('puts forward the legend its guest most wants while the deck has no commander', () => {
    const room = roomOf({ spread: legends, source: 'pack' });
    const reply = lead(room, 'liliana', { kind: 'pack' });
    // Syr Konrad counts every creature that dies or leaves a graveyard.
    expect(legends.map(one => scoreFor(one, 'liliana', room)).indexOf(Math.max(...legends.map(one => scoreFor(one, 'liliana', room))))).toBe(1);
    expect(crowned(room, reply)).toBe(KONRAD);
    expect(toolsOf(reply, 'crown')[0].args.card).toBe('c2');
    expect(sayable('liliana', 'crown', { card: KONRAD.name })).toContain(reply.say);
    expect(reply.actions[0].tool).toBe('crown');
  });

  it('puts nobody forward once a commander is crowned', () => {
    const room = roomOf({ commander: MEREN, spread: legends, source: 'pack' });
    for (const id of SEVEN) expect(toolsOf(lead(room, id, { kind: 'pack' }), 'crown'), id).toEqual([]);
  });

  it('only ever puts forward a card that can lead a deck, and that the room would let a guest crown', () => {
    const mixed = roomOf({ spread: [ANIMATE_DEAD, VICTIMIZE, card('Agent of the Iron Throne'), MEREN, card('Dockside Extortionist')], source: 'pack' });
    for (const id of SEVEN) {
      const nominee = crowned(mixed, lead(mixed, id, { kind: 'pack' }));
      if (nominee) expect(nominee, id).toBe(MEREN);
    }
    expect(crowned(mixed, lead(mixed, 'liliana', { kind: 'pack' }))).toBe(MEREN);
    // A legend its guest would cross is not put forward for want of a better one.
    const wilson = card('Wilson, Refined Grizzly');
    const crossed = roomOf({ guests: ['jace'], spread: [wilson], source: 'pack' });
    expect(scoreFor(wilson, 'jace', crossed)).toBeLessThan(FEELING_AT.meh);
    expect(lead(crossed, 'jace', { kind: 'pack' }).actions).toEqual([{ tool: 'react', args: { card: 'c1', feeling: 'nope' } }]);
    // No legend on the table: nothing to put forward, and the pack is picked as any other.
    const none = roomOf({ spread: [ANIMATE_DEAD, VICTIMIZE, DREAD_RETURN], source: 'pack' });
    const reply = lead(none, 'liliana', { kind: 'pack' });
    expect(toolsOf(reply, 'crown')).toEqual([]);
    expect(pickedNames(none, reply)).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
    // A mono-green brief: the black legends are not a guest's to nominate.
    const green = roomOf({ spread: legends, source: 'pack', rules: [rule('colors', { identity: ['G'] })] });
    for (const id of SEVEN) {
      const nominee = crowned(green, lead(green, id, { kind: 'pack' }));
      if (nominee) expect(nominee.colorIdentity.every(colour => colour === 'G'), `${id}: ${nominee.name}`).toBe(true);
    }
  });

  it('offers beside a nomination only what would still be legal under it', () => {
    const room = roomOf({ spread: [KONRAD, ...PACK], source: 'pack' });
    const reply = lead(room, 'liliana', { kind: 'pack' });
    expect(crowned(room, reply)).toBe(KONRAD);
    expect(picked(room, reply)).not.toContain(KONRAD);
    expect(picked(room, reply).length).toBeGreaterThan(0);
    for (const one of picked(room, reply)) expect(one.colorIdentity.every(colour => KONRAD.colorIdentity.includes(colour)), one.name).toBe(true);
    // Nissa nominates no black legend she does not want, and nothing she picks is off her nominee's colours either.
    const nissa = lead(room, 'nissa', { kind: 'pack' });
    const nominee = crowned(room, nissa);
    if (nominee) for (const one of picked(room, nissa)) expect(one.colorIdentity.every(colour => nominee.colorIdentity.includes(colour)), one.name).toBe(true);
  });

  it('counts the nomination among its four actions', () => {
    // Teferi's three picks are filed under three rows; beside a crown and two looks there is room for one offer.
    const room = roomOf({ spread: [KONRAD, ...PACK], source: 'pack' });
    const reply = lead(room, 'teferi', { kind: 'pack' });
    expect(picked(room, reply).map(roleOf)).toEqual(['removal', 'ramp', 'draw']);
    expect(reply.actions.map(action => action.tool)).toEqual(['crown', 'pick', 'react', 'react']);
    expect(toolsOf(reply, 'pick')[0].args).toEqual({ cards: ['c8', 'c6', 'c14'], why: 'The best of this pack.' });
  });

  it('puts a nomination forward alone when nothing else on the table would go with it', () => {
    const lone = roomOf({ spread: [KONRAD] });
    const reply = lead(lone, 'liliana', { kind: 'message', text: 'hello' });
    // No search beside a nomination: the nomination is the answer.
    expect(reply.actions).toEqual([
      { tool: 'crown', args: { card: 'c1', why: 'Sacrifice and the graveyard: what I like in a deck.' } },
      { tool: 'react', args: { card: 'c1', feeling: 'love' } }
    ]);
  });

  it('gives a nomination a reason of its own', () => {
    const themed = roomOf({ spread: legends, source: 'pack', rules: [rule('theme', { key: 'graveyard', goal: 20 })] });
    expect(matchesTheme(KONRAD, 'graveyard')).toBe(true);
    expect(toolsOf(lead(themed, 'liliana', { kind: 'pack' }), 'crown')[0].args.why).toBe('On theme: Graveyard.');
    const plain = roomOf({ spread: legends, source: 'pack' });
    expect(toolsOf(lead(plain, 'liliana', { kind: 'pack' }), 'crown')[0].args.why).toMatch(/: what I like in a deck\.$/);
    const whys = SEVEN.flatMap(id => toolsOf(lead(plain, id, { kind: 'pack' }), 'crown').map(action => action.args.why));
    for (const why of whys) expect(why).toMatch(/^(?:On theme: .+\.|.+: what I like in a deck\.|The legend I would follow\.)$/);
  });
});

describe('practiceStep — never a card its own gate would refuse', () => {
  const EVERY = frozen(fixtureCards());
  const BY_NAME = new Map(EVERY.map(one => [one.frontName, one]));
  const briefs = {
    'no rules': [],
    'a dollar a card': [rule('perCard', { max: 1 })],
    'a tight budget': [rule('budget', { total: 12 })],
    'commons only': [rule('rarity', { max: 'common' })],
    'nothing from the top thousand': [rule('deepCuts', { minRank: 1000 })],
    'mana value three or less': [rule('mvCap', { max: 3 })],
    'odd mana values': [rule('parity', { odd: true })],
    'the letter S': [rule('initial', { letter: 'S' })],
    'no Sol Ring': [rule('banned', { names: ['Sol Ring', 'Victimize', 'Cultivate'] })],
    'mono-black': [rule('colors', { identity: ['B'] })],
    'engine-run only': [rule('engineOnly')],
    'a dollar a card, commons, zombies': [rule('perCard', { max: 1 }), rule('rarity', { max: 'common' }), rule('tribe', { type: 'zombie', goal: 25 })]
  };
  const supportOf = (one) => ({ level: ['full', 'partial', 'none', 'unknown'][one.name.length % 4] });
  const packFor = (seed) => {
    const rng = mulberry32(seedFrom('gate', seed));
    return [...EVERY].sort((a, b) => (a.id < b.id ? -1 : 1)).filter(() => rng() < 15 / EVERY.length).slice(0, 15);
  };

  it('holds up only cards the room would let a guest add, under every kind of rule', () => {
    let offered = 0;
    let lovedButForbidden = 0;
    for (const [label, rules] of Object.entries(briefs)) {
      for (let seed = 0; seed < 4; seed += 1) {
        const dealt = packFor(seed);
        const room = roomOf({ commander: seed % 3 ? MEREN : null, main: seed % 2 ? ofRole('ramp').slice(0, 4) : [], rules, spread: dealt, source: 'pack', seed });
        for (const id of SEVEN) {
          const trigger = seed % 4 === 0 ? { kind: 'ask', role: 'ramp' } : { kind: 'pack' };
          const reply = lead(room, id, trigger, { supportOf });
          const where = `${label}, pack ${seed}, ${id}`;
          expectWellFormed(room, reply, where);
          for (const one of picked(room, reply)) {
            offered += 1;
            const admit = admitCard(one, room, { source: 'guest', supportOf });
            expect(admit.ok ? '' : admit.reason, `${where}: ${one.name}`).toBe('');
          }
          const nominee = crowned(room, reply);
          if (nominee) expect(admitCard(nominee, room, { source: 'guest', as: 'commander', supportOf }).ok, `${where}: crown ${nominee.name}`).toBe(true);
          // A look is an opinion: it may land on a card the brief forbids.
          for (const [name, feeling] of looks(room, reply)) {
            if (['love', 'want'].includes(feeling) && !admitCard(BY_NAME.get(name), room, { source: 'guest', supportOf }).ok) lovedButForbidden += 1;
          }
        }
      }
    }
    // Enough of both for the check to mean something: hundreds of cards held
    // up, and a good many looks at cards the brief would not have let in.
    expect(offered).toBeGreaterThan(700);
    expect(lovedButForbidden).toBeGreaterThan(100);
  });

  it('reacts to a card over the price cap and does not offer it', () => {
    const room = roomOf({ commander: MEREN, spread: PACK, source: 'pack', rules: [rule('perCard', { max: 1 })] });
    expect(priceOf(ANIMATE_DEAD)).toBeGreaterThan(1);
    expect(priceOf(DREAD_RETURN)).toBeLessThanOrEqual(1);
    const reply = lead(room, 'liliana', { kind: 'pack' });
    expect(looks(room, reply)[0]).toEqual(['Victimize', 'love']);
    for (const one of picked(room, reply)) expect(priceOf(one), one.name).toBeLessThanOrEqual(1);
    expect(pickedNames(room, reply)).toContain('Dread Return');
    expect(pickedNames(room, reply)).not.toContain('Victimize');
    expect(pickedNames(room, reply)).not.toContain('Animate Dead');
  });

  it('offers nothing it cannot promise: a card with no price under a budget, any card under an engine-run brief with no index', () => {
    const unpriced = cards('Mind Stone', 'Fellwar Stone', 'Thought Vessel');
    for (const one of unpriced) expect(priceOf(one)).toBeNull();
    const budget = roomOf({ commander: MEREN, spread: unpriced, rules: [rule('budget', { total: 50 })] });
    expect(picked(budget, lead(budget, 'nissa', { kind: 'ask', role: 'ramp' }))).toEqual([]);
    const free = roomOf({ commander: MEREN, spread: unpriced });
    expect(picked(free, lead(free, 'nissa', { kind: 'ask', role: 'ramp' }))).toHaveLength(3);
    const engine = roomOf({ commander: MEREN, spread: PACK, source: 'pack', rules: [rule('engineOnly')] });
    expect(picked(engine, lead(engine, 'liliana', { kind: 'pack' }, { supportOf: undefined }))).toEqual([]);
    expect(picked(engine, lead(engine, 'liliana', { kind: 'pack' }, { supportOf: ALL_FULL }))).toHaveLength(3);
  });

  it('does not hold up what is in the deck, what the player passed, or what is already on offer', () => {
    const room = roomOf({
      commander: MEREN, spread: PACK, source: 'pack', main: [VICTIMIZE], dislikes: [ANIMATE_DEAD.oracleId],
      offers: [offerOf('jace', 'add', DREAD_RETURN), offerOf('jace', 'add', BLOOD_ARTIST, { status: 'passed' })]
    });
    const reply = lead(room, 'liliana', { kind: 'pack' });
    for (const gone of ['Victimize', 'Animate Dead', 'Dread Return']) {
      expect(pickedNames(room, reply)).not.toContain(gone);
      expect(looks(room, reply).map(([name]) => name)).not.toContain(gone);
    }
    expect(pickedNames(room, reply)[0]).toBe('Blood Artist');
  });

  it('never holds up a basic land, or a card outside the commander\'s colours', () => {
    const room = roomOf({ commander: MEREN, spread: [card('Swamp'), card('Forest'), COUNTERSPELL, card('Swan Song'), CULTIVATE] });
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'ask', role: 'land' });
      for (const one of picked(room, reply)) expect(one, id).toBe(CULTIVATE);
      expect(looks(room, reply).map(([name]) => name), id).not.toContain('Swamp');
    }
  });
});

describe('practiceStep — a full row is full', () => {
  const ramp = ofRole('ramp');
  const more = ramp.slice(12, 18);

  it('stops holding up ramp once the deck has its ten, though it still lights up at it', () => {
    const short = roomOf({ commander: MEREN, spread: more, source: 'pack', main: ramp.slice(0, 4) });
    const full = roomOf({ commander: MEREN, spread: more, source: 'pack', main: ramp.slice(0, 10) });
    expect(picked(short, lead(short, 'nissa', { kind: 'pack' }))).toHaveLength(3);
    const reply = lead(full, 'nissa', { kind: 'pack' });
    expect(picked(full, reply)).toEqual([]);
    expect(looks(full, reply)[0][1]).toBe('love');
    expect(toolsOf(reply, 'search')).toEqual([]);
  });

  it('holds it up all the same when the player asks for it', () => {
    const full = roomOf({ commander: MEREN, spread: more, main: ramp.slice(0, 10) });
    expect(picked(full, lead(full, 'nissa', { kind: 'ask', role: 'ramp' }))).toHaveLength(6);
    expect(picked(full, lead(full, 'nissa', { kind: 'message', text: 'more ramp' }))).toHaveLength(6);
    expect(picked(full, lead(full, 'nissa', { kind: 'message', text: 'hello' }))).toEqual([]);
  });

  it('makes an exception of a card on the brief\'s theme: a goal is a floor', () => {
    const elves = more.filter(one => /\bElf\b/.test(one.typeLine));
    expect(elves.length).toBeGreaterThan(0);
    const tribal = roomOf({ commander: MEREN, spread: more, source: 'pack', main: ramp.slice(0, 10), rules: [rule('tribe', { type: 'elf', goal: 25 })] });
    const reply = lead(tribal, 'nissa', { kind: 'pack' });
    const held = picked(tribal, reply);
    expect(held.length).toBeGreaterThan(0);
    for (const one of held) expect(/\bElf\b/.test(one.typeLine), one.name).toBe(true);
    // The reason given is the true one: the row is full, the tribe is not.
    for (const action of toolsOf(reply, 'pick')) expect(action.args).toMatchObject({ role: 'ramp', why: 'On theme: Elf tribal.' });
  });

  it('reads the rows the caller already worked out', () => {
    const short = roomOf({ commander: MEREN, spread: more, source: 'pack', main: ramp.slice(0, 4) });
    const asFull = skeletonFor(short).map(row => (row.role === 'ramp' ? { ...row, have: row.want } : row));
    expect(picked(short, lead(short, 'nissa', { kind: 'pack' }))).toHaveLength(3);
    expect(picked(short, lead(short, 'nissa', { kind: 'pack' }, { skeleton: asFull }))).toEqual([]);
  });

  it('holds up no spell once the only seats left are for lands, and goes on holding up lands', () => {
    const spells = POOL.filter(one => !isLand(one) && one.id !== MEREN.id);
    const landsOwed = (room) => {
      const lands = skeletonFor(room).find(row => row.role === 'land');
      return lands.want - lands.have;
    };
    const filled = Array.from({ length: 12 }, (_unused, i) => spells.slice(0, 58 + i)).find(main => 100 - 1 - main.length - landsOwed(roomOf({ commander: MEREN, main })) === 0);
    expect(filled).toBeDefined();
    const others = [ANIMATE_DEAD, VICTIMIZE, DREAD_RETURN].filter(one => !filled.includes(one));
    const room = roomOf({ commander: MEREN, main: filled, spread: [...others, card('Command Tower'), card('Bojuka Bog')], source: 'pack' });
    const reply = lead(room, 'liliana', { kind: 'pack' });
    for (const one of picked(room, reply)) expect(isLand(one), one.name).toBe(true);
    expect(picked(room, reply).length).toBeGreaterThan(0);
  });
});

describe('practiceStep — asked for something', () => {
  const ramp = ofRole('ramp').slice(0, 12);
  const room = roomOf({ commander: MEREN, spread: ramp, ask: { role: 'ramp' } });

  it('brings six cards at most, the ones its guest wants before the ones it would only settle for', () => {
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'ask', role: 'ramp' });
      const held = picked(room, reply);
      expect(held.length, id).toBeLessThanOrEqual(PRACTICE_LIMITS.picks);
      expect(held.length, id).toBeGreaterThan(0);
      const scores = held.map(one => scoreFor(one, id, room));
      for (const score of scores) expect(score, id).toBeGreaterThanOrEqual(FEELING_AT.meh);
      const wanted = scores.map(score => score >= FEELING_AT.want);
      // Every card it wants comes before every card it does not.
      expect(wanted.lastIndexOf(true), id).toBeLessThan(wanted.includes(false) ? wanted.indexOf(false) : wanted.length);
    }
    expect(picked(room, lead(room, 'nissa', { kind: 'ask', role: 'ramp' }))).toHaveLength(6);
  });

  it('has only one look to give when every card on the table is in its hand', () => {
    const four = roomOf({ commander: MEREN, spread: ramp.slice(0, 4), ask: { role: 'ramp' } });
    const reply = lead(four, 'nissa', { kind: 'ask', role: 'ramp' });
    expect(picked(four, reply)).toHaveLength(4);
    expect(reply.actions.map(action => action.tool)).toEqual(['pick', 'react']);
    expect(looks(four, reply)[0][1]).toBe('love');
  });

  it('answers the request in a line of its own, files the cards under the row asked for and says why', () => {
    for (const id of SEVEN) {
      const reply = lead(room, id, { kind: 'ask', role: 'ramp' });
      expect(sayable(id, 'ask', { role: 'ramp' }), id).toContain(reply.say);
      for (const action of toolsOf(reply, 'pick').filter(pick => pick.args.role === 'ramp')) expect(action.args.why, id).toBe('You asked for ramp.');
    }
    expect(toolsOf(lead(room, 'nissa', { kind: 'ask', role: 'ramp' }), 'pick')).toHaveLength(1);
    expect(toolsOf(lead(room, 'nissa', { kind: 'ask', role: 'ramp' }), 'pick')[0].args).toMatchObject({ role: 'ramp', why: 'You asked for ramp.' });
  });

  it('says it found nothing when the table came back bare, and does not ask for the same thing again', () => {
    const bare = roomOf({ commander: MEREN, spread: [], ask: { role: 'wipe' } });
    const reply = lead(bare, 'teferi', { kind: 'ask', role: 'wipe' });
    expect(sayable('teferi', 'nothing', { role: 'wipe' })).toContain(reply.say);
    expect(reply).toMatchObject({ actions: [], mood: 'wary', remember: null });
  });

  it('asks the table to look when nothing was dealt at all', () => {
    const undealt = roomOf({ commander: MEREN });
    const reply = lead(undealt, 'teferi', { kind: 'ask', role: 'wipe' });
    expect(reply.actions).toEqual([{ tool: 'search', args: { role: 'wipe' } }]);
    expect(sayable('teferi', 'nothing', { role: 'wipe' })).toContain(reply.say);
    // And when what is on the table was dealt for something else and none of it will do.
    const other = roomOf({ commander: MEREN, spread: cards('Counterspell', 'Swan Song'), ask: { role: 'removal' } });
    expect(toolsOf(lead(other, 'teferi', { kind: 'ask', role: 'wipe' }), 'search')).toEqual([{ tool: 'search', args: { role: 'wipe' } }]);
  });

  it('reads the cards a search brought back even before the room has learnt them', () => {
    const undealt = roomOf({ commander: MEREN });
    const spread = { id: 'spread-2', beat: 3, ask: { role: 'ramp' }, source: 'scryfall', cards: ramp.map((one, i) => ({ ref: `c${i + 1}`, cardId: one.id, fresh: false })) };
    expect(lead(undealt, 'nissa', { kind: 'ask', role: 'ramp' }, { spread }).actions).toEqual([{ tool: 'search', args: { role: 'ramp' } }].slice(0, 0));
    const reply = lead(undealt, 'nissa', { kind: 'ask', role: 'ramp' }, { spread, cards: ramp });
    expect(toolsOf(reply, 'pick')[0].args.cards).toHaveLength(6);
    expect(toolsOf(reply, 'search')).toEqual([]);
  });
});

describe('practiceStep — a typed message', () => {
  const room = roomOf({ commander: MEREN, spread: PACK });

  it('hears a request for cards, answers it like any other request and notes it down', () => {
    const reply = lead(room, 'nissa', { kind: 'message', text: 'find me some ramp' });
    expect(reply.remember).toBe('find me some ramp');
    expect(sayable('nissa', 'ask', { role: 'ramp' })).toContain(reply.say);
    expect(picked(room, reply).length).toBeGreaterThan(PRACTICE_LIMITS.packPicks);
    expect(toolsOf(reply, 'rule')).toEqual([]);
  });

  it('notes down what was wanted, not who it was said to', () => {
    expect(lead(room, 'nissa', { kind: 'message', text: '@Nissa find me some ramp', to: 'nissa' }).remember).toBe('find me some ramp');
    expect(lead(room, 'jace', { kind: 'message', text: '@Jace, @Nissa: more removal please' }).remember).toBe('more removal please');
    // An address is only an address at the front: a card that costs "@" nothing is left alone.
    expect(lead(room, 'nissa', { kind: 'message', text: 'find me ramp @ two mana' }).remember).toBe('find me ramp @ two mana');
  });

  it('proposes the rule the player stated, in a line that quotes it', () => {
    const reply = lead(room, 'jace', { kind: 'message', text: 'goblins' });
    expect(toolsOf(reply, 'rule')).toEqual([{ tool: 'rule', args: { kind: 'tribe', params: { type: 'goblin', goal: 25 }, why: 'You asked for it.' } }]);
    expect(sayable('jace', 'rule', { rule: 'Goblin tribal — 25 or more' })).toContain(reply.say);
    expect(reply.say).toContain('“Goblin tribal — 25 or more”');
    expect(reply.remember).toBe('goblins');
    expect(reply.actions[0].tool).toBe('rule');
  });

  it('proposes every rule a sentence states, before anything else', () => {
    const reply = lead(room, 'liliana', { kind: 'message', text: 'mono black zombies under $50, only commons' });
    expect(reply.actions.map(action => action.tool)).toEqual(['rule', 'rule', 'rule', 'rule']);
    expect(reply.actions.map(action => action.args.kind)).toEqual(['budget', 'colors', 'rarity', 'tribe']);
    expect(reply.actions.map(action => action.args.params)).toEqual([{ total: 50 }, { identity: ['B'] }, { max: 'common' }, { type: 'zombie', goal: 25 }]);
    // A sentence can state more rules than a reply can carry: the first four are proposed.
    const five = lead(room, 'liliana', { kind: 'message', text: 'mono black zombies under $50, only commons, no Sol Ring' });
    expect(five.actions.map(action => action.args.kind)).toEqual(['budget', 'colors', 'banned', 'rarity']);
    // A rule with no cards asked for beside it is still something the player said.
    const budget = lead(room, 'liliana', { kind: 'message', text: 'under $50' });
    expect(budget.actions[0]).toEqual({ tool: 'rule', args: { kind: 'budget', params: { total: 50 }, why: 'You asked for it.' } });
    expect(budget.remember).toBe('under $50');
    // Three rules leave one seat, and it goes to the cards.
    const three = lead(room, 'liliana', { kind: 'message', text: 'no Sol Ring, only commons, under $50' });
    expect(three.actions.map(action => action.tool)).toEqual(['rule', 'rule', 'rule', 'pick']);
  });

  it('does not propose a rule the brief already holds, or one already waiting on the table', () => {
    const held = roomOf({ commander: MEREN, spread: PACK, rules: [rule('tribe', { type: 'goblin', goal: 25 })] });
    expect(toolsOf(lead(held, 'jace', { kind: 'message', text: 'goblins' }), 'rule')).toEqual([]);
    const waiting = roomOf({ commander: MEREN, spread: PACK, offers: [offerOf('nissa', 'rule', null, { rule: rule('tribe', { type: 'goblin', goal: 25 }, 'nissa') })] });
    expect(toolsOf(lead(waiting, 'jace', { kind: 'message', text: 'goblins' }), 'rule')).toEqual([]);
    // An offer of it the player once passed is no reason not to hear them say it again.
    const passed = roomOf({ commander: MEREN, spread: PACK, offers: [offerOf('nissa', 'rule', null, { rule: rule('tribe', { type: 'goblin', goal: 25 }, 'nissa'), status: 'passed' })] });
    expect(toolsOf(lead(passed, 'jace', { kind: 'message', text: 'goblins' }), 'rule')).toHaveLength(1);
    // A different number is a different rule.
    const other = roomOf({ commander: MEREN, spread: PACK, rules: [rule('perCard', { max: 5 })] });
    expect(toolsOf(lead(other, 'jace', { kind: 'message', text: 'under a dollar each' }), 'rule')).toEqual([
      { tool: 'rule', args: { kind: 'perCard', params: { max: 1 }, why: 'You asked for it.' } }
    ]);
  });

  it('makes nothing of small talk: a pick from the table, and nothing noted down', () => {
    for (const text of ['hello there', 'thanks', 'what do you think?', '']) {
      const reply = lead(room, 'liliana', { kind: 'message', text });
      expect(reply.remember, text).toBeNull();
      expect(toolsOf(reply, 'rule'), text).toEqual([]);
      expect(pickedNames(room, reply), text).toEqual(['Victimize', 'Animate Dead', 'Dread Return']);
      expect(sayable('liliana', 'pick', { card: 'Victimize', price: priceOf(VICTIMIZE) }), text).toContain(reply.say);
    }
  });

  it('calls a theme that was asked for by its name, and has no word for a tribe', () => {
    const over = (text) => Array.from({ length: 30 }, (_unused, beat) => lead(roomOf({ commander: MEREN, spread: PACK, beat }), 'jace', { kind: 'message', text }).say);
    const lifegain = over('more lifegain');
    for (const line of lifegain) expect(sayable('jace', 'ask', { role: 'lifegain' })).toContain(line);
    expect(lifegain.some(line => /lifegain/i.test(line))).toBe(true);
    const goblins = over('more goblins');
    for (const line of goblins) expect(sayable('jace', 'ask', {})).toContain(line);
    expect(goblins.some(line => /goblin/i.test(line))).toBe(false);
  });

  it('quotes the price of the card it holds up, where its line has room for one', () => {
    const lines = Array.from({ length: 40 }, (_unused, beat) => lead(roomOf({ commander: MEREN, spread: PACK, beat }), 'liliana', { kind: 'message', text: 'hello' }).say);
    expect(priceOf(VICTIMIZE)).toBe(1.27);
    expect(lines.some(line => line.includes('$1.27'))).toBe(true);
    for (const line of lines) expect(line).toContain('Victimize');
  });

  it('notes down at most fifteen words of what the player said', () => {
    const text = 'please find me some more ramp because the deck is far too slow and I keep losing to faster decks every single week';
    const reply = lead(room, 'nissa', { kind: 'message', text });
    expect(reply.remember).toBe(text.split(' ').slice(0, 15).join(' '));
  });

  it('puts the cards nobody plays first for "weirder", and the cheapest first for "cheaper"', () => {
    const fiend = card('Fiend of the Shadows');
    const odd = roomOf({ commander: MEREN, spread: [...PACK, fiend], fresh: [fiend, DREAD_RETURN] });
    const weird = lead(odd, 'liliana', { kind: 'message', text: 'weirder' });
    expect(pickedNames(odd, weird)[0]).toBe('Dread Return');
    expect(weird.remember).toBe('weirder');
    expect(sayable('liliana', 'fresh', { card: 'Dread Return' })).toContain(weird.say);
    const cheap = lead(room, 'liliana', { kind: 'message', text: 'cheaper' });
    const prices = picked(room, cheap).map(priceOf);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    // The three cheapest of the cards she wants — not the three she wants most.
    const wanted = PACK.filter(one => admitCard(one, room, { source: 'guest' }).ok && scoreFor(one, 'liliana', room) >= FEELING_AT.want);
    expect(picked(room, cheap)).toEqual([...wanted].sort((a, b) => priceOf(a) - priceOf(b)).slice(0, 3));
    expect(pickedNames(room, cheap)).toEqual(['Putrefy', 'Go for the Throat', 'Dread Return']);
    expect(cheap.remember).toBe('cheaper');
  });

  it('searches only when the table is bare, and then for what the message was about', () => {
    const bare = roomOf({ commander: MEREN });
    expect(lead(bare, 'jace', { kind: 'message', text: 'find me some card draw' }).actions).toEqual([{ tool: 'search', args: { role: 'draw' } }]);
    expect(lead(bare, 'jace', { kind: 'message', text: 'weirder ramp under $2' }).actions).toEqual([{ tool: 'search', args: { role: 'ramp', maxUsd: 2, deep: true } }]);
    expect(lead(bare, 'jace', { kind: 'message', text: 'more lifegain' }).actions).toEqual([{ tool: 'search', args: { theme: 'lifegain' } }]);
    // Small talk at a bare table: whatever the deck is furthest short of.
    expect(lead(bare, 'jace', { kind: 'message', text: 'hello' }).actions).toEqual([{ tool: 'search', args: { role: 'ramp' } }]);
    // And legends, while there is nobody to lead it.
    expect(lead(roomOf(), 'jace', { kind: 'message', text: 'hello' }).actions).toEqual([{ tool: 'search', args: { commander: true } }]);
    for (const text of ['find me some card draw', 'hello', 'weirder', 'goblins']) {
      expect(toolsOf(lead(room, 'jace', { kind: 'message', text }), 'search'), text).toEqual([]);
    }
  });

  it('asks the table to look again when the cards on it are ones its guest would cross', () => {
    // Elspeth does not spend her own soldiers; the room would take all three.
    const spurned = roomOf({ guests: ['elspeth'], commander: MEREN, spread: cards('Victimize', 'Dread Return', 'Carrion Feeder') });
    for (const slot of spurned.spread.cards) expect(scoreFor(spurned.cards[slot.cardId], 'elspeth', spurned)).toBeLessThan(FEELING_AT.meh);
    // To the director three cards a guest could offer are a table worth keeping.
    expect(planBeat(spurned, { kind: 'message', text: 'hello' }, { personas: PERSONAS, supportOf: ALL_FULL }).wantsSpread).toBeNull();
    const reply = lead(spurned, 'elspeth', { kind: 'message', text: 'hello' });
    expect(toolsOf(reply, 'pick')).toEqual([]);
    expect(toolsOf(reply, 'search')).toEqual([{ tool: 'search', args: { role: 'ramp' } }]);
    expect(sayable('elspeth', 'nothing', {})).toContain(reply.say);
  });

  it('proposes the rule and searches for the cards when a bare table hears both', () => {
    const reply = lead(roomOf({ commander: MEREN }), 'jace', { kind: 'message', text: 'goblins' });
    expect(reply.actions).toEqual([
      { tool: 'rule', args: { kind: 'tribe', params: { type: 'goblin', goal: 25 }, why: 'You asked for it.' } },
      { tool: 'search', args: { tribe: 'goblin' } }
    ]);
  });
});

describe('practiceStep — the finish', () => {
  const graveyard = [rule('theme', { key: 'graveyard', goal: 20 })];
  const deck = roomOf({ commander: MEREN, title: 'Two-Dollar Graveyard', rules: graveyard, main: [VICTIMIZE, ANIMATE_DEAD, DREAD_RETURN, CULTIVATE] });

  it('gives a verdict that names the deck and counts it, and nothing else but a name', () => {
    expect(deckNameOf(deck)).toBe('Two-Dollar Graveyard');
    expect(deckCount(deck)).toBe(5);
    for (const id of SEVEN) {
      const reply = lead(deck, id, { kind: 'finish' }, { profile: { name: 'Robin' } });
      expect(sayable(id, 'finish', { name: 'Two-Dollar Graveyard', count: 5, player: 'Robin' }), id).toContain(reply.say);
      expect(reply.actions.map(action => action.tool), id).toEqual(['name']);
      expect(reply.mood, id).toBe(guestReaction(deck, { kind: 'finish' }, PERSONAS[id]).mood);
      expect(reply.remember, id).toBeNull();
    }
  });

  it('says the deck\'s name and its size in the verdict, some nights', () => {
    const verdicts = Array.from({ length: 40 }, (_unused, seed) => lead({ ...deck, seed }, 'jace', { kind: 'finish' }).say);
    expect(verdicts.some(line => line.includes('Two-Dollar Graveyard'))).toBe(true);
    expect(verdicts.some(line => line.includes('5 cards'))).toBe(true);
  });

  it('has every guest put a different name forward, made of the commander and the theme and nothing else', () => {
    const names = SEVEN.map(id => toolsOf(lead(deck, id, { kind: 'finish' }), 'name')[0].args.name);
    expect(new Set(names).size).toBe(SEVEN.length);
    for (const name of names) {
      expect(name).toMatch(/Meren|Graveyard/);
      expect(name.length).toBeLessThanOrEqual(PRACTICE_LIMITS.nameChars);
      expect(name).not.toMatch(/[{}]/);
      expect(name).not.toBe(deckNameOf(deck));
    }
  });

  it('calls the commander what a table would, and the theme by its noun', () => {
    const named = (room) => new Set(Array.from({ length: 40 }, (_unused, seed) => SEVEN.map(id => toolsOf(lead({ ...room, seed }, id, { kind: 'finish' }), 'name')[0]?.args.name)).flat());
    // "Syr Konrad, the Grim" is Syr Konrad.
    const konrad = [...named(roomOf({ commander: KONRAD }))];
    expect(konrad.length).toBeGreaterThan(7);
    for (const name of konrad) {
      expect(name).toContain('Syr Konrad');
      expect(name).not.toContain('the Grim');
    }
    // Nothing but the comma is cut at: a name with no epithet stays whole.
    for (const name of named(roomOf({ commander: MEREN }))) expect(name).toContain('Meren of Clan Nel Toth');
    for (const name of named(roomOf({ commander: card('The Gitrog Monster') }))) expect(name).toContain('The Gitrog Monster');
    // A tribe by its singular, a theme by the first noun of its label.
    const themes = (rules) => [...named(roomOf({ rules }))];
    for (const name of themes([rule('tribe', { type: 'zombie', goal: 25 })])) expect(name).toContain('Zombie');
    for (const name of themes([rule('theme', { key: 'counters', goal: 20 })])) {
      expect(name).toContain('Counters');
      expect(name).not.toMatch(/[\d+/]/);
    }
    for (const name of themes([rule('theme', { key: 'wheels', goal: 20 })])) {
      expect(name).toContain('Wheels');
      expect(name).not.toMatch(/discard/i);
    }
    for (const name of themes([rule('theme', { key: 'grouphug', goal: 20 })])) expect(name).toContain('Group Hug');
    for (const name of themes([rule('theme', { key: 'legends', goal: 20 })])) {
      expect(name).toContain('Legends');
      expect(name).not.toMatch(/matter/i);
    }
  });

  it('puts forward no name longer than forty letters', () => {
    const kodama = card('Kodama of the West Tree');
    const names = new Set(Array.from({ length: 40 }, (_unused, seed) => toolsOf(lead(roomOf({ commander: kodama, seed }), 'teferi', { kind: 'finish' }), 'name')[0].args.name));
    // "All in Good Time, Kodama of the West Tree" would be forty-one.
    expect([...names]).toEqual(['Kodama of the West Tree, Eventually']);
  });

  it('gives a persona the player wrote a plain name, and puts none forward with nothing to make one from', () => {
    const plain = ['Meren of Clan Nel Toth\'s Graveyard', 'Team Meren of Clan Nel Toth', 'The Graveyard Deck', 'Meren of Clan Nel Toth and Friends', 'Graveyard Night'];
    expect(plain).toContain(toolsOf(lead(deck, CUSTOM.id, { kind: 'finish' }), 'name')[0].args.name);
    // The plain names go with the plain voice: a record marked as the player's own gets them whatever its id.
    const own = frozen({ ...PERSONAS.jace, custom: true });
    for (let seed = 0; seed < 12; seed += 1) {
      expect(plain).toContain(toolsOf(practiceStep({ ...deck, seed }, 'jace', { kind: 'finish' }, { persona: own }), 'name')[0].args.name);
    }
    expect(toolsOf(lead(roomOf(), 'jace', { kind: 'finish' }), 'name')).toEqual([]);
    expect(lead(roomOf(), 'jace', { kind: 'finish' }).say).not.toBe('');
  });

  it('never puts forward the name the deck already has, or one already on the table', () => {
    let room = deck;
    const taken = [];
    for (let round = 0; round < 6; round += 1) {
      const action = toolsOf(lead(room, 'liliana', { kind: 'finish' }), 'name')[0];
      if (!action) break;
      expect(taken).not.toContain(action.args.name);
      taken.push(action.args.name);
      room = roomOf({
        commander: MEREN, title: 'Two-Dollar Graveyard', rules: graveyard, name: taken[0],
        offers: taken.slice(1).map(name => offerOf('liliana', 'name', null, { name: name.toUpperCase() }))
      });
    }
    // Four ways of naming a deck, and then she has none left.
    expect(taken).toHaveLength(4);
  });
});

describe('practiceStep — the aside', () => {
  const room = roomOf({ guests: ['liliana', 'jace', 'saheeli'], commander: MEREN, spread: PACK, source: 'pack' });
  const aside = (id, leadOffers, ctx = {}) => practiceStep(room, id, { kind: 'pack' }, { role: 'aside', spread: room.spread, persona: PERSONAS[id], leadOffers, ...ctx });
  const held = [card('Sol Ring'), VICTIMIZE, ANIMATE_DEAD];
  const offers = held.map(one => offerOf('liliana', 'add', one));

  it('mutters one line at the lead about the card of theirs it likes least, and crosses it', () => {
    for (const id of ['jace', 'saheeli']) {
      const reply = aside(id, offers);
      const scores = held.map(one => scoreFor(one, id, room));
      const least = held[scores.indexOf(Math.min(...scores))];
      expect(least, id).toBe(VICTIMIZE);
      expect(sayable(id, 'aside', { card: least.name }), id).toContain(reply.say);
      expect(reply.actions, id).toEqual([{ tool: 'react', args: { card: `c${PACK.indexOf(least) + 1}`, feeling: 'nope' } }]);
      expect(reply.to, id).toBe('liliana');
      expect(reply.remember, id).toBeNull();
      expect(wordsIn(reply.say), id).toBeLessThanOrEqual(25);
      expectWellFormed(room, reply, id);
    }
    // Both would rather not have the reanimation spells than the Sol Ring.
    expect(aside('jace', offers).say).toMatch(/Victimize|Animate Dead/);
  });

  it('looks sour at a card it would cross and only wary at one it merely would not pick', () => {
    const blue = roomOf({ guests: ['jace', 'chandra'], commander: MEREN, spread: [COUNTERSPELL, GREAVES] });
    const mutter = (one) => practiceStep(blue, 'chandra', { kind: 'pack' }, { role: 'aside', spread: blue.spread, persona: PERSONAS.chandra, leadOffers: [offerOf('jace', 'add', one)] });
    expect(mutter(COUNTERSPELL).mood).toBe('sour');
    const meh = roomOf({ guests: ['liliana', 'jace'], commander: MEREN, spread: [ANIMATE_DEAD] });
    expect(practiceStep(meh, 'jace', { kind: 'pack' }, { role: 'aside', spread: meh.spread, persona: PERSONAS.jace, leadOffers: [offerOf('liliana', 'add', ANIMATE_DEAD)] }).mood).toBe('wary');
  });

  it('names a card that is not on the table by its exact name', () => {
    const typed = card('Reanimate');
    const reply = aside('jace', [offerOf('liliana', 'add', typed)], { cards: [typed] });
    expect(reply.actions).toEqual([{ tool: 'react', args: { card: 'Reanimate', feeling: 'nope' } }]);
    expect(reply.say).toContain('Reanimate');
  });

  it('only ever says and looks: no pick, no crown, no rule, no search', () => {
    for (const id of ['jace', 'saheeli']) {
      for (const trigger of [{ kind: 'pack' }, { kind: 'message', text: 'goblins under $50' }, { kind: 'ask', role: 'ramp' }, { kind: 'finish' }]) {
        const reply = practiceStep(roomOf({ guests: ['liliana', 'jace', 'saheeli'], spread: PACK }), id, trigger, { role: 'aside', persona: PERSONAS[id], leadOffers: offers });
        expect(reply.actions.map(action => action.tool), `${id} ${trigger.kind}`).toEqual(['react']);
      }
    }
  });

  it('gloats, and laughs, when all the lead has left on the table is a pick the room refused', () => {
    const refused = [offerOf('liliana', 'add', ANIMATE_DEAD, { status: 'refused', refusal: { code: 'perCard', reason: 'Animate Dead is $7.72 — over the $1-a-card rule.' } })];
    const reply = aside('jace', refused);
    expect(sayable('jace', 'gloat', { card: ANIMATE_DEAD.name })).toContain(reply.say);
    expect(reply).toMatchObject({ to: 'liliana', mood: 'amused', actions: [{ tool: 'react', args: { card: 'c1', feeling: 'laugh' } }] });
    // With an open offer beside it, the aside is about the open one.
    const both = aside('jace', [...refused, offerOf('liliana', 'add', VICTIMIZE)]);
    expect(sayable('jace', 'aside', { card: VICTIMIZE.name })).toContain(both.say);
  });

  it('says nothing when there is nothing of the lead\'s to mutter about', () => {
    for (const nothing of [[], undefined, [offerOf('liliana', 'rule', null, { rule: rule('perCard', { max: 1 }) })], [offerOf('liliana', 'cut', VICTIMIZE)], [offerOf('liliana', 'add', card('Reanimate'))]]) {
      expect(aside('jace', nothing)).toMatchObject({ say: '', actions: [], remember: null });
    }
  });

  it('is said by the guest the director chose, about a card that guest would cross', () => {
    const inOrder = [VICTIMIZE, ANIMATE_DEAD, card('Sol Ring')].map(one => offerOf('liliana', 'add', one));
    const chosen = pickAside(room, 'liliana', inOrder, { personas: PERSONAS });
    expect(chosen).toBe('saheeli');
    const reply = aside(chosen, inOrder);
    const about = byRef(room)[reply.actions[0].args.card];
    expect(scoreFor(about, chosen, room)).toBeLessThan(FEELING_AT.want);
  });
});

describe('a Practice night — the scripted table builds a legal deck', () => {
  const supportOf = (one) => ({ level: ['full', 'full', 'partial', 'none'][one.name.length % 4] });

  /** A whole night, played through the real gate. Every offer is taken. */
  const night = (guests, seed, rules = []) => {
    const personas = Object.fromEntries(guests.map(id => [id, PERSONAS[id]]));
    const log = [];
    const refusals = [];
    let nextId = 0;
    let room = {
      v: 1, id: 'night', seed, beat: 0, view: 'packs', guests,
      brief: { title: 'A Practice Night', constraints: rules, exceptions: [], probe: { state: 'idle', commanders: null, cards: null } },
      cards: {}, packs: [], pool: [], spread: null,
      deck: { name: '', commanderId: null, backgroundId: null, entries: [] },
      maybe: [], offers: [], transcript: [], wishes: [], steer: { likes: [], dislikes: [], rankFloor: 0 },
      ai: { calls: 0, cap: 60, scripted: true, fails: {}, demoted: [] }, refusal: null, undo: [], saved: null
    };
    const learn = (dealt) => { room = { ...room, cards: { ...room.cards, ...Object.fromEntries(dealt.map(one => [one.id, one])) } }; };
    const talk = (from, kind, text) => {
      nextId += 1;
      room = { ...room, transcript: [...room.transcript, { id: `line-${nextId}`, beat: room.beat, from, to: null, kind, text, cardIds: [] }] };
      log.push(`${from} (${kind}): ${text}`);
    };
    const deal = (dealt, source, ask = null) => {
      learn(dealt);
      nextId += 1;
      room = { ...room, spread: { id: `spread-${nextId}`, beat: room.beat, ask, source, cards: dealt.map((one, i) => ({ ref: `c${i + 1}`, cardId: one.id, fresh: !Number.isFinite(one.edhrecRank) || one.edhrecRank > 1000 })) } };
    };
    // What the table deals for an ask: the pool's cards for that row, as a search would bring them — already inside the brief.
    const dealFor = (ask) => {
      let found = POOL.filter(one => !isBasicLand(one));
      if (ask.commander) found = found.filter(canLeadDeck);
      else found = found.filter(one => admitCard(one, room, { source: 'guest', supportOf }).ok);
      if (ask.role && ask.role !== 'theme') found = found.filter(one => roleOf(one) === ask.role);
      const solid = found.slice(0, 9);
      const deep = found.filter(one => !solid.includes(one) && (!Number.isFinite(one.edhrecRank) || one.edhrecRank > 1000)).slice(0, 3);
      deal([...solid, ...deep], 'pool', ask);
    };
    const beat = (event, dealt) => {
      room = { ...room, beat: room.beat + 1 };
      const planned = planBeat(room, event, { personas, supportOf });
      expect(planned.reactions.map(reaction => reaction.guestId)).toEqual(guests);
      if (!planned.speaks) return;
      if (dealt) deal(dealt, 'pack');
      else if (planned.wantsSpread) dealFor(planned.wantsSpread);
      const ctx = { role: 'lead', spread: room.spread, supportOf, persona: personas[planned.lead], skeleton: skeletonFor(room) };
      const reply = practiceStep(room, planned.lead, event, ctx);
      expectWellFormed(room, reply, `${planned.lead} on ${event.kind} at beat ${room.beat}`);
      talk(planned.lead, 'say', reply.say);
      const refs = byRef(room);
      const offers = [];
      for (const action of reply.actions) {
        if (action.tool === 'crown') {
          const one = refs[action.args.card];
          const admit = admitCard(one, room, { source: 'guest', as: 'commander', supportOf });
          if (!admit.ok) refusals.push(`${planned.lead} crown ${one.name}: ${admit.reason}`);
          offers.push(offerOf(planned.lead, 'crown', one));
        }
        if (action.tool === 'pick') {
          for (const ref of action.args.cards) {
            const one = refs[ref];
            const admit = admitCard(one, room, { source: 'guest', supportOf });
            if (!admit.ok) refusals.push(`${planned.lead} pick ${one.name}: ${admit.reason}`);
            offers.push(offerOf(planned.lead, 'add', one, { role: action.args.role || roleOf(one), why: action.args.why }));
          }
        }
      }
      const mutterer = pickAside(room, planned.lead, offers, { personas });
      if (mutterer) {
        const mutter = practiceStep(room, mutterer, event, { role: 'aside', spread: room.spread, supportOf, persona: personas[mutterer], leadOffers: offers });
        expect(mutter.say).not.toBe('');
        talk(mutterer, 'aside', mutter.say);
      }
      // The player takes everything, as the reducer would: through the gate, one card at a time.
      for (const offer of offers) {
        const one = room.cards[offer.cardId];
        if (offer.kind === 'crown') {
          room = { ...room, deck: { ...room.deck, commanderId: one.id } };
        } else if (admitCard(one, room, { source: 'guest', supportOf }).ok) {
          room = { ...room, deck: { ...room.deck, entries: [...room.deck.entries, { cardId: one.id, qty: 1, role: offer.role, by: offer.by, why: offer.why, beat: room.beat }] } };
        }
      }
    };

    for (const id of guests) talk(id, 'greeting', practiceStep(room, id, { kind: 'greet' }, { role: 'lead', persona: personas[id] }).say);
    beat({ kind: 'brief' });
    const legends = planLegendsPack({ candidates: POOL.filter(canLeadDeck), rng: mulberry32(seedFrom(seed, 'pack', 0)) });
    beat({ kind: 'pack', cardIds: legends.cards.map(one => one.id) }, legends.cards);
    expect(room.deck.commanderId, 'a guest nominated a commander out of the legends pack').not.toBeNull();
    const commander = room.cards[room.deck.commanderId];
    beat({ kind: 'crown', cardId: commander.id });

    const opened = new Set();
    for (let pack = 1; pack <= 10; pack += 1) {
      const within = POOL.filter(one => one.id !== commander.id && one.colorIdentity.every(colour => commander.colorIdentity.includes(colour)));
      const lists = Object.fromEntries(['ramp', 'draw', 'removal', 'wipe', 'land', 'win'].map(role => [role, within.filter(one => roleOf(one) === role)]));
      lists.theme = within.filter(one => roleOf(one) === 'other');
      lists.signpost = lists.theme;
      const plan = planBrewPack({ lists, taken: opened, rng: mulberry32(seedFrom(seed, 'pack', pack)) });
      plan.cards.forEach(one => opened.add(one.oracleId));
      beat({ kind: 'flip', cardId: plan.cards[0].id });
      beat({ kind: 'pack', cardIds: plan.cards.map(one => one.id) }, plan.cards);
    }
    for (const role of ['ramp', 'draw', 'removal']) beat({ kind: 'ask', role });
    for (const text of ['hello', 'what else?', 'weirder', 'more removal please']) beat({ kind: 'message', text });
    const beforeFill = deckCount(room);

    // The room finishes what the table started, as "Finish for me" and "Fill basics" do.
    const fill = autoFill(room, POOL, { supportOf, score: (one) => scoreCard(one, tasteOf(personas[guests[0]]), room) });
    for (const add of fill.adds) {
      const one = POOL.find(each => each.id === add.cardId);
      learn([one]);
      room = { ...room, deck: { ...room.deck, entries: [...room.deck.entries, { cardId: one.id, qty: 1, role: add.role, by: 'auto', why: add.why, beat: room.beat }] } };
    }
    for (const [colour, qty] of Object.entries(balanceBasics(room))) {
      if (!qty) continue;
      const basic = card(BASIC_FOR[colour]);
      learn([basic]);
      room = { ...room, deck: { ...room.deck, entries: [...room.deck.entries, { cardId: basic.id, qty, role: 'land', by: 'auto', why: '', beat: room.beat }] } };
    }
    for (const id of guests) {
      const verdict = practiceStep(room, id, { kind: 'finish' }, { role: 'lead', persona: personas[id] });
      talk(id, 'say', verdict.say);
      for (const action of verdict.actions) log.push(`${id} names it ${action.args.name}`);
    }
    return { room, log, refusals, beforeFill, commander };
  };

  it('never has a pick refused by its own gate, and ends at a legal hundred', () => {
    for (const [guests, seed, rules] of [
      [['liliana', 'nissa', 'jace'], 7, []],
      [['chandra'], 11, [rule('perCard', { max: 5 })]],
      [['elspeth', 'teferi'], 23, [rule('rarity', { max: 'rare' }), rule('theme', { key: 'graveyard', goal: 20 })]],
      [['saheeli', 'liliana'], 42, [rule('deepCuts', { minRank: 300 })]]
    ]) {
      const { room, refusals, beforeFill, commander } = night(guests, seed, rules);
      const where = `${guests.join(', ')} on seed ${seed}`;
      expect(refusals, where).toEqual([]);
      // The table did real work before the room finished the deck off.
      expect(beforeFill, where).toBeGreaterThanOrEqual(25);
      expect(room.deck.entries.filter(entry => guests.includes(entry.by)).length, where).toBeGreaterThanOrEqual(20);
      expect(canLeadDeck(commander), where).toBe(true);
      expect(deckCount(room), where).toBe(100);
      expect(deckLegality(room), where).toMatchObject({ legal: true, lights: { size: 'ok', singleton: 'ok', identity: 'ok', legality: 'ok' } });
      // Left to themselves the guests never overfill a row: ramp only ever passes ten because the player asked for more.
      const rows = Object.fromEntries(skeletonFor(room).map(row => [row.role, row]));
      expect(rows.land.have, where).toBeGreaterThanOrEqual(rows.land.want);
    }
  });

  it('plays out the same way twice, line for line', () => {
    const first = night(['liliana', 'nissa', 'jace'], 7);
    const again = night(['liliana', 'nissa', 'jace'], 7);
    expect(again.log).toEqual(first.log);
    expect(again.room.deck).toEqual(first.room.deck);
    expect(first.log.length).toBeGreaterThan(25);
    // Another seed is another night.
    expect(night(['liliana', 'nissa', 'jace'], 8).log).not.toEqual(first.log);
  });

  it('lets more than one guest get a word in, with an aside now and then and never two beats running', () => {
    const { room } = night(['liliana', 'nissa', 'jace'], 7);
    const speakers = new Set(room.transcript.filter(line => line.kind === 'say').map(line => line.from));
    expect(speakers.size).toBe(3);
    const asides = room.transcript.filter(line => line.kind === 'aside').map(line => line.beat);
    expect(asides.length).toBeGreaterThan(0);
    const spoken = [...new Set(room.transcript.filter(line => line.kind === 'say').map(line => line.beat))];
    for (let i = 1; i < asides.length; i += 1) {
      expect(spoken.filter(at => at > asides[i - 1] && at < asides[i]).length).toBeGreaterThanOrEqual(2);
    }
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// At a Rule 0 table the scripted partner may hold up a card from outside
// Commander's list — when the player asked for one, or the table was dealt
// them — and its search asks for them in so many words. It never throws the
// switch: told of Rule 0 while it is off, it says whose switch it is.

describe('Rule 0 — the scripted partner', () => {
  const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard).map(frozen);
  const outsider = (name) => RULE0.find(one => one.name === name);
  const LOTUS = outsider('Black Lotus');
  const GRISELBRAND = outsider('Griselbrand');
  const TASHA = outsider('Tasha, Unholy Archmage');
  const CRYPT = card('Mana Crypt');
  const ruleZero = (room) => frozen({ ...room, brief: { ...room.brief, rule0: true } });
  const ORDINARY = cards('Animate Dead', 'Reanimate', 'Sol Ring', 'Cultivate', 'Viscera Seer');
  const BANNED_TALK = { kind: 'message', text: 'show me the banned ones' };

  /** A `searchCatalogue` over the pool and the Rule 0 cards that reads the pool word and the identity, with every query asked. */
  const shelfOf = () => {
    const asked = [];
    const every = [...fixtureCards(), ...RULE0];
    const searchCatalogue = async (query) => {
      asked.push(query);
      const id = query.match(/ id<=([wubrgc]+) /);
      const found = every.filter(one => {
        if (query.startsWith('legal:commander ') && one.legalCommander !== 'legal') return false;
        if (query.startsWith('-legal:commander ') && one.legalCommander === 'legal') return false;
        if (/ -t:basic /.test(query) && isBasicLand(one)) return false;
        return !id || one.colorIdentity.every(colour => id[1].toUpperCase().includes(colour));
      });
      return { ok: true, cards: found, total: found.length, hasMore: false };
    };
    return { searchCatalogue, asked };
  };

  it('says whose switch Rule 0 is when the table does not play it, and offers no rule for it', () => {
    const room = roomOf({ commander: MEREN, spread: ORDINARY });
    for (const text of ['can we play rule 0 tonight?', 'Rule Zero?', 'turn on rule 0']) {
      for (const id of ['liliana', 'jace', CUSTOM.id]) {
        const reply = lead(room, id, { kind: 'message', text });
        expect(reply.say, `${id}: ${text}`).toBe(RULE_ZERO_NOTE);
        expect(toolsOf(reply, 'rule'), text).toEqual([]);
        expectWellFormed(room, reply, `${id}: ${text}`);
      }
    }
    // Asked for Rule 0 AND for something else: the something else is answered
    // in the guest's own words, and where the switch is follows in a few.
    for (const id of ['liliana', 'jace', CUSTOM.id]) {
      const both = lead(room, id, { kind: 'message', text: 'turn on rule 0 and give me ramp' });
      expect(both.say, id).not.toBe(RULE_ZERO_NOTE);
      expect(both.say.endsWith(` ${RULE_ZERO_TAIL}`), `${id}: ${both.say}`).toBe(true);
      expect(both.say.length, id).toBeGreaterThan(RULE_ZERO_TAIL.length + 10);
      expectWellFormed(room, both, `${id}: both`);
      // A rule set in the same breath is spoken of — the note does not stand in its place.
      const ruled = lead(room, id, { kind: 'message', text: 'ban Sol Ring, no rule 0 stuff' });
      expect(toolsOf(ruled, 'rule'), id).toHaveLength(1);
      expect(ruled.say, id).not.toBe(RULE_ZERO_NOTE);
      // ... and a player turning Rule 0 down is not told where to find it.
      expect(ruled.say.includes(RULE_ZERO_TAIL), id).toBe(false);
      expect(lead(room, id, { kind: 'message', text: 'forget rule 0, just give me ramp' }).say.includes(RULE_ZERO_TAIL), id).toBe(false);
    }
    // The line is one plain sentence in the house hand, inside any line's word cap.
    expect(wordsIn(RULE_ZERO_NOTE)).toBeLessThanOrEqual(25);
    expect(RULE_ZERO_NOTE).not.toMatch(/['"]|\.\.\.|\b(color|favorite|honor)\b/i);
    // At a Rule 0 table the same words are an ask, not a question about the switch.
    expect(lead(ruleZero(room), 'liliana', { kind: 'message', text: 'can we play rule 0 tonight?' }).say).not.toBe(RULE_ZERO_NOTE);
    // And nobody who did not mention it hears it.
    expect(lead(room, 'liliana', { kind: 'message', text: 'show me the banned ones' }).say).not.toBe(RULE_ZERO_NOTE);
  });

  it('keeps to the legal list when nobody asked, even at a Rule 0 table', () => {
    const room = ruleZero(roomOf({ commander: MEREN, spread: [LOTUS, GRISELBRAND, CRYPT, ...ORDINARY] }));
    for (const trigger of [{ kind: 'message', text: 'hello' }, { kind: 'message', text: 'more ramp' }, { kind: 'ask', role: 'ramp' }]) {
      for (const id of ['liliana', 'nissa', 'jace']) {
        const names = pickedNames(room, lead(room, id, trigger));
        expect(names.filter(name => ['Black Lotus', 'Griselbrand', 'Mana Crypt'].includes(name)), `${id} ${trigger.text || trigger.role}`).toEqual([]);
      }
    }
    // A table with no commander is not handed Tasha to crown.
    const bare = ruleZero(roomOf({ spread: [TASHA, card('Meren of Clan Nel Toth')] }));
    expect(crowned(bare, lead(bare, 'liliana', { kind: 'message', text: 'hello' }))?.name).not.toBe(TASHA.name);
  });

  it('holds up only the cards outside the list when asked for them, and searches for them when none is on the table', () => {
    const mixed = ruleZero(roomOf({ commander: MEREN, spread: [LOTUS, GRISELBRAND, CRYPT, ...ORDINARY] }));
    const reply = lead(mixed, 'liliana', BANNED_TALK);
    expectWellFormed(mixed, reply, 'banned, on a mixed table');
    expect(pickedNames(mixed, reply).length).toBeGreaterThan(0);
    expect(picked(mixed, reply).every(one => one.legalCommander === 'banned')).toBe(true);

    const plain = ruleZero(roomOf({ commander: MEREN, spread: ORDINARY }));
    const asking = lead(plain, 'liliana', BANNED_TALK);
    expect(toolsOf(asking, 'pick')).toEqual([]);
    expect(toolsOf(asking, 'search')).toEqual([{ tool: 'search', args: { outside: true } }]);
    // Off, the same words are ordinary words, and the search is an ordinary one.
    const off = roomOf({ commander: MEREN, spread: ORDINARY });
    for (const action of toolsOf(lead(off, 'liliana', BANNED_TALK), 'search')) expect(action.args).not.toHaveProperty('outside');
  });

  it('holds them up from a table dealt for them, whatever the message said', () => {
    const room = ruleZero(roomOf({ commander: MEREN, spread: [LOTUS, GRISELBRAND, CRYPT], ask: { outside: true } }));
    const reply = lead(room, 'liliana', { kind: 'message', text: 'go on then' });
    expect(picked(room, reply).length).toBeGreaterThan(0);
    expect(picked(room, reply).every(one => one.legalCommander === 'banned')).toBe(true);
  });

  it('runs a whole scripted turn from "show me the banned ones" to offers of banned cards inside the commander\'s colours, each marked', async () => {
    const room = ruleZero(roomOf({ commander: MEREN, spread: null }));
    const shelf = shelfOf();
    const turn = await runWalkerTurn(room, 'liliana', BANNED_TALK, {
      role: 'lead', spread: null, practice: practiceStep, config: null, supportOf: ALL_FULL,
      searchCatalogue: shelf.searchCatalogue, rng: () => 0, id: () => 'id'
    });
    expect(turn.scripted).toBe(true);
    // One search, and it looked only at what the format keeps out, inside Meren's colours.
    expect(shelf.asked).toHaveLength(1);
    expect(shelf.asked[0].startsWith('-legal:commander id<=bg ')).toBe(true);
    expect(turn.spread.ask).toEqual({ outside: true });
    const dealt = turn.spread.cards.map(entry => turn.cards.find(one => one.id === entry.cardId) || room.cards[entry.cardId]);
    expect(dealt.map(one => one.name).sort()).toEqual(['Black Lotus', 'Griselbrand', 'Mana Crypt']);
    const view = frozen({ ...room, cards: { ...room.cards, ...Object.fromEntries(dealt.map(one => [one.id, one])) } });
    for (const one of dealt) {
      expect(one.colorIdentity.every(colour => ['B', 'G'].includes(colour))).toBe(true);
      expect(cardLine(one, view, { ref: 'c1' })).toContain(` | rule0: ${outsideFormat(one).short} | `);
    }
    // And the partner held them up as open offers — waiting on the player, not refused.
    const adds = turn.offers.filter(offer => offer.kind === 'add');
    expect(adds.length).toBeGreaterThan(0);
    expect(adds.every(offer => offer.status === 'open')).toBe(true);
    expect(adds.every(offer => dealt.some(one => one.id === offer.cardId))).toBe(true);
    expect(turn.refusals).toEqual([]);
  });
});
