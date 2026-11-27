// 0.96.0 — the Brew Night controller (services/hangoutController.js).
//
// The controller is where the order of a night is written down, so what is
// pinned here is ORDER and BOOKKEEPING — the things no module under it can
// see for itself:
//
//   - THE STORE: it reads its own dispatches back through a store that has
//     not applied them yet, and plays the same night on one that has;
//   - A BEAT: every guest looks at once, one guest speaks in turn, a card
//     added or cut never costs a line;
//   - A MODEL'S TURN: one call for a clean reply, two after a search and
//     never three; calls counted, capped and paced; a failure said once, out
//     of character, with the scripted partner's cards still on the table; an
//     offer the deck overtook while the model was thinking is dropped;
//   - THE NEWEST QUESTION WINS: a message abandons the turn in flight, turns
//     never overlap, and nothing is dispatched after the room is left;
//   - THE BRIEF: probed with two searches, dealt again when the pool cannot
//     build it, pitched from the script, the room's only on a handshake;
//   - PACKS: five kinds, never rationed, lists fetched once, the brief and
//     (under a budget) thrift applied to them, Scryfall's absence said once;
//   - THE DECK BY HAND, THE FINISH, THE SAVE, "ANY CARD" AND "BRING A LIST":
//     each through the reducer's own gate, each answering `{ ok }`.
//
// The whole night, start to finish, is in hangout-night.test.js. Everything
// here stands on the same pool and the same world (hangout-table-fixture.js);
// where a test has a model, the model is a function in the test.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { TABLE_LIMITS, createHangoutController, defaultHangoutDeps } from '../hangoutController';
import { catalogueCard, isBasicLand, priceOf } from '../cardCatalogue';
import { declaredCommanders, parseDecklist } from '../decklist';
import { matchesTheme, roleOf } from '../cardQuery';
import { deckCount, deckLegality, deckText, landTarget, skeletonFor } from '../deckRules';
import { HANGOUT_LIMITS } from '../hangoutAi';
import { admitCard, commanderOf, deckCardsOf, dealBrief, probeQueries, ruleZeroCards, ruleZeroOn } from '../hangoutConstraints';
import { pickAside } from '../hangoutDirector';
import { act, openOffers, roomReducer } from '../hangoutRoom';
import { OPPONENTS } from '../opponents';
import { seedFrom } from '../packCollation';
import { fixtureCard, fixtureCards, fixtureWithin } from './hangout-fixture';
import { MEREN_PAGE, START, laggingStoreOf, roomFor, storeOf, worldOf } from './hangout-table-fixture';

const PERSONAS = Object.fromEntries(OPPONENTS.map(persona => [persona.id, persona]));

/** A provider that is not Practice Mode: the turn goes to the test's own `step`. */
const HOSTED = Object.freeze({ provider: 'openrouter', apiKey: 'test-key', baseUrl: 'https://openrouter.ai/api/v1', model: 'test/model' });
const LOCAL = Object.freeze({ provider: 'custom', apiKey: '', baseUrl: 'http://localhost:1234/v1', model: 'local' });

const card = (name) => fixtureCard(name);
const cards = (...names) => names.map(card);
const rule = (kind, params = {}, by = 'player') => ({ kind, params, by });
const keyOf = (one) => one.oracleId || one.id;

const MEREN = card('Meren of Clan Nel Toth');
const SOL_RING = card('Sol Ring');
const SWAMP = card('Swamp');
const FOREST = card('Forest');

/**
 * A room part-way through a night, made the way a night makes it — by the
 * reducer: these cards opened, this commander crowned, these in the
 * ninety-nine, these rules agreed.
 */
const roomWith = ({ guests = ['liliana'], seed = 7, commander = null, main = [], rules = [], pool = [], title = '' } = {}) => {
  let room = roomFor(guests, seed);
  const apply = (action) => { room = roomReducer(room, action); };
  if (rules.length || title) apply(act.briefSet({ title, constraints: rules, by: 'player' }));
  if (pool.length) {
    apply(act.packOpen({
      pack: { id: 'pack-given', kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 1, slots: pool.map(one => ({ cardId: one.id, slot: 'theme' })), revealed: 0 },
      cards: pool
    }));
  }
  if (commander) apply(act.deckCrown({ cardId: commander.id, cards: [commander], override: true }));
  for (const one of main) apply(act.deckAdd({ cardId: one.id, cards: [one], override: true, support: 'full' }));
  return room;
};

/** A table: a world, a store and a controller on it, with everything the screen would be told written down. */
const tableFor = ({ room = roomFor(['liliana']), lagging = false, deps: over = {}, ...world } = {}) => {
  const made = worldOf(world);
  const store = lagging ? laggingStoreOf(room) : storeOf(room);
  const looks = [];
  const phases = [];
  const briefs = [];
  const controller = createHangoutController({
    getRoom: store.getRoom,
    dispatch: store.dispatch,
    deps: { ...made.deps, ...over },
    onPresence: (reactions, info) => looks.push({ ...info, reactions }),
    onTurn: (turn) => phases.push(`${turn.guestId}:${turn.role}:${turn.phase}`),
    onBrief: (brief) => briefs.push(brief)
  });
  return { ...made, store, controller, looks, phases, briefs, room: () => store.getRoom() };
};

const linesOf = (room, kind) => room.transcript.filter(line => line.kind === kind);
const notices = (room) => linesOf(room, 'notice').map(line => line.text);
const typesOf = (store) => store.actions.map(action => action.type);

/** A promise the test settles when it chooses to. */
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

/** Lets everything already queued run. */
const settle = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

/** A pack on the table, unturned, holding exactly these cards. */
const packOf = (id, held) => act.packOpen({
  pack: { id, kind: 'brew', label: 'Brew pack', by: null, setCode: null, seed: 1, slots: held.map(one => ({ cardId: one.id, slot: 'theme' })), revealed: 0 },
  cards: held
});

let fetched;

beforeEach(() => {
  // Every dependency is handed in; no real fetch can escape, and no browser storage is there to touch.
  fetched = vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); });
  vi.stubGlobal('fetch', fetched);
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  expect(fetched).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

// ─── The store ──────────────────────────────────────────────────────────────

describe('the room, read through whatever store holds it', () => {
  const opening = async ({ controller, room }) => {
    await controller.sit();
    await controller.dealBrief({ locked: { boundary: 'hundred', theme: 'graveyard' } });
    await controller.acceptBrief();
    const legends = await controller.openPack('legends');
    await controller.revealAll(legends.packId);
    const nomination = openOffers(room()).find(offer => offer.kind === 'crown');
    await controller.take(nomination.id);
    for (const offer of openOffers(room())) await controller.take(offer.id);
    await controller.say('more ramp please');
  };

  it('plays the same night on a store that shows a dispatch only when it next draws', async () => {
    const plain = tableFor({ room: roomFor(['liliana', 'nissa', 'jace']) });
    await opening(plain);

    // Nothing is ever drawn until the end: every read is of what the controller itself sent.
    const slow = tableFor({ room: roomFor(['liliana', 'nissa', 'jace']), lagging: true });
    const start = slow.store.getRoom();
    await opening({ controller: slow.controller, room: () => slow.store.actions.reduce(roomReducer, start) });
    expect(slow.store.getRoom()).toBe(start);
    expect(slow.store.actions.length).toBeGreaterThan(20);
    expect(slow.store.actions).toEqual(plain.store.actions);
    expect(slow.store.flush()).toEqual(plain.room());
    expect(deckCount(plain.room())).toBeGreaterThan(1);
  });

  it('goes on reading true when the store catches up half-way', async () => {
    const slow = tableFor({ room: roomFor(['liliana']), lagging: true });
    await slow.controller.sit();
    expect(slow.store.getRoom().transcript).toEqual([]);
    const drawn = slow.store.flush();
    expect(drawn.transcript).toHaveLength(1);
    // The next step builds on the drawn room, not on a stale copy of it: what
    // the screen did by itself in the meantime is there to be read.
    slow.store.dispatch(act.viewSet({ view: 'build' }));
    slow.store.dispatch(act.deckAdd({ cardId: SOL_RING.id, cards: [SOL_RING] }));
    slow.store.flush();
    expect(await slow.controller.add(SOL_RING)).toMatchObject({ ok: false, refusal: { code: 'singleton' } });
    expect(await slow.controller.add(card('Cultivate'))).toEqual({ ok: true });
    const end = slow.store.flush();
    expect(end.view).toBe('build');
    expect(end.deck.entries.map(entry => entry.cardId)).toEqual([SOL_RING.id, card('Cultivate').id]);
    expect(end.transcript).toHaveLength(1);
  });

  it('reads a store that applies at once as that store\'s own room, not a copy of it', async () => {
    const table = tableFor({ room: roomReducer(roomWith({ commander: MEREN }), packOf('pack-1', cards('Animate Dead', 'Victimize', 'Cultivate'))) });
    await table.controller.revealAll('pack-1');
    expect(table.log.saves).toHaveLength(1);
    expect(table.log.saves[0]).toBe(table.room());
  });

  it('stamps every durable action with the clock it was handed, and ids from its own counter', async () => {
    const table = tableFor();
    await table.controller.sit();
    await table.controller.add(SOL_RING);
    const stamped = table.store.actions.filter(action => action.type !== 'spread/deal');
    expect(stamped.every(action => Number.isFinite(action.now) && action.now > START)).toBe(true);
    expect(stamped.map(action => action.now)).toEqual([...stamped.map(action => action.now)].sort((a, b) => a - b));
    expect(table.room().updatedAt > table.room().createdAt).toBe(true);
    expect(table.room().transcript[0].id).toMatch(/^line-\d+$/);
  });
});

// ─── A world with holes in it ───────────────────────────────────────────────

describe('a controller with nothing behind it', () => {
  it('answers every call with ok: false or a harmless yes, and never throws, when no dependency is wired', async () => {
    const store = storeOf(roomWith({ commander: MEREN, main: [SOL_RING] }));
    const controller = createHangoutController({ ...store, deps: {} });
    expect(await controller.sit()).toMatchObject({ ok: true });
    expect(await controller.dealBrief()).toMatchObject({ ok: true, brief: { probe: { state: 'unknown', commanders: null, cards: null } } });
    expect(await controller.acceptBrief()).toMatchObject({ ok: true });
    for (const kind of ['legends', 'brew', 'guest', 'shelf']) expect(await controller.openPack(kind), kind).toMatchObject({ ok: false });
    expect(await controller.openPack('set', { setCode: 'dsk' })).toMatchObject({ ok: false });
    expect(await controller.say('hello')).toMatchObject({ ok: true, spoke: false });
    expect(await controller.ask('ramp')).toMatchObject({ ok: true, spoke: false });
    expect(await controller.search({ text: 'sol ring' })).toMatchObject({ ok: false, cards: [], total: 0, hasMore: false });
    expect(await controller.listSets()).toMatchObject({ ok: false, sets: [] });
    expect(await controller.importList('1 Sol Ring')).toMatchObject({ ok: false, added: 0 });
    expect(await controller.finishForMe()).toMatchObject({ ok: true, added: 0 });
    expect(await controller.fillBasics()).toMatchObject({ ok: false });
    expect(await controller.finish()).toMatchObject({ ok: true, spoke: false });
    expect(await controller.save()).toMatchObject({ ok: false });
    expect(await controller.playNow()).toMatchObject({ ok: false });
    expect(await controller.persist()).toEqual({ ok: false });
    expect(controller.busy()).toBe(false);
    // The deck by hand needs nobody: the reducer is all it asks.
    expect(await controller.remove(SOL_RING.id)).toEqual({ ok: true });
    expect(deckCount(store.getRoom())).toBe(1);
  });

  it('answers ok: false to everything when there is no room', async () => {
    const dispatch = vi.fn();
    const controller = createHangoutController({ getRoom: () => null, dispatch, deps: worldOf().deps });
    const calls = [
      controller.sit(), controller.dealBrief(), controller.acceptBrief(), controller.setRule(rule('perCard', { max: 1 })),
      controller.removeRule('perCard'), controller.probe(), controller.openPack('brew'), controller.reveal('pack-1', 1),
      controller.revealAll('pack-1'), controller.say('hello'), controller.ask('ramp'), controller.crown('x'), controller.add('x'),
      controller.remove('x'), controller.take('x'), controller.pass('x'), controller.fillBasics(), controller.finishForMe(),
      controller.finish(), controller.save(), controller.playNow(), controller.search({}), controller.importList('1 Sol Ring'),
      controller.more(), controller.reconnect(), controller.persist()
    ];
    for (const answer of await Promise.all(calls)) expect(answer.ok).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
    controller.cancel();
    controller.dispose();
    expect(controller.pendingBrief()).toBeNull();
  });

  it('wires the real world when it is handed none, without touching the network or storage to do it', () => {
    const wired = defaultHangoutDeps();
    for (const name of [
      'searchCatalogue', 'resolveNames', 'loadSetPool', 'listBoosterSets', 'shelfCards', 'prewarmNames', 'knownCard', 'fetchCommanderPage',
      'supportOf', 'getConfig', 'personaOf', 'profile', 'saveRoom', 'rememberDeck', 'resolveDecklist', 'now', 'id', 'rng', 'wait'
    ]) expect(typeof wired[name], name).toBe('function');
    expect(typeof wired.storage.setItem).toBe('function');
    // The roster answers an unknown id with its default persona; a guest is only who they are.
    expect(wired.personaOf('liliana')).toBe(PERSONAS.liliana);
    expect(wired.personaOf('nobody-by-this-id')).toBeNull();
    // Until the engine index has loaded, a card is "not measured", never a guess.
    expect(wired.supportOf(SOL_RING)).toEqual({ level: 'unknown' });
    expect(wired.id('pack')).not.toBe(wired.id('pack'));
    expect(wired.id('pack')).toMatch(/^pack-[0-9a-z]+-[0-9a-z]+$/);
    expect(wired.rng(7)()).toBe(wired.rng(7)());
  });
});

// ─── A beat ─────────────────────────────────────────────────────────────────

describe('a beat', () => {
  it('counts the beat and shows every guest\'s look before anything else is dispatched', async () => {
    const table = tableFor({ room: roomWith({ guests: ['liliana', 'nissa', 'jace'], commander: MEREN }) });
    const added = await table.controller.add(card('Blood Artist'));
    expect(added).toEqual({ ok: true });
    expect(typesOf(table.store)).toEqual(['deck/add', 'beat/next']);
    expect(table.room().beat).toBe(1);
    expect(table.looks).toHaveLength(1);
    expect(table.looks[0]).toMatchObject({ kind: 'add', bigPull: null });
    expect(table.looks[0].reactions.map(look => look.guestId)).toEqual(['liliana', 'nissa', 'jace']);
    expect(table.looks[0].reactions.every(look => look.cardId === card('Blood Artist').id && look.feeling && look.mood)).toBe(true);
  });

  it('never spends a line, a search or a save on a card added, removed or turned', async () => {
    const pack = cards('Blood Artist', 'Cultivate', 'Victimize');
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana', 'nissa'], commander: MEREN }), packOf('pack-1', pack)) });
    expect(await table.controller.reveal('pack-1', 1)).toEqual({ ok: true, revealed: 1, done: false, spoke: false });
    expect(await table.controller.reveal('pack-1', 1)).toEqual({ ok: true, revealed: 1, done: false });
    expect(await table.controller.add(pack[0].id)).toEqual({ ok: true });
    expect(await table.controller.remove(pack[0].id)).toEqual({ ok: true });
    expect(table.looks.map(look => look.kind)).toEqual(['flip', 'add', 'cut']);
    expect(table.room().beat).toBe(3);
    expect(table.room().transcript).toEqual([]);
    expect(table.phases).toEqual([]);
    expect(table.log.searches).toEqual([]);
    expect(table.log.saves).toEqual([]);
    expect(table.controller.busy()).toBe(false);
  });

  it('makes a noise about a big pull the moment it is turned, whoever would or would not play it', async () => {
    const dear = card('Doubling Season');
    expect(priceOf(dear)).toBeGreaterThanOrEqual(10);
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana', 'jace'], commander: MEREN }), packOf('pack-1', [card('Llanowar Elves'), dear, card('Cultivate')])) });
    await table.controller.reveal('pack-1', 1);
    expect(table.looks[0].bigPull).toBeNull();
    await table.controller.reveal('pack-1', 2);
    expect(table.looks[1]).toMatchObject({ kind: 'flip', bigPull: { cardId: dear.id, usd: priceOf(dear) } });
    expect(table.looks[1].reactions.every(look => ['love', 'want'].includes(look.feeling))).toBe(true);
  });

  it('has one guest speak when a pack is turned all the way over, tells the screen who, and saves the room', async () => {
    const pack = cards('Animate Dead', 'Victimize', 'Cultivate', 'Blood Artist', 'Llanowar Elves');
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana'], commander: MEREN }), packOf('pack-1', pack)) });
    const answer = await table.controller.revealAll('pack-1');
    expect(answer).toEqual({ ok: true, revealed: 5, done: true, spoke: true });
    expect(table.phases).toEqual(['liliana:lead:thinking', 'liliana:lead:done']);
    const room = table.room();
    expect(room.spread).toMatchObject({ source: 'pack', cards: pack.map((one, i) => ({ ref: `c${i + 1}`, cardId: one.id })) });
    expect(linesOf(room, 'say')).toHaveLength(1);
    expect(linesOf(room, 'say')[0]).toMatchObject({ from: 'liliana', to: 'player', beat: 1 });
    expect(openOffers(room).length).toBeGreaterThan(0);
    expect(openOffers(room).every(offer => offer.by === 'liliana' && offer.beat === 1)).toBe(true);
    // The look on her face is the turn's own, after the table's.
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'turn']);
    expect(table.looks[1].reactions).toEqual([expect.objectContaining({ guestId: 'liliana', mood: expect.any(String) })]);
    expect(table.log.saves).toEqual([room]);
    expect(table.log.searches).toEqual([]);
  });

  it('keeps a muted guest looking and voting, and never lets them speak', async () => {
    const pack = cards('Animate Dead', 'Victimize', 'Cultivate', 'Blood Artist', 'Llanowar Elves');
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana', 'nissa'], commander: MEREN }), packOf('pack-1', pack)) });
    table.controller.mute('liliana');
    table.controller.mute('nissa');
    expect(await table.controller.revealAll('pack-1')).toMatchObject({ ok: true, spoke: false });
    expect(table.looks[0].reactions.map(look => look.guestId)).toEqual(['liliana', 'nissa']);
    expect(table.room().transcript).toEqual([]);
    table.controller.mute('nissa', false);
    await table.controller.say('@Liliana what do you make of these?');
    const spoken = linesOf(table.room(), 'say').filter(line => line.from !== 'player');
    expect(spoken.map(line => line.from)).toEqual(['nissa']);
    expect(openOffers(table.room()).every(offer => offer.by === 'nissa' && Object.keys(offer.votes).join() === 'liliana')).toBe(true);
  });

  it('greets once, in seating order, from the script — even with a model connected', async () => {
    const step = vi.fn();
    const table = tableFor({ room: roomFor(['jace', 'chandra']), config: HOSTED, step, profile: { name: 'Mira' } });
    expect(await table.controller.sit()).toEqual({ ok: true, greeted: true });
    expect(step).not.toHaveBeenCalled();
    expect(table.controller.scripted()).toBe(false);
    expect(tableFor().controller.scripted()).toBe(true);
    expect(tableFor({ config: null }).controller.scripted()).toBe(true);
    expect(table.room().transcript.map(line => [line.from, line.kind, line.beat])).toEqual([['jace', 'greeting', 1], ['chandra', 'greeting', 1]]);
    expect(table.room().ai.calls).toBe(0);
    expect(table.looks[0].kind).toBe('greet');
    expect(await table.controller.sit()).toEqual({ ok: true, greeted: false });
    expect(table.room().transcript).toHaveLength(2);
    expect(table.log.saves).toHaveLength(1);
    // A guest muted before anybody sat down takes their chair without a word.
    const hushed = tableFor({ room: roomFor(['jace', 'chandra']) });
    hushed.controller.mute('jace');
    await hushed.controller.sit();
    expect(hushed.room().transcript.map(line => line.from)).toEqual(['chandra']);
  });
});

