// 0.51.0 — services/aiTurnSkip.js: the windows the table answers without
// asking an AI seat's model. On applied state, every rule on its own:
//
//   idleWindowSkip         — the seat's own idle main phase / declare
//                            attackers step (the practice-shadow 'gap' is
//                            pinned in ai-turn-skip-gap.test.js, which
//                            stubs the predicate);
//   passThroughHonoured    — "done for this turn" stands for this turn, this
//                            board generation and this hand only;
//   windowThreatensSeat    — targeted, swept, attacked;
//   responseWindowRelevant — the 'llm-relevant' response policy;
//   responseWindowKey      — the ask cap's key, unchanged;
//   responseRunHolds       — the loop's wait on a response run in flight.
//
// Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  idleWindowSkip, passThroughRecord, passThroughHonoured, windowThreatensSeat,
  responseWindowRelevant, responseWindowKey, responseRunHolds, turnKeyOf
} from '../aiTurnSkip';
import { viewFor } from '../../engine/mirror';
import { realCard } from '../../engine/__tests__/real-cards';
import { twoSeatState, fourSeatState, card, island, swamp, bears, serra, counterspell, murder, emptyPool } from './seats-prompts.fixture';

const WRATH = "Destroy all creatures. They can't be regenerated.";
const wrath = (id, owner) => card(id, owner, 'Wrath of God', 'Sorcery', { manaCost: '{2}{W}{W}', cmc: 4, rulesText: WRATH });
const sevenDrop = (id, owner) => card(id, owner, 'Seven Drop', 'Creature — Giant', { manaCost: '{7}', cmc: 7, power: '7', toughness: '7' });
const mountain = (id, owner) => card(id, owner, 'Mountain', 'Basic Land — Mountain', { rulesText: '({T}: Add {R}.)' });

/** The AI's own second main phase: land drop spent, nothing castable. */
const ownTurn = (over = {}) => twoSeatState({
  currentPhase: 'main2', activePlayer: 'ai', priorityPlayer: 'ai', stack: [],
  aiHand: [sevenDrop('ai_h1', 'ai')], aiBattlefield: [island('ai_l1', 'ai', true)], aiGraveyard: [], aiExile: [], playerExile: [],
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, aiManaPool: emptyPool(),
  ...over
});

/** A response window on the PLAYER's turn: `top` on the stack, the AI holding priority. */
const window_ = (top, over = {}) => twoSeatState({
  currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'ai', passedInSuccession: 1,
  stack: top ? [top] : [], aiHand: [], aiBattlefield: [island('ai_l1', 'ai'), island('ai_l2', 'ai'), swamp('ai_l3', 'ai')],
  aiGraveyard: [], aiExile: [], playerExile: [], aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiManaPool: emptyPool(),
  ...over
});
const spellOf = (c, controller, extra = {}) => ({ instanceId: `stack_${c.instanceId}`, controller, card: c, ...extra });

describe('idleWindowSkip — the seat\'s own windows', () => {
  it('an idle second main phase is skipped', () => {
    expect(idleWindowSkip(ownTurn())).toEqual({ kind: 'idle', reason: 'no land, spell or ability to use' });
  });
  it('an idle first main phase too', () => {
    expect(idleWindowSkip(ownTurn({ currentPhase: 'main1' }))).toEqual({ kind: 'idle', reason: 'no land, spell or ability to use' });
  });
  it('a declare-attackers step whose only creature is summoning sick', () => {
    expect(idleWindowSkip(ownTurn({ currentPhase: 'declareAttackers', aiBattlefield: [bears('ai_b1', 'ai', { summoningSickness: true })] })))
      .toEqual({ kind: 'idle', reason: 'nothing can attack' });
  });
  it('a busy window is asked: a land to play, a creature that can attack, a cycler, a flashback', () => {
    expect(idleWindowSkip(ownTurn({ aiHand: [island('ai_h2', 'ai')], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0 }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ currentPhase: 'declareAttackers', aiBattlefield: [bears('ai_b1', 'ai')] }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ aiHand: [{ ...realCard('forgotten cave', { instanceId: 'ai_cave', owner: 'ai' }), tapped: false }], aiBattlefield: [mountain('ai_m1', 'ai')] }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ aiGraveyard: [realCard('faithless looting', { instanceId: 'ai_fl', owner: 'ai' })],
      aiBattlefield: [mountain('ai_m1', 'ai'), mountain('ai_m2', 'ai'), mountain('ai_m3', 'ai')] }))).toBeNull();
  });
  it('never on another seat\'s turn, with something on the stack, or in another step', () => {
    expect(idleWindowSkip(ownTurn({ activePlayer: 'player' }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ stack: [spellOf(bears('player_s', 'player'), 'player')] }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ currentPhase: 'upkeep' }))).toBeNull();
    expect(idleWindowSkip(ownTurn({ currentPhase: 'end' }))).toBeNull();
  });
  it('on a pod seat\'s view', () => {
    const view = viewFor(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'main2', stack: [],
      hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1, ai2Hand: [sevenDrop('ai2_h1', 'ai2')] }), 'ai2');
    expect(idleWindowSkip(view)).toEqual({ kind: 'idle', reason: 'no land, spell or ability to use' });
  });
});

