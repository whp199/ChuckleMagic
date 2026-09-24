// Four-seat series, step 2D — the departure funnel's contract with the event
// bus (step 2B): WHICH departures are announced, with WHAT stamp, and WHEN.
//
// Pinned by spying on `emitPermanentLeft` — the ONE funnel every departure
// goes through — rather than by reading the bus's reaction, because the
// reaction is 2B's to pin: on this base the bus ignores `ctx.leftGame` and
// walks two seats; after 2B it reads the seat id off `ctx.leftGame` and
// skips that seat's listeners. The facts below are what 2D promises
// whatever bus sits under it:
//
//   1. a card that left the GAME (its owner departed) is announced with
//      `ctx.leftGame` naming THAT SEAT — a seat id, never `true` (2B reads
//      `true` as "the card's owner", which is the wrong seat for a card the
//      departed seat merely controlled) — and with `toGraveyard: false`, so
//      no `dies` is emitted on this base either (CR 700.4);
//   2. a card the departed seat only controlled, exiled to a live owner, is a
//      plain leaves-the-battlefield (no `leftGame`); a Curse binned by CR
//      704.5m is a permanent that died (`toGraveyard: true`);
//   3. in a sweep of several losers EVERY announcement happens after EVERY
//      loser's objects are gone — the co-loser's silence is the sweep's
//      order, not the bus's courtesy.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../events', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, emitPermanentLeft: vi.fn(actual.emitPermanentLeft) };
});

// The engine modules first, so their `./events` import resolves to the
// mock: importing the mocked module first would run its factory's
// `importOriginal` down the actual graph, whose cycle back into events.js
// hands elimination.js the unmocked function.
import { runStateBasedActions } from '../sba';
import { concedeSeat } from '../elimination';
import { emitPermanentLeft } from '../events';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'PhasedOut'];

const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [],
    activePlayer: 'ai3', priorityPlayer: 'ai3', passedInSuccession: 2, holdingPriority: false,
    turnNumber: 5, currentPhase: 'main1',
    commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} }
  };
  SEATS.forEach(seat => {
    ZONES.forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
    s[`${seat}DeckedOut`] = false;
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: true };
  });
  return { ...s, ...over };
};

const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerDeckedOut: false, aiDeckedOut: false, playerManaPool: {}, aiManaPool: {},
  commanderDamage: { player: {}, ai: {} }, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, ...over
});

const creature = (id, owner, name, over = {}) => ({
  instanceId: id, owner, name, typeLine: 'Creature — Bear',
  power: '2', toughness: '2', rulesText: '', cmc: 2, manaCost: '{1}{G}',
  counters: {}, tapped: false, summoningSickness: false, ...over
});
const card = (id, owner, name, typeLine, over = {}) => ({
  instanceId: id, owner, name, typeLine, rulesText: '', cmc: 1, manaCost: '{R}', counters: {}, ...over
});

// One row per announcement: what left, from whose field, and the two bags.
const announced = () => emitPermanentLeft.mock.calls.map(([state, c, fieldSeat, ctx, opts]) => ({
  state, name: c.name, fieldSeat, leftGame: ctx?.leftGame, opts
}));
const rowFor = (name) => announced().find(r => r.name === name);

beforeEach(() => { emitPermanentLeft.mockClear(); });