// ─── A model's turn ─────────────────────────────────────────────────────────

describe('a guest whose turn is a model\'s', () => {
  const PACK = cards('Animate Dead', 'Victimize', 'Cultivate', 'Blood Artist', 'Llanowar Elves');
  const seated = (more = {}) => roomReducer(roomWith({ guests: ['liliana'], commander: MEREN, ...more }), packOf('pack-1', PACK));
  const picks = (refs, more = {}) => ({ say: 'These.', to: 'player', mood: 'keen', remember: null, actions: [{ tool: 'pick', args: { cards: refs, why: 'They belong here.' } }], ...more });

  it('spends one call on a clean reply, and turns refs into offers the player can take', async () => {
    const step = vi.fn(async () => picks(['c1', 'c4']));
    const table = tableFor({ room: seated(), config: HOSTED, step });
    expect(await table.controller.revealAll('pack-1')).toMatchObject({ ok: true, spoke: true });
    expect(step).toHaveBeenCalledTimes(1);
    const [prompt, options] = step.mock.calls[0];
    // The model was shown the cards the app dealt, by ref, and asked as this guest.
    expect(prompt).toContain('c1 | Animate Dead');
    expect(prompt).toContain('c4 | Blood Artist');
    expect(options).toMatchObject({ purpose: 'hangout', persona: 'liliana', seat: null, config: HOSTED });
    const room = table.room();
    expect(room.ai).toMatchObject({ calls: 1, scripted: false, fails: {}, demoted: [] });
    expect(linesOf(room, 'say')).toEqual([expect.objectContaining({ from: 'liliana', text: 'These.', cardIds: [PACK[0].id, PACK[3].id] })]);
    expect(openOffers(room).map(offer => [offer.kind, offer.cardId, offer.why])).toEqual([
      ['add', PACK[0].id, 'They belong here.'], ['add', PACK[3].id, 'They belong here.']
    ]);
    expect(notices(room)).toEqual([]);
    expect(typesOf(table.store)).toEqual(['pack/reveal', 'beat/next', 'spread/deal', 'ai/spend', 'ai/ok', 'talk/add', 'offers/post']);
  });

  it('looks a typed name up once, offers the real card and says plainly which name was nobody\'s', async () => {
    const step = vi.fn(async () => picks(['c1', 'Reanimate', 'Grave Pactt']));
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    const room = table.room();
    expect(table.log.lookups).toEqual([['Reanimate', 'Grave Pactt']]);
    expect(openOffers(room).map(offer => room.cards[offer.cardId].name)).toEqual(['Animate Dead', 'Reanimate']);
    expect(notices(room)).toEqual(['Skipped "Grave Pactt" — no card by that name.']);
    // The looked-up card is the room's now: its offer can be drawn, and taken.
    expect(await table.controller.take(openOffers(room)[1].id)).toEqual({ ok: true });
    expect(table.room().deck.entries.map(entry => table.room().cards[entry.cardId].name)).toEqual(['Reanimate']);
  });

  it('keeps a pick the brief refuses on show, struck through, with the app\'s own reason beside it', async () => {
    const dear = card('Doubling Season');
    const step = vi.fn(async () => picks(['Doubling Season'], { say: '' }));
    const table = tableFor({ room: seated({ rules: [rule('perCard', { max: 1 })] }), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    const room = table.room();
    const [refused] = room.offers;
    expect(refused).toMatchObject({ kind: 'add', cardId: dear.id, status: 'refused', refusal: { code: 'perCard' } });
    expect(openOffers(room)).toEqual([]);
    expect(notices(room)).toEqual([`Doubling Season is $${priceOf(dear).toFixed(2)} — over the $1-a-card rule.`]);
    // The model said nothing, so the guest's one line is the scripted one for exactly this.
    const [line] = linesOf(room, 'say');
    expect(line.from).toBe('liliana');
    expect(line.text).toContain('Doubling Season');
    expect(line.cardIds).toEqual([dear.id]);
    // "Add anyway" is the player's to say, and is written down.
    expect(await table.controller.take(refused.id)).toMatchObject({ ok: false, refusal: { code: 'perCard', overridable: true } });
    expect(await table.controller.take(refused.id, { override: true })).toEqual({ ok: true });
    expect(table.room().brief.exceptions).toContainEqual({ cardId: dear.id, kinds: ['perCard'] });
  });

  it('counts every refusal out loud up to four, and the rest as a number', async () => {
    const step = vi.fn(async () => picks(['Aa One', 'Bb Two', 'Cc Three', 'Dd Four', 'Ee Five', 'Ff Six']));
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    expect(notices(table.room())).toEqual([
      'Skipped "Aa One" — no card by that name.', 'Skipped "Bb Two" — no card by that name.',
      'Skipped "Cc Three" — no card by that name.', 'Skipped "Dd Four" — no card by that name.',
      '2 more picks of theirs were turned down too.'
    ]);
    expect(TABLE_LIMITS.refusalNotices).toBe(4);
  });

  it('gives a search one more call and never a third, and puts what it found on the table', async () => {
    const replies = [
      { say: 'Let me look.', actions: [{ tool: 'search', args: { role: 'ramp' } }] },
      { say: 'This one.', actions: [{ tool: 'pick', args: { cards: ['c6'] } }, { tool: 'search', args: { role: 'draw' } }] }
    ];
    const step = vi.fn(async () => replies.shift());
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    expect(step).toHaveBeenCalledTimes(2);
    expect(step.mock.calls[1][0]).toContain('search (ramp) found');
    const room = table.room();
    expect(room.ai.calls).toBe(2);
    expect(table.log.searches.map(search => search.query)).toEqual(['legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low']);
    // The pack's five, then the search's: refs carry on.
    expect(room.spread.cards.slice(0, 5).map(slot => slot.cardId)).toEqual(PACK.map(one => one.id));
    expect(room.spread.cards.length).toBeGreaterThan(5);
    expect(room.spread.cards[5].ref).toBe('c6');
    const [offer] = openOffers(room);
    expect(offer.cardId).toBe(room.spread.cards[5].cardId);
    expect(linesOf(room, 'say').map(line => line.text)).toEqual(['This one.']);
  });

  it('notes what the player said they wanted, in the guest\'s words, when a message is answered', async () => {
    const step = vi.fn(async () => ({ say: 'Noted.', remember: 'wants every creature to die twice', actions: [] }));
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.say('I want things to die and come back');
    const room = table.room();
    expect(room.wishes).toEqual([{ id: expect.stringMatching(/^wish-/), text: 'wants every creature to die twice', from: 'liliana' }]);
    expect(room.transcript.map(line => [line.from, line.text, line.beat])).toEqual([
      ['player', 'I want things to die and come back', 1], ['liliana', 'Noted.', 1]
    ]);
    expect(step.mock.calls[0][0]).toContain('I want things to die and come back');
  });

  it('says what went wrong out of character, leaves the scripted partner\'s cards on the table, and demotes after two', async () => {
    const step = vi.fn(async () => { throw new Error('AI request timed out after 45s.'); });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    let room = table.room();
    expect(notices(room)).toEqual(['Liliana\'s model took too long. The cards are still on the table — pick from them, or ask again.']);
    expect(room.ai).toMatchObject({ calls: 1, fails: { liliana: 1 }, demoted: [] });
    // Failure never strands the player: there are still picks, and a line in her voice.
    expect(openOffers(room).length).toBeGreaterThan(0);
    expect(linesOf(room, 'say')).toHaveLength(1);

    await table.controller.say('and now?');
    room = table.room();
    expect(step).toHaveBeenCalledTimes(2);
    expect(room.ai).toMatchObject({ calls: 2, fails: { liliana: 2 }, demoted: ['liliana'] });
    // Demoted: the third turn is the script's from the start. No call, no wait, no notice.
    await table.controller.say('still there?');
    expect(step).toHaveBeenCalledTimes(2);
    expect(table.room().ai.calls).toBe(2);
    expect(notices(table.room())).toHaveLength(2);
    expect(linesOf(table.room(), 'say').filter(line => line.from === 'liliana')).toHaveLength(3);
  });

  it('forgets a guest\'s failures the moment their model answers', async () => {
    const replies = [new Error('Gemini API returned status 500: oops'), picks(['c1'])];
    const step = vi.fn(async () => {
      const next = replies.shift();
      if (next instanceof Error) throw next;
      return next;
    });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    expect(table.room().ai.fails).toEqual({ liliana: 1 });
    expect(notices(table.room())).toEqual(['The AI provider had a problem on its side. Liliana is answering from the script for now.']);
    await table.controller.say('again?');
    expect(table.room().ai).toMatchObject({ calls: 2, fails: {}, demoted: [] });
  });

  it('says once that no provider is connected, and runs the table from the script', async () => {
    const step = vi.fn();
    const table = tableFor({ room: seated(), config: null, step });
    await table.controller.revealAll('pack-1');
    await table.controller.say('hello?');
    await table.controller.ask('ramp');
    const room = table.room();
    expect(step).not.toHaveBeenCalled();
    expect(notices(room)).toEqual(['No AI provider is connected. The table runs on scripted lines until one is — AI setup is behind the provider button at the top of the room.']);
    expect(room.ai).toMatchObject({ calls: 0, scripted: true, fails: {}, demoted: [] });
    expect(linesOf(room, 'say').filter(line => line.from === 'liliana')).toHaveLength(3);
    // Reconnecting gives the provider another go; still nothing there is said once more, not thrice.
    expect(await table.controller.reconnect()).toEqual({ ok: true });
    expect(table.room().ai.scripted).toBe(false);
    await table.controller.say('now?');
    await table.controller.say('and now?');
    expect(notices(table.room())).toHaveLength(2);
  });

  it('goes scripted at the table\'s cap with one notice, and comes back when the player asks for more', async () => {
    const step = vi.fn(async () => ({ say: 'Mm.', actions: [] }));
    const nearly = roomReducer(seated(), act.aiSpend({ n: HANGOUT_LIMITS.sessionCap - 1 }));
    const table = tableFor({ room: nearly, config: HOSTED, step });
    await table.controller.say('one');
    expect(step).toHaveBeenCalledTimes(1);
    expect(table.room().ai).toMatchObject({ calls: 60, cap: 60, scripted: true });
    expect(notices(table.room())).toEqual(['This table has used its 60 AI calls. Scripted lines from here.']);
    await table.controller.say('two');
    await table.controller.say('three');
    expect(step).toHaveBeenCalledTimes(1);
    expect(notices(table.room())).toHaveLength(1);

    expect(table.controller.scripted()).toBe(true);
    expect(await table.controller.more()).toEqual({ ok: true, cap: 90 });
    expect(table.room().ai).toMatchObject({ calls: 60, cap: 90, scripted: false });
    expect(table.controller.scripted()).toBe(false);
    await table.controller.say('four');
    expect(step).toHaveBeenCalledTimes(2);
    expect(table.room().ai.calls).toBe(61);
  });

  it('checks the cap before it calls, for a room that was saved at it', async () => {
    const step = vi.fn(async () => ({ say: 'Mm.', actions: [] }));
    const table = tableFor({ room: roomReducer(seated(), act.aiSpend({ n: 60 })), config: HOSTED, step });
    await table.controller.say('hello');
    expect(step).not.toHaveBeenCalled();
    expect(table.room().ai.scripted).toBe(true);
    expect(notices(table.room())).toEqual(['This table has used its 60 AI calls. Scripted lines from here.']);
    expect(linesOf(table.room(), 'say').filter(line => line.from === 'liliana')).toHaveLength(1);
  });

  it('keeps a table told to stay on the script on it, whatever provider is connected', async () => {
    const step = vi.fn(async () => ({ say: 'Mm.', actions: [] }));
    const table = tableFor({ room: seated(), config: HOSTED, step, deps: { scripted: true } });
    expect(table.controller.scripted()).toBe(true);
    await table.controller.revealAll('pack-1');
    await table.controller.say('hello');
    expect(step).not.toHaveBeenCalled();
    expect(table.room().ai).toMatchObject({ calls: 0, scripted: false });
    expect(notices(table.room())).toEqual([]);
    expect(linesOf(table.room(), 'say').filter(line => line.from === 'liliana')).toHaveLength(2);
  });

  it('never caps the player\'s own server', async () => {
    const step = vi.fn(async () => ({ say: 'Mm.', actions: [] }));
    const table = tableFor({ room: roomReducer(seated(), act.aiSpend({ n: 75 })), config: LOCAL, step });
    await table.controller.say('one');
    await table.controller.say('two');
    expect(step).toHaveBeenCalledTimes(2);
    // Nor counts it: the allowance is of calls somebody may be paying for.
    expect(table.room().ai).toMatchObject({ calls: 75, scripted: false });
    expect(notices(table.room())).toEqual([]);
  });

  it('does not spend the hosted allowance on an evening with a local model', async () => {
    const step = vi.fn(async () => ({ say: 'Mm.', actions: [] }));
    const table = tableFor({ room: roomReducer(seated(), act.aiSpend({ n: 59 })), config: LOCAL, step });
    await table.controller.say('one');
    await table.controller.say('two');
    expect(table.room().ai.calls).toBe(59);
    // Switched to a hosted provider, the table still has the call it had.
    table.setConfig(HOSTED);
    await table.controller.say('three');
    expect(step).toHaveBeenCalledTimes(3);
    expect(table.room().ai).toMatchObject({ calls: 60, scripted: true });
    expect(notices(table.room())).toEqual(['This table has used its 60 AI calls. Scripted lines from here.']);
  });

  it('brings a demoted guest back when the models are given another go', async () => {
    let failing = true;
    const step = vi.fn(async () => {
      if (failing) throw new Error('AI request timed out after 45s.');
      return { say: 'Back, darling.', actions: [] };
    });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    await table.controller.say('and now?');
    expect(table.room().ai).toMatchObject({ scripted: false, demoted: ['liliana'] });
    // The table's own flag was never on — the guest is on the script all the same, and "reconnect" must reach her.
    failing = false;
    expect(await table.controller.reconnect()).toEqual({ ok: true });
    expect(table.room().ai).toMatchObject({ scripted: false, fails: {}, demoted: [] });
    await table.controller.say('there you are');
    expect(step).toHaveBeenCalledTimes(3);
    expect(linesOf(table.room(), 'say').filter(line => line.from === 'liliana').at(-1).text).toBe('Back, darling.');
  });

  it('takes the whole table to the script, once, when the key is turned down — not one guest at a time', async () => {
    const step = vi.fn(async () => { throw Object.assign(new Error('OpenRouter API returned status 401: no auth'), { status: 401 }); });
    const table = tableFor({ room: roomFor(['liliana', 'nissa', 'jace']), config: HOSTED, step });
    await table.controller.say('hello?');
    expect(step).toHaveBeenCalledTimes(1);
    expect(table.room().ai).toMatchObject({ scripted: true, fails: {}, demoted: [] });
    await table.controller.say('anyone?');
    await table.controller.say('@Jace you?');
    // Said once, and nobody else was made to fail to find it out.
    expect(step).toHaveBeenCalledTimes(1);
    expect(notices(table.room()).filter(text => /turned the API key down/.test(text))).toHaveLength(1);
    expect(table.controller.scripted()).toBe(true);
  });

  it('asks nobody for an aside after the lead\'s model has just failed', async () => {
    const step = vi.fn(async () => { throw new Error('AI request timed out after 45s.'); });
    const table = tableFor({ room: roomReducer(roomFor(['liliana', 'nissa', 'jace']), packOf('pack-1', PACK)), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    // One wait, one call, one notice — whoever would have muttered.
    expect(step).toHaveBeenCalledTimes(1);
    expect(table.phases.filter(phase => /:aside:/.test(phase))).toEqual([]);
    expect(notices(table.room())).toHaveLength(1);
  });

  it('gives a provider that asked it to slow down the gap it asked for, and spends nothing on asides meanwhile', async () => {
    // A card the second guest would mutter about, so that an aside is there to be skipped.
    const base = roomWith({ guests: ['liliana', 'chandra'], commander: MEREN });
    const about = fixtureWithin(['B', 'G']).filter(one => !isBasicLand(one) && one.id !== MEREN.id)
      .filter(one => pickAside({ ...base, cards: { ...base.cards, [one.id]: one } }, 'liliana', [{ kind: 'add', cardId: one.id, status: 'open', by: 'liliana' }], { personas: PERSONAS }) === 'chandra');
    expect(about.length).toBeGreaterThanOrEqual(2);
    const replies = [new Error('OpenAI-Compatible API returned status 429: slow down'), picks([about[0].name]), picks([about[1].name])];
    const step = vi.fn(async () => {
      const next = replies.shift();
      if (next instanceof Error) throw next;
      return next;
    });
    const table = tableFor({ room: roomReducer(base, packOf('pack-1', about.slice(0, 2))), config: HOSTED, step });
    await table.controller.say('@Liliana what do you make of these?');
    expect(table.log.waits).toEqual([]);
    expect(notices(table.room())).toEqual(['The AI provider asked us to slow down. Liliana is answering from the script for now.']);
    await table.controller.say('@Liliana and now?');
    await table.controller.say('@Liliana and now?');
    // Twelve seconds between calls, less the time already gone by on the room's own clock.
    expect(table.log.waits).toHaveLength(2);
    expect(table.log.waits.every(ms => ms > 0 && ms <= 12000)).toBe(true);
    // Three calls, all the lead's: the offers were ones Chandra would have muttered at, and she was not asked.
    expect(step).toHaveBeenCalledTimes(3);
    expect(step.mock.calls.every(call => call[1].persona === 'liliana')).toBe(true);
    expect(openOffers(table.room()).map(offer => offer.cardId)).toEqual(expect.arrayContaining([about[0].id, about[1].id]));
    expect(table.phases.some(phase => phase.includes(':aside:'))).toBe(false);
    expect(linesOf(table.room(), 'aside')).toEqual([]);
    // The player's own server is never paced, whatever it answered.
    const local = tableFor({ room: roomReducer(base, packOf('pack-1', about.slice(0, 2))), config: LOCAL, step: vi.fn(async () => { throw new Error('OpenAI-Compatible API returned status 429: busy'); }) });
    await local.controller.say('@Liliana one');
    await local.controller.say('@Liliana two');
    expect(local.log.waits).toEqual([]);
  });

  it('asks the model for the lead and then for one aside, and makes the aside\'s look its vote', async () => {
    // A card the second guest would cross: found on the pool, by the director's own rule.
    const base = roomWith({ guests: ['liliana', 'chandra'], commander: MEREN });
    const about = fixtureWithin(['B', 'G']).find(one => !isBasicLand(one) && one.id !== MEREN.id
      && pickAside({ ...base, cards: { ...base.cards, [one.id]: one } }, 'liliana', [{ kind: 'add', cardId: one.id, status: 'open', by: 'liliana' }], { personas: PERSONAS }) === 'chandra');
    expect(about).toBeTruthy();
    // Named outright: the message has the table dealt afresh, and the card is one the room already holds.
    const replies = [
      picks([about.name]),
      { say: 'Not for me.', to: 'liliana', mood: 'sour', actions: [{ tool: 'react', args: { card: about.name, feeling: 'want' } }] }
    ];
    const step = vi.fn(async () => replies.shift());
    const table = tableFor({ room: roomReducer(base, packOf('pack-1', [about, card('Cultivate')])), config: HOSTED, step });
    await table.controller.say('@Liliana what do you make of these?');
    expect(step).toHaveBeenCalledTimes(2);
    expect(step.mock.calls.map(call => call[1].persona)).toEqual(['liliana', 'chandra']);
    expect(step.mock.calls[1][0]).toContain('Liliana just said: "These."');
    const room = table.room();
    expect(linesOf(room, 'aside')).toEqual([expect.objectContaining({ from: 'chandra', to: 'liliana', text: 'Not for me.', cardIds: [about.id], beat: 1 })]);
    // Taste alone made it a cross; the guest then said otherwise, and the tick follows the face.
    expect(table.store.actions.find(action => action.type === 'offers/post').offers[0].votes).toEqual({ chandra: 'no' });
    expect(room.offers[0].votes).toEqual({ chandra: 'yes' });
    expect(room.ai.calls).toBe(2);
    expect(table.phases).toEqual(['liliana:lead:dealing', 'liliana:lead:thinking', 'liliana:lead:done', 'chandra:aside:thinking', 'chandra:aside:done']);
    expect(table.looks.filter(look => look.kind === 'turn').map(look => look.reactions[0])).toEqual([
      expect.objectContaining({ guestId: 'liliana' }), { guestId: 'chandra', cardId: about.id, feeling: 'want', mood: 'sour' }
    ]);
  });

  it('has another guest gloat when the lead\'s only pick was refused', async () => {
    const dear = fixtureWithin(['B', 'G']).filter(one => priceOf(one) > 5 && !isBasicLand(one)).find((one) => {
      const base = roomWith({ guests: ['liliana', 'chandra'], commander: MEREN });
      return pickAside({ ...base, cards: { ...base.cards, [one.id]: one } }, 'liliana', [{ kind: 'add', cardId: one.id, status: 'open', by: 'liliana' }], { personas: PERSONAS }) === 'chandra';
    });
    expect(dear).toBeTruthy();
    const table = tableFor({
      room: roomReducer(roomWith({ guests: ['liliana', 'chandra'], commander: MEREN, rules: [rule('perCard', { max: 1 })] }), packOf('pack-1', [card('Cultivate')])),
      config: HOSTED,
      step: vi.fn(async (_prompt, options) => (options.persona === 'liliana' ? picks([dear.name]) : { say: 'Ha!', to: 'liliana', mood: 'amused', actions: [] }))
    });
    await table.controller.say('@Liliana anything?');
    const room = table.room();
    expect(room.offers.map(offer => offer.status)).toEqual(['refused']);
    expect(linesOf(room, 'aside')).toEqual([expect.objectContaining({ from: 'chandra', to: 'liliana', text: 'Ha!' })]);
  });

  it('asks every guest for a verdict at the finish, one call each and one at a time, and posts the names they offer', async () => {
    const step = vi.fn(async (_prompt, options) => ({
      say: `${options.persona} approves.`, actions: [{ tool: 'name', args: { name: `Named by ${options.persona}` } }]
    }));
    const table = tableFor({ room: roomWith({ guests: ['liliana', 'nissa', 'jace'], commander: MEREN, main: cards('Sol Ring', 'Cultivate') }), config: HOSTED, step });
    expect(await table.controller.finish()).toEqual({ ok: true, spoke: true });
    expect(step).toHaveBeenCalledTimes(3);
    expect(step.mock.calls.map(call => call[1].persona).sort()).toEqual(['jace', 'liliana', 'nissa']);
    expect(step.mock.calls[0][0]).toContain('The deck is finished at 3 cards.');
    const room = table.room();
    expect(room.ai.calls).toBe(3);
    expect(linesOf(room, 'say').map(line => line.text).sort()).toEqual(['jace approves.', 'liliana approves.', 'nissa approves.']);
    expect(openOffers(room).map(offer => [offer.kind, offer.name]).sort()).toEqual([
      ['name', 'Named by jace'], ['name', 'Named by liliana'], ['name', 'Named by nissa']
    ]);
    // Three verdicts are three turns for the screen, and no aside is muttered over a verdict.
    expect(table.phases.filter(phase => phase.endsWith(':lead:thinking'))).toHaveLength(3);
    expect(table.phases.some(phase => phase.includes(':aside:'))).toBe(false);
    expect(table.looks[0]).toMatchObject({ kind: 'finish' });
    expect(table.log.saves).toHaveLength(1);
    // A muted guest has a verdict and keeps it to themselves.
    table.controller.mute('jace');
    await table.controller.finish();
    expect(step).toHaveBeenCalledTimes(5);
    expect(step.mock.calls.slice(3).map(call => call[1].persona).sort()).toEqual(['liliana', 'nissa']);
  });

  it('keeps a guest\'s own search thrifty under a deck budget, and tighter still when the guest says so', async () => {
    const replies = [
      { say: 'Let me look.', actions: [{ tool: 'search', args: { role: 'draw' } }] }, { say: 'Hm.', actions: [] },
      { say: 'Cheaper, then.', actions: [{ tool: 'search', args: { role: 'draw', maxUsd: 1 } }] }, { say: 'Hm.', actions: [] }
    ];
    const step = vi.fn(async () => replies.shift());
    const table = tableFor({ room: seated({ rules: [rule('budget', { total: 50 })] }), config: HOSTED, step });
    await table.controller.revealAll('pack-1');
    expect(table.log.searches.map(search => search.query)).toEqual(['legal:commander id<=bg usd<=50 otag:draw -t:land usd<=3 -t:basic prefer:usd-low']);
    expect(step.mock.calls[1][0]).toContain('search (card draw, under $3) found');
    await table.controller.say('anything cheaper?', { to: 'liliana' });
    expect(table.log.searches.map(search => search.query)).toContain('legal:commander id<=bg usd<=50 otag:draw -t:land usd<=1 -t:basic prefer:usd-low');
  });
});

// ─── The newest question wins ───────────────────────────────────────────────

describe('turns, one at a time, and the newest question first', () => {
  const PACK = cards('Animate Dead', 'Victimize', 'Cultivate', 'Blood Artist', 'Llanowar Elves');
  const seated = (guests = ['liliana']) => roomReducer(roomWith({ guests, commander: MEREN }), packOf('pack-1', PACK));
  const reply = (say, refs = []) => ({ say, actions: refs.length ? [{ tool: 'pick', args: { cards: refs } }] : [] });

  it('never has two model calls in the air, however fast the player clicks', async () => {
    let inFlight = 0;
    let most = 0;
    const gates = [];
    const step = vi.fn(async () => {
      inFlight += 1;
      most = Math.max(most, inFlight);
      const gate = deferred();
      gates.push(gate);
      await gate.promise;
      inFlight -= 1;
      return reply('Mm.');
    });
    const table = tableFor({ room: seated(['liliana', 'nissa']), config: HOSTED, step });
    const first = table.controller.revealAll('pack-1');
    const second = table.controller.crown(card('Jarad, Golgari Lich Lord'));
    const third = table.controller.finish();
    await settle();
    expect(table.controller.busy()).toBe(true);
    // Every beat has been counted and looked at already; only the speaking waits its turn.
    expect(table.room().beat).toBe(3);
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'crown', 'finish']);
    for (let n = 0; n < 12 && (gates.length || table.controller.busy()); n += 1) {
      gates.splice(0).forEach(gate => gate.resolve());
      await settle();
    }
    await Promise.all([first, second, third]);
    expect(most).toBe(1);
    expect(step.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(table.controller.busy()).toBe(false);
    expect(table.room().ai.calls).toBe(step.mock.calls.length);
  });

  it('abandons the turn in flight when the player says something new, and blames nobody', async () => {
    const gate = deferred();
    const signals = [];
    const step = vi.fn(async (_prompt, options) => {
      signals.push(options.signal);
      if (signals.length === 1) return gate.promise;
      return reply('The second answer.', ['c2']);
    });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const first = table.controller.revealAll('pack-1');
    await settle();
    expect(table.phases).toEqual(['liliana:lead:thinking']);
    expect(signals[0].aborted).toBe(false);

    const second = table.controller.say('never mind that — what about the cheap ones?');
    expect(signals[0].aborted).toBe(true);
    // The first model answers late, into a room that has moved on.
    gate.resolve(reply('The first answer.', ['c1']));
    expect(await first).toEqual({ ok: true, revealed: 5, done: true, spoke: false });
    expect(await second).toEqual({ ok: true, spoke: true });

    const room = table.room();
    expect(linesOf(room, 'say').map(line => line.text)).toEqual(['never mind that — what about the cheap ones?', 'The second answer.']);
    expect(notices(room)).toEqual([]);
    expect(room.ai).toMatchObject({ calls: 2, fails: {}, demoted: [] });
    // The turn was closed for the screen, and the abandoned beat still saved the room.
    expect(table.phases.filter(phase => phase === 'liliana:lead:done')).toHaveLength(2);
    expect(table.log.saves).toHaveLength(2);
  });

  it('drops a turn that was still waiting when the player moved on', async () => {
    const gate = deferred();
    const step = vi.fn(async () => {
      if (step.mock.calls.length === 1) await gate.promise;
      return reply(`Answer ${step.mock.calls.length}.`);
    });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const pack = table.controller.revealAll('pack-1');
    await settle();
    const crowned = table.controller.crown(card('Jarad, Golgari Lich Lord'));
    const asked = table.controller.ask('ramp');
    gate.resolve();
    await Promise.all([pack, crowned, asked]);
    // The pack's turn was in flight and the crown's was queued: the request for ramp outranks both.
    expect(await crowned).toEqual({ ok: true, spoke: false });
    expect(step).toHaveBeenCalledTimes(2);
    expect(linesOf(table.room(), 'say').map(line => line.text)).toEqual(['Answer 2.']);
    expect(table.room().spread.ask).toEqual({ role: 'ramp' });
    expect(commanderOf(table.room()).name).toBe('Jarad, Golgari Lich Lord');
  });

  it('stops a turn on cancel, says nothing, and leaves the cards where they were', async () => {
    const gate = deferred();
    const step = vi.fn(() => gate.promise);
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const turn = table.controller.revealAll('pack-1');
    await settle();
    expect(table.controller.busy()).toBe(true);
    table.controller.cancel();
    expect(await turn).toMatchObject({ ok: true, spoke: false });
    expect(table.controller.busy()).toBe(false);
    expect(table.phases).toEqual(['liliana:lead:thinking', 'liliana:lead:done']);
    const room = table.room();
    expect(room.transcript).toEqual([]);
    expect(room.offers).toEqual([]);
    expect(room.spread.cards).toHaveLength(5);
    expect(room.ai).toMatchObject({ calls: 1, fails: {} });
    gate.resolve(reply('Too late.', ['c1']));
    await table.controller.idle();
    expect(table.room().transcript).toEqual([]);
  });

  it('drops an offer the deck overtook while the guest was thinking', async () => {
    const gate = deferred();
    const step = vi.fn(() => gate.promise);
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const turn = table.controller.revealAll('pack-1');
    await settle();
    // The player does not sit still: one of the cards goes in by their own hand.
    expect(await table.controller.add(PACK[0].id)).toEqual({ ok: true });
    gate.resolve(reply('Both of these.', ['c1', 'c2']));
    await turn;
    const room = table.room();
    expect(room.offers.map(offer => [room.cards[offer.cardId].name, offer.status])).toEqual([['Victimize', 'open']]);
    expect(linesOf(room, 'say')[0].cardIds).toEqual([PACK[1].id]);
    expect(room.refusal).toBeNull();
  });

  it('drops an offer to cut a card the player has already taken out', async () => {
    const gate = deferred();
    const step = vi.fn(() => gate.promise);
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana'], commander: MEREN, main: cards('Sol Ring', 'Cultivate') }), packOf('pack-1', PACK)), config: HOSTED, step });
    const turn = table.controller.revealAll('pack-1');
    await settle();
    expect(await table.controller.remove(SOL_RING.id)).toEqual({ ok: true });
    gate.resolve({ say: 'Lose these two.', actions: [{ tool: 'cut', args: { cards: ['Sol Ring', 'Cultivate'], why: 'Too slow.' } }] });
    await turn;
    const room = table.room();
    expect(room.offers.map(offer => [offer.kind, room.cards[offer.cardId].name, offer.status])).toEqual([['cut', 'Cultivate', 'open']]);
    expect(await table.controller.take(room.offers[0].id)).toEqual({ ok: true });
    expect(table.room().deck.entries).toEqual([]);
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'cut', 'turn', 'cut']);
  });

  it('puts nothing on the table from a deal the player walked away from', async () => {
    const gate = deferred();
    const table = tableFor({ room: seated() });
    const real = table.deps.searchCatalogue;
    const controller = createHangoutController({
      ...table.store,
      deps: { ...table.deps, searchCatalogue: async (query, options) => { await gate.promise; return real(query, options); } },
      onTurn: (turn) => table.phases.push(`${turn.guestId}:${turn.role}:${turn.phase}`)
    });
    const asked = controller.ask('ramp');
    await settle();
    expect(table.phases).toEqual(['liliana:lead:dealing']);
    controller.cancel();
    expect(await asked).toEqual({ ok: true, spoke: false });
    gate.resolve();
    await controller.idle();
    await settle();
    expect(table.room().spread).toBeNull();
    expect(table.room().transcript).toEqual([]);
    expect(table.phases).toEqual(['liliana:lead:dealing', 'liliana:lead:done']);
  });

  it('leaves the question on a bare table when nothing fits, so nobody asks it again a moment later', async () => {
    // Nothing in black and green that sweeps the board costs a cent.
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN, rules: [rule('perCard', { max: 0.01 })] }) });
    expect(await table.controller.ask('wipe')).toEqual({ ok: true, spoke: true });
    const room = table.room();
    expect(room.spread).toMatchObject({ ask: { role: 'wipe' }, cards: [], source: 'scryfall' });
    expect(notices(room)).toEqual(['The search found nothing that fits the brief.']);
    // The tag, then the plain words — and the guest, told the table is bare for exactly this, does not look a third time.
    expect(table.log.searches).toHaveLength(2);
    expect(linesOf(room, 'say')).toHaveLength(1);
    expect(room.offers).toEqual([]);
  });

  it('deals from what was opened when Scryfall is away, and lets the one standing notice say why', async () => {
    const opened = cards('Cultivate', 'Llanowar Elves', 'Sol Ring', 'Rampant Growth', 'Blood Artist');
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN, pool: opened }) });
    table.goOffline();
    expect(await table.controller.ask('ramp')).toEqual({ ok: true, spoke: true });
    const room = table.room();
    expect(room.spread.source).toBe('pool');
    expect(room.spread.cards.map(slot => room.cards[slot.cardId].name).sort()).toEqual(['Cultivate', 'Llanowar Elves', 'Rampant Growth', 'Sol Ring']);
    expect(notices(room)).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
    await table.controller.ask('draw');
    await table.controller.ask('ramp');
    expect(notices(table.room())).toHaveLength(1);
  });

  it('dispatches nothing, saves nothing and calls nobody once the room is left', async () => {
    const gate = deferred();
    const step = vi.fn(() => gate.promise);
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const turn = table.controller.revealAll('pack-1');
    await settle();
    const before = table.store.actions.length;
    table.controller.dispose();
    // The model still thinking is told nobody is waiting for it.
    expect(step.mock.calls[0][1].signal.aborted).toBe(true);
    gate.resolve(reply('Anyone there?', ['c1']));
    expect(await turn).toMatchObject({ spoke: false });
    expect(await table.controller.say('hello')).toMatchObject({ ok: false });
    expect(await table.controller.openPack('brew')).toMatchObject({ ok: false });
    expect(await table.controller.add(PACK[1].id)).toMatchObject({ ok: false });
    expect(await table.controller.save()).toMatchObject({ ok: false });
    await table.controller.idle();
    expect(table.store.actions).toHaveLength(before);
    expect(table.log.saves).toEqual([]);
    expect(table.log.searches).toEqual([]);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it('files a line and its offers under the beat that asked for them, however many went by while they waited', async () => {
    const gate = deferred();
    const step = vi.fn(async () => {
      const turn = step.mock.calls.length;
      if (turn === 1) await gate.promise;
      return reply(`Answer ${turn}.`, [turn === 1 ? 'Reanimate' : 'Dread Return']);
    });
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const pack = table.controller.revealAll('pack-1');
    await settle();
    const crowned = table.controller.crown(card('Jarad, Golgari Lich Lord'));
    // Two more beats while the crown's turn waits behind the pack's.
    await table.controller.add(PACK[2].id);
    await table.controller.add(PACK[4].id);
    expect(table.room().beat).toBe(4);
    gate.resolve();
    await Promise.all([pack, crowned]);
    const room = table.room();
    const second = linesOf(room, 'say').find(line => line.text === 'Answer 2.');
    expect(second.beat).toBe(2);
    expect(room.offers.map(offer => [room.cards[offer.cardId].name, offer.beat])).toEqual([['Reanimate', 1], ['Dread Return', 2]]);
  });

  it('is busy while the desk has work in hand, and answers a job that throws without stopping the next', async () => {
    const gate = deferred();
    const table = tableFor({ room: seated() });
    const real = table.deps.searchCatalogue;
    let broken = false;
    const controller = createHangoutController({
      getRoom: () => {
        if (broken) throw new Error('the store fell over');
        return table.store.getRoom();
      },
      dispatch: table.store.dispatch,
      deps: { ...table.deps, searchCatalogue: async (query, options) => { await gate.promise; return real(query, options); } }
    });
    const first = controller.openPack('brew');
    await settle();
    expect(controller.busy()).toBe(true);
    // The store throws under the job, half-way through it.
    broken = true;
    gate.resolve();
    expect(await first).toEqual({ ok: false, error: 'Something at the table went wrong. Nothing was changed.' });
    broken = false;
    expect(controller.busy()).toBe(false);
    expect(await controller.openPack('brew')).toMatchObject({ ok: true });
    expect(table.room().packs).toHaveLength(2);
  });

  it('opens a pack and saves the deck while a guest is still thinking', async () => {
    const gate = deferred();
    const step = vi.fn(() => gate.promise);
    const table = tableFor({ room: seated(), config: HOSTED, step });
    const turn = table.controller.revealAll('pack-1');
    await settle();
    const opened = await table.controller.openPack('brew');
    expect(opened.ok).toBe(true);
    expect(table.room().packs).toHaveLength(2);
    expect(await table.controller.search({ text: 'sol ring' }, { free: true })).toMatchObject({ ok: true });
    expect(table.phases).toEqual(['liliana:lead:thinking']);
    gate.resolve(reply('Done thinking.'));
    expect(await turn).toMatchObject({ spoke: true });
  });
});

