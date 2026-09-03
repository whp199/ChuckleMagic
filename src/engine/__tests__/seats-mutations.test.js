// Four-seat series, step 1A — the applier and the state-based actions reach
// every zone through the seat vocabulary (engine/seats.js).
//
// What this pins, on APPLIED STATE over a four-seat table (`turnOrder` of
// player, ai, ai2, ai3 — the ai seats all AI, the player seat human unless a
// test says otherwise):
//
//   - a wipe / bounce / graveyard-exile names its seats — a seat id, a LIST
//     of seat ids, or 'all' ('both' stays the two-seat alias);
//   - CHANGE_LIFE charges ANY seat id (the legacy capitalised tokens still
//     read) and seeds the per-turn trackers for that seat;
//   - GAIN_CONTROL moves a permanent between two AI seats; MOVE_CARD reaches
//     a third seat's graveyard and lands under a third seat's control;
//   - the decisions an AI seat makes inline (DISCARD, LOOK_TOP,
//     REQUEST_CHOICE, the clone gate, an as-enters choice) are made for ai2
//     and ai3 with no request, because the fork asks `seatIsAi`, never
//     `=== 'ai'` (PROJECT_STATE §2aj rule 1) — and the log names the seat;
//   - the toughness SBA on ai2's field buries in ai2's graveyard and announces
//     the departure for ai2; the control-revert SBA hands an ai3-owned
//     permanent home from any seat's field;
//   - the two-seat game is the special case: a lethal CHANGE_LIFE and a
//     DESTROY_ALL 'both' deep-equal the pre-step applier's output, built by
//     hand from the old code's known behaviour.
//
// One deliberate two-seat change, pinned here and enumerated in the step
// record: a `player` seat PLAYED BY AN AI (the 0.8.0 harness) now takes the
// AI arm inline where it used to be handed a request — the rule-1 fork.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect, vi } from 'vitest';
import { applyMutations, applyTapPlanSacrifices, enterBattlefield } from '../mutations';
import { runStateBasedActions } from '../sba';
import { emitPermanentLeft } from '../events';
import { rankForAi } from '../cardPick';

// A pass-through spy on the one departure funnel, so the SBA test can read
// which SEAT the sweep announced a death for.
vi.mock('../events', async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, emitPermanentLeft: vi.fn((...args) => mod.emitPermanentLeft(...args)) };
});

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];

/** A four-seat table: every per-seat key present, every AI seat an AI, the human at `player`. */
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
    activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, currentPhase: 'main1'
  };
  SEATS.forEach(seat => {
    ZONES.forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  });
  return { ...s, ...over };
};

/** The two-seat state every fixture in this suite has always built. */
const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

const creature = (id, owner, name, over = {}) => ({
  instanceId: id, owner, name, typeLine: 'Creature — Bear',
  power: '2', toughness: '2', rulesText: '', cmc: 2, manaCost: '{1}{G}',
  counters: {}, tapped: false, summoningSickness: false, ...over
});
const land = (id, owner, name = 'Forest') => ({
  instanceId: id, owner, name, typeLine: 'Basic Land — Forest', rulesText: '', cmc: 0, counters: {}, tapped: false
});
const spell = (id, owner, name, cmc) => ({
  instanceId: id, owner, name, typeLine: 'Sorcery', rulesText: '', cmc, counters: {}
});

const apply = (state, muts, controller = 'player') => applyMutations(state, muts, controller, {});
const names = (pile) => (pile || []).map(c => c.name);
const log = (state) => state.logHistory.join('\n');

