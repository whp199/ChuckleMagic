// 0.96.0 — the Brew Night controller's quiet edits (services/hangoutController.js).
//
// A night is mostly beats: a pack, a crown, a card taken. But a deck is also
// paper — a name, a row a card is filed in, a count, a Maybe board, one step
// back — and a screen that had to build those actions itself would have to
// stamp each with the clock and the engine level, and would forget one. So
// they are controller methods like everything else, and what is pinned here is
// what makes them safe to call from a button:
//
//   - each is stamped (`now`), so the room's `updatedAt` moves and a save is due;
//   - none is a beat: no guest looks up, nobody speaks, no model is asked;
//   - the gate is still asked where a card comes IN (one more copy, a
//     Background), and its refusal comes back as `{ ok: false, refusal }`;
//   - `ok` says whether the room is now as asked, not merely that it was sent.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHangoutController } from '../hangoutController';
import { deckCount } from '../deckRules';
import { act, roomReducer, ROOM_LIMITS } from '../hangoutRoom';
import { isBasicLand, isLand } from '../cardCatalogue';
import { canLeadDeck } from '../../engine/commanderPermission';
import { fixtureCard, fixtureWithin } from './hangout-fixture';
import { laggingStoreOf, roomFor, storeOf, worldOf } from './hangout-table-fixture';

const card = (name) => fixtureCard(name);
const MEREN = card('Meren of Clan Nel Toth');
const WILSON = card('Wilson, Refined Grizzly');
const HAUNTED = card('Haunted One');
const SOL_RING = card('Sol Ring');
const SWAMP = card('Swamp');
const RAT_COLONY = card('Rat Colony');

const roomWith = ({ commander = MEREN, main = [SOL_RING], rules = [] } = {}) => {
  let room = roomFor(['liliana', 'nissa']);
  const apply = (action) => { room = roomReducer(room, action); };
  if (rules.length) apply(act.briefSet({ title: 'A brief', constraints: rules, by: 'player' }));
  if (commander) apply(act.deckCrown({ cardId: commander.id, cards: [commander], override: true }));
  for (const one of main) apply(act.deckAdd({ cardId: one.id, cards: [one], override: true, support: 'full' }));
  return room;
};