describe('2D — the departure funnel: what is announced and how', () => {
  it('a card that left the game is announced with `ctx.leftGame` = the departed SEAT ID and no `dies`; a card exiled to a live owner and a binned Curse without it', () => {
    const MC = 'Enchant creature\nYou control enchanted creature.';
    const state = fourSeatState({
      ai3Life: 0,
      ai3Battlefield: [
        creature('ai3_bear', 'ai3', 'Bear of AI3'),
        creature('ai_prize', 'ai', 'Prize of Gonti')   // ai's card, cast by ai3 off Gonti — controlled by default
      ],
      aiBattlefield: [
        creature('ai3_lent', 'ai3', 'Lent to AI', { controlSourceId: 'ai_mc' }),
        card('ai_mc', 'ai', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'ai3_lent', cmc: 4 })
      ],
      playerBattlefield: [
        card('player_curse', 'player', 'Curse of Vengeance', 'Enchantment — Aura Curse', {
          rulesText: 'Enchant player\nWhenever enchanted player casts a spell, put a spite counter on Curse of Vengeance.',
          attachedToPlayer: 'ai3', attachedToName: 'AI3', cmc: 1
        })
      ]
    });
    const s = runStateBasedActions(state);
    expect(s.seats.ai3.eliminated).toBeTruthy();
    // Fact 1 — its own cards, from its field and from ai's.
    expect(rowFor('Bear of AI3')).toMatchObject({ fieldSeat: 'ai3', leftGame: 'ai3', opts: { toGraveyard: false } });
    expect(rowFor('Lent to AI')).toMatchObject({ fieldSeat: 'ai', leftGame: 'ai3', opts: { toGraveyard: false } });
    // Fact 2 — the Gonti prize went to ai's exile: still in the game.
    expect(rowFor('Prize of Gonti')).toMatchObject({ fieldSeat: 'ai3', leftGame: undefined, opts: { toGraveyard: false } });
    expect(s.aiExile.map(c => c.name)).toEqual(['Prize of Gonti']);
    // Fact 2 — the Curse died (CR 704.5m → the graveyard from the battlefield).
    expect(rowFor('Curse of Vengeance')).toMatchObject({ fieldSeat: 'player', leftGame: undefined, opts: { toGraveyard: true } });
    expect(s.playerGraveyard.map(c => c.name)).toEqual(['Curse of Vengeance']);
    // The orphaned Mind Control is the loop's Aura sweep (auras.js
    // sweepOrphanedAuras), an ordinary trip to the graveyard. Whether this spy
    // sees that call depends on the order vi.mock's importOriginal evaluates
    // the modules in (a module loaded inside the events.js cycle binds the
    // original), so it is allowed, and held to the ordinary shape when seen.
    expect(announced().map(r => r.name).filter(n => n !== 'Mind Control').sort()).toEqual(['Bear of AI3', 'Curse of Vengeance', 'Lent to AI', 'Prize of Gonti']);
    if (rowFor('Mind Control')) expect(rowFor('Mind Control')).toMatchObject({ fieldSeat: 'ai', leftGame: undefined, opts: { toGraveyard: true } });
    // Never the boolean.
    announced().forEach(r => expect(r.leftGame === undefined || typeof r.leftGame === 'string').toBe(true));
  });

  it('in a sweep of two losers every announcement runs after BOTH seats\' objects are gone, each card stamped with its own owner', () => {
    const MC = 'Enchant creature\nYou control enchanted creature.';
    const state = fourSeatState({
      ai2Life: 0, ai3Life: 0,
      ai2Battlefield: [creature('ai2_bear', 'ai2', 'Bear of AI2')],
      ai3Battlefield: [
        creature('ai3_bear', 'ai3', 'Bear of AI3'),
        creature('ai2_lent', 'ai2', 'Lent to AI3', { controlSourceId: 'ai3_mc' }),
        card('ai3_mc', 'ai3', 'Mind Control', 'Enchantment — Aura', { rulesText: MC, attachedTo: 'ai2_lent', cmc: 4 })
      ],
      ai2Hand: [card('ai2_h', 'ai2', 'In Hand', 'Instant')],
      ai3Exile: [card('ai3_x', 'ai3', 'In Exile', 'Instant')]
    });
    const s = runStateBasedActions(state);
    expect(s.seats.ai2.eliminated.sweep).toBe(1);
    expect(s.seats.ai3.eliminated.sweep).toBe(1);
    const rows = announced();
    expect(rows.map(r => r.name).sort()).toEqual(['Bear of AI2', 'Bear of AI3', 'Lent to AI3', 'Mind Control']);
    // Fact 3 — at every announcement both losers' zones are already empty.
    rows.forEach(r => {
      ['ai2', 'ai3'].forEach(seat => ZONES.forEach(z => expect(r.state[`${seat}${z}`]).toEqual([])));
    });
    // Each card names the seat it left with — the co-loser's lent creature its OWNER, not the field it sat on.
    expect(rowFor('Bear of AI2').leftGame).toBe('ai2');
    expect(rowFor('Lent to AI3')).toMatchObject({ fieldSeat: 'ai3', leftGame: 'ai2' });
    expect(rowFor('Bear of AI3').leftGame).toBe('ai3');
    expect(rowFor('Mind Control').leftGame).toBe('ai3');
  });

  it('the scoop in a pod announces through the same funnel with the same stamp', () => {
    const s = concedeSeat(fourSeatState({ playerBattlefield: [creature('player_b', 'player', 'Bear of PLAYER')] }), 'player');
    expect(s.seats.player.eliminated).toMatchObject({ reason: 'concede' });
    expect(rowFor('Bear of PLAYER')).toMatchObject({ fieldSeat: 'player', leftGame: 'player', opts: { toGraveyard: false } });
  });

  it('at N=2 nothing is announced as a departure: a lethal state is untouched and the scoop announces nothing', () => {
    const state = twoSeatState({ aiLife: 0, aiBattlefield: [creature('ai_b', 'ai', 'Bear')] });
    expect(runStateBasedActions(state)).toEqual(state);
    expect(concedeSeat(state, 'player').gameOver).toMatchObject({ over: true, winner: 'ai', reason: 'concede' });
    expect(announced()).toEqual([]);
  });
});