describe('1A — wipes, bounces and graveyard exile name seats', () => {
  const boards = () => fourSeatState({
    playerBattlefield: [creature('player_b', 'player', 'Player Bear')],
    aiBattlefield: [creature('ai_b', 'ai', 'AI Bear')],
    ai2Battlefield: [creature('ai2_b', 'ai2', 'AI2 Bear')],
    ai3Battlefield: [creature('ai3_b', 'ai3', 'AI3 Bear')]
  });

  it("DESTROY_ALL filter.side 'all' clears four fields into four graveyards", () => {
    const s = apply(boards(), [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all' } }]);
    const bearOf = { player: 'Player Bear', ai: 'AI Bear', ai2: 'AI2 Bear', ai3: 'AI3 Bear' };
    SEATS.forEach(seat => {
      expect(s[`${seat}Battlefield`]).toEqual([]);
      expect(names(s[`${seat}Graveyard`])).toEqual([bearOf[seat]]);
    });
    expect(log(s)).toMatch(/"AI2 Bear" is destroyed and moves to AI2's Graveyard\./);
    expect(log(s)).toMatch(/"AI3 Bear" is destroyed and moves to AI3's Graveyard\./);
  });

  it("'both' is the two-seat alias of 'all' — every seat, not two of four", () => {
    const s = apply(boards(), [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } }]);
    SEATS.forEach(seat => expect(s[`${seat}Battlefield`]).toEqual([]));
  });

  it("filter.side: ['ai2', 'ai3'] clears exactly those two", () => {
    const s = apply(boards(), [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: ['ai2', 'ai3'] } }]);
    expect(names(s.playerBattlefield)).toEqual(['Player Bear']);
    expect(names(s.aiBattlefield)).toEqual(['AI Bear']);
    expect(s.ai2Battlefield).toEqual([]);
    expect(s.ai3Battlefield).toEqual([]);
    expect(names(s.ai2Graveyard)).toEqual(['AI2 Bear']);
    expect(names(s.ai3Graveyard)).toEqual(['AI3 Bear']);
  });

  it('a single third-seat id wipes that seat alone, and a wipe to exile lands in its exile', () => {
    const s = apply(boards(), [{ type: 'DESTROY_ALL', exile: true, filter: { types: ['creature'], side: 'ai3' } }]);
    expect(s.ai3Battlefield).toEqual([]);
    expect(names(s.ai3Exile)).toEqual(['AI3 Bear']);
    expect(names(s.ai2Battlefield)).toEqual(['AI2 Bear']);
    expect(log(s)).toMatch(/"AI3 Bear" is exiled to AI3's Exile\./);
  });

  it("Deadly Tempest's rider charges each seat for its own casualties", () => {
    const s = apply(boards(), [{ type: 'DESTROY_ALL', lifePerDestroyed: true, filter: { types: ['creature'], side: 'all' } }]);
    SEATS.forEach(seat => expect(s[`${seat}Life`]).toBe(39));
    expect(log(s)).toMatch(/AI3 loses 1 life for creatures destroyed this way \(now 39\)\./);
  });

  it('BOUNCE_ALL with a seat list returns each permanent to its OWNER’s hand', () => {
    const stolen = creature('ai3_stolen', 'ai3', 'Stolen Bear');
    const s = apply(fourSeatState({
      aiBattlefield: [creature('ai_b', 'ai', 'AI Bear')],
      ai2Battlefield: [creature('ai2_b', 'ai2', 'AI2 Bear'), stolen],
      ai3Battlefield: [creature('ai3_b', 'ai3', 'AI3 Bear')]
    }), [{ type: 'BOUNCE_ALL', filter: { side: ['ai', 'ai2'] } }]);
    expect(names(s.aiHand)).toEqual(['AI Bear']);
    expect(names(s.ai2Hand)).toEqual(['AI2 Bear']);
    expect(names(s.ai3Hand)).toEqual(['Stolen Bear']);          // CR 400.3 — home to ai3
    expect(names(s.ai3Battlefield)).toEqual(['AI3 Bear']);      // not named, untouched
    expect(log(s)).toMatch(/"Stolen Bear" is returned to AI3's hand\./);
  });

  it("EXILE_ZONE side 'ai2' empties ai2's graveyard into its exile and leaves ai3's alone", () => {
    const s = apply(fourSeatState({
      ai2Graveyard: [spell('ai2_s1', 'ai2', 'Rite', 3), creature('ai_c', 'ai', 'Borrowed')],
      ai3Graveyard: [spell('ai3_s1', 'ai3', 'Doom', 4)]
    }), [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'ai2' }]);
    expect(s.ai2Graveyard).toEqual([]);
    expect(names(s.ai2Exile)).toEqual(['Rite']);
    expect(names(s.aiExile)).toEqual(['Borrowed']);            // the owner's exile
    expect(names(s.ai3Graveyard)).toEqual(['Doom']);
    expect(log(s)).toMatch(/2 card\(s\) are exiled from graveyards\./);
  });

  it("EXILE_ZONE side 'all' reaches every seat's graveyard", () => {
    const s = apply(fourSeatState({
      playerGraveyard: [spell('p1', 'player', 'A', 1)], aiGraveyard: [spell('a1', 'ai', 'B', 1)],
      ai2Graveyard: [spell('b1', 'ai2', 'C', 1)], ai3Graveyard: [spell('c1', 'ai3', 'D', 1)]
    }), [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'all' }]);
    SEATS.forEach(seat => {
      expect(s[`${seat}Graveyard`]).toEqual([]);
      expect(s[`${seat}Exile`]).toHaveLength(1);
    });
  });
});

