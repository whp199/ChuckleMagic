// EDHREC cluster 160 — the mill, draw, life, damage and proliferate
// replacements: Bruvac and The Water Crystal on an opponent's mill, Notion
// Thief on an opponent's draws, "that much life plus 1" (Cleric Class, Angel
// of Vitality), Sulfuric Vortex, Dictate of the Twin Gods, Artist's Talent's
// level 3, Fated Firepower's fire counters, Uncivil Unrest, Ojer Axonil's
// "equal to its power", and Tekuthal's "proliferate twice". Every oracle
// string is real Scryfall text (fixtures/edhrec-replacements-160.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-replacements-160.json';
import { fourSeatState } from './deckd.fixture';
import { applyMutations } from '../mutations';
import { hasReplacementEffect, replaceDamageAmount, replaceMillAmount, proliferateTimes } from '../replacements';
import { replaceLifeGain, cantGainLife } from '../lifeGain';
import { drawStealerFor } from '../drawReplacements';
import { drawCards } from '../../services/gameEngine';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { tokensData: {} };
const mutate = (s, muts, side = 'player') => applyMutations(s, muts, side, ctx);
const library = (side, n) => Array.from({ length: n }, () => card('Island', side));
const damage = (state, event) => replaceDamageAmount(state, event).amount;
const bolt = side => ({ ...card('Lightning Bolt', side), colors: ['R'] });
const growth = side => ({ ...card('Giant Growth', side), colors: ['G'] });

describe('the sentence readers', () => {
  it('own every line of the family', () => {
    const lines = {
      'The Water Crystal': 1, 'Bruvac the Grandiloquent': 0, 'Notion Thief': 1, 'Dictate of the Twin Gods': 1, 'Artist\'s Talent': 5,
      'Fated Firepower': 2, 'Uncivil Unrest': 1, 'Tekuthal, Inquiry Dominus': 1, 'Ojer Axonil, Deepest Might // Temple of Power': 1
    };
    for (const [name, i] of Object.entries(lines)) {
      const c = card(name, 'player');
      const line = c.rulesText.split('\n')[i];
      expect(hasReplacementEffect({ ...c, rulesText: line }), `${name}: ${line}`).toBe(true);
    }
  });
});

describe('mill replacements', () => {
  it('Bruvac doubles an opponent\'s mill, not its controller\'s; with The Water Crystal the multiplier goes first', () => {
    const s = fourSeatState({ playerBattlefield: [card('Bruvac the Grandiloquent', 'player')], aiLibrary: library('ai', 20), playerLibrary: library('player', 20) });
    expect(mutate(s, [{ type: 'MILL', controller: 'ai', amount: 3 }]).aiGraveyard).toHaveLength(6);
    expect(mutate(s, [{ type: 'MILL', controller: 'player', amount: 3 }]).playerGraveyard).toHaveLength(3);
    const both = fourSeatState({ playerBattlefield: [card('Bruvac the Grandiloquent', 'player'), card('The Water Crystal', 'player')] });
    expect(replaceMillAmount(both, 'ai', 3)).toMatchObject({ amount: 10 });
    expect(replaceMillAmount(both, 'player', 3).amount).toBe(3);
  });
});

describe('Notion Thief', () => {
  it('takes an opponent\'s draws, except the first in their own draw step', () => {
    const s = fourSeatState({ aiBattlefield: [card('Notion Thief', 'ai')], playerLibrary: library('player', 5), aiLibrary: library('ai', 5),
      activePlayer: 'player', currentPhase: 'main1' });
    expect(drawStealerFor(s, 'player')?.seat).toBe('ai');
    expect(drawStealerFor(s, 'ai')).toBe(null);
    const main = drawCards(s, 'player', 2);
    expect(main.playerHand).toHaveLength(0);
    expect(main.aiHand).toHaveLength(2);
    const step = drawCards({ ...s, currentPhase: 'draw' }, 'player', 2);
    expect(step.playerHand).toHaveLength(1);
    expect(step.aiHand).toHaveLength(1);
    // The Thief's controller draws their own cards.
    expect(drawCards(s, 'ai', 1).aiHand).toHaveLength(1);
  });
  it('a draw the Thief makes is not taken back by another Thief', () => {
    const s = fourSeatState({ aiBattlefield: [card('Notion Thief', 'ai')], playerBattlefield: [card('Notion Thief', 'player')],
      playerLibrary: library('player', 5), aiLibrary: library('ai', 5), activePlayer: 'ai2', currentPhase: 'main1' });
    const done = drawCards(s, 'player', 1);
    expect(done.playerHand).toHaveLength(0);
    expect(done.aiHand).toHaveLength(1);
  });
});