// ─── The brief ──────────────────────────────────────────────────────────────

describe('dealing a brief', () => {
  it('asks the two questions the probe is made of, and keeps the brief off the room until it is shaken on', async () => {
    const table = tableFor({ room: roomFor(['liliana', 'jace'], 7) });
    const answer = await table.controller.dealBrief({ locked: { boundary: 'no-training-wheels', theme: 'zombies', twist: 'no-staples' } });
    expect(answer.ok).toBe(true);
    const { brief } = answer;
    expect(brief.title).toBe('No Training Wheels Zombies');
    expect(brief.redeals).toBe(0);
    expect(brief.probe).toEqual({ state: 'ok', commanders: 27, cards: 356 });
    const queries = probeQueries(brief.constraints);
    expect(table.log.searches).toEqual([{ query: queries.commanders, page: 1 }, { query: queries.cards, page: 1 }]);
    expect(table.controller.pendingBrief()).toBe(brief);
    expect(table.briefs).toEqual([brief]);
    // Not the room's yet: no rules, no probe. Only a pitch, from the script, by whoever likes it best.
    const room = table.room();
    expect(room.brief).toMatchObject({ title: '', constraints: [], probe: { state: 'idle' } });
    expect(linesOf(room, 'say')).toEqual([expect.objectContaining({ from: 'liliana', to: 'player', beat: 1 })]);
    expect(table.looks.map(look => look.kind)).toEqual(['brief', 'turn']);
    expect(room.ai.calls).toBe(0);
  });

  it('pitches the brief that was dealt, by name, though the room does not hold it yet', async () => {
    const pitches = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const table = tableFor({ room: roomFor(['liliana'], seed) });
      await table.controller.dealBrief({ locked: { boundary: 'two-dollar', theme: 'zombies', twist: 'no-staples' } });
      pitches.push(linesOf(table.room(), 'say')[0].text);
    }
    // Not every line of hers quotes the brief; the ones that do quote this one.
    expect(pitches.filter(text => text.includes('Two-Dollar Zombies')).length).toBeGreaterThan(0);
    expect(new Set(pitches).size).toBeGreaterThan(1);
  });

  it('deals another brief each time it is asked, and the same ones in the same room', async () => {
    const titles = async () => {
      const table = tableFor({ room: roomFor(['liliana'], 21) });
      const dealt = [];
      for (let n = 0; n < 4; n += 1) dealt.push((await table.controller.dealBrief()).brief);
      return dealt.map(brief => `${brief.title} / ${brief.parts.twist.title}`);
    };
    const first = await titles();
    expect(new Set(first).size).toBeGreaterThan(1);
    expect(await titles()).toEqual(first);
  });

  it('never deals a locked part again, and stops asking once the commanders alone settle it', async () => {
    // Mono-white on a black-green pool: one colourless legend could lead it, and the boundary is the reason.
    const stuck = tableFor({ room: roomFor(['liliana'], 3) });
    const { brief } = await stuck.controller.dealBrief({ locked: { boundary: 'mono-white', theme: 'zombies', twist: 'no-staples' } });
    expect(Object.values(brief.parts).map(part => part.key)).toEqual(['mono-white', 'zombies', 'no-staples']);
    expect(brief.probe).toEqual({ state: 'tight', commanders: 1, cards: null });
    expect(brief.redeals).toBe(0);
    // One search, not two: with nobody to lead the deck, the card count settles nothing.
    expect(stuck.log.searches).toHaveLength(1);
  });

  it('deals the part that makes a brief too tight again — the boundary for too few leaders, the twist for too few cards — twice at most', async () => {
    const redealt = { boundary: 0, twist: 0 };
    let tightAtTheEnd = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const table = tableFor({ room: roomFor(['liliana'], seed) });
      const first = dealBrief(seedFrom(table.room().seed, 'brief', 0), { locked: { theme: 'zombies' } });
      const { brief } = await table.controller.dealBrief({ locked: { theme: 'zombies' } });
      const where = `seed ${seed}`;
      expect(brief.parts.theme.key, where).toBe('zombies');
      expect(brief.redeals, where).toBeLessThanOrEqual(TABLE_LIMITS.briefRedeals);
      expect(table.log.searches.length, where).toBeLessThanOrEqual(2 * (1 + brief.redeals));
      expect(table.log.searches.length, where).toBeGreaterThan(brief.redeals);
      const moved = ['boundary', 'twist'].filter(family => brief.parts[family].key !== first.parts[family].key);
      // A part moves only by being dealt again, each redeal moves exactly one, and none ever deals back a part already tried.
      expect(moved.length, where).toBeLessThanOrEqual(brief.redeals);
      if (brief.redeals) expect(moved.length, where).toBeGreaterThanOrEqual(1);
      else expect(brief.parts, where).toEqual(first.parts);
      moved.forEach(family => { redealt[family] += 1; });
      if (brief.probe.state === 'tight') {
        tightAtTheEnd += 1;
        expect(brief.redeals, where).toBe(TABLE_LIMITS.briefRedeals);
      } else {
        expect(brief.probe, where).toMatchObject({ state: 'ok' });
        expect(brief.probe.commanders, where).toBeGreaterThanOrEqual(5);
        expect(brief.probe.cards, where).toBeGreaterThanOrEqual(150);
      }
      expect(brief.constraints, where).toEqual(dealBrief(0, { locked: brief.parts }).constraints);
    }
    // On this pool both kinds of trouble turn up, and dealing again gets most briefs out of it.
    expect(redealt.boundary).toBeGreaterThan(0);
    expect(redealt.twist).toBeGreaterThan(0);
    expect(tightAtTheEnd).toBeLessThan(10);
  });

  it('says it could not check when Scryfall is away — once — and deals and pitches all the same', async () => {
    const table = tableFor({ room: roomFor(['liliana'], 7) });
    table.goOffline();
    const first = (await table.controller.dealBrief()).brief;
    const second = (await table.controller.dealBrief()).brief;
    expect(first.probe).toEqual({ state: 'unknown', commanders: null, cards: null });
    expect(second.probe.state).toBe('unknown');
    expect(first.redeals + second.redeals).toBe(0);
    expect(notices(table.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
    expect(linesOf(table.room(), 'say')).toHaveLength(2);
    // Back, and gone again: that is news, and is said again.
    table.goOnline();
    expect((await table.controller.dealBrief()).brief.probe.state).not.toBe('unknown');
    table.goOffline();
    await table.controller.dealBrief();
    expect(notices(table.room())).toHaveLength(2);
  });

  it('makes the brief the room\'s on a handshake, with the probe\'s answer, and tells the screen it is no longer pending', async () => {
    const table = tableFor({ room: roomFor(['liliana', 'jace'], 7) });
    const { brief } = await table.controller.dealBrief({ locked: { boundary: 'two-dollar', theme: 'zombies', twist: 'no-staples' } });
    const before = table.room().transcript.length;
    expect(await table.controller.acceptBrief()).toEqual({ ok: true, spoke: false });
    const room = table.room();
    expect(room.brief.title).toBe('Two-Dollar Zombies');
    expect(room.brief.constraints).toEqual(brief.constraints);
    expect(room.brief.constraints.every(one => one.by === 'brief')).toBe(true);
    expect(room.brief.probe).toEqual(brief.probe);
    expect(table.controller.pendingBrief()).toBeNull();
    expect(table.briefs).toEqual([brief, null]);
    // The pitch was made when it was dealt; shaking on it is looked at, not pitched again.
    expect(room.transcript).toHaveLength(before);
    expect(table.looks.filter(look => look.kind === 'brief')).toHaveLength(2);
    expect(await table.controller.acceptBrief()).toMatchObject({ ok: false, error: 'There is no brief on the table to shake on.' });
  });

  it('puts a dealt brief away when the player would rather not, and the room is none the wiser', async () => {
    const table = tableFor({ room: roomFor(['liliana'], 7) });
    const { brief } = await table.controller.dealBrief();
    expect(await table.controller.skipBrief()).toEqual({ ok: true });
    expect(table.controller.pendingBrief()).toBeNull();
    expect(table.briefs).toEqual([brief, null]);
    expect(table.room().brief).toMatchObject({ title: '', constraints: [] });
    expect(await table.controller.acceptBrief()).toMatchObject({ ok: false });
    // A click handler's event is not a brief, whatever it is handed as.
    expect(await table.controller.acceptBrief({ type: 'click', target: {} })).toMatchObject({ ok: false });
    expect(await table.controller.skipBrief()).toEqual({ ok: true });
    expect(table.briefs).toHaveLength(2);
  });

  it('asks a connected model what it makes of the brief once it is agreed — and not before', async () => {
    const step = vi.fn(async () => ({ say: 'Zombies. I approve.', actions: [{ tool: 'rule', args: { kind: 'perCard', params: { max: 5 }, why: 'Keep it honest.' } }] }));
    const table = tableFor({ room: roomFor(['liliana'], 7), config: HOSTED, step });
    await table.controller.dealBrief({ locked: { boundary: 'no-training-wheels', theme: 'zombies', twist: 'no-staples' } });
    await table.controller.dealBrief({ locked: { boundary: 'no-training-wheels', theme: 'zombies', twist: 'no-staples' } });
    expect(step).not.toHaveBeenCalled();
    expect(await table.controller.acceptBrief()).toEqual({ ok: true, spoke: true });
    expect(step).toHaveBeenCalledTimes(1);
    expect(step.mock.calls[0][0]).toContain('The brief above has just been dealt.');
    const room = table.room();
    expect(linesOf(room, 'say').map(line => line.text).pop()).toBe('Zombies. I approve.');
    // A guest may offer a rule; only the player can make it one.
    const [offer] = openOffers(room);
    expect(offer).toMatchObject({ kind: 'rule', by: 'liliana', rule: { kind: 'perCard', params: { max: 5 }, by: 'liliana' } });
    expect(room.brief.constraints.some(one => one.kind === 'perCard')).toBe(false);
    expect(await table.controller.take(offer.id)).toEqual({ ok: true });
    expect(table.room().brief.constraints.find(one => one.kind === 'perCard')).toEqual({ kind: 'perCard', params: { max: 5 }, by: 'liliana' });
  });

  it('accepts a brief handed to it, and pitches it then if nobody has', async () => {
    const table = tableFor({ room: roomFor(['liliana'], 7) });
    const brief = dealBrief(99, { locked: { boundary: 'two-dollar', theme: 'graveyard', twist: 'no-staples' } });
    expect(await table.controller.acceptBrief(brief)).toEqual({ ok: true, spoke: true });
    expect(table.room().brief.title).toBe('Two-Dollar Graveyard');
    expect(linesOf(table.room(), 'say')).toHaveLength(1);
    expect(table.log.searches).toEqual([]);
  });

  it('sets and removes a rule by the player\'s hand, and moves what no longer fits to the Maybe board with the reason', async () => {
    const partly = fixtureWithin(['B', 'G']).filter(one => !isBasicLand(one));
    const table = tableFor({ room: roomWith({ commander: MEREN, main: cards('Sol Ring', 'Doubling Season', 'Cultivate') }) });
    expect(await table.controller.setRule(rule('perCard', { max: 5 }, 'somebody else'))).toEqual({ ok: true });
    let room = table.room();
    expect(room.brief.constraints).toEqual([{ kind: 'perCard', params: { max: 5 }, by: 'player' }]);
    expect(room.maybe).toEqual([{ cardId: card('Doubling Season').id, reason: expect.stringContaining('over the $5-a-card rule') }]);
    expect(await table.controller.setRule({ kind: 'no such rule' })).toMatchObject({ ok: false });
    expect(await table.controller.removeRule('perCard')).toEqual({ ok: true });
    expect(table.room().brief.constraints).toEqual([]);

    // "Engine-run only" is judged on what the engine index says, which only the controller can look up.
    const levels = Object.fromEntries(partly.map(one => [one.name, table.deps.supportOf(one).level]));
    const none = partly.find(one => levels[one.name] === 'none');
    const full = partly.find(one => levels[one.name] === 'full' && one.id !== SOL_RING.id);
    const engine = tableFor({ room: roomWith({ commander: MEREN, main: [none, full] }) });
    await engine.controller.setRule(rule('engineOnly'));
    room = engine.room();
    expect(engine.store.actions[0].supports).toMatchObject({ [none.id]: 'none', [full.id]: 'full' });
    expect(room.maybe.map(item => item.cardId)).toEqual([none.id]);
    expect(room.deck.entries.map(entry => entry.cardId)).toEqual([full.id]);
  });

  it('probes the room\'s own rules on request', async () => {
    const table = tableFor({ room: roomWith({ rules: [rule('colors', { identity: ['W'] })] }) });
    expect(await table.controller.probe()).toEqual({ ok: true, probe: { state: 'tight', commanders: 1, cards: null } });
    expect(table.store.actions.map(action => action.probe?.state)).toEqual(['checking', 'tight']);
    expect(table.room().brief.probe).toEqual({ state: 'tight', commanders: 1, cards: null });
  });
});