describe('1A — CHANGE_LIFE charges the seat it names', () => {
  it("target 'ai2' charges ai2 and seeds lifeLostThisTurn.ai2", () => {
    const s = apply(fourSeatState(), [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -4 }], 'ai');
    expect(s.ai2Life).toBe(36);
    expect(s.aiLife).toBe(40);
    expect(s.playerLife).toBe(40);
    expect(s.lifeLostThisTurn).toEqual({ player: 0, ai: 0, ai2: 4, ai3: 0 });
    expect(log(s)).toMatch(/^AI2 life total changes by -4 \(New: 36 HP\)\.$/m);
  });

  it("the legacy capitalised 'AI' still charges the ai seat", () => {
    const s = apply(fourSeatState(), [{ type: 'CHANGE_LIFE', target: 'AI', amount: -3 }], 'player');
    expect(s.aiLife).toBe(37);
    expect(s.lifeLostThisTurn.ai).toBe(3);
    expect(s.ai2Life).toBe(40);
  });

  it("'Player' still charges the player, and damage to ai3 lands in damageToPlayersThisTurn.ai3", () => {
    const s = apply(fourSeatState(), [
      { type: 'CHANGE_LIFE', target: 'Player', amount: -2 },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -6, isDamage: true }
    ], 'ai2');
    expect(s.playerLife).toBe(38);
    expect(s.ai3Life).toBe(34);
    expect(s.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0, ai2: 0, ai3: 6 });
    expect(s.lifeLostThisTurn).toEqual({ player: 2, ai: 0, ai2: 0, ai3: 6 });
  });

  it('a tracker written before the seat existed reads 0 for it and gains its row', () => {
    const s = apply(fourSeatState({ lifeLostThisTurn: { player: 0, ai: 1 } }),
      [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -1 }], 'ai');
    expect(s.lifeLostThisTurn).toEqual({ player: 0, ai: 1, ai2: 1 });
  });

  it('a gain for ai3 is a gain for ai3, and only losses are tracked', () => {
    const s = apply(fourSeatState(), [{ type: 'CHANGE_LIFE', target: 'ai3', amount: 5 }], 'ai3');
    expect(s.ai3Life).toBe(45);
    expect(s.lifeLostThisTurn).toBeUndefined();
    expect(log(s)).toMatch(/AI3 life total changes by \+5 \(New: 45 HP\)\./);
  });
});

