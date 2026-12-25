// A computer seat plans only what the table would take, and a play it was
// refused is not planned again in the same window: it goes on with its other
// cards instead of giving its turn away.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { playKey, cardKey, isRefusedPlay, refusedPlay } from '../playRefusal';
import { afterRun, refusalsIn, ownWindowKey, MODEL_ASKS, NO_REFUSALS } from '../refusedPlays';
import { compileGameStatePrompt, refusalsBlock } from '../gemini';
import { twoSeatState, card, island, swamp, forest, serra } from './seats-prompts.fixture';

const connect = provider => vi.stubGlobal('localStorage', { getItem: key => (key === 'ai_config' ? JSON.stringify({ provider, apiKey: 'x', model: 'm', baseUrl: 'http://localhost/v1' }) : null), setItem() {}, removeItem() {} });
beforeEach(() => connect('practice'));
afterEach(() => vi.unstubAllGlobals());

const instant = (id, name, manaCost, cmc, rulesText, more = {}) => card(id, 'ai', name, 'Instant', { manaCost, cmc, rulesText, ...more });
const reverberate = () => instant('ai_rev', 'Reverberate', '{R}{R}', 2, 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
const reprieve = () => instant('ai_rep', 'Reprieve', '{1}{W}', 2, "Return target spell to its owner's hand.\nDraw a card.");
const mischief = () => instant('ai_mis', "Imp's Mischief", '{1}{B}', 2, "Change the target of target spell with a single target. You lose life equal to that spell's mana value.");
const giant = () => card('ai_giant', 'ai', 'Hill Giant', 'Creature — Giant', { manaCost: '{3}{R}', cmc: 4, power: '3', toughness: '3', rulesText: '' });
const divination = () => card('ai_div', 'ai', 'Divination', 'Sorcery', { manaCost: '{2}{U}', cmc: 3, rulesText: 'Draw two cards.' });
const plains = id => card(id, 'ai', 'Plains', 'Basic Land — Plains', { rulesText: '{T}: Add {W}.' });
const mountain = id => card(id, 'ai', 'Mountain', 'Basic Land — Mountain', { rulesText: '{T}: Add {R}.' });
const lands = () => [mountain('l1'), mountain('l2'), mountain('l3'), swamp('l4', 'ai'), swamp('l5', 'ai'), plains('l6'), plains('l7'), island('l8', 'ai'), island('l9', 'ai')];
const main = (over = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 6, stack: [], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  aiHand: [], aiBattlefield: lands(), playerBattlefield: [], playerExile: [], aiExile: [], aiCommandZone: [], aiLibrary: [island('x1', 'ai'), island('x2', 'ai'), island('x3', 'ai')], ...over });
const casts = plan => plan.actions.filter(a => a.type === 'CAST_SPELL').map(a => a.cardId);

describe('a spell the check would refuse is not planned', () => {
  // CR 601.2c — a spell that needs a target can't be cast without one.
  it('a spell aimed at a spell waits while the stack is empty, and the seat casts its other card', () => {
    for (const spell of [reverberate(), reprieve(), mischief()]) {
      const table = main({ aiHand: [spell, giant()] });
      expect(validateAiAction(table, { type: 'CAST_SPELL', cardId: spell.instanceId }).ok).toBe(false);
      const plan = generateDummyActions(table);
      expect(casts(plan), spell.name).toEqual(['ai_giant']);
      expect(plan.actions.at(-1).type).toBe('PASS_PHASE');
    }
  });
  it('and with nothing else to cast it simply passes', () => {
    const plan = generateDummyActions(main({ aiHand: [reverberate(), reprieve()] }));
    expect(casts(plan)).toEqual([]);
    expect(plan.actions.map(a => a.type)).toContain('PASS_PHASE');
  });
  it('every play it does plan passes the check', () => {
    const table = main({ aiHand: [reverberate(), mischief(), divination(), giant()], playerBattlefield: [serra('p_serra', 'player')] });
    const plan = generateDummyActions(table);
    expect(casts(plan)).toHaveLength(1);
    expect(refusedPlay(table, plan.actions)).toBeNull();
  });
  it('what it plans says nothing of the card it kept', () => {
    const plan = generateDummyActions(main({ aiHand: [reverberate(), giant()] }));
    expect(`${plan.dialogue}`).not.toMatch(/Reverberate|refus|target/i);
  });
});