// ─── Packs ──────────────────────────────────────────────────────────────────

describe('opening packs', () => {
  const crowned = (more = {}) => roomWith({ guests: ['liliana', 'nissa'], commander: MEREN, ...more });

  it('fetches a Brew pack\'s lists once — one for each role and one for the theme — and never asks again', async () => {
    const table = tableFor({ room: crowned() });
    const first = await table.controller.openPack('brew');
    expect(first.ok).toBe(true);
    expect(table.log.searches.map(search => search.query)).toEqual([
      'legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low',
      'legal:commander id<=bg otag:draw -t:land -t:basic prefer:usd-low',
      'legal:commander id<=bg otag:removal -t:land -t:basic prefer:usd-low',
      'legal:commander id<=bg otag:board-wipe -t:land -t:basic prefer:usd-low',
      'legal:commander id<=bg t:land -is:transform -t:basic prefer:usd-low',
      'legal:commander id<=bg otag:win-condition -t:land -t:basic prefer:usd-low',
      'legal:commander id<=bg -t:basic prefer:usd-low'
    ]);
    // The signpost is the commander's own synergy list: one page, one name lookup.
    expect(table.log.pages).toEqual([{ name: 'Meren of Clan Nel Toth', options: {} }]);
    expect(table.log.lookups).toHaveLength(1);
    const asked = { searches: table.log.searches.length, pages: table.log.pages.length, lookups: table.log.lookups.length };
    for (let n = 0; n < 4; n += 1) expect((await table.controller.openPack('brew')).ok).toBe(true);
    expect({ searches: table.log.searches.length, pages: table.log.pages.length, lookups: table.log.lookups.length }).toEqual(asked);
  });

  it('asks once for a commander\'s synergy page, and deals without one when EDHREC has none', async () => {
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: card('Jarad, Golgari Lich Lord') }) });
    const first = await table.controller.openPack('brew');
    const second = await table.controller.openPack('brew');
    // No such page is still no such page a minute later: it is not asked for with every pack.
    expect(table.log.pages).toEqual([{ name: 'Jarad, Golgari Lich Lord', options: {} }]);
    expect(table.log.lookups).toEqual([]);
    expect(first.short).toEqual(['signpost']);
    expect(second.short).toEqual(['signpost']);
    // The slot is filled from the theme list, and says so: a label is a fact.
    expect(first.pack.slots).toHaveLength(15);
    expect(first.pack.slots[14].slot).toBe('theme');
    // An answer that never came is asked for again.
    const asked = vi.fn(async () => ({ ok: false, reason: 'network' }));
    const away = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN }), deps: { fetchCommanderPage: asked } });
    await away.controller.openPack('brew');
    await away.controller.openPack('brew');
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('deals fifteen cards in the pack\'s own order, the signpost last and from the commander\'s synergy list', async () => {
    const table = tableFor({ room: crowned() });
    const { pack, packId, short } = await table.controller.openPack('brew');
    const room = table.room();
    expect(pack).toMatchObject({ id: packId, kind: 'brew', label: 'Brew pack', by: null, setCode: null, revealed: 0 });
    expect(pack.seed).toBe(seedFrom(room.seed, 'pack', 0));
    expect(pack.slots).toHaveLength(15);
    expect(short).toEqual([]);
    expect(pack.slots.map(slot => slot.slot)).toEqual([
      'theme', 'theme', 'theme', 'theme', 'ramp', 'ramp', 'draw', 'draw', 'removal', 'removal', 'wipe', 'land', 'win', 'deepcut', 'signpost'
    ]);
    const synergy = new Set(MEREN_PAGE.lists.flatMap(list => list.cards.map(one => one.name)));
    const last = room.cards[pack.slots[14].cardId];
    expect(synergy.has(last.frontName)).toBe(true);
    // With no theme in the brief, the theme slots hold the colours' cards that have no job — the role slots cover the rest.
    expect(pack.slots.slice(0, 4).map(slot => roleOf(room.cards[slot.cardId]))).toEqual(['other', 'other', 'other', 'other']);
    expect(pack.slots.slice(4, 13).map(slot => roleOf(room.cards[slot.cardId]))).toEqual(['ramp', 'ramp', 'draw', 'draw', 'removal', 'removal', 'wipe', 'land', 'win']);
    // In the pool from the moment it opens; turned over by the player.
    expect(room.pool).toEqual(pack.slots.map(slot => slot.cardId));
    expect(table.log.saves).toHaveLength(1);
  });

  it('never rations packs, and never deals a card twice or one the deck already holds', async () => {
    const table = tableFor({ room: crowned({ main: cards('Sol Ring', 'Cultivate', 'Blood Artist') }) });
    const seen = new Set(deckCardsOf(table.room()).map(seat => keyOf(seat.card)));
    let dealt = 0;
    for (let n = 0; n < 8; n += 1) {
      const opened = await table.controller.openPack('brew');
      expect(opened.ok, `pack ${n}`).toBe(true);
      for (const slot of opened.pack.slots) {
        const key = keyOf(table.room().cards[slot.cardId]);
        expect(seen.has(key), table.room().cards[slot.cardId].name).toBe(false);
        seen.add(key);
        dealt += 1;
      }
    }
    expect(dealt).toBeGreaterThan(100);
    expect(table.room().packs).toHaveLength(8);
    expect(new Set(table.room().packs.map(pack => pack.seed)).size).toBe(8);
  });

  it('applies the brief to the lists it holds, not to the question it asked', async () => {
    const table = tableFor({ room: crowned({ rules: [rule('perCard', { max: 1 }), rule('rarity', { max: 'uncommon' })] }) });
    const { pack } = await table.controller.openPack('brew');
    const dealt = pack.slots.map(slot => table.room().cards[slot.cardId]);
    expect(dealt.length).toBeGreaterThan(8);
    expect(dealt.every(one => priceOf(one) !== null && priceOf(one) <= 1 && ['common', 'uncommon'].includes(one.rarity))).toBe(true);
    expect(table.log.searches.every(search => !/usd<=|r<=/.test(search.query))).toBe(true);
    // A looser brief deals from the very same lists: nothing is fetched again.
    const asked = table.log.searches.length;
    await table.controller.removeRule('perCard');
    await table.controller.removeRule('rarity');
    const loose = await table.controller.openPack('brew');
    expect(table.log.searches).toHaveLength(asked);
    expect(loose.pack.slots.map(slot => table.room().cards[slot.cardId]).some(one => priceOf(one) > 1)).toBe(true);
  });

  it('deals with thrift under a deck budget: nothing dearer than a few times what a seat can spend', async () => {
    const table = tableFor({ room: crowned({ rules: [rule('budget', { total: 50 })] }) });
    // Fifty dollars less the commander, over sixty-two spell seats, three times over: under five dollars a card.
    const { pack } = await table.controller.openPack('brew');
    const dealt = pack.slots.map(slot => table.room().cards[slot.cardId]);
    expect(dealt.length).toBeGreaterThan(8);
    expect(Math.max(...dealt.map(priceOf))).toBeLessThanOrEqual(3);
    expect(TABLE_LIMITS.thrift).toBe(3);
    // The same for what a guest is dealt to choose from: the cap is in the question.
    await table.controller.ask('ramp');
    expect(table.log.searches[table.log.searches.length - 1].query).toBe('legal:commander id<=bg usd<=50 otag:ramp -t:land usd<=3 -t:basic prefer:usd-low');
    expect(table.room().spread.ask).toEqual({ role: 'ramp' });
    expect(table.room().spread.cards.every(slot => priceOf(table.room().cards[slot.cardId]) <= 3)).toBe(true);
    // With no budget in the brief there is no thrift: a pack may hold a dear card, and a search names no price.
    const free = tableFor({ room: crowned() });
    await free.controller.ask('ramp');
    expect(free.log.searches[0].query).toBe('legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low');
  });

  it('tightens its thrift as the money goes: what is left, over the seats still empty', async () => {
    // Forty of the fifty dollars are spent on three cards. Ten are left for fifty-nine seats.
    const dear = cards('Craterhoof Behemoth', 'Azusa, Lost but Seeking');
    const table = tableFor({ room: crowned({ main: dear, rules: [rule('budget', { total: 50 })] }) });
    const spent = [MEREN, ...dear].reduce((sum, one) => sum + priceOf(one), 0);
    expect(spent).toBeGreaterThan(40);
    expect(spent).toBeLessThan(45);
    await table.controller.ask('ramp');
    expect(table.log.searches[0].query).toBe('legal:commander id<=bg usd<=10 otag:ramp -t:land usd<=0.5 -t:basic prefer:usd-low');
    const { pack } = await table.controller.openPack('brew');
    expect(pack.slots.every(slot => priceOf(table.room().cards[slot.cardId]) <= 0.5)).toBe(true);
    // Thrift narrows what is dealt, never what the player may add with what is left.
    expect(await table.controller.add(card('Victimize'))).toEqual({ ok: true });
  });

  it('opens a Legends pack of five before a commander: three on the brief\'s theme when it has one, none dearer than a third of a budget', async () => {
    const themed = tableFor({ room: roomWith({ guests: ['liliana'], rules: [rule('tribe', { type: 'zombie', goal: 25 }), rule('budget', { total: 30 })] }) });
    const { pack } = await themed.controller.openPack('legends');
    const legends = pack.slots.map(slot => themed.room().cards[slot.cardId]);
    expect(pack).toMatchObject({ kind: 'legends', label: 'Legends pack' });
    expect(pack.slots.every(slot => slot.slot === 'legend')).toBe(true);
    expect(legends).toHaveLength(5);
    expect(legends.every(one => priceOf(one) <= 10)).toBe(true);
    expect(themed.log.searches.map(search => search.query)).toEqual([
      'legal:commander usd<=30 (t:/\\bzombie\\b/ or o:/\\bzombie\\b/ or o:/\\bzombies\\b/) is:commander -t:basic prefer:usd-low',
      'legal:commander usd<=30 is:commander -t:basic prefer:usd-low'
    ]);
    const zombies = legends.filter(one => /\bZombie\b/.test(`${one.typeLine} ${one.rulesText}`));
    expect(zombies.length).toBeGreaterThanOrEqual(1);
    expect(zombies.length).toBeLessThanOrEqual(3);
    // A legend on the theme is not dealt a second time among the rest.
    expect(new Set(legends.map(keyOf)).size).toBe(5);
    // A second pack is five more, from the lists already in hand.
    const again = await themed.controller.openPack('legends');
    expect(themed.log.searches).toHaveLength(2);
    expect(again.pack.slots.some(slot => pack.slots.some(one => one.cardId === slot.cardId))).toBe(false);
    // Pack after pack, no legend dearer than a third of the money — though the pool holds several the budget itself would allow.
    const within = fixtureCards().filter(one => one.legalCommander === 'legal' && /\bLegendary\b/.test(one.typeLine) && /\bCreature\b/.test(one.typeLine));
    expect(within.filter(one => priceOf(one) > 10 && priceOf(one) <= 30).length).toBeGreaterThanOrEqual(4);
    for (let n = 0; n < 2; n += 1) await themed.controller.openPack('legends');
    const every = themed.room().packs.flatMap(one => one.slots.map(slot => themed.room().cards[slot.cardId]));
    expect(every.length).toBeGreaterThanOrEqual(15);
    expect(every.every(one => priceOf(one) <= 10)).toBe(true);
    expect(new Set(every.map(keyOf)).size).toBe(every.length);
    // Where the theme's legends are most of the legends there are, none is dealt on both counts.
    for (let seed = 1; seed <= 12; seed += 1) {
      const narrow = tableFor({ room: roomWith({ guests: ['liliana'], seed, rules: [rule('colors', { identity: ['B'] }), rule('theme', { key: 'sacrifice', goal: 20 })] }) });
      const opened = await narrow.controller.openPack('legends');
      const ids = opened.pack.slots.map(slot => slot.cardId);
      expect(new Set(ids).size, `seed ${seed}`).toBe(ids.length);
      expect(ids.length, `seed ${seed}`).toBe(5);
    }
  });

  it('opens a guest\'s own pack: their name on it, their loves in the theme slots', async () => {
    const table = tableFor({ room: crowned() });
    const { pack } = await table.controller.openPack('guest', { by: 'nissa' });
    expect(pack).toMatchObject({ kind: 'guest', label: 'Nissa\'s pack', by: 'nissa' });
    expect(pack.slots).toHaveLength(15);
    // Nissa brings landfall — her four theme cards are hers — and the room's own lists fill the jobs.
    expect(table.log.searches.map(search => search.query)).toContain('legal:commander id<=bg (otag:landfall or otag:synergy-land or otag:lands-matter) -t:basic prefer:usd-low');
    const dealt = pack.slots.map(slot => ({ ...slot, card: table.room().cards[slot.cardId] }));
    expect(dealt.slice(0, 4).map(slot => [slot.slot, matchesTheme(slot.card, 'landfall')])).toEqual([['theme', true], ['theme', true], ['theme', true], ['theme', true]]);
    expect(dealt.slice(4, 6).map(slot => roleOf(slot.card))).toEqual(['ramp', 'ramp']);
    expect(await table.controller.openPack('guest', { by: 'chandra' })).toEqual({ ok: false, error: 'That guest is not at the table.' });
    const first = await table.controller.openPack('guest');
    expect(first.pack).toMatchObject({ by: 'liliana', label: 'Liliana\'s pack' });
  });

  it('opens a simulated pack of a set from that set\'s own pool, whatever the brief says', async () => {
    const table = tableFor({ room: crowned({ rules: [rule('perCard', { max: 0.5 })] }) });
    const progress = vi.fn();
    const opened = await table.controller.openPack('set', { setCode: 'MSC', onProgress: progress });
    expect(opened.ok).toBe(true);
    expect(table.log.pools).toEqual(['msc']);
    expect(table.log.searches).toEqual([]);
    const dealt = opened.pack.slots.map(slot => table.room().cards[slot.cardId]);
    expect(opened.pack).toMatchObject({ kind: 'set', setCode: 'msc', label: dealt[0].setName });
    expect(dealt.every(one => one.set === 'msc' && !isBasicLand(one))).toBe(true);
    expect(new Set(dealt.map(keyOf)).size).toBe(dealt.length);
    expect(dealt.some(one => priceOf(one) > 0.5)).toBe(true);
    expect((await table.controller.openPack('set', { setCode: 'msc', label: 'A Set By Any Other Name' })).pack.label).toBe('A Set By Any Other Name');
    expect(await table.controller.openPack('set', { setCode: 'not a code!' })).toEqual({ ok: false, error: 'That is not a set code.' });
    expect(await table.controller.openPack('set', { setCode: 'zzz' })).toMatchObject({ ok: false, error: 'That set has no booster cards on record.' });
    expect(await table.controller.openPack('booster')).toEqual({ ok: false, error: 'There is no pack of that kind.' });
  });

  it('says once that Scryfall is away, however many packs are tried — and the shelf pack still opens', async () => {
    // The shelf is dealt as it lies: a brief nothing on it could pass, and a card outside the colours.
    const shelf = cards('Sol Ring', 'Cultivate', 'Blood Artist', 'Animate Dead', 'Victimize', 'Counterspell', 'Swamp');
    const table = tableFor({ room: crowned({ rules: [rule('perCard', { max: 0.01 })] }), shelf });
    table.goOffline();
    for (const kind of ['brew', 'brew', 'legends', 'guest']) {
      expect(await table.controller.openPack(kind), kind).toEqual({ ok: false, error: 'Scryfall is not answering. Your pool, your deck and the shelf pack still work.' });
    }
    expect(await table.controller.openPack('set', { setCode: 'msc' })).toMatchObject({ ok: false, error: 'Scryfall did not answer.' });
    expect(notices(table.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
    expect(table.room().packs).toEqual([]);

    const searches = table.log.searches.length;
    const opened = await table.controller.openPack('shelf');
    expect(opened.ok).toBe(true);
    expect(opened.pack).toMatchObject({ kind: 'shelf', label: 'Shelf pack' });
    // Every card on the shelf but the basic land, and not one request to deal them.
    expect(opened.pack.slots.map(slot => table.room().cards[slot.cardId].name).sort()).toEqual(shelf.filter(one => !isBasicLand(one)).map(one => one.name).sort());
    expect(table.log.searches).toHaveLength(searches);
    expect(opened.short).toEqual(['shelf']);
    // A set that could not be fetched is Scryfall's absence too, whichever pack finds it out first.
    const setFirst = tableFor({ room: crowned() });
    setFirst.goOffline();
    expect(await setFirst.controller.openPack('set', { setCode: 'msc' })).toEqual({ ok: false, error: 'Scryfall did not answer.', paused: false });
    expect(notices(setFirst.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
    // A bare shelf is said plainly; it is not Scryfall's doing.
    const bare = tableFor({ room: crowned() });
    expect(await bare.controller.openPack('shelf')).toEqual({ ok: false, error: 'The shelf is bare. It holds the built-in decks\' cards once one of them has been played.' });
    expect(notices(bare.room())).toEqual(['The shelf is bare. It holds the built-in decks\' cards once one of them has been played.']);
  });

  it('says so when the brief leaves a pack short, and when there is nothing left to deal at all', async () => {
    // One set's worth of the pool: a handful of cards in these colours.
    const table = tableFor({ room: crowned({ rules: [rule('sets', { codes: ['dsc'] })] }) });
    const short = await table.controller.openPack('brew');
    expect(short.ok).toBe(true);
    expect(short.pack.slots.length).toBeGreaterThan(0);
    expect(short.pack.slots.length).toBeLessThan(15);
    expect(short.pack.slots.every(slot => table.room().cards[slot.cardId].set === 'dsc')).toBe(true);
    expect(short.short.length).toBeGreaterThan(0);
    expect(notices(table.room())).toEqual(['That pack came up short: the brief leaves few cards to deal.']);
    let opened = short;
    for (let n = 0; n < 12 && opened.ok; n += 1) opened = await table.controller.openPack('brew');
    expect(opened).toEqual({ ok: false, error: 'Every card that fits the brief has been opened already, so there is nothing left to deal.' });
    expect(notices(table.room()).pop()).toBe('Every card that fits the brief has been opened already, so there is nothing left to deal.');
  });

  it('goes one page deeper into a list the brief has thinned — the page past the rank it asks for — and only once', async () => {
    // No commander and no colours: the plain list is the whole pool, three pages of it, most played first.
    const plain = (table) => table.log.searches.filter(search => search.query === 'legal:commander -t:basic prefer:usd-low').map(search => search.page);
    // Nothing but a land starts with Z. The next page down is asked for, found no better, and not asked for again.
    const letter = tableFor({ room: roomWith({ guests: ['liliana'], rules: [rule('initial', { letter: 'Z' })] }) });
    await letter.controller.openPack('brew');
    expect(plain(letter)).toEqual([1, 2]);
    const asked = letter.log.searches.length;
    await letter.controller.openPack('brew');
    await letter.controller.openPack('brew');
    expect(letter.log.searches).toHaveLength(asked);
    expect(plain(letter)).toEqual([1, 2]);

    // "Nothing from the top twenty thousand": two thirds of the way down a list of four hundred is its last page, not its second.
    const deep = tableFor({ room: roomWith({ guests: ['liliana'], rules: [rule('deepCuts', { minRank: 20000 })] }) });
    const opened = await deep.controller.openPack('brew');
    expect(opened.ok).toBe(true);
    expect(plain(deep)).toEqual([1, 3]);
    const dealt = opened.pack.slots.map(slot => deep.room().cards[slot.cardId]);
    expect(dealt.length).toBeGreaterThan(0);
    expect(dealt.every(one => one.edhrecRank === null || one.edhrecRank > 20000)).toBe(true);
    // A list with enough on it for the brief is not paged at all.
    const easy = tableFor({ room: roomWith({ guests: ['liliana'] }) });
    await easy.controller.openPack('brew');
    expect(plain(easy)).toEqual([1]);
  });

  it('asks again in plain words when a tag brings nothing back', async () => {
    const table = tableFor({ room: crowned() });
    const real = table.deps.searchCatalogue;
    const controller = createHangoutController({
      ...table.store,
      // Tagger's slugs drift: this one has stopped matching anything.
      deps: { ...table.deps, searchCatalogue: async (query, options) => (query.includes('otag:ramp') ? { ok: true, cards: [], total: 0, hasMore: false } : real(query, options)) }
    });
    const opened = await controller.openPack('brew');
    expect(opened.ok).toBe(true);
    expect(table.log.searches.map(search => search.query)).toContain(
      'legal:commander id<=bg (o:"{T}: add" or o:"mana of any" or o:"additional land" or (o:"land card" o:"onto the battlefield")) -t:land -t:basic prefer:usd-low'
    );
    expect(opened.pack.slots.filter(slot => slot.slot === 'ramp')).toHaveLength(2);
    expect(opened.short).toEqual([]);
  });

  it('goes on opening full packs beside a full deck: a pack is for looking at', async () => {
    const spells = fixtureWithin(['B', 'G']).filter(one => roleOf(one) !== 'land' && one.id !== MEREN.id);
    const built = [62, 65].map(n => roomWith({ guests: ['liliana'], commander: MEREN, main: spells.slice(0, n) })).find(room => deckCount(room) + landTarget(room) === 100);
    const table = tableFor({ room: built });
    await table.controller.fillBasics();
    expect(deckCount(table.room())).toBe(100);
    const opened = await table.controller.openPack('brew');
    expect(opened.ok).toBe(true);
    expect(opened.pack.slots).toHaveLength(15);
    // Not one of them could be added — the deck is full — and every one of them may be looked at.
    expect(opened.pack.slots.every(slot => !admitCard(table.room().cards[slot.cardId], table.room(), { source: 'player' }).ok)).toBe(true);
  });
});

// ─── The deck, by the player's own hand ─────────────────────────────────────

describe('the deck by the player\'s own hand', () => {
  it('crowns a commander from anywhere, has a guest speak to it, and deals the table something to go with it', async () => {
    const table = tableFor({ room: roomFor(['liliana']) });
    // Not a card the room has ever held: it is found in what the session has seen.
    expect(await table.controller.crown(MEREN.id)).toEqual({ ok: true, spoke: true });
    const room = table.room();
    expect(commanderOf(room)).toEqual(MEREN);
    expect(typesOf(table.store).slice(0, 2)).toEqual(['deck/crown', 'beat/next']);
    expect(table.store.actions[0]).toMatchObject({ cardId: MEREN.id, by: 'player', source: 'player', override: false, support: 'full', cards: [MEREN] });
    expect(room.spread.source).toBe('edhrec');
    expect(table.phases).toEqual(['liliana:lead:dealing', 'liliana:lead:thinking', 'liliana:lead:done']);
    expect(linesOf(room, 'say')).toHaveLength(1);
  });

  it('answers with the gate\'s own refusal, and does not count a beat for a thing that did not happen', async () => {
    const table = tableFor({ room: roomWith({ commander: MEREN, rules: [rule('perCard', { max: 1 })] }) });
    const notALeader = await table.controller.crown(SOL_RING);
    expect(notALeader).toMatchObject({ ok: false, refusal: { code: 'not-a-commander', overridable: false } });
    expect(notALeader.error).toBe(notALeader.refusal.reason);
    const offColour = await table.controller.add(card('Counterspell'));
    expect(offColour).toMatchObject({ ok: false, refusal: { code: 'identity', overridable: false } });
    const dear = await table.controller.add(card('Doubling Season'));
    expect(dear).toMatchObject({ ok: false, refusal: { code: 'perCard', overridable: true } });
    expect(await table.controller.add('no-such-card-id')).toEqual({ ok: false, error: 'The room does not know that card.' });
    expect(table.room().beat).toBe(0);
    expect(table.looks).toEqual([]);
    expect(deckCount(table.room())).toBe(1);

    // "Add anyway" is the player's alone, and the room writes it down.
    expect(await table.controller.add(card('Doubling Season'), { override: true, role: 'win' })).toEqual({ ok: true });
    const room = table.room();
    expect(room.deck.entries).toEqual([expect.objectContaining({ cardId: card('Doubling Season').id, by: 'player', role: 'win' })]);
    expect(room.brief.exceptions).toContainEqual({ cardId: card('Doubling Season').id, kinds: ['perCard'] });
    expect(room.refusal).toBeNull();
    expect(room.beat).toBe(1);
  });

  it('takes a guest\'s offer as the player and passes one on, and both are remembered', async () => {
    const pack = cards('Animate Dead', 'Victimize', 'Cultivate', 'Blood Artist', 'Llanowar Elves');
    const table = tableFor({ room: roomReducer(roomWith({ guests: ['liliana'], commander: MEREN }), packOf('pack-1', pack)) });
    await table.controller.revealAll('pack-1');
    const [first, second] = openOffers(table.room());
    expect(await table.controller.take(first.id)).toEqual({ ok: true });
    expect(await table.controller.pass(second.id)).toEqual({ ok: true });
    const room = table.room();
    expect(room.deck.entries).toEqual([expect.objectContaining({ cardId: first.cardId, by: 'liliana', why: first.why })]);
    expect(room.steer.likes).toEqual([keyOf(room.cards[first.cardId])]);
    expect(room.steer.dislikes).toEqual([keyOf(room.cards[second.cardId])]);
    expect(await table.controller.take(first.id)).toEqual({ ok: false, error: 'That offer is no longer on the table.' });
    expect(await table.controller.pass(first.id)).toEqual({ ok: false });
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'turn', 'add']);
    // Taking a card out of the deck is watched; clearing one off the Maybe board is nobody's business.
    table.store.dispatch(act.deckMaybe({ cardId: pack[2].id, reason: 'Later, perhaps.' }));
    expect(await table.controller.remove(pack[2].id)).toEqual({ ok: true });
    expect(table.room().maybe).toEqual([]);
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'turn', 'add']);
    expect(await table.controller.remove(first.cardId)).toEqual({ ok: true });
    expect(table.looks.map(look => look.kind)).toEqual(['pack', 'turn', 'add', 'cut']);
  });

  it('tells the gate what the engine index says of the card in hand, since a reducer cannot look it up', async () => {
    const table = tableFor({ room: roomWith({ commander: MEREN, rules: [rule('engineOnly')] }) });
    const pool = fixtureWithin(['B', 'G']).filter(one => !isBasicLand(one) && one.id !== MEREN.id);
    const judged = pool.find(one => table.deps.supportOf(one).level === 'none');
    const run = pool.find(one => table.deps.supportOf(one).level === 'full');
    const refused = await table.controller.add(judged);
    expect(refused).toMatchObject({ ok: false, refusal: { code: 'engineOnly', overridable: true } });
    expect(refused.error).toBe(`${judged.frontName} needs the AI judge — the brief is engine-run cards only.`);
    expect(table.store.actions[0]).toMatchObject({ type: 'deck/add', support: 'none' });
    expect(await table.controller.add(run)).toEqual({ ok: true });
    expect(table.store.actions.find(action => action.cardId === run.id)).toMatchObject({ support: 'full' });
    // With no index to ask, nothing is measured: the player is not refused on a guess.
    const blind = tableFor({ room: roomWith({ commander: MEREN, rules: [rule('engineOnly')] }), deps: { supportOf: () => { throw new Error('no index'); } } });
    expect(await blind.controller.add(judged)).toEqual({ ok: true });
    expect(blind.store.actions[0]).toMatchObject({ support: 'unknown' });
  });

  it('goes on when the screen\'s own callbacks throw', async () => {
    const store = storeOf(roomReducer(roomWith({ guests: ['liliana'], commander: MEREN }), packOf('pack-1', cards('Animate Dead', 'Victimize', 'Cultivate'))));
    const boom = () => { throw new Error('the screen fell over'); };
    const controller = createHangoutController({ ...store, deps: worldOf().deps, onPresence: boom, onTurn: boom, onBrief: boom });
    expect(await controller.revealAll('pack-1')).toMatchObject({ ok: true, spoke: true });
    expect(await controller.dealBrief()).toMatchObject({ ok: true });
    expect(await controller.acceptBrief()).toMatchObject({ ok: true });
    expect(linesOf(store.getRoom(), 'say').length).toBeGreaterThanOrEqual(2);
  });
});