describe('life replacements', () => {
  it('Cleric Class and Angel of Vitality add one each, before a doubler', () => {
    const s = fourSeatState({ playerBattlefield: [card('Cleric Class', 'player'), card('Angel of Vitality', 'player')] });
    expect(replaceLifeGain(s, 'player', 3).amount).toBe(5);
    const doubled = fourSeatState({ playerBattlefield: [card('Angel of Vitality', 'player'), card('Rhox Faithmender', 'player')] });
    expect(replaceLifeGain(doubled, 'player', 3).amount).toBe(8);
    expect(mutate(s, [{ type: 'CHANGE_LIFE', target: 'player', amount: 3 }]).playerLife).toBe(45);
    expect(replaceLifeGain(s, 'ai', 3).amount).toBe(3);
  });
  it('Sulfuric Vortex: no player gains life', () => {
    const s = fourSeatState({ aiBattlefield: [card('Sulfuric Vortex', 'ai')] });
    expect(cantGainLife(s, 'player')).toBe(true);
    expect(cantGainLife(s, 'ai')).toBe(true);
    expect(mutate(s, [{ type: 'CHANGE_LIFE', target: 'player', amount: 3 }]).playerLife).toBe(40);
  });
});

describe('damage replacements', () => {
  it('Dictate of the Twin Gods doubles every source\'s damage to anything', () => {
    const bear = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ ai3Battlefield: [card('Dictate of the Twin Gods', 'ai3')], aiBattlefield: [bear] });
    expect(damage(s, { amount: 3, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai3', isCombat: false })).toBe(6);
    expect(damage(s, { amount: 1, sourceCard: bear, sourceSide: 'ai', targetKind: 'permanent', targetSide: 'player', isCombat: true })).toBe(2);
    expect(mutate(s, [{ type: 'CHANGE_LIFE', target: 'ai2', amount: -3, isDamage: true, sourceCard: bolt('player'), sourceSide: 'player' }]).ai2Life).toBe(34);
  });
  it('Artist\'s Talent at level 3 adds 2 to noncombat damage to an opponent; at level 1 nothing', () => {
    const s = fourSeatState({ playerBattlefield: [card('Artist\'s Talent', 'player', { classLevel: 3 })] });
    expect(damage(s, { amount: 3, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(5);
    expect(damage(s, { amount: 3, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: true })).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'player', isCombat: false })).toBe(3);
    const low = fourSeatState({ playerBattlefield: [card('Artist\'s Talent', 'player')] });
    expect(damage(low, { amount: 3, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(3);
  });
  it('Fated Firepower adds its fire counters; with none, nothing', () => {
    const s = fourSeatState({ playerBattlefield: [card('Fated Firepower', 'player', { counters: { fire: 3 } })] });
    expect(damage(s, { amount: 2, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: true })).toBe(5);
    const empty = fourSeatState({ playerBattlefield: [card('Fated Firepower', 'player')] });
    expect(damage(empty, { amount: 2, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(2);
  });
  it('Uncivil Unrest doubles a creature you control with a +1/+1 counter on it, only', () => {
    const grown = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), plain = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Uncivil Unrest', 'player'), grown, plain] });
    expect(damage(s, { amount: 3, sourceCard: grown, sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: true })).toBe(6);
    expect(damage(s, { amount: 2, sourceCard: plain, sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: true })).toBe(2);
  });
  it('Ojer Axonil raises a red source\'s smaller noncombat damage to an opponent to its power', () => {
    const s = fourSeatState({ playerBattlefield: [card('Ojer Axonil, Deepest Might // Temple of Power', 'player')], aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(damage(s, { amount: 2, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(4);
    expect(damage(s, { amount: 5, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(5);
    expect(damage(s, { amount: 2, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'permanent', targetSide: 'ai', isCombat: false })).toBe(2);
    expect(damage(s, { amount: 2, sourceCard: growth('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: false })).toBe(2);
    expect(damage(s, { amount: 2, sourceCard: bolt('player'), sourceSide: 'player', targetKind: 'player', targetSide: 'ai', isCombat: true })).toBe(2);
  });
});

describe('Tekuthal', () => {
  it('proliferates twice, and two Tekuthals four times', () => {
    const bear = card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } });
    const s = fourSeatState({ playerBattlefield: [card('Tekuthal, Inquiry Dominus', 'player'), bear] });
    expect(proliferateTimes(s, 'player').times).toBe(2);
    const done = mutate(s, [{ type: 'PROLIFERATE', controller: 'player', sourceName: 'Test' }]);
    expect(done.playerBattlefield.find(c => c.instanceId === bear.instanceId).counters['+1/+1']).toBe(3);
    expect(done.logHistory.some(l => /proliferates 2 times/.test(l))).toBe(true);
    const two = fourSeatState({ playerBattlefield: [card('Tekuthal, Inquiry Dominus', 'player'), card('Tekuthal, Inquiry Dominus', 'player'), bear] });
    expect(proliferateTimes(two, 'player').times).toBe(4);
    expect(proliferateTimes(s, 'ai').times).toBe(1);
  });
});