describe('a play the table refused is not planned again in its window', () => {
  it('the seat goes on with its other cards', () => {
    const table = main({ aiHand: [giant(), divination()] });
    const [first] = casts(generateDummyActions(table));
    const again = generateDummyActions(table, { refused: [playKey({ type: 'CAST_SPELL', cardId: first })] });
    expect(casts(again)).toHaveLength(1);
    expect(casts(again)).not.toContain(first);
    const none = generateDummyActions(table, { refused: ['ai_giant', 'ai_div'].map(cardId => playKey({ type: 'CAST_SPELL', cardId })) });
    expect(casts(none)).toEqual([]);
  });
  it('the key tells one way of casting a card from another, and not one target from another', () => {
    const cast = { type: 'CAST_SPELL', cardId: 'c' };
    expect(playKey({ ...cast, targetCardId: 'a' })).toBe(playKey({ ...cast, targetCardId: 'b' }));
    expect(playKey({ ...cast, castFace: 1 })).not.toBe(playKey(cast));
    expect(playKey({ type: 'ACTIVATE_ABILITY', cardId: 'c', abilityId: 'c#1' })).not.toBe(playKey({ type: 'ACTIVATE_ABILITY', cardId: 'c', abilityId: 'c#2' }));
    expect(isRefusedPlay(new Set([playKey(cast)]), { ...cast, castFace: 1 })).toBe(false);
    expect(isRefusedPlay(new Set([cardKey(cast)]), { ...cast, castFace: 1 })).toBe(true);
    expect(isRefusedPlay(new Set(), cast)).toBe(false);
  });
});

describe('what comes of a list whose plays were all refused', () => {
  const key = 'ai:6:main1', cast = id => ({ type: 'CAST_SPELL', cardId: id });
  it('a practice seat is asked again once for each play it had not been refused before', () => {
    const first = afterRun(NO_REFUSALS, key, { refused: [cast('a')], passed: true, practice: true });
    expect(first.again).toBe(true);
    const second = afterRun(first.record, key, { refused: [cast('b')], passed: true, practice: true });
    expect(second.again).toBe(true);
    expect(second.record.plays).toEqual([playKey(cast('a')), playKey(cast('b'))]);
    expect(afterRun(second.record, key, { refused: [cast('a')], passed: true, practice: true }).again).toBe(false);
  });
  it('a model is asked again a set number of times, and then it passes', () => {
    for (const [passed, most] of [[true, MODEL_ASKS.passed], [false, MODEL_ASKS.open]]) {
      let record = NO_REFUSALS, asks = 0;
      for (let i = 0; i < 20; i++) { const next = afterRun(record, key, { refused: [cast('a')], passed }); record = next.record; if (!next.again) break; asks++; }
      expect(asks).toBe(most);
    }
  });
  it('a list that did something, or that nothing was refused of, ends as it was sent', () => {
    expect(afterRun(NO_REFUSALS, key, { refused: [cast('a')], acted: true, passed: true, practice: true }).again).toBe(false);
    expect(afterRun(NO_REFUSALS, key, { refused: [], passed: true }).again).toBe(false);
  });
  it('the record is of one window: a new step or turn starts afresh', () => {
    const { record } = afterRun(NO_REFUSALS, key, { refused: [cast('a')], passed: true, practice: true });
    expect(refusalsIn(record, key).plays).toHaveLength(1);
    expect(refusalsIn(record, 'ai:6:main2').plays).toEqual([]);
    const table = main();
    expect(ownWindowKey(table, 'ai')).not.toBe(ownWindowKey({ ...table, currentPhase: 'main2' }, 'ai'));
    expect(ownWindowKey(table, 'ai')).not.toBe(ownWindowKey({ ...table, turnNumber: 7 }, 'ai'));
  });
});

describe('answers', () => {
  const stack = [{ instanceId: 'stk', controller: 'player', card: card('p_div', 'player', 'Divination', 'Sorcery', { manaCost: '{2}{U}', cmc: 3, rulesText: 'Draw two cards.' }), targetCardId: null }];
  it('an answer that was refused is not sent again', () => {
    const counter = instant('ai_c', 'Counterspell', '{U}{U}', 2, 'Counter target spell.');
    const table = main({ activePlayer: 'player', aiHand: [counter], stack });
    expect(casts(generateDummyResponse(table))).toEqual(['ai_c']);
    expect(casts(generateDummyResponse(table, { refused: [playKey({ type: 'CAST_SPELL', cardId: 'ai_c' })] }))).toEqual([]);
  });
});

describe('a language model is told', () => {
  it('that a refused play stays refused while nothing has changed', () => {
    const text = refusalsBlock(['[Validator] Rejected AI action: "Reverberate" needs a target (instant or sorcery spell), and there is none.']);
    expect(text).toMatch(/needs a target/);
    expect(text).toMatch(/Do not send one again unless what it lacked has changed or you add what its line asks for \(a target, say\): make another play, or pass\./);
    expect(refusalsBlock([])).toBe('');
  });
  it('which of its own spells have nothing to target now, and only while that is so', () => {
    connect('custom');
    const line = (over, id = 'ai_rev') => compileGameStatePrompt(main({ aiHand: [reverberate(), divination(), forest('ai_f', 'ai')], ...over }), 'jace').split('\n').find(l => l.startsWith(`[ID: ${id}]`));
    expect(line({})).toMatch(/NO TARGET NOW/);
    expect(line({}, 'ai_div')).not.toMatch(/NO TARGET NOW/);
    const mine = [{ instanceId: 'stk', controller: 'ai', card: divination(), targetCardId: null }];
    expect(line({ stack: mine })).not.toMatch(/NO TARGET NOW/);
  });
});