// ─── Finishing, saving, playing ─────────────────────────────────────────────

describe('finishing a deck and leaving with it', () => {
  // A deck one click from done: a commander, its spells, and exactly the lands it is still owed.
  const SPELLS = fixtureWithin(['B', 'G']).filter(one => roleOf(one) !== 'land' && one.id !== MEREN.id);
  const nearly = () => [62, 65]
    .map(n => roomWith({ guests: ['liliana', 'jace'], commander: MEREN, main: SPELLS.slice(0, n), title: 'A Test Night' }))
    .find(room => deckCount(room) + landTarget(room) === 100);
  const OWED = 100 - deckCount(nearly());

  it('hands out the basics the deck is owed, split by its colours, from cards it looks up once', async () => {
    const table = tableFor({ room: nearly() });
    const answer = await table.controller.fillBasics();
    expect(answer.ok).toBe(true);
    expect(answer.added).toBe(OWED);
    expect(answer.basics.B + answer.basics.G).toBe(OWED);
    expect(answer.basics.B).toBeGreaterThan(0);
    expect(answer.basics.G).toBeGreaterThan(0);
    expect(table.log.lookups).toEqual([['Swamp', 'Forest']]);
    const room = table.room();
    expect(deckCount(room)).toBe(100);
    expect(deckLegality(room).legal).toBe(true);
    expect(room.deck.entries.filter(entry => isBasicLand(room.cards[entry.cardId])).map(entry => [room.cards[entry.cardId].name, entry.qty, entry.by])).toEqual([
      ['Swamp', answer.basics.B, 'auto'], ['Forest', answer.basics.G, 'auto']
    ]);
    // Handed out is saved; nothing more is owed, and asking again hands out nothing and looks nothing up.
    expect(table.log.saves).toEqual([room]);
    expect(await table.controller.fillBasics()).toMatchObject({ ok: true, added: 0 });
    expect(table.log.lookups).toHaveLength(1);
    expect(table.log.saves).toHaveLength(1);

    // A room that already holds its basics hands out those printings, and asks nobody for them.
    const stocked = tableFor({ room: [SWAMP, FOREST].reduce((held, one) => roomReducer(held, act.deckAdd({ cardId: one.id, cards: [one], role: 'land' })), nearly()) });
    expect(await stocked.controller.fillBasics()).toMatchObject({ ok: true, added: OWED - 2 });
    expect(stocked.log.lookups).toEqual([]);
    expect(deckCount(stocked.room())).toBe(100);
    expect(stocked.room().deck.entries.filter(entry => isBasicLand(stocked.room().cards[entry.cardId])).map(entry => entry.cardId)).toEqual([SWAMP.id, FOREST.id]);
  });

  it('takes the basics off the shelf when Scryfall is away, and says what it could not hand out when there are none', async () => {
    // A session that has never met a basic land, and cannot ask for one: the shelf has them.
    const unmet = fixtureCards().filter(one => !isBasicLand(one));
    const shelved = tableFor({ room: nearly(), shelf: [SWAMP, FOREST], cards: unmet });
    shelved.goOffline();
    expect(await shelved.controller.fillBasics()).toMatchObject({ ok: true, added: OWED });
    expect(deckCount(shelved.room())).toBe(100);
    expect(deckLegality(shelved.room()).legal).toBe(true);

    // And with a bare shelf too, the room says what it could not fetch — as a thing
    // about the network, in its own words, and not as the reducer's "no Swamp to hand out".
    const bare = tableFor({ room: nearly(), cards: unmet });
    bare.goOffline();
    const refused = await bare.controller.fillBasics();
    const said = 'The room could not fetch Swamp and Forest just now, so no basic lands were handed out. Try Fill basics again in a moment.';
    expect(refused).toMatchObject({ ok: false, added: 0, error: said });
    expect(refused.refusal).toBeUndefined();
    expect(bare.room().refusal).toBe(null);
    expect(notices(bare.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.', said]);
    expect(deckCount(bare.room())).toBe(100 - OWED);
  });

  it('will not guess at basics or fill a deck before there is a commander to build round', async () => {
    const table = tableFor({ room: roomWith({ main: [SOL_RING] }) });
    expect(await table.controller.fillBasics()).toEqual({ ok: false, error: 'Crown a commander first, so the room knows which basic lands to hand out.', added: 0 });
    // Asked again straight away, the answer is the same and the notice is not said twice running.
    expect(await table.controller.fillBasics()).toMatchObject({ ok: false, added: 0 });
    expect(await table.controller.finishForMe()).toEqual({ ok: false, error: 'Crown a commander first — the deck is filled round it.', added: 0 });
    expect(notices(table.room())).toEqual([
      'Crown a commander first, so the room knows which basic lands to hand out.', 'Crown a commander first — the deck is filled round it.'
    ]);
    expect(deckCount(table.room())).toBe(1);
  });

  it('finishes a deck from the table and, where the table runs out, from the whole pool inside the brief', async () => {
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN, rules: [rule('perCard', { max: 2 })], pool: cards('Blood Artist', 'Cultivate', 'Victimize') }) });
    const answer = await table.controller.finishForMe();
    expect(answer.ok).toBe(true);
    const room = table.room();
    expect(answer.added).toBe(deckCount(room) - 1);
    expect(answer.added).toBeGreaterThan(50);
    // Three cards were on the table. The rest were looked for a row at a time, each inside the two-dollar rule.
    expect(table.log.searches.length).toBeGreaterThanOrEqual(6);
    expect(table.log.searches.every(search => search.query.startsWith('legal:commander id<=bg usd<=2 '))).toBe(true);
    expect(room.deck.entries.every(entry => entry.by === 'auto' && entry.why && priceOf(room.cards[entry.cardId]) <= 2)).toBe(true);
    // Of the three on the table, the one over two dollars stays there.
    expect(room.deck.entries.some(entry => entry.cardId === card('Victimize').id)).toBe(true);
    expect(room.deck.entries.some(entry => entry.cardId === card('Blood Artist').id)).toBe(false);
    const lands = skeletonFor(room).find(row => row.role === 'land');
    expect(notices(room)).toEqual([`Finished for you: ${answer.added} cards added. Fill basics hands out the ${lands.want - lands.have} lands still owed.`]);
    expect(room.refusal).toBeNull();
    expect(room.brief.exceptions).toEqual([{ cardId: MEREN.id, kinds: ['perCard'] }]);
  });

  it('finishes from the table alone when Scryfall is away: what was opened is still there to seat', async () => {
    const opened = cards('Blood Artist', 'Cultivate', 'Victimize', 'Sol Ring', 'Llanowar Elves', 'Counterspell');
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN, pool: opened }) });
    table.goOffline();
    const answer = await table.controller.finishForMe();
    expect(answer).toMatchObject({ ok: true, added: 5 });
    const room = table.room();
    // Everything opened that the commander's colours allow, and nothing else: there was nowhere else to look.
    expect(room.deck.entries.map(entry => room.cards[entry.cardId].name).sort()).toEqual(['Blood Artist', 'Cultivate', 'Llanowar Elves', 'Sol Ring', 'Victimize']);
    expect(notices(room)).toEqual([
      'Scryfall is not answering. Your pool, your deck and the shelf pack still work.',
      expect.stringMatching(/^Finished for you: 5 cards added\. Fill basics hands out the \d+ lands still owed\. \d+ seats are still empty — nothing else that fits was found\.$/)
    ]);
  });

  it('says when a spent budget, not a shortage of cards, is what leaves seats empty', async () => {
    const dear = cards('Doubling Season', 'Craterhoof Behemoth', 'Exquisite Blood');
    const table = tableFor({ room: roomWith({ guests: ['liliana'], commander: MEREN, main: dear, rules: [rule('budget', { total: 100 })] }) });
    const answer = await table.controller.finishForMe();
    expect(answer.ok).toBe(true);
    expect(answer.unfilled.some(row => row.role === 'other')).toBe(true);
    expect(notices(table.room()).pop()).toMatch(/seats are still empty — the budget is spent\. Raise it, or swap out a dear card, and ask again\.$/);
  });

  it('refuses to save a deck that is not a legal hundred, in the deck\'s own words', async () => {
    const table = tableFor({ room: nearly() });
    const refused = await table.controller.save();
    expect(refused.ok).toBe(false);
    expect(refused.error).toBe(`The deck has ${100 - OWED} cards — a Commander deck is exactly 100, the commander included.`);
    expect(refused.issues.map(issue => issue.code)).toEqual(['size']);
    expect(await table.controller.playNow()).toMatchObject({ ok: false, error: refused.error });
    expect(table.log.decks).toEqual([]);
    expect(table.log.resolved).toEqual([]);
    expect([...table.storage.keys()]).toEqual([]);
    expect(table.room().saved).toBeNull();
  });

  it('saves a legal deck once, marks the room, and saves it again only when it has changed', async () => {
    const table = tableFor({ room: nearly() });
    await table.controller.fillBasics();
    expect(await table.controller.save()).toEqual({ ok: true, deckId: 'deck-1' });
    await table.controller.idle();
    const room = table.room();
    expect(room.saved).toEqual({ deckId: 'deck-1', at: expect.any(String) });
    expect(table.log.decks).toEqual([{
      id: 'deck-1', name: 'A Test Night', decklistText: deckText(room), colors: ['B', 'G'],
      blurb: expect.stringMatching(/^A Test Night · with Liliana and Jace · about \$[\d,]+ · \d+% fresh$/), origin: 'hangout'
    }]);
    expect(table.log.prewarmed).toHaveLength(1);
    expect(table.log.saves[table.log.saves.length - 1].saved).toEqual(room.saved);
    expect(await table.controller.save()).toEqual({ ok: true, deckId: 'deck-1' });
    expect(table.log.decks).toHaveLength(1);
    // A new name is a new deck as far as the Deck Box is concerned.
    table.store.dispatch(act.deckRename({ name: 'Renamed' }));
    expect(table.room().saved).toBeNull();
    expect(await table.controller.save()).toEqual({ ok: true, deckId: 'deck-2' });
    expect(table.log.decks[1].name).toBe('Renamed');
  });

  it('says so when the Deck Box will not keep the deck', async () => {
    const table = tableFor({ room: nearly(), deps: { rememberDeck: async () => { throw new Error('disk full'); } } });
    await table.controller.fillBasics();
    expect(await table.controller.save()).toEqual({ ok: false, error: 'The Deck Box could not keep the deck.' });
    const none = tableFor({ room: nearly(), deps: { rememberDeck: async () => null } });
    await none.controller.fillBasics();
    expect(await none.controller.playNow()).toEqual({ ok: false, error: 'The Deck Box could not keep the deck.' });
    expect(none.room().saved).toBeNull();
    expect([...none.storage.keys()]).toEqual([]);
  });

  it('plays it now only when the list resolves with its commander leading; otherwise it is saved, and says what is missing', async () => {
    const table = tableFor({ room: nearly() });
    await table.controller.fillBasics();
    table.goOffline();
    const stuck = await table.controller.playNow();
    expect(stuck).toEqual({ ok: false, saved: true, deckId: 'deck-1', error: 'Saved, but the table could not fetch its cards — try Play again when you are online.' });
    expect([...table.storage.keys()]).toEqual([]);
    table.goOnline();
    expect(await table.controller.playNow()).toEqual({ ok: true, deckId: 'deck-1' });
    expect(table.storage.get('last_player_deck_v2')).toBe(deckText(table.room()));
    expect(table.storage.get('pod_size')).toBe('3');
    expect(parseDecklist(table.storage.get('last_player_deck_v2'))[0]).toBe('Meren of Clan Nel Toth');

    // A list that comes back led by somebody else is not this deck — and one that came back to be fixed is not a deck yet.
    for (const answer of [
      { status: 'ok', names: [], deck: [], commanders: [{ name: 'Syr Konrad, the Grim' }] },
      { status: 'fix', names: [], unresolved: [], commanders: [{ name: 'Meren of Clan Nel Toth' }] }
    ]) {
      const misled = tableFor({ room: nearly(), deps: { resolveDecklist: async () => answer } });
      await misled.controller.fillBasics();
      expect(await misled.controller.playNow(), answer.status).toMatchObject({ ok: false, saved: true });
      expect([...misled.storage.keys()], answer.status).toEqual([]);
    }

    const full = tableFor({ room: nearly(), deps: { storage: { setItem: () => { throw new Error('QuotaExceededError'); } } } });
    await full.controller.fillBasics();
    expect(await full.controller.playNow()).toEqual({ ok: false, saved: true, deckId: 'deck-1', error: 'Saved, but this browser would not remember the table for the home screen.' });
  });

  it('saves the room as it stands the moment it is asked, though the screen leaves straight after', async () => {
    const table = tableFor({ room: nearly() });
    const leaving = table.controller.persist();
    table.controller.dispose();
    expect(await leaving).toEqual({ ok: true });
    expect(table.log.saves).toEqual([table.room()]);
    // Once it has left, there is nothing more to save.
    expect(await table.controller.persist()).toEqual({ ok: false });
    expect(table.log.saves).toHaveLength(1);
  });

  it('says a full deck is full, rather than that the table had nothing to add', async () => {
    const table = tableFor({ room: nearly() });
    await table.controller.fillBasics();
    expect(await table.controller.finishForMe()).toMatchObject({ ok: true, added: 0 });
    expect(notices(table.room())).toEqual(['The deck is full already: there was nothing to finish.']);
    expect(table.log.searches).toEqual([]);
  });

  it('says once that the room could not be saved, and again only after a save has worked in between', async () => {
    let failing = true;
    const pack = cards('Animate Dead', 'Victimize', 'Cultivate');
    const table = tableFor({
      room: roomReducer(roomWith({ guests: ['liliana'], commander: MEREN }), packOf('pack-1', pack)),
      deps: { saveRoom: async () => (failing ? { ok: false, error: 'no space' } : { ok: true }) }
    });
    await table.controller.revealAll('pack-1');
    await table.controller.say('hello');
    await table.controller.say('hello again');
    expect(notices(table.room())).toEqual(['The room could not be saved just now. It will be tried again after the next change.']);
    expect(await table.controller.persist()).toMatchObject({ ok: false, error: 'no space' });
    failing = false;
    expect(await table.controller.persist()).toEqual({ ok: true });
    failing = true;
    await table.controller.say('and again');
    expect(notices(table.room())).toHaveLength(2);
  });
});

