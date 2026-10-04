import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-amounts-340.json';
import { fourSeatState, SEATS, human, triggerItem } from './deckd.fixture';
import { compileAbilities, soleAmountGate } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_am_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const fire = (s, event) => drain(emitEvent(s, event, { forceStackTriggers: true }).state);
const gateOf = c => compileAbilities(c).find(a => soleAmountGate(a));
const othersOf = who => SEATS.filter(s => s !== who);
const lands = (who, n) => Array.from({ length: n }, () => card('Swamp', who));

describe('the reads (EDHREC cluster 340)', () => {
  it('reads each amount gate', () => {
    expect(soleAmountGate(gateOf(card('Mask of Griselbrand', 'ai')))).toMatchObject({ pay: 'life', amount: { kind: 'subjectPower' } });
    expect(soleAmountGate(gateOf(card('Tymna the Weaver', 'ai')))).toMatchObject({ pay: 'life', amount: { kind: 'opponentsDealtCombatDamage' } });
    expect(soleAmountGate(gateOf(card('Necrodominance', 'ai')))).toMatchObject({ pay: 'life', amount: { kind: 'any' } });
    expect(soleAmountGate(gateOf(card('Well of Lost Dreams', 'ai')))).toMatchObject({ pay: 'mana', amount: { kind: 'upToLifeGained' } });
  });
});

describe('amount gates (EDHREC cluster 340)', () => {
  it.each(ENGINE)("%s: Mask of Griselbrand pays its dead creature's power in life and draws that many", who => {
    const giant = card('Hill Giant', who), mask = card('Mask of Griselbrand', who, { attachedTo: giant.instanceId });
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [giant, mask] }), [{ type: 'MOVE_CARD', cardId: giant.instanceId, to: 'graveyard', controller: who }], who, { forceStackTriggers: true }));
    expect(s[who + 'Life']).toBe(37);
    expect(s[who + 'Hand']).toHaveLength(3);
    const low = card('Hill Giant', who), m2 = card('Mask of Griselbrand', who, { attachedTo: low.instanceId });
    const t = drain(applyMutations(board(who, { [who + 'Battlefield']: [low, m2], [who + 'Life']: 12 }), [{ type: 'MOVE_CARD', cardId: low.instanceId, to: 'graveyard', controller: who }], who, { forceStackTriggers: true }));
    expect(t[who + 'Life']).toBe(12);
    expect(t[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Tymna the Weaver pays a life for each opponent dealt combat damage this turn', who => {
    const [a, b] = othersOf(who), tymna = card('Tymna the Weaver', who);
    const hits = [{ sourceId: 'x1', enteredAt: 1, defender: a, amount: 3 }, { sourceId: 'x2', enteredAt: 2, defender: b, amount: 2 }, { sourceId: 'x3', enteredAt: 3, defender: a, amount: 1 }];
    const s = fire(board(who, { currentPhase: 'main2', [who + 'Battlefield']: [tymna], combatPlayerDamageThisTurn: hits }), { type: 'secondMain', controller: who });
    expect(s[who + 'Life']).toBe(38);
    expect(s[who + 'Hand']).toHaveLength(2);
    const t = fire(board(who, { currentPhase: 'main2', [who + 'Battlefield']: [card('Tymna the Weaver', who)] }), { type: 'secondMain', controller: who });
    expect(t[who + 'Life']).toBe(40);
    expect(t[who + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Necrodominance pays life down to fifteen, at most five', who => {
    const s = fire(board(who, { currentPhase: 'end', [who + 'Battlefield']: [card('Necrodominance', who)], [who + 'Life']: 40 }), { type: 'endStep', controller: who });
    expect(s[who + 'Life']).toBe(35);
    expect(s[who + 'Hand']).toHaveLength(5);
    const t = fire(board(who, { currentPhase: 'end', [who + 'Battlefield']: [card('Necrodominance', who)], [who + 'Life']: 17 }), { type: 'endStep', controller: who });
    expect(t[who + 'Life']).toBe(15);
    expect(t[who + 'Hand']).toHaveLength(2);
  });

  it.each(ENGINE)('%s: Well of Lost Dreams pays {X} up to the life gained and its mana', who => {
    const well = card('Well of Lost Dreams', who), field = lands(who, 2);
    const s = fire(board(who, { [who + 'Battlefield']: [well, ...field] }), { type: 'lifeGained', controller: who, payload: { lifeGained: 4, affectedPlayer: who } });
    expect(s[who + 'Hand']).toHaveLength(2);
    expect(field.every(l => s[who + 'Battlefield'].find(c => c.instanceId === l.instanceId).tapped)).toBe(true);
    const t = fire(board(who, { [who + 'Battlefield']: [card('Well of Lost Dreams', who), ...lands(who, 5)] }), { type: 'lifeGained', controller: who, payload: { lifeGained: 1, affectedPlayer: who } });
    expect(t[who + 'Hand']).toHaveLength(1);
  });
});

describe('the human decides (EDHREC cluster 340)', () => {
  it('chooses how much life Necrodominance takes, or declines', () => {
    const necro = card('Necrodominance', 'player'), gate = gateOf(necro);
    const s = human(board('player', { playerBattlefield: [necro], playerLife: 6 }), 'player');
    const item = triggerItem(necro, gate, 'player', 'endStep');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'amountGate', kind: 'options' });
    expect(asked.pendingResolutionChoice.labels).toEqual(['Pay 6 life and draw 6 cards', 'Pay 5 life and draw 5 cards', 'Pay 4 life and draw 4 cards',
      'Pay 3 life and draw 3 cards', 'Pay 2 life and draw 2 cards', 'Pay 1 life and draw a card', 'Decline']);
    const paid = answerResolutionChoice(asked, 3);
    expect(paid.playerLife).toBe(3);
    expect(paid.playerHand).toHaveLength(3);
    expect(paid.stack).toHaveLength(0);
    const declined = answerResolutionChoice(asked, 6);
    expect(declined.playerLife).toBe(6);
    expect(declined.playerHand).toHaveLength(0);
  });

  it("is offered Mask of Griselbrand's one payment, which it may decline", () => {
    const giant = card('Hill Giant', 'player'), mask = card('Mask of Griselbrand', 'player', { attachedTo: giant.instanceId });
    const s = human(board('player', { playerBattlefield: [mask], playerGraveyard: [giant] }), 'player');
    const item = triggerItem(mask, gateOf(mask), 'player', 'dies', { triggerContext: { eventType: 'dies', subject: giant, subjectController: 'player', payload: null } });
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item).state;
    expect(asked.pendingResolutionChoice.labels).toEqual(['Pay 3 life and draw 3 cards', 'Decline']);
    const paid = answerResolutionChoice(asked, 0);
    expect(paid.playerLife).toBe(37);
    expect(paid.playerHand).toHaveLength(3);
  });
});