describe('1A — control and movement between third seats', () => {
  it('GAIN_CONTROL ai2 → ai3 moves the card and keeps its owner', () => {
    // The control source sits on ai3's field, so the SBA's revert check
    // (source still in play, on the taker's side) leaves the steal standing.
    const source = creature('ai3_src', 'ai3', 'Control Magic', { typeLine: 'Enchantment — Aura' });
    const s = apply(fourSeatState({ ai2Battlefield: [creature('ai2_b', 'ai2', 'AI2 Bear', { tapped: true })], ai3Battlefield: [source] }),
      [{ type: 'GAIN_CONTROL', cardId: 'ai2_b', controller: 'ai3', untap: true, sourceId: 'ai3_src' }], 'ai3');
    expect(s.ai2Battlefield).toEqual([]);
    expect(names(s.ai3Battlefield)).toEqual(['Control Magic', 'AI2 Bear']);
    expect(s.ai3Battlefield[1]).toMatchObject({ owner: 'ai2', tapped: false, summoningSickness: true, controlSourceId: 'ai3_src' });
    expect(log(s)).toMatch(/^AI3 gains control of "AI2 Bear"\.$/m);
  });

  it('… and when that source leaves, the state-based sweep sends the card home to ai2', () => {
    const s = runStateBasedActions(fourSeatState({
      ai3Battlefield: [creature('ai2_b', 'ai2', 'AI2 Bear', { controlSourceId: 'ai3_src' })]
    }));
    expect(s.ai3Battlefield).toEqual([]);
    expect(names(s.ai2Battlefield)).toEqual(['AI2 Bear']);
  });

  it('GAIN_CONTROL by the seat that already controls it, or of a card not in play, does nothing', () => {
    const base = fourSeatState({ ai2Battlefield: [creature('ai2_b', 'ai2', 'AI2 Bear')] });
    const same = apply(base, [{ type: 'GAIN_CONTROL', cardId: 'ai2_b', controller: 'ai2' }], 'ai2');
    expect(names(same.ai2Battlefield)).toEqual(['AI2 Bear']);
    expect(same.logHistory).toEqual([]);
    const gone = apply(base, [{ type: 'GAIN_CONTROL', cardId: 'nobody', controller: 'ai3' }], 'ai3');
    expect(gone.ai3Battlefield).toEqual([]);
  });

  it("GAIN_CONTROL reads the legacy 'AI' token as the ai seat and refuses a non-seat", () => {
    const base = fourSeatState({ ai3Battlefield: [creature('ai3_b', 'ai3', 'AI3 Bear')] });
    const taken = apply(base, [{ type: 'GAIN_CONTROL', cardId: 'ai3_b', controller: 'AI' }], 'ai');
    expect(names(taken.aiBattlefield)).toEqual(['AI3 Bear']);
    const refused = apply(base, [{ type: 'GAIN_CONTROL', cardId: 'ai3_b', controller: 'nobody' }], 'ai');
    expect(names(refused.ai3Battlefield)).toEqual(['AI3 Bear']);
  });

  it("MOVE_CARD from ai3Graveyard to the battlefield under ai2's control", () => {
    const s = apply(fourSeatState({ ai3Graveyard: [creature('ai3_c', 'ai3', 'Reanimated')] }),
      [{ type: 'MOVE_CARD', cardId: 'ai3_c', to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(s.ai3Graveyard).toEqual([]);
    expect(names(s.ai2Battlefield)).toEqual(['Reanimated']);
    expect(s.ai2Battlefield[0].owner).toBe('ai3');
    expect(log(s)).toMatch(/"Reanimated" enters the Battlefield under AI2's control\./);
  });

  it("a stolen permanent dying on ai's field goes to ITS OWNER ai2's graveyard (CR 400.3)", () => {
    const s = apply(fourSeatState({ aiBattlefield: [creature('ai2_c', 'ai2', 'Taken')] }),
      [{ type: 'MOVE_CARD', cardId: 'ai2_c', to: 'graveyard' }], 'ai');
    expect(s.aiBattlefield).toEqual([]);
    expect(names(s.ai2Graveyard)).toEqual(['Taken']);
    expect(log(s)).toMatch(/"Taken" moves to AI2's graveyard\./);
  });

  it("MOVE_CARD reaches ai3's library and its exile, and a commander returns to ai3's command zone", () => {
    const s = apply(fourSeatState({
      ai3Library: [spell('ai3_l1', 'ai3', 'Top', 1)],
      ai3Battlefield: [creature('ai3_cmd_1', 'ai3', 'Chandra', { isCommander: true })],
      ai3CommandZone: { commander: { instanceId: 'ai3_cmd_1' }, taxCount: 0, inZone: false }
    }), [
      { type: 'MOVE_CARD', cardId: 'ai3_l1', to: 'exile' },
      { type: 'MOVE_CARD', cardId: 'ai3_cmd_1', to: 'commandZone' }
    ], 'ai');
    expect(names(s.ai3Exile)).toEqual(['Top']);
    expect(s.ai3Library).toEqual([]);
    expect(s.ai3Battlefield).toEqual([]);
    expect(s.ai3CommandZone.inZone).toBe(true);
    expect(log(s)).toMatch(/Commander "Chandra" returns to AI3's Command Zone\./);
  });

  it('CREATE_TOKEN for ai3 mints on ai3’s field, owned by ai3, and the log names the seat', () => {
    const s = apply(fourSeatState(), [{ type: 'CREATE_TOKEN', controller: 'ai3', name: 'Spirit', typeLine: 'Token Creature — Spirit', power: 1, toughness: 1, amount: 2 }], 'ai');
    expect(s.ai3Battlefield).toHaveLength(2);
    expect(s.ai3Battlefield.every(t => t.owner === 'ai3' && t.isToken)).toBe(true);
    expect(s.aiBattlefield).toEqual([]);
    expect(log(s)).toMatch(/^AI3 creates 2 "Spirit" token\(s\) on the Battlefield\.$/m);
  });

  it('counters, mill, exile-top and creature damage find a third seat', () => {
    const s = apply(fourSeatState({
      ai3Battlefield: [creature('ai3_b', 'ai3', 'AI3 Bear')],
      ai2Library: [spell('ai2_l1', 'ai2', 'One', 1), spell('ai2_l2', 'ai2', 'Two', 2), spell('ai2_l3', 'ai2', 'Three', 3)],
      ai3Library: [spell('ai3_l1', 'ai3', 'Top', 5)],
      ai2Battlefield: [creature('ai2_v', 'ai2', 'Victim')]
    }), [
      { type: 'ADD_COUNTER', cardId: 'ai3_b', counterType: '+1/+1', amount: 2 },
      { type: 'MILL', controller: 'ai2', amount: 2 },
      { type: 'EXILE_TOP', from: 'ai3', amount: 1, castPermission: { by: 'ai', free: true } },
      { type: 'DAMAGE_CREATURE', cardId: 'ai2_v', amount: 2, sourceName: 'Shock' }
    ], 'ai');
    expect(s.ai3Battlefield[0].counters).toEqual({ '+1/+1': 2 });
    expect(names(s.ai2Graveyard)).toEqual(['One', 'Two', 'Victim']);
    expect(names(s.ai2Library)).toEqual(['Three']);
    expect(names(s.ai3Exile)).toEqual(['Top']);
    expect(s.ai3Exile[0].castPermission).toMatchObject({ by: 'ai', free: true });
    expect(s.ai2Battlefield).toEqual([]);
    expect(log(s)).toMatch(/^AI2 mills 2 card\(s\): "One", "Two"\.$/m);
    expect(log(s)).toMatch(/^AI3 exiles 1 card\(s\) from the top of their library: "Top"\.$/m);
    expect(log(s)).toMatch(/^AI may cast "Top" from exile without paying mana costs\.$/m);
    expect(log(s)).toMatch(/"Victim" dies and moves to AI2's Graveyard\./);
  });
});

describe('1A — an AI seat decides inline; the human is asked', () => {
  it("DISCARD for ai3 sheds from ai3's hand with no request, surplus lands first", () => {
    const s = apply(fourSeatState({
      ai3Hand: [spell('ai3_h1', 'ai3', 'Big Spell', 6), land('ai3_h2', 'ai3'), spell('ai3_h3', 'ai3', 'Cheap', 1)],
      ai3Battlefield: [1, 2, 3, 4, 5].map(i => land(`ai3_f${i}`, 'ai3')),
      aiHand: [spell('ai_h1', 'ai', 'Untouched', 2)]
    }), [{ type: 'DISCARD', controller: 'ai3', amount: 1 }], 'player');
    expect(s.pendingDiscardRequest).toBeUndefined();
    expect(names(s.ai3Hand)).toEqual(['Big Spell', 'Cheap']);
    expect(names(s.ai3Graveyard)).toEqual(['Forest']);
    expect(names(s.aiHand)).toEqual(['Untouched']);
    expect(log(s)).toMatch(/^AI3 discards 1 card\(s\): "Forest"\.$/m);
  });

  it('DISCARD for the human still parks the request; an AI-played player seat is served inline (the rule-1 fork)', () => {
    const hand = [spell('player_h1', 'player', 'A', 3), spell('player_h2', 'player', 'B', 5)];
    const human = apply(fourSeatState({ playerHand: hand }), [{ type: 'DISCARD', controller: 'player', amount: 1 }], 'ai');
    expect(human.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
    expect(human.playerHand).toHaveLength(2);
    expect(log(human)).toMatch(/PLAYER must discard 1 card\(s\)\./);

    // The 0.8.0 harness: the player's seat played by an AI. Before this step
    // the request was parked and Tabletop auto-answered it; now the applier
    // decides as it does for every other AI seat. Enumerated in the step
    // record as the one two-seat behaviour change (harness only).
    const played = apply(fourSeatState({
      playerHand: hand,
      seats: { player: { kind: 'ai', personaId: 'vraska' }, ai: { kind: 'ai', personaId: 'jace' } }
    }), [{ type: 'DISCARD', controller: 'player', amount: 1 }], 'ai');
    expect(played.pendingDiscardRequest).toBeUndefined();
    expect(names(played.playerHand)).toEqual(['A']);         // the most expensive spell goes
    expect(names(played.playerGraveyard)).toEqual(['B']);
    expect(log(played)).toMatch(/^PLAYER discards 1 card\(s\): "B"\.$/m);
  });

  it("LOOK_TOP for ai3 reads ai3's library and board — keep a land when short, surveil into ai3's graveyard", () => {
    const base = fourSeatState({
      ai3Library: [land('ai3_l1', 'ai3', 'Island'), spell('ai3_l2', 'ai3', 'Under', 2)],
      aiLibrary: [spell('ai_l1', 'ai', 'Not mine', 2)]
    });
    const scry = apply(base, [{ type: 'LOOK_TOP', controller: 'ai3', amount: 1, mode: 'scry' }], 'ai3');
    expect(scry.pendingLookRequest).toBeUndefined();
    expect(names(scry.ai3Library)).toEqual(['Island', 'Under']);
    expect(log(scry)).toMatch(/^AI3 keeps "Island" on top\.$/m);

    const surveil = apply(base, [{ type: 'LOOK_TOP', controller: 'ai3', amount: 1, mode: 'surveil' }], 'ai3');
    expect(names(surveil.ai3Graveyard)).toEqual(['Island']);
    expect(names(surveil.ai3Library)).toEqual(['Under']);
    expect(names(surveil.aiLibrary)).toEqual(['Not mine']);
    expect(log(surveil)).toMatch(/^AI3 surveils "Island" into the graveyard\.$/m);

    const human = apply(base, [{ type: 'LOOK_TOP', controller: 'player', amount: 2, mode: 'scry' }], 'player');
    expect(human.pendingLookRequest).toMatchObject({ side: 'player', mode: 'scry', remaining: 2 });
  });

  it('REQUEST_CHOICE for ai2 over ai3Graveyard picks with rankForAi and moves the card under ai2', () => {
    const pool = [creature('ai3_g1', 'ai3', 'Grizzly Bears', { cmc: 2 }), creature('ai3_g2', 'ai3', 'Archon of Cruelty', { cmc: 8 })];
    const s = apply(fourSeatState({ ai3Graveyard: pool }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai2', zone: 'ai3Graveyard', action: 'returnToBattlefield', count: 1, sourceName: 'Reanimate' }], 'ai2');
    expect(s.pendingCardPick).toBeFalsy();
    expect(names(s.ai2Battlefield)).toEqual([rankForAi(pool)[0].name]);
    expect(s.ai2Battlefield[0].owner).toBe('ai3');
    expect(names(s.ai3Graveyard)).toEqual(['Grizzly Bears']);
    expect(log(s)).toMatch(/"Reanimate": AI2 chooses "Archon of Cruelty"/);
  });

  it("a destructive pick on ai2's OWN pile gives up the least (ownPile reads the zone's seat)", () => {
    const s = apply(fourSeatState({
      ai2Graveyard: [creature('ai2_g1', 'ai2', 'Grizzly Bears', { cmc: 2 }), creature('ai2_g2', 'ai2', 'Archon of Cruelty', { cmc: 8 })]
    }), [{ type: 'REQUEST_CHOICE', controller: 'ai2', zone: 'ai2Graveyard', action: 'exileCards', count: 1 }], 'ai2');
    expect(names(s.ai2Exile)).toEqual(['Grizzly Bears']);
    expect(names(s.ai2Graveyard)).toEqual(['Archon of Cruelty']);
  });

  it('a clone entering for ai2 copies inline; an as-enters choice for ai3 is stamped with no prompt', () => {
    const clone = creature('ai2_clone', 'ai2', 'Clone', {
      typeLine: 'Creature — Shapeshifter', power: '0', toughness: '0',
      rulesText: 'You may have Clone enter as a copy of any creature on the battlefield.'
    });
    const entered = enterBattlefield(fourSeatState({ ai3Battlefield: [creature('ai3_t', 'ai3', 'Grave Titan', { power: '6', toughness: '6', cmc: 6 })] }),
      clone, 'ai2', {});
    expect(entered.pendingCardPick).toBeUndefined();
    expect(entered.ai2Battlefield[0]).toMatchObject({ name: 'Grave Titan', cloneOf: 'Grave Titan', owner: 'ai2' });
    expect(entered.logHistory.join('\n')).toMatch(/"Clone" enters as a copy of "Grave Titan"\./);

    const cavern = creature('ai3_cav', 'ai3', 'Cavern of Souls', {
      typeLine: 'Land', power: null, toughness: null,
      rulesText: 'As Cavern of Souls enters, choose a creature type.\n{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type, and that spell can\'t be countered.'
    });
    const landed = enterBattlefield(fourSeatState({ ai3Hand: [creature('ai3_e', 'ai3', 'Elf', { typeLine: 'Creature — Elf Druid' })] }), cavern, 'ai3', {});
    expect(landed.pendingAsEntersChoice).toBeUndefined();
    // The answer is stamped for the deciding seat. WHICH type it names is
    // asEnters.js's (step 1D reads the controller's own zones; until then
    // the default reads the two-seat piles) — pinned there, not here.
    expect(typeof landed.ai3Battlefield[0].chosenType).toBe('string');
  });
});

describe('1A — state-based actions over every seat', () => {
  it("toughness death on ai2's field goes to ai2's graveyard and is announced for ai2", () => {
    emitPermanentLeft.mockClear();
    const dying = creature('ai2_d', 'ai2', 'Withered', { counters: { '-1/-1': 2 } });
    const s = runStateBasedActions(fourSeatState({ ai2Battlefield: [dying, creature('ai2_ok', 'ai2', 'Fine')] }));
    expect(names(s.ai2Battlefield)).toEqual(['Fine']);
    expect(names(s.ai2Graveyard)).toEqual(['Withered']);
    expect(log(s)).toMatch(/\[SBA\] "Withered" has toughness 0 and dies\./);
    const call = emitPermanentLeft.mock.calls.find(args => args[1]?.instanceId === 'ai2_d');
    expect(call).toBeTruthy();
    expect(call[2]).toBe('ai2');
  });

  it('a stolen ai3-owned permanent whose control source left the battlefield goes home to ai3', () => {
    const taken = creature('ai3_taken', 'ai3', 'Dominated', { controlSourceId: 'ai_gone' });
    const s = runStateBasedActions(fourSeatState({ aiBattlefield: [taken, creature('ai_own', 'ai', 'Own')] }));
    expect(names(s.aiBattlefield)).toEqual(['Own']);
    expect(names(s.ai3Battlefield)).toEqual(['Dominated']);
    expect(s.ai3Battlefield[0].controlSourceId).toBeUndefined();
    expect(log(s)).toMatch(/\[Control\] "Dominated" returns to its owner — the permanent controlling it left the battlefield\./);
  });

  it('… and when the source is still in play but on ANOTHER seat’s field, it goes home too (0.7.4 T3)', () => {
    const source = creature('ai_flayer', 'ai', 'Mind Flayer', { typeLine: 'Creature — Horror' });
    const taken = creature('ai3_taken', 'ai3', 'Dominated', { controlSourceId: 'ai_flayer' });
    // The Flayer itself has been stolen by ai2; the creature it dominates is still on ai's field.
    const s = runStateBasedActions(fourSeatState({ aiBattlefield: [taken], ai2Battlefield: [source] }));
    expect(s.aiBattlefield).toEqual([]);
    expect(names(s.ai3Battlefield)).toEqual(['Dominated']);
    expect(log(s)).toMatch(/\[Control\] "Dominated" returns to its owner — the permanent controlling it changed sides\./);
  });

  it('a source still on the SAME seat’s field keeps the permanent where it is', () => {
    const source = creature('ai_flayer', 'ai', 'Mind Flayer');
    const taken = creature('ai3_taken', 'ai3', 'Dominated', { controlSourceId: 'ai_flayer' });
    const state = fourSeatState({ aiBattlefield: [taken, source] });
    const s = runStateBasedActions(state);
    expect(names(s.aiBattlefield)).toEqual(['Dominated', 'Mind Flayer']);
    expect(s.ai3Battlefield).toEqual([]);
  });
});

describe('1A — the two-seat game is the special case (pre-step output, built by hand)', () => {
  it('a lethal CHANGE_LIFE deep-equals the old applier’s output', () => {
    const state = twoSeatState({ playerLife: 3, logHistory: ['prior line'] });
    const s = apply(state, [{ type: 'CHANGE_LIFE', target: 'Player', amount: -5 }], 'ai');
    expect(s).toEqual({
      ...state,
      playerLife: -2,
      lifeLostThisTurn: { player: 5, ai: 0 },
      logHistory: ['prior line', 'PLAYER life total changes by -5 (New: -2 HP).']
    });
  });

  it("a DESTROY_ALL 'both' deep-equals the old applier’s output", () => {
    const bear = creature('player_bear', 'player', 'Grizzly Bears');
    const titan = creature('ai_titan', 'ai', 'Grave Titan', { power: '6', toughness: '6', cmc: 6 });
    const rock = { instanceId: 'ai_rock', owner: 'ai', name: 'Sol Ring', typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.', cmc: 1, counters: {}, tapped: false };
    const state = twoSeatState({ playerBattlefield: [bear], aiBattlefield: [titan, rock] });
    const s = apply(state, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'both' } }], 'player');
    expect(s).toEqual({
      ...state,
      playerBattlefield: [],
      aiBattlefield: [rock],
      playerGraveyard: [bear],
      aiGraveyard: [titan],
      logHistory: [
        '"Grizzly Bears" is destroyed and moves to PLAYER\'s Graveyard.',
        '"Grave Titan" is destroyed and moves to AI\'s Graveyard.'
      ]
    });
  });

  it('PROLIFERATE at N=2 is unchanged — own counters and the opponent’s harmful ones', () => {
    const own = creature('ai_c', 'ai', 'Walker', { counters: { '+1/+1': 1 } });
    const theirsGood = creature('player_c', 'player', 'Buffed', { counters: { '+1/+1': 1 } });
    const theirsBad = creature('player_d', 'player', 'Cursed', { counters: { '-1/-1': 1 }, power: '3', toughness: '3' });
    const s = apply(twoSeatState({ aiBattlefield: [own], playerBattlefield: [theirsGood, theirsBad] }),
      [{ type: 'PROLIFERATE', controller: 'ai', sourceName: 'Contagion' }], 'ai');
    expect(s.aiBattlefield[0].counters).toEqual({ '+1/+1': 2 });
    expect(s.playerBattlefield.find(c => c.name === 'Buffed').counters).toEqual({ '+1/+1': 1 });
    expect(s.playerBattlefield.find(c => c.name === 'Cursed').counters).toEqual({ '-1/-1': 2 });
    // Seat order in the log: the player's field is walked first, as it always was.
    expect(log(s)).toMatch(/"Contagion": proliferate — "Cursed" \(-1\/-1\), "Walker" \(\+1\/\+1\)\./);
  });

  it("PROLIFERATE for ai2 at four seats reads its own field and, until 3E, the one next opponent's", () => {
    const own = creature('ai2_c', 'ai2', 'Mine', { counters: { '+1/+1': 1 } });
    // 3/3s, so a second -1/-1 counter leaves a 1/1 for the SBA to keep.
    const next = creature('ai3_c', 'ai3', 'Next', { counters: { '-1/-1': 1 }, power: '3', toughness: '3' });
    const far = creature('player_c', 'player', 'Far', { counters: { '-1/-1': 1 }, power: '3', toughness: '3' });
    const s = apply(fourSeatState({ ai2Battlefield: [own], ai3Battlefield: [next], playerBattlefield: [far] }),
      [{ type: 'PROLIFERATE', controller: 'ai2' }], 'ai2');
    expect(s.pendingCardPick).toBeUndefined();
    expect(s.ai2Battlefield[0].counters).toEqual({ '+1/+1': 2 });
    expect(s.ai3Battlefield[0].counters).toEqual({ '-1/-1': 2 });
    expect(s.playerBattlefield[0].counters).toEqual({ '-1/-1': 1 });   // wave-3 3E widens this to every opponent
  });

  it("Forbidden Orchard's Spirit still goes to the one opponent at N=2, with the old log line", () => {
    const plan = [{ instanceId: 'player_orch', name: 'Forbidden Orchard', riders: [{ kind: 'opponentToken', text: '1/1 colorless Spirit creature token' }] }];
    const s = applyTapPlanSacrifices(twoSeatState(), plan, 'player', {});
    expect(s.aiBattlefield).toHaveLength(1);
    expect(s.aiBattlefield[0]).toMatchObject({ owner: 'ai', isToken: true, typeLine: 'Token Creature — Spirit' });
    expect(s.playerBattlefield).toEqual([]);
    expect(s.logHistory[0]).toBe('[Mana] "Forbidden Orchard": AI creates a Spirit Token.');
  });

  it('WIN_GAME / LOSE_GAME at N=2 write the old gameOver and the old line', () => {
    const won = apply(twoSeatState(), [{ type: 'WIN_GAME', sourceName: 'Mechanized Production' }], 'ai');
    expect(won.gameOver).toEqual({ over: true, winner: 'ai', reason: 'effect', detail: '"Mechanized Production": AI wins the game.' });
    expect(won.logHistory).toEqual(['[Game] "Mechanized Production": AI wins the game.', '=== GAME OVER: AI wins (effect) ===']);
    const lost = apply(twoSeatState(), [{ type: 'LOSE_GAME', sourceName: 'Biovisionary' }], 'ai');
    expect(lost.gameOver).toEqual({ over: true, winner: 'player', reason: 'effect', detail: '"Biovisionary": AI loses the game.' });
    expect(lost.logHistory[1]).toBe('=== GAME OVER: PLAYER wins (effect) ===');
  });

  it('a two-seat state with an AI opponent still shreds and scries as before', () => {
    const s = apply(twoSeatState({
      aiHand: [spell('ai_h1', 'ai', 'Big', 7), land('ai_h2', 'ai')],
      aiLibrary: [land('ai_l1', 'ai', 'Island')]
    }), [
      { type: 'DISCARD', controller: 'ai', amount: 1 },
      { type: 'LOOK_TOP', controller: 'ai', amount: 1, mode: 'scry' }
    ], 'ai');
    // No lands in play: four are wanted, the one in hand is kept, the spell goes.
    expect(names(s.aiHand)).toEqual(['Forest']);
    expect(names(s.aiGraveyard)).toEqual(['Big']);
    expect(log(s)).toMatch(/^AI discards 1 card\(s\): "Big"\.$/m);
    expect(log(s)).toMatch(/^AI keeps "Island" on top\.$/m);
  });
});