describe('passThroughHonoured — "done for this turn"', () => {
  const s = ownTurn({ currentPhase: 'main1', aiHand: [sevenDrop('ai_h1', 'ai'), island('ai_h2', 'ai')] });
  const rec = passThroughRecord(s, 'ai', 3);
  it('stands for the rest of the same turn', () => {
    expect(passThroughHonoured(rec, s, 'ai', 3)).toBe(true);
    expect(passThroughHonoured(rec, { ...s, currentPhase: 'main2' }, 'ai', 3)).toBe(true);
    expect(passThroughHonoured(rec, { ...s, currentPhase: 'end', activePlayer: 'ai' }, 'ai', 3)).toBe(true);
  });
  it('a card LEAVING the hand keeps it', () => {
    expect(passThroughHonoured(rec, { ...s, aiHand: [s.aiHand[0]] }, 'ai', 3)).toBe(true);
  });
  it('the next turn, an extra turn, another board generation or a new card in hand each end it', () => {
    expect(passThroughHonoured(rec, { ...s, activePlayer: 'player' }, 'ai', 3)).toBe(false);
    expect(passThroughHonoured(rec, { ...s, turnNumber: s.turnNumber + 1 }, 'ai', 3)).toBe(false);
    expect(passThroughHonoured(rec, { ...s, currentExtraTurn: { slot: 1, index: 1, slotSeat: 'ai' } }, 'ai', 3)).toBe(false);
    expect(passThroughHonoured(rec, s, 'ai', 4)).toBe(false);
    expect(passThroughHonoured(rec, { ...s, aiHand: [...s.aiHand, bears('ai_h3', 'ai')] }, 'ai', 3)).toBe(false);
    expect(passThroughHonoured(null, s, 'ai', 3)).toBe(false);
  });
  it('keyed by the real seat: a pod seat\'s hand is read under its own key', () => {
    const pod = fourSeatState({ activePlayer: 'ai2', ai2Hand: [bears('ai2_h1', 'ai2')] });
    const r = passThroughRecord(pod, 'ai2', 0);
    expect(r.handIds).toEqual(['ai2_h1']);
    expect(passThroughHonoured(r, pod, 'ai2', 0)).toBe(true);
    expect(passThroughHonoured(r, { ...pod, ai2Hand: [...pod.ai2Hand, bears('ai2_h2', 'ai2')] }, 'ai2', 0)).toBe(false);
  });
  it('turnKeyOf names the round, the extra turn and the active seat', () => {
    expect(turnKeyOf(s)).toBe(`${s.turnNumber}:ai`);
    expect(turnKeyOf({ ...s, currentExtraTurn: { slot: 2, index: 1 } })).toBe(`${s.turnNumber}:x2.1:ai`);
    expect(turnKeyOf(null)).toBe('0:');
  });
});