// ─── Any card ───────────────────────────────────────────────────────────────

describe('the player\'s own search for any card', () => {
  const crowned = (rules = []) => roomWith({ commander: MEREN, rules });

  it('looks inside the brief\'s hard rules by default, and everywhere when asked', async () => {
    const table = tableFor({ room: crowned([rule('perCard', { max: 2 }), rule('rarity', { max: 'uncommon' })]) });
    const inside = await table.controller.search({ role: 'ramp' });
    expect(inside).toMatchObject({ ok: true, hasMore: false, query: 'legal:commander id<=bg usd<=2 r<=uncommon otag:ramp -t:land -t:basic prefer:usd-low' });
    expect(inside.total).toBe(inside.cards.length);
    expect(inside.cards.length).toBeGreaterThan(5);
    expect(inside.cards.every(one => one.colorIdentity.every(colour => 'BG'.includes(colour)) && ['common', 'uncommon'].includes(one.rarity))).toBe(true);
    const everywhere = await table.controller.search({ role: 'ramp' }, { free: true });
    // The brief's rules are set aside; the commander's colours are the format's, and stay.
    expect(everywhere.query).toBe('legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low');
    expect(everywhere.total).toBeGreaterThan(inside.total);
    expect(everywhere.cards.every(one => one.colorIdentity.every(colour => 'BG'.includes(colour)))).toBe(true);
    // Before anybody leads there are no colours to keep to, and a search for a new leader is not held to the old one's.
    const uncrowned = tableFor({ room: roomWith({ rules: [rule('perCard', { max: 2 })] }) });
    expect((await uncrowned.controller.search({ role: 'ramp' }, { free: true })).query).toBe('legal:commander otag:ramp -t:land -t:basic prefer:usd-low');
    expect((await table.controller.search({ commander: true }, { free: true })).query).toBe('legal:commander is:commander -t:basic prefer:usd-low');
    // A commander still waiting for its Background has no settled colours: the Background brings its own, and must be findable.
    const waiting = tableFor({ room: roomWith({ commander: card('Wilson, Refined Grizzly') }) });
    expect((await waiting.controller.search({ text: 'background' }, { free: true })).query)
      .toBe('legal:commander (name:"background" or o:"background") -t:basic prefer:usd-low');
    await waiting.controller.background(card('Haunted One'));
    expect((await waiting.controller.search({ role: 'ramp' }, { free: true })).query).toBe('legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low');
    // Shown, not seated: a search changes nothing in the room.
    expect(table.store.actions).toEqual([]);
  });

  it('reads what was typed as a name or as words on a card, and cannot be talked out of its own query', async () => {
    const table = tableFor({ room: crowned() });
    const named = await table.controller.search({ text: 'Blood Artist' });
    expect(named.query).toBe('legal:commander id<=bg (name:"blood artist" or o:"blood artist") -t:basic prefer:usd-low');
    expect(named.cards.map(one => one.name)).toEqual(['Blood Artist']);
    const worded = await table.controller.search({ text: 'draw a card' }, { free: true });
    expect(worded.cards.length).toBeGreaterThan(10);
    expect(worded.cards.every(one => /draw a card/i.test(`${one.rulesText} ${one.backRulesText}`))).toBe(true);
    // Quotes, brackets and operators never reach the query.
    const hostile = await table.controller.search({ text: 'sol ring") or (id:wubrg' }, { free: true });
    expect(hostile.query).toBe('legal:commander id<=bg (name:"sol ring or id wubrg" or o:"sol ring or id wubrg") -t:basic prefer:usd-low');
    expect(hostile).toMatchObject({ ok: true, cards: [], total: 0 });
    // "Can lead a deck" is a search for a commander: held to the brief's colours, not the deck's.
    const leaders = await table.controller.search({ commander: true, type: 'creature' });
    expect(leaders.query).toBe('legal:commander t:creature is:commander -t:basic prefer:usd-low');
  });

  it('lets a card it showed be added by its id alone, though the room never held it', async () => {
    const table = tableFor({ room: crowned(), deps: { knownCard: () => null } });
    const found = await table.controller.search({ text: 'Eternal Witness' });
    const [witness] = found.cards;
    expect(table.room().cards[witness.id]).toBeUndefined();
    expect(await table.controller.add(witness.id)).toEqual({ ok: true });
    expect(table.room().cards[witness.id]).toBe(witness);
    expect(table.room().deck.entries.map(entry => entry.cardId)).toEqual([witness.id]);
  });

  it('calls an older search off when a newer one is typed, and pages on request', async () => {
    const gate = deferred();
    const asked = [];
    const table = tableFor({ room: roomFor(['liliana']) });
    const real = table.deps.searchCatalogue;
    const controller = createHangoutController({
      ...table.store,
      deps: {
        ...table.deps,
        searchCatalogue: async (query, options) => {
          asked.push(query);
          if (asked.length === 1) await gate.promise;
          return real(query, options);
        }
      }
    });
    const first = controller.search({ text: 'sol' });
    const second = controller.search({ text: 'sol ring' });
    gate.resolve();
    // The first was still waiting its turn when the second was typed: it is not run at all.
    expect(await first).toMatchObject({ ok: false, cancelled: true, cards: [] });
    expect(await second).toMatchObject({ ok: true, cards: [expect.objectContaining({ name: 'Sol Ring' })] });
    expect(notices(table.room())).toEqual([]);

    const pageOne = await controller.search({}, { free: true });
    const pageTwo = await controller.search({}, { free: true, page: 2 });
    expect(pageOne).toMatchObject({ ok: true, hasMore: true });
    expect(pageOne.cards).toHaveLength(175);
    expect(pageTwo.cards[0].id).not.toBe(pageOne.cards[0].id);
    expect(table.log.searches.slice(-2).map(search => search.page)).toEqual([1, 2]);
  });

  it('passes Scryfall\'s pause on, with the one notice, and lists the sets a pack can be opened from', async () => {
    const table = tableFor({ room: crowned(), deps: { searchCatalogue: async () => ({ ok: false, cards: [], total: 0, hasMore: false, error: 'Scryfall asked us to wait.', paused: true }) } });
    expect(await table.controller.search({ text: 'sol ring' })).toEqual({ ok: false, cards: [], total: 0, hasMore: false, error: 'Scryfall asked us to wait.', paused: true });
    expect(await table.controller.search({ text: 'sol ring' })).toMatchObject({ ok: false, paused: true });
    expect(notices(table.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
    const sets = await table.controller.listSets();
    expect(sets.ok).toBe(true);
    expect(sets.sets.find(set => set.code === 'msc')).toMatchObject({ code: 'msc', cardCount: 36 });
    table.goOffline();
    expect(await table.controller.listSets()).toEqual({ ok: false, sets: [], error: 'Scryfall did not answer.', paused: false });
    // The set list failing is Scryfall's absence too, whichever call finds it out first.
    const first = tableFor({ room: crowned() });
    first.goOffline();
    await first.controller.listSets();
    expect(notices(first.room())).toEqual(['Scryfall is not answering. Your pool, your deck and the shelf pack still work.']);
  });
});

// ─── Bringing a list ────────────────────────────────────────────────────────

describe('bringing a list', () => {
  it('crowns the first card that can lead, seats the rest through the gate, and benches what the room refuses with its reason', async () => {
    const table = tableFor({ room: roomFor(['liliana']) });
    const answer = await table.controller.importList([
      'Commander',
      '1 Sol Ring',
      '1x Meren of Clan Nel Toth (C15) 49 *F*',
      '1 Syr Konrad, the Grim',
      '1 Counterspell',
      '2 Blood Artist',
      '1 Fell the Profane // Fell Mire',
      '1 Lórien Revealed',
      '1 Mana Crypt',
      '7 Swamp',
      '3 Nazgûl',
      '1 Not A Real Card',
      '# a comment',
      ''
    ].join('\n'));
    const room = table.room();
    expect(commanderOf(room).name).toBe('Meren of Clan Nel Toth');
    const seated = Object.fromEntries(room.deck.entries.map(entry => [room.cards[entry.cardId].frontName, entry.qty]));
    expect(seated).toEqual({ 'Sol Ring': 1, 'Syr Konrad, the Grim': 1, 'Blood Artist': 1, 'Fell the Profane': 1, Swamp: 7, 'Nazgûl': 3 });
    expect(room.deck.entries.every(entry => entry.by === 'player')).toBe(true);
    expect(answer.ok).toBe(true);
    expect(answer.added).toBe(1 + 1 + 1 + 1 + 1 + 7 + 3);
    expect(deckCount(room)).toBe(answer.added);
    expect(answer.notFound).toEqual(['Not A Real Card']);
    // Each refusal in the room's own sentence — and the second Blood Artist is said, not moved.
    expect(answer.benched.map(one => one.name)).toEqual(['Counterspell', 'Blood Artist', 'Lórien Revealed', 'Mana Crypt']);
    expect(answer.benched[0].reason).toBe('Counterspell is blue — outside Meren of Clan Nel Toth\'s black-green identity.');
    expect(answer.benched[1].reason).toBe('Blood Artist is already in the deck — Commander allows one copy of a card.');
    expect(answer.benched[3].reason).toBe('Mana Crypt is banned in Commander.');
    expect(room.maybe.map(item => room.cards[item.cardId].name)).toEqual(['Counterspell', 'Lórien Revealed', 'Mana Crypt']);
    expect(room.maybe.map(item => item.reason)).toEqual([answer.benched[0].reason, answer.benched[2].reason, answer.benched[3].reason]);
    // Mana Crypt is banned, and the room says there is a way to keep it (Rule 0, below).
    expect(notices(room)).toEqual([
      'No card by the name: Not A Real Card.',
      '1 card of that list is outside the Commander format and went to the Maybe board. Switch on Rule 0 to bring it in.'
    ]);
    expect(answer.waivable).toBe(1);
    // One lookup for the whole list, and the room saved once it is seated.
    expect(table.log.lookups).toHaveLength(1);
    expect(table.log.saves).toHaveLength(1);
    expect(room.brief.exceptions).toEqual([]);
    // Sol Ring came first and was never tried as a commander: only a card that can lead is crowned.
    expect(table.store.actions.filter(action => action.type === 'deck/crown').map(action => action.cardId)).toEqual([MEREN.id]);
  });

  it('keeps the commander the room already has, and holds the list to the brief without an "anyway"', async () => {
    const table = tableFor({ room: roomWith({ commander: MEREN, rules: [rule('perCard', { max: 1 })] }) });
    const answer = await table.controller.importList('1 Syr Konrad, the Grim\n1 Doubling Season\n1 Llanowar Elves');
    const room = table.room();
    expect(commanderOf(room).name).toBe('Meren of Clan Nel Toth');
    expect(answer.benched.map(one => one.name)).toEqual(['Syr Konrad, the Grim', 'Doubling Season']);
    expect(answer.benched[1].reason).toMatch(/over the \$1-a-card rule\.$/);
    expect(room.deck.entries.map(entry => room.cards[entry.cardId].name)).toEqual(['Llanowar Elves']);
    expect(answer.added).toBe(1);
    // Nor does a legend the room would happily crown: with a commander seated, it is one of the ninety-nine.
    const seated = tableFor({ room: roomWith({ commander: MEREN }) });
    expect(await seated.controller.importList('1 Syr Konrad, the Grim')).toMatchObject({ ok: true, added: 1, benched: [] });
    expect(commanderOf(seated.room()).name).toBe('Meren of Clan Nel Toth');
    expect(seated.room().deck.entries.map(entry => seated.room().cards[entry.cardId].name)).toEqual(['Syr Konrad, the Grim']);
  });

  it('seats a commander with the Background it chooses, when the list brings both', async () => {
    const table = tableFor({ room: roomFor(['liliana']) });
    const answer = await table.controller.importList('1 Wilson, Refined Grizzly\n1 Agent of the Iron Throne\n1 Blood Artist\n1 Cultivate');
    const room = table.room();
    expect(commanderOf(room).name).toBe('Wilson, Refined Grizzly');
    expect(room.cards[room.deck.backgroundId].name).toBe('Agent of the Iron Throne');
    // The Background's colour is the deck's now: a black card is let in beside a green commander.
    expect(room.deck.entries.map(entry => room.cards[entry.cardId].name)).toEqual(['Blood Artist', 'Cultivate']);
    expect(answer).toMatchObject({ ok: true, added: 4, benched: [], notFound: [] });
  });

  it('reads back the very list the room writes: a hundred cards out, a hundred cards in', async () => {
    const spells = fixtureWithin(['B', 'G']).filter(one => roleOf(one) !== 'land' && one.id !== MEREN.id);
    const built = [62, 65].map(n => roomWith({ commander: MEREN, main: spells.slice(0, n) })).find(room => deckCount(room) + landTarget(room) === 100);
    const source = tableFor({ room: built });
    await source.controller.fillBasics();
    const text = deckText(source.room());
    expect(parseDecklist(text)).toHaveLength(100);

    const table = tableFor({ room: roomFor(['jace']) });
    const answer = await table.controller.importList(text);
    expect(answer).toMatchObject({ ok: true, added: 100, benched: [], notFound: [] });
    expect(deckLegality(table.room()).legal).toBe(true);
    expect(deckText(table.room())).toBe(text);
    // A basic land is one entry with a count, not forty dispatches.
    expect(table.store.actions.filter(action => action.type === 'deck/qty')).toHaveLength(2);
  });

  it('says which names it could not check when Scryfall is away, seats what it knows, and calls an empty list empty', async () => {
    const table = tableFor({ room: roomFor(['liliana']), cards: fixtureCards().filter(one => one.name !== 'Sol Ring') });
    table.goOffline();
    const answer = await table.controller.importList('1 Meren of Clan Nel Toth\n1 Sol Ring\n1 Blood Artist');
    expect(answer).toMatchObject({ ok: false, added: 2, notFound: [], unchecked: ['Sol Ring'], error: 'Scryfall is not answering. Your pool, your deck and the shelf pack still work.' });
    expect(notices(table.room())).toEqual([
      'Scryfall is not answering. Your pool, your deck and the shelf pack still work.',
      '1 name could not be checked while Scryfall is away: Sol Ring.'
    ]);
    expect(deckCount(table.room())).toBe(2);
    expect(await table.controller.importList('# nothing here\n\n')).toEqual({ ok: false, error: 'That list is empty — paste some card names first.', added: 0, benched: [], notFound: [] });
  });
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// The whole of the request it was built for, at the controller: switch Rule 0
// on, find a card the format does not allow, crown a commander the rules
// would not let lead, bring a list that names it, and leave with the deck.

const RULE0 = JSON.parse(readFileSync(new URL('./fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const TASHA = RULE0.find(one => one.name === 'Tasha, Unholy Archmage');
const LOTUS = RULE0.find(one => one.name === 'Black Lotus');

/** A table whose world also holds the cards the format keeps out. */
const widerTable = (given = {}) => tableFor({ room: roomFor(['liliana']), cards: [...fixtureCards(), ...RULE0], ...given });

describe('Rule 0 — the player\'s switch', () => {
  it('turns on and off, and says how many cards stepped out when it goes off', async () => {
    const table = widerTable();
    expect(await table.controller.setRuleZero(true)).toEqual({ ok: true, on: true, moved: 0 });
    expect(ruleZeroOn(table.room())).toBe(true);
    await table.controller.crown(TASHA);
    await table.controller.add(LOTUS);
    await table.controller.add(SOL_RING);
    expect(table.room().refusal).toBeNull();
    expect(ruleZeroCards(table.room()).map(one => one.card.name)).toEqual(['Tasha, Unholy Archmage', 'Black Lotus']);
    expect(await table.controller.setRuleZero(false)).toEqual({ ok: true, on: false, moved: 2 });
    expect(commanderOf(table.room())).toBeNull();
    expect(table.room().maybe.map(item => table.room().cards[item.cardId].name)).toEqual(['Tasha, Unholy Archmage', 'Black Lotus']);
    // One Undo, and the deck and its switch are back.
    await table.controller.undo();
    expect(commanderOf(table.room()).name).toBe('Tasha, Unholy Archmage');
    expect(ruleZeroOn(table.room())).toBe(true);
    // Anything but exactly true is off.
    expect(await table.controller.setRuleZero('yes')).toMatchObject({ ok: true, on: false });
  });

  it('answers ok: false with no room, like every other method', async () => {
    const controller = createHangoutController({ getRoom: () => null, dispatch: () => {}, deps: worldOf().deps });
    expect(await controller.setRuleZero(true)).toMatchObject({ ok: false });
  });

  it('without it, the room refuses Tasha and says there is a way in', async () => {
    const table = widerTable();
    const answer = await table.controller.crown(TASHA);
    expect(answer.ok).toBe(false);
    expect(table.room().refusal).toMatchObject({
      code: 'illegal', waivable: true, reason: 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.'
    });
  });
});

describe('Rule 0 — a commander nobody has registered a deck for', () => {
  it('does not ask EDHREC for the page of a commander that was never legal: there is none to have', async () => {
    const table = widerTable();
    await table.controller.setRuleZero(true);
    await table.controller.crown(TASHA);
    const pack = await table.controller.openPack('brew');
    expect(pack.ok).toBe(true);
    await table.controller.say('more ramp please');
    await table.controller.idle();
    expect(table.log.pages).toEqual([]);
    // A banned commander was legal once and may well have a page: it is still asked for.
    const banned = widerTable();
    await banned.controller.setRuleZero(true);
    await banned.controller.crown(RULE0.find(one => one.name === 'Griselbrand'));
    await banned.controller.openPack('brew');
    expect([...new Set(banned.log.pages.map(page => page.name))]).toEqual(['Griselbrand']);
  });
});

describe('Rule 0 — finding a card the format keeps out', () => {
  it('searches the legal list while Rule 0 is off, whatever the ask says', async () => {
    const table = widerTable();
    const plain = await table.controller.search({ text: 'tasha' }, { free: true });
    expect(plain.query).toBe('legal:commander (name:"tasha" or o:"tasha") -t:basic prefer:usd-low');
    expect(plain.cards.map(one => one.name)).not.toContain('Tasha, Unholy Archmage');
    // "Outside" is the room's to allow: asked for with Rule 0 off, it is not heard.
    const asked = await table.controller.search({ text: 'tasha', outside: true }, { free: true });
    expect(asked.query).toBe(plain.query);
    expect((await table.controller.search({ text: 'black lotus', outside: true, pool: 'any', rule0: true }, { free: true })).cards).toEqual([]);
  });

  it('searches every card once Rule 0 is on, and only the ones outside when asked', async () => {
    const table = widerTable();
    await table.controller.setRuleZero(true);
    const any = await table.controller.search({ text: 'tasha' }, { free: true });
    expect(any.query).toBe('(name:"tasha" or o:"tasha") -t:basic prefer:usd-low');
    expect(any.cards.map(one => one.name)).toContain('Tasha, Unholy Archmage');
    const outside = await table.controller.search({ outside: true }, { free: true });
    expect(outside.query).toBe('-legal:commander -t:basic prefer:usd-low');
    expect(outside.cards.length).toBeGreaterThan(0);
    expect(outside.cards.every(one => one.legalCommander !== 'legal')).toBe(true);
    expect(outside.cards.map(one => one.name)).toEqual(expect.arrayContaining(['Black Lotus', 'Tasha, Unholy Archmage', 'Mana Crypt']));
  });

  it('looks for somebody to lead among planeswalkers too, and keeps the colours once somebody leads', async () => {
    const table = widerTable();
    await table.controller.setRuleZero(true);
    const leaders = await table.controller.search({ commander: true }, { free: true });
    expect(leaders.query).toBe('(is:commander or t:planeswalker) -t:basic prefer:usd-low');
    expect(leaders.cards.map(one => one.name)).toEqual(expect.arrayContaining(['Tasha, Unholy Archmage', 'Meren of Clan Nel Toth']));
    await table.controller.crown(TASHA);
    const within = await table.controller.search({ outside: true }, { free: true });
    expect(within.query).toBe('-legal:commander id<=ub -t:basic prefer:usd-low');
    expect(within.cards.every(one => one.colorIdentity.every(colour => 'UB'.includes(colour)))).toBe(true);
  });

  it('keeps the brief\'s own fragments in a search inside the brief', async () => {
    const table = widerTable();
    await table.controller.setRuleZero(true);
    await table.controller.setRule(rule('mvCap', { max: 3 }));
    const inside = await table.controller.search({ text: 'lotus' });
    expect(inside.query).toBe('mv<=3 (name:"lotus" or o:"lotus") -t:basic prefer:usd-low');
    expect(inside.cards.map(one => one.name)).toContain('Black Lotus');
  });
});

describe('Rule 0 — bringing a list that names its commander', () => {
  const LIST = [
    '1 Tasha, Unholy Archmage *CMDR*',
    '1 Black Lotus',
    '1 Sol Ring',
    '1 Syr Konrad, the Grim',
    '1 Llanowar Elves',
    '5 Swamp'
  ].join('\n');

  it('crowns the card the list names when the table plays Rule 0, and holds the rest to its colours', async () => {
    const table = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    const answer = await table.controller.importList(LIST);
    const room = table.room();
    expect(commanderOf(room).name).toBe('Tasha, Unholy Archmage');
    expect(Object.fromEntries(room.deck.entries.map(entry => [room.cards[entry.cardId].frontName, entry.qty])))
      .toEqual({ 'Black Lotus': 1, 'Sol Ring': 1, 'Syr Konrad, the Grim': 1, Swamp: 5 });
    // Rule 0 waives the list, not the colours: the green card is refused as it would be for any commander.
    expect(answer.benched).toEqual([{ name: 'Llanowar Elves', reason: 'Llanowar Elves is green — outside Tasha, Unholy Archmage\'s blue-black identity.' }]);
    expect(answer.waivable).toBeUndefined();
    expect(answer.added).toBe(1 + 1 + 1 + 1 + 5);
    // Syr Konrad could lead, and was never asked to: the list said who does.
    expect(table.store.actions.filter(action => action.type === 'deck/crown').map(action => action.cardId)).toEqual([TASHA.id]);
    // One step of Undo takes the whole list back.
    await table.controller.undo();
    expect(deckCount(table.room())).toBe(0);
  });

  it('crowns nobody in its place when Rule 0 is off: the named commander is benched with the reason, and the room says how to keep it', async () => {
    const table = widerTable();
    const answer = await table.controller.importList(LIST);
    const room = table.room();
    expect(commanderOf(room)).toBeNull();
    // With nobody leading there are no colours to hold the rest to yet.
    expect(Object.fromEntries(room.deck.entries.map(entry => [room.cards[entry.cardId].frontName, entry.qty])))
      .toEqual({ 'Sol Ring': 1, 'Syr Konrad, the Grim': 1, 'Llanowar Elves': 1, Swamp: 5 });
    expect(answer.benched).toEqual([
      { name: 'Tasha, Unholy Archmage', reason: 'Tasha, Unholy Archmage is an Arena-only card — not legal in Commander.' },
      { name: 'Black Lotus', reason: 'Black Lotus is banned in Commander.' }
    ]);
    expect(answer.waivable).toBe(2);
    // Said as two things, because they are: the list's own commander, and a card of its ninety-nine.
    expect(notices(room)).toEqual([
      'The list names Tasha, Unholy Archmage to lead it, and Commander\'s rules do not allow that. It is on the Maybe board — switch on Rule 0, and it can lead.',
      '1 card of that list is outside the Commander format and went to the Maybe board. Switch on Rule 0 to bring it in.'
    ]);
    expect(room.maybe.map(item => room.cards[item.cardId].name)).toEqual(['Tasha, Unholy Archmage', 'Black Lotus']);
    // The player turns Rule 0 on, and both come back by hand from the Maybe board.
    await table.controller.setRuleZero(true);
    expect((await table.controller.crown(TASHA)).ok).toBe(true);
    expect((await table.controller.add(LOTUS)).ok).toBe(true);
    expect(commanderOf(table.room()).name).toBe('Tasha, Unholy Archmage');
    // And now the green card no longer fits.
    expect(table.room().maybe.map(item => table.room().cards[item.cardId].name)).toEqual(['Llanowar Elves']);
  });

  it('says out loud who was read as the commander when the rules would not have crowned it', async () => {
    const table = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    await table.controller.importList(LIST);
    expect(notices(table.room())).toEqual(['Tasha, Unholy Archmage leads this deck by Rule 0 — the list names it as its commander.']);
    // An ordinary commander is crowned without a word, Rule 0 or not.
    const plain = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    await plain.controller.importList('1 Meren of Clan Nel Toth *CMDR*\n1 Sol Ring');
    expect(notices(plain.room())).toEqual([]);
  });

  it('crowns the card that chooses a Background when a pair is named Background-first, Rule 0 or not', async () => {
    const pair = ['Commander', '1 Agent of the Iron Throne', '1 Wilson, Refined Grizzly', '', 'Deck', '1 Sol Ring', '1 Forest'].join('\n');
    for (const rule0 of [false, true]) {
      const table = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0 } } });
      await table.controller.importList(pair);
      const room = table.room();
      expect(commanderOf(room).name, `rule0 ${rule0}`).toBe('Wilson, Refined Grizzly');
      expect(room.cards[room.deck.backgroundId].name, `rule0 ${rule0}`).toBe('Agent of the Iron Throne');
      expect(room.maybe, `rule0 ${rule0}`).toEqual([]);
    }
  });

  it('is not led astray by a card the list tags wrongly: one that can lead is asked first, and the other is one of the ninety-nine', async () => {
    const tagged = ['1 Sol Ring *CMDR*', '1 Meren of Clan Nel Toth *CMDR*', '1 Swamp'].join('\n');
    for (const rule0 of [false, true]) {
      const table = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0 } } });
      await table.controller.importList(tagged);
      const room = table.room();
      expect(commanderOf(room).name, `rule0 ${rule0}`).toBe('Meren of Clan Nel Toth');
      expect(room.deck.entries.map(entry => room.cards[entry.cardId].frontName).sort(), `rule0 ${rule0}`).toEqual(['Sol Ring', 'Swamp']);
      expect(room.maybe, `rule0 ${rule0}`).toEqual([]);
    }
  });

  it('crowns nobody for a list that names only a card that cannot lead, and says which card and what would let it', async () => {
    const table = widerTable();
    const answer = await table.controller.importList(['1 Sol Ring *CMDR*', '1 Meren of Clan Nel Toth', '1 Swamp'].join('\n'));
    const room = table.room();
    // The list did not ask for Meren to lead: she is one of its ninety-nine.
    expect(commanderOf(room)).toBeNull();
    expect(room.deck.entries.map(entry => room.cards[entry.cardId].frontName).sort()).toEqual(['Meren of Clan Nel Toth', 'Swamp']);
    expect(room.maybe.map(item => room.cards[item.cardId].name)).toEqual(['Sol Ring']);
    expect(answer.waivable).toBe(1);
    expect(notices(room)).toEqual([
      'The list names Sol Ring to lead it, and Commander\'s rules do not allow that. It is on the Maybe board — switch on Rule 0, and it can lead.'
    ]);
  });

  it('reads only a PLANESWALKER on the first line as a Rule 0 commander: an alphabetical list opening with a legendary artifact is led by its legend', async () => {
    const artifact = fixtureCards().find(one => /^Legendary Artifact(?! Creature)/.test(one.typeLine) && one.legalCommander === 'legal'
      && one.colorIdentity.every(colour => 'BG'.includes(colour)));
    expect(artifact, 'the pool holds a legendary artifact').toBeTruthy();
    const table = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    await table.controller.importList([`1 ${artifact.frontName}`, '1 Meren of Clan Nel Toth', '1 Sol Ring', '1 Swamp'].join('\n'));
    const room = table.room();
    expect(commanderOf(room).name).toBe('Meren of Clan Nel Toth');
    expect(room.deck.entries.map(entry => room.cards[entry.cardId].frontName)).toContain(artifact.frontName);
    expect(room.maybe).toEqual([]);
    expect(notices(room)).toEqual([]);
  });

  it('reads the list\'s first line as its commander under Rule 0 when nothing names one and that card only leads by leave', async () => {
    const untagged = LIST.replace(' *CMDR*', '');
    const on = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    await on.controller.importList(untagged);
    expect(commanderOf(on.room()).name).toBe('Tasha, Unholy Archmage');
    // Off, it is what it always was: the first card the rules let lead.
    const off = widerTable();
    await off.controller.importList(untagged);
    expect(commanderOf(off.room()).name).toBe('Syr Konrad, the Grim');
    // And under Rule 0 a first line that is NOT a legend or a planeswalker is not taken for one.
    const plain = widerTable({ room: { ...roomFor(['liliana']), brief: { ...roomFor(['liliana']).brief, rule0: true } } });
    await plain.controller.importList(['1 Sol Ring', '1 Tasha, Unholy Archmage', '1 Syr Konrad, the Grim'].join('\n'));
    expect(commanderOf(plain.room()).name).toBe('Syr Konrad, the Grim');
  });
});