const tableFor = ({ room = roomWith(), lagging = false } = {}) => {
  const world = worldOf();
  const store = lagging ? laggingStoreOf(room) : storeOf(room);
  const looks = [];
  const controller = createHangoutController({
    getRoom: store.getRoom,
    dispatch: store.dispatch,
    deps: world.deps,
    onPresence: (reactions, info) => looks.push(info)
  });
  return { ...world, store, controller, looks, room: () => store.getRoom() };
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request in a Brew Night test.'); }));
  vi.stubGlobal('localStorage', new Proxy({}, { get: () => { throw new Error('A Brew Night test touched localStorage.'); } }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the deck\'s paper', () => {
  it('renames the deck, on one line and no longer than a name may be', async () => {
    const { controller, room } = tableFor();
    expect(await controller.rename('  Pocket   Change\nZombies ')).toEqual({ ok: true });
    expect(room().deck.name).toBe('Pocket Change Zombies');
    expect((await controller.rename('x'.repeat(200))).ok).toBe(true);
    expect(room().deck.name).toHaveLength(ROOM_LIMITS.name);
  });

  it('files a card in another row, and says no to a row there is not', async () => {
    const { controller, room } = tableFor();
    expect(await controller.setRole(SOL_RING.id, 'win')).toEqual({ ok: true });
    expect(room().deck.entries.find(seat => seat.cardId === SOL_RING.id).role).toBe('win');
    expect((await controller.setRole(SOL_RING.id, 'sideboard')).ok).toBe(false);
    expect((await controller.setRole('no-such-card', 'ramp')).ok).toBe(false);
  });

  it('asks the gate for one more copy and hands back what it said', async () => {
    const { controller, room } = tableFor({ room: roomWith({ main: [SOL_RING, SWAMP, RAT_COLONY] }) });
    const refused = await controller.setQty(SOL_RING.id, 2);
    expect(refused.ok).toBe(false);
    expect(refused.refusal.code).toBe('singleton');
    expect(refused.error).toBe(refused.refusal.reason);
    expect(room().deck.entries.find(seat => seat.cardId === SOL_RING.id).qty).toBe(1);
    // A basic land and a card that says "any number" are not singletons.
    expect(await controller.setQty(SWAMP.id, 9)).toEqual({ ok: true });
    expect(await controller.setQty(RAT_COLONY.id, 4)).toEqual({ ok: true });
    expect(deckCount(room())).toBe(1 + 1 + 9 + 4);
    // Fewer is never asked of anybody, and none takes the card out.
    expect(await controller.setQty(SWAMP.id, 0)).toEqual({ ok: true });
    expect(room().deck.entries.some(seat => seat.cardId === SWAMP.id)).toBe(false);
  });

  it('moves a card to the Maybe board and off it, learning a card the room had only been shown', async () => {
    const { controller, room } = tableFor();
    expect(await controller.bench(SOL_RING.id, 'Too good')).toEqual({ ok: true });
    expect(room().maybe).toEqual([{ cardId: SOL_RING.id, reason: 'Too good' }]);
    expect(room().deck.entries.some(seat => seat.cardId === SOL_RING.id)).toBe(false);
    // A record the room does not hold yet rides along with the action.
    expect(room().cards[SWAMP.id]).toBeUndefined();
    expect(await controller.bench(SWAMP)).toEqual({ ok: true });
    expect(room().cards[SWAMP.id].name).toBe('Swamp');
    expect(await controller.unbench(SOL_RING.id)).toEqual({ ok: true });
    expect(room().maybe.map(item => item.cardId)).toEqual([SWAMP.id]);
    expect((await controller.bench('nobody-knows-this')).ok).toBe(false);
  });

  it('steps back one change at a time, and says so when there is nothing to step back to', async () => {
    const { controller, room } = tableFor();
    await controller.bench(SOL_RING.id);
    expect(await controller.undo()).toEqual({ ok: true });
    expect(room().deck.entries.some(seat => seat.cardId === SOL_RING.id)).toBe(true);
    expect(room().maybe).toEqual([]);
    while ((await controller.undo()).ok) { /* back to the bare room */ }
    expect(room().undo).toEqual([]);
    expect(await controller.undo()).toEqual({ ok: false });
  });

  it('stands a Background beside a commander who takes one, refuses one who does not, and sends it away again', async () => {
    const refusing = tableFor();
    const refused = await refusing.controller.background(HAUNTED);
    expect(refused.ok).toBe(false);
    expect(refused.refusal).toBeTruthy();
    expect(refusing.room().deck.backgroundId).toBe(null);

    const { controller, room } = tableFor({ room: roomWith({ commander: WILSON, main: [] }) });
    expect(await controller.background(HAUNTED)).toEqual({ ok: true });
    expect(room().deck.backgroundId).toBe(HAUNTED.id);
    expect(await controller.background(null)).toEqual({ ok: true });
    expect(room().deck.backgroundId).toBe(null);
  });

  it('shows the other half of the night, and nothing else for a view there is not', async () => {
    const { controller, room } = tableFor();
    expect(await controller.show('build')).toEqual({ ok: true });
    expect(room().view).toBe('build');
    expect((await controller.show('lobby')).ok).toBe(false);
    expect(room().view).toBe('build');
  });
});

describe('steering the table', () => {
  it('"weirder" moves the floor a step down the list of what is played, up to a cap', async () => {
    const { controller, room } = tableFor();
    expect(await controller.weirder()).toEqual({ ok: true, rankFloor: ROOM_LIMITS.rankStep });
    for (let i = 0; i < 30; i += 1) await controller.weirder();
    expect(room().steer.rankFloor).toBe(ROOM_LIMITS.rankCap);
    expect(await controller.weirder()).toEqual({ ok: false, rankFloor: ROOM_LIMITS.rankCap });
  });

  it('a like and a dislike are of the card whatever its printing, and the later one wins', async () => {
    const { controller, room } = tableFor();
    expect(await controller.like(SOL_RING.id)).toEqual({ ok: true });
    expect(room().steer.likes).toEqual([SOL_RING.oracleId]);
    expect(await controller.dislike(SOL_RING)).toEqual({ ok: true });
    expect(room().steer).toMatchObject({ likes: [], dislikes: [SOL_RING.oracleId] });
  });

  it('forgets a thing the table was keeping in mind, and puts the gate\'s last sentence away', async () => {
    const start = roomReducer(roomWith(), act.wishAdd({ id: 'wish-1', text: 'more rats', from: 'liliana' }));
    const { controller, room } = tableFor({ room: start });
    expect(await controller.forget('wish-1')).toEqual({ ok: true });
    expect(room().wishes).toEqual([]);
    await controller.setQty(SOL_RING.id, 2);
    expect(room().refusal).toBeTruthy();
    expect(await controller.dismiss()).toEqual({ ok: true });
    expect(room().refusal).toBe(null);
  });
});

describe('a quiet edit is quiet, dated, and safe on any store', () => {
  it('is not a beat: nobody looks up, nobody speaks, no model is asked and nothing is fetched', async () => {
    const { controller, room, looks, log } = tableFor();
    const before = room();
    await controller.rename('Quiet');
    await controller.setRole(SOL_RING.id, 'win');
    await controller.bench(SOL_RING.id);
    await controller.undo();
    await controller.show('build');
    await controller.weirder();
    await controller.like(SOL_RING.id);
    await controller.idle();
    expect(room().beat).toBe(before.beat);
    expect(room().transcript).toEqual(before.transcript);
    expect(looks).toEqual([]);
    expect(log.steps).toEqual([]);
    expect(log.searches).toEqual([]);
  });

  it('moves the room\'s date when it changed something a save keeps, and not for the view or a sentence put away', async () => {
    const { controller, room } = tableFor();
    const dated = room().updatedAt;
    await controller.show('build');
    await controller.dismiss();
    expect(room().updatedAt).toBe(dated);
    await controller.rename('Dated');
    expect(Date.parse(room().updatedAt)).toBeGreaterThan(Date.parse(dated));
  });

  it('reads its own action back through a store that has not drawn it yet', async () => {
    const { controller, store } = tableFor({ lagging: true });
    expect(await controller.rename('Not drawn yet')).toEqual({ ok: true });
    expect(await controller.bench(SOL_RING.id)).toEqual({ ok: true });
    expect(await controller.undo()).toEqual({ ok: true });
    expect(store.getRoom().deck.name).toBe('');
    const drawn = store.flush();
    expect(drawn.deck.name).toBe('Not drawn yet');
    expect(drawn.maybe).toEqual([]);
  });

  it('answers without a room, and after the room is left, without throwing or sending anything', async () => {
    const bare = createHangoutController({ getRoom: () => null, dispatch: () => { throw new Error('sent'); }, deps: worldOf().deps });
    for (const call of [() => bare.rename('x'), () => bare.undo(), () => bare.bench('a'), () => bare.background(null), () => bare.weirder(), () => bare.show('build'), () => bare.like('a'), () => bare.forget('w'), () => bare.dismiss(), () => bare.setQty('a', 2), () => bare.setRole('a', 'ramp'), () => bare.unbench('a')]) {
      expect((await call()).ok).toBe(false);
    }
    const { controller, store } = tableFor();
    controller.dispose();
    const sent = store.actions.length;
    expect((await controller.rename('Too late')).ok).toBe(false);
    expect(store.actions).toHaveLength(sent);
  });
});

// One press, one step back. The filler seats sixty-odd cards and a pasted
// list a hundred; were each its own undo step, the twenty the room keeps
// would be spent on the tail of it and everything before would be out of reach.
describe('a fill and a pasted list are each one thing to undo', () => {
  it('one Undo takes back the whole of "finish it for me"', async () => {
    const { controller, room } = tableFor({ room: roomWith({ main: [SOL_RING, SWAMP] }) });
    const before = room();
    const filled = await controller.finishForMe();
    expect(filled.ok).toBe(true);
    expect(filled.added).toBeGreaterThan(30);
    expect(room().undo).toHaveLength(before.undo.length + 1);
    expect(await controller.undo()).toEqual({ ok: true });
    expect(room().deck).toEqual(before.deck);
    expect(room().maybe).toEqual(before.maybe);
    // And the step before the fill is still there to go back to.
    expect(await controller.undo()).toEqual({ ok: true });
    expect(room().deck.entries.map(seat => seat.cardId)).toEqual([SOL_RING.id]);
  });

  it('a list that runs past a hundred seats what fits of its last line, and says how many did not', async () => {
    const spells = fixtureWithin(['B', 'G'])
      .filter(one => !isLand(one) && !canLeadDeck(one) && !/any number of cards named/i.test(one.rulesText || ''))
      .slice(0, 70);
    expect(spells).toHaveLength(70);
    const list = ['1 Meren of Clan Nel Toth', ...spells.map(one => `1 ${one.frontName || one.name}`), '35 Swamp'].join('\n');
    const { controller, room } = tableFor({ room: roomFor(['liliana']) });
    const answer = await controller.importList(list);
    expect(answer.ok).toBe(true);
    const seats = room().deck.entries;
    const swamps = seats.filter(seat => isBasicLand(room().cards[seat.cardId])).reduce((n, seat) => n + seat.qty, 0);
    // Whatever the gate made of the seventy, the Swamps fill the deck to a hundred and no further.
    expect(deckCount(room())).toBe(100);
    expect(swamps).toBe(100 - 1 - seats.filter(seat => !isBasicLand(room().cards[seat.cardId])).length);
    expect(swamps).toBeGreaterThan(20);
    const said = answer.benched.find(one => one.name === 'Swamp');
    expect(said.reason).toBe(`${35 - swamps} more copies of Swamp would not fit: the deck is at 100 cards.`);
    // Nothing the room said is false: no sentence claims the deck was full when Swamps still fitted.
    expect(room().refusal).toBe(null);
    // The whole list is one step back.
    expect(room().undo).toHaveLength(1);
    expect(await controller.undo()).toEqual({ ok: true });
    expect(room().deck).toMatchObject({ commanderId: null, entries: [] });
    expect(room().maybe).toEqual([]);
  });
});