describe('windowThreatensSeat', () => {
  it('a spell aimed at my creature, at me, or at my spell on the stack', () => {
    const mine = bears('ai_b1', 'ai');
    expect(windowThreatensSeat(window_(spellOf(murder('player_m', 'player'), 'player', { targetCardId: 'ai_b1' }), { aiBattlefield: [mine] }))).toBe('targeted');
    expect(windowThreatensSeat(window_(spellOf(card('player_d', 'player', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.' }), 'player', { targetCardId: 'ai' })))).toBe('targeted');
    const myCast = spellOf(bears('ai_s', 'ai'), 'ai');
    const counter = spellOf(counterspell('player_c', 'player'), 'player', { targetCardId: myCast.instanceId });
    expect(windowThreatensSeat(window_(null, { stack: [myCast, counter] }))).toBe('targeted');
  });
  it('an opponent\'s trigger aimed at its own board is not a threat', () => {
    const trig = { instanceId: 'stack_t', controller: 'player', isTrigger: true, card: { name: 'Some Trigger', isTrigger: true }, targetCardId: 'player_serra' };
    expect(windowThreatensSeat(window_(trig))).toBeNull();
  });
  it('a wrath with one of my creatures on the board is a sweeper; with none it is nothing', () => {
    expect(windowThreatensSeat(window_(spellOf(wrath('player_w', 'player'), 'player'), { aiBattlefield: [bears('ai_b1', 'ai')] }))).toBe('sweeper');
    expect(windowThreatensSeat(window_(spellOf(wrath('player_w', 'player'), 'player'), { aiBattlefield: [island('ai_l1', 'ai')] }))).toBeNull();
    expect(windowThreatensSeat(window_(spellOf({ ...realCard('rout', { instanceId: 'player_r', owner: 'player' }) }, 'player'), { aiBattlefield: [bears('ai_b1', 'ai')] }))).toBe('sweeper');
  });
  it('attacked with an empty stack in combat; an attack trigger on the stack while attacked is not a threat of its own', () => {
    const attacked = { currentPhase: 'declareBlockers', playerBattlefield: [serra('player_serra', 'player', { attacking: true })] };
    expect(windowThreatensSeat(window_(null, attacked))).toBe('attacked');
    const trig = { instanceId: 'stack_t', controller: 'player', isTrigger: true, card: { name: 'Attack Trigger', isTrigger: true } };
    expect(windowThreatensSeat(window_(trig, attacked))).toBeNull();
    expect(windowThreatensSeat(window_(null, { currentPhase: 'end' }))).toBeNull();
  });
  it('my own object on top is never a threat', () => {
    expect(windowThreatensSeat(window_(spellOf(murder('ai_m', 'ai'), 'ai', { targetCardId: 'ai_b1' }), { aiBattlefield: [bears('ai_b1', 'ai')] }))).toBeNull();
  });
  // 0.51.0 fix pass — still attacked once something is cast in the combat:
  // the human's Giant Growth on its own attacker used to read as no threat
  // at all, and the window went to the practice actor.
  describe('attacked, with an opponent\'s object on the stack', () => {
    const GROWTH = 'Target creature gets +3/+3 until end of turn.';
    const growth = (id) => card(id, 'player', 'Giant Growth', 'Instant', { manaCost: '{G}', cmc: 1, rulesText: GROWTH });
    const blocked = { currentPhase: 'declareBlockers', attackersDeclared: true, blocksDeclared: true,
      playerBattlefield: [bears('player_att', 'player', { attacking: true, attackingPlayer: 'ai', blockedBy: ['ai_blk'] })],
      aiBattlefield: [bears('ai_blk', 'ai', { blocking: 'player_att' }), swamp('ai_l1', 'ai'), swamp('ai_l2', 'ai'), swamp('ai_l3', 'ai')],
      aiHand: [murder('ai_mu', 'ai')] };
    it('a combat trick on the creature attacking me', () => {
      const s = window_(spellOf(growth('player_gg'), 'player', { targetCardId: 'player_att' }), blocked);
      expect(windowThreatensSeat(s)).toBe('attacked');
      expect(responseWindowRelevant(s)).toBe(true);
    });
    it('any opponent\'s spell while I am attacked (an untargeted pump, a flash creature)', () => {
      expect(windowThreatensSeat(window_(spellOf(bears('player_fl', 'player'), 'player'), blocked))).toBe('attacked');
    });
    it('an ability aimed at the creature attacking me; one aimed elsewhere is still nothing', () => {
      const aimed = { instanceId: 'stack_a', controller: 'player', isAbility: true, card: { name: 'Pump Ability', isAbility: true }, targetCardId: 'player_att' };
      expect(windowThreatensSeat(window_(aimed, blocked))).toBe('attacked');
      const elsewhere = { ...aimed, targetCardId: 'player_other' };
      expect(windowThreatensSeat(window_(elsewhere, { ...blocked, playerBattlefield: [...blocked.playerBattlefield, bears('player_other', 'player')] }))).toBeNull();
    });
    it('not when nothing attacks me, and not outside combat', () => {
      expect(windowThreatensSeat(window_(spellOf(growth('player_gg'), 'player', { targetCardId: 'player_x' }), { currentPhase: 'declareBlockers', playerBattlefield: [bears('player_x', 'player')] }))).toBeNull();
      expect(windowThreatensSeat(window_(spellOf(growth('player_gg'), 'player', { targetCardId: 'player_att' }), { ...blocked, currentPhase: 'main2' }))).toBeNull();
    });
  });
});

describe("responseWindowRelevant — the 'llm-relevant' policy", () => {
  it('a Counterspell held against an opponent\'s spell is relevant', () => {
    expect(responseWindowRelevant(window_(spellOf(serra('player_s', 'player'), 'player'), { aiHand: [counterspell('ai_c', 'ai')] }))).toBe(true);
  });
  it('…but not against a triggered ability, which "counter target spell" cannot touch', () => {
    const trig = { instanceId: 'stack_t', controller: 'player', isTrigger: true, card: { name: 'Landfall', isTrigger: true } };
    expect(responseWindowRelevant(window_(trig, { aiHand: [counterspell('ai_c', 'ai')] }))).toBe(false);
  });
  it('removal held against a creature spell that threatens nothing of mine is not', () => {
    expect(responseWindowRelevant(window_(spellOf(serra('player_s', 'player'), 'player'), { aiHand: [murder('ai_m', 'ai')] }))).toBe(false);
  });
  it('a threat is relevant whatever the seat holds', () => {
    expect(responseWindowRelevant(window_(spellOf(murder('player_m', 'player'), 'player', { targetCardId: 'ai_b1' }), { aiBattlefield: [bears('ai_b1', 'ai'), swamp('ai_l3', 'ai')], aiHand: [murder('ai_m', 'ai')] }))).toBe(true);
  });
  it('my own object on top is not', () => {
    expect(responseWindowRelevant(window_(spellOf(serra('ai_s', 'ai'), 'ai'), { aiHand: [counterspell('ai_c', 'ai')] }))).toBe(false);
  });
  it('the end step at two seats is always the one before my turn', () => {
    expect(responseWindowRelevant(window_(null, { currentPhase: 'end' }))).toBe(true);
  });
  it('in a pod, only the end step of the seat before mine', () => {
    const endOf = (active) => fourSeatState({ activePlayer: active, priorityPlayer: 'ai2', currentPhase: 'end', stack: [] });
    expect(responseWindowRelevant(viewFor(endOf('ai'), 'ai2'))).toBe(true);      // ai's turn is followed by ai2's
    expect(responseWindowRelevant(viewFor(endOf('player'), 'ai2'))).toBe(false);
    expect(responseWindowRelevant(viewFor(endOf('ai3'), 'ai2'))).toBe(false);
    expect(responseWindowRelevant(endOf('player'))).toBe(true);                 // the real ai seat follows the player
  });
  it('the seat\'s own empty-stack window (its ninjutsu window) and being attacked are relevant', () => {
    expect(responseWindowRelevant(window_(null, { activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true }))).toBe(true);
    expect(responseWindowRelevant(window_(null, { currentPhase: 'declareAttackers', playerBattlefield: [serra('player_serra', 'player', { attacking: true })] }))).toBe(true);
  });
});

describe('responseWindowKey — the ask cap\'s key, as it was', () => {
  it('seat, turn (with any extra turn), active seat, step and the stack ids', () => {
    const s = window_(spellOf(serra('player_s', 'player'), 'player'));
    expect(responseWindowKey(s, 'ai')).toBe(`ai:${s.turnNumber}:player:main1:stack_player_s`);
    expect(responseWindowKey({ ...s, currentExtraTurn: { slot: 1, index: 2 } }, 'ai2')).toBe(`ai2:${s.turnNumber}:x1.2:player:main1:stack_player_s`);
    expect(responseWindowKey({ ...s, stack: [] }, 'ai')).toBe(`ai:${s.turnNumber}:player:main1:`);
  });
});

// 0.51.0 fix pass — the priority loop's wait on a response run in flight.
// It was "the run names this seat and this is still a response window",
// which a response whose cast fires an opponent's cast trigger (Maddening
// Hex) satisfies inside the run's own commit: the loop waited there and,
// once the run parked, nothing re-ran it. The wait is keyed to the window
// the run answered.
describe('responseRunHolds — the loop waits only on the window the run answers', () => {
  const bolt = spellOf(card('player_bolt', 'player', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.' }), 'player', { targetCardId: 'ai_b1' });
  const asked = window_(bolt, { aiBattlefield: [bears('ai_b1', 'ai')] });
  const run = { gen: 4, responseSeat: 'ai', windowKey: responseWindowKey(asked, 'ai') };
  it('the same window: the run is still answering it', () => {
    expect(responseRunHolds(run, asked, 'ai', 4)).toBe(true);
    expect(responseRunHolds(run, { ...asked, logHistory: ['a refusal line'] }, 'ai', 4)).toBe(true);
  });
  it('its own counter on the stack, with the opponent\'s Hex trigger on top of it: a new window', () => {
    const counter = spellOf(counterspell('ai_cs', 'ai'), 'ai', { targetCardId: bolt.instanceId });
    const hex = { instanceId: 'stack_hex', controller: 'player', isTrigger: true, card: { name: 'Maddening Hex Cast Trigger', isTrigger: true } };
    expect(responseRunHolds(run, { ...asked, stack: [bolt, counter, hex] }, 'ai', 4)).toBe(false);
    expect(responseRunHolds(run, { ...asked, stack: [bolt, counter] }, 'ai', 4)).toBe(false);
  });
  it('another seat, another board generation, a turn run or no run: never', () => {
    expect(responseRunHolds(run, asked, 'ai2', 4)).toBe(false);
    expect(responseRunHolds(run, asked, 'ai', 5)).toBe(false);
    expect(responseRunHolds({ ...run, responseSeat: null }, asked, 'ai', 4)).toBe(false);
    expect(responseRunHolds(null, asked, 'ai', 4)).toBe(false);
  });
});