describe('Rule 0 — leaving with the deck', () => {
  const finished = async () => {
    const table = widerTable();
    await table.controller.setRuleZero(true);
    await table.controller.crown(TASHA);
    await table.controller.add(LOTUS);
    await table.controller.add(SOL_RING);
    await table.controller.add(card('Syr Konrad, the Grim'));
    await table.controller.add(SWAMP);
    await table.controller.setQty(SWAMP.id, 96);
    return table;
  };

  it('saves a Rule 0 deck, with the commander named in the text and the count on the Deck Box line', async () => {
    const table = await finished();
    expect(deckCount(table.room())).toBe(100);
    expect(deckLegality(table.room())).toMatchObject({ legal: true, lights: { legality: 'rule0' } });
    expect(await table.controller.save()).toEqual({ ok: true, deckId: 'deck-1' });
    const [kept] = table.log.decks;
    expect(kept.decklistText.split('\n')[0]).toBe('1 Tasha, Unholy Archmage *CMDR*');
    expect(kept.blurb).toMatch(/ · 2 Rule 0 cards$/);
    expect(kept.colors).toEqual(['U', 'B']);
  });

  it('plays it now with Tasha leading, though a legend sits in the ninety-nine', async () => {
    const table = await finished();
    expect(await table.controller.playNow()).toEqual({ ok: true, deckId: 'deck-1' });
    const text = table.storage.get('last_player_deck_v2');
    expect(declaredCommanders(text)).toEqual(['Tasha, Unholy Archmage']);
    expect(parseDecklist(text)).toHaveLength(100);
    // Syr Konrad is a legendary creature in the list; the list's own word outranks him.
    expect(text).toContain('1 Syr Konrad, the Grim');
  });

  it('will not save or play the same deck once Rule 0 is off', async () => {
    const table = await finished();
    // Put the switch off without the sweep, as a room read from an odd save might be.
    table.store.dispatch({ type: 'room/hydrate', room: { ...table.room(), brief: { ...table.room().brief, rule0: false } } });
    const refused = await table.controller.save();
    expect(refused.ok).toBe(false);
    expect(refused.error).toBe('Tasha, Unholy Archmage cannot lead a deck.');
    expect(await table.controller.playNow()).toMatchObject({ ok: false });
    expect(table.log.decks).toEqual([]);
    expect([...table.storage.keys()]).toEqual([]);
  });
});
