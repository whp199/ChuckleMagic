// EDHREC cluster 150 — puts from hand: several cards ("any number of", "up to
// N": Ghalta, Wrenn and Seven, Ugin's −10), puts by other players (Tempting
// Wurm's opponents, Hunted Wumpus's other players) through the walk
// (engine/handPutWalk.js); Kodama of the East Tree's put capped by the
// entering permanent's mana value and stamped so it does not fire again; and
// the ACTIVATED put-land (Horizon of Progress, PuPu UFO). Every oracle string
// is real Scryfall text (fixtures/edhrec-hand-puts-150.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-hand-puts-150.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, decisionServedActivated, stackedEffectRequired } from '../abilities';
import { handPutWalkShape } from '../handPuts';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { resumeRequest } from '../requests';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const triggerOf = name => compileAbilities(card(name, 'player')).find(a => a.kind === 'triggered');
const settle = (s, guard = 12) => {
  for (let k = 0; s.stack.length && !s.pendingResolutionChoice && k < guard; k++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
    expect(r.handled, s.stack.at(-1).card.name).toBe(true);
    s = r.state;
  }
  return s;
};
const enters = (s, side, permanent) => emitEvent({ ...s, [`${side}Battlefield`]: [...s[`${side}Battlefield`], permanent] },
  { type: 'etb', controller: side, subject: permanent }, ctx).state;
const answer = (s, ids) => resumeRequest(s, JSON.parse(JSON.stringify(s.pendingResolutionChoice)), ids, ctx).state;

describe('the puts compile', () => {
  it('reads several cards, other putters, the capped put and Ugin\'s −10', () => {
    expect(triggerOf('Ghalta, Stampede Tyrant').effects).toEqual([expect.objectContaining({ kind: 'putFromHand', types: ['creature'], count: 'any' })]);
    expect(triggerOf('Tempting Wurm').effects).toEqual([expect.objectContaining({ kind: 'putFromHand',
      types: ['artifact', 'creature', 'enchantment', 'land'], count: 'any', putter: 'eachOpponent', optional: true })]);
    expect(triggerOf('Hunted Wumpus').effects).toEqual([expect.objectContaining({ kind: 'putFromHand', types: ['creature'], count: 1, putter: 'eachOther' })]);
    const wrenn = compileAbilities(card('Wrenn and Seven', 'player')).filter(a => a.kind === 'loyalty');
    expect(wrenn[1].effects).toEqual([expect.objectContaining({ kind: 'putFromHand', types: ['land'], tapped: true, count: 'any' })]);
    const ugin = compileAbilities(card('Ugin, the Spirit Dragon', 'player')).filter(a => a.kind === 'loyalty').at(-1);
    expect(ugin.effects.map(e => e.kind)).toEqual(['life', 'draw', 'putFromHand']);
    expect(handPutWalkShape(ugin)).toMatchObject({ put: { count: 7, types: ['permanent'] } });
    expect(decisionServedActivated(ugin)).toBe(true);
    const kodama = triggerOf('Kodama of the East Tree');
    expect(kodama.interveningIf).toMatchObject({ kind: 'boardTrigger', condition: 'notPutBySource' });
    expect(kodama.effects).toEqual([expect.objectContaining({ kind: 'putFromHand', types: ['permanent'], mvMax: 'subjectMv', putBy: true })]);
    for (const name of ['Ghalta, Stampede Tyrant', 'Tempting Wurm', 'Hunted Wumpus', 'Kodama of the East Tree']) {
      expect(decisionServedTrigger(triggerOf(name)), name).toBe(true);
      expect(stackedEffectRequired(triggerOf(name)), name).toBe(true);
    }
    for (const name of ['Horizon of Progress', 'PuPu UFO']) {
      const put = compileAbilities(card(name, 'player')).find(a => a.kind === 'activated' && a.effects[0]?.kind === 'putLandFromHand');
      expect(decisionServedActivated(put), name).toBe(true);
    }
  });
});

describe('several cards', () => {
  it('Ghalta for an engine seat: every creature card in hand enters', () => {
    const ghalta = card('Ghalta, Stampede Tyrant', 'ai2');
    const s = fourSeatState({ ai2Hand: [card('Colossal Dreadmaw', 'ai2'), card('Grizzly Bears', 'ai2'), card('Forest', 'ai2')] });
    const done = settle(enters(s, 'ai2', ghalta));
    expect(names(done.ai2Battlefield)).toEqual(['Colossal Dreadmaw', 'Ghalta, Stampede Tyrant', 'Grizzly Bears']);
    expect(names(done.ai2Hand)).toEqual(['Forest']);
  });
  it('Ghalta for the human: asked once for any number, none required', () => {
    const ghalta = card('Ghalta, Stampede Tyrant', 'player');
    const maw = card('Colossal Dreadmaw', 'player'), bears = card('Grizzly Bears', 'player');
    let s = human(fourSeatState({ activePlayer: 'player', playerHand: [maw, bears, card('Forest', 'player')] }), 'player');
    s = settle(enters(s, 'player', ghalta));
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2 });
    expect(names(s.pendingResolutionChoice.cards)).toEqual(['Colossal Dreadmaw', 'Grizzly Bears']);
    s = answer(s, [maw.instanceId]);
    expect(s.stack).toEqual([]);
    expect(names(s.playerBattlefield)).toEqual(['Colossal Dreadmaw', 'Ghalta, Stampede Tyrant']);
    expect(names(s.playerHand)).toEqual(['Forest', 'Grizzly Bears']);
  });
  it('Wrenn and Seven\'s 0: any number of lands, tapped', () => {
    const wrenn = card('Wrenn and Seven', 'ai', { counters: { loyalty: 5 } });
    const zero = compileAbilities(wrenn).filter(a => a.kind === 'loyalty')[1];
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [wrenn], aiHand: [card('Forest', 'ai'), card('Forest', 'ai'), card('Grizzly Bears', 'ai')] });
    const act = fromView(applyAiAction(viewFor(s, 'ai'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: wrenn.instanceId, abilityId: zero.id }, 'ai', 'ai'), ctx).state, 'ai');
    const done = settle(act);
    expect(done.aiBattlefield.filter(c => c.name === 'Forest').map(c => c.tapped)).toEqual([true, true]);
    expect(names(done.aiHand)).toEqual(['Grizzly Bears']);
  });
  it('Ugin\'s −10: gain seven, draw seven, then up to seven permanents', () => {
    const ugin = card('Ugin, the Spirit Dragon', 'ai3', { counters: { loyalty: 10 } });
    const ten = compileAbilities(ugin).filter(a => a.kind === 'loyalty').at(-1);
    const library = Array.from({ length: 9 }, () => card('Grizzly Bears', 'ai3'));
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai3Life: 20, ai3Battlefield: [ugin], ai3Library: library, ai3Hand: [card('Colossal Dreadmaw', 'ai3')] });
    const act = fromView(applyAiAction(viewFor(s, 'ai3'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: ugin.instanceId, abilityId: ten.id }, 'ai3', 'ai'), ctx).state, 'ai3');
    const done = settle(act);
    expect(done.ai3Life).toBe(27);
    expect(done.ai3Battlefield.filter(c => c.name === 'Grizzly Bears')).toHaveLength(6);
    expect(done.ai3Battlefield.some(c => c.name === 'Colossal Dreadmaw')).toBe(true);
    expect(done.ai3Hand).toHaveLength(1);
  });
});

describe('puts by other players', () => {
  it('Tempting Wurm: every opponent, APNAP, the human asked — and they enter together', () => {
    const wurm = card('Tempting Wurm', 'ai2');
    const mine = [card('Colossal Dreadmaw', 'player'), card('Forest', 'player')];
    let s = human(fourSeatState({ activePlayer: 'ai2', playerHand: mine,
      aiHand: [card('Grizzly Bears', 'ai'), card('Forest', 'ai')], ai3Hand: [card('Colossal Dreadmaw', 'ai3')] }), 'player');
    s = settle(enters(s, 'ai2', wurm));
    expect(s.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2 });
    // ai3 (before the human in APNAP) has chosen, and nothing has entered yet.
    expect(s.ai3Battlefield).toEqual([]);
    s = answer(s, [mine[1].instanceId]);
    expect(names(s.playerBattlefield)).toEqual(['Forest']);
    expect(names(s.aiBattlefield)).toEqual(['Forest', 'Grizzly Bears']);
    expect(names(s.ai3Battlefield)).toEqual(['Colossal Dreadmaw']);
    expect(s.ai2Battlefield.map(c => c.name)).toEqual(['Tempting Wurm']);
    expect(s.logHistory.some(l => /\[Put\] "Tempting Wurm": AI3 puts 1 card; PLAYER puts 1 card; AI puts 2 cards onto the battlefield\./.test(l))).toBe(true);
  });
  it('Hunted Wumpus: each other player may put one creature card', () => {
    const wumpus = card('Hunted Wumpus', 'player');
    const s = fourSeatState({ activePlayer: 'player', aiHand: [card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai')], ai2Hand: [card('Forest', 'ai2')] });
    const done = settle(enters(s, 'player', wumpus));
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.aiHand)).toEqual(['Grizzly Bears']);
    expect(done.ai2Battlefield).toEqual([]);
  });
});

describe('Kodama of the East Tree', () => {
  it('puts a permanent no costlier than the one that entered, and its own put does not fire it again', () => {
    const kodama = card('Kodama of the East Tree', 'ai');
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [kodama],
      aiHand: [card('Colossal Dreadmaw', 'ai'), card('Grizzly Bears', 'ai')] });
    const bears = { ...card('Grizzly Bears', 'ai'), cmc: 2 };
    const fired = enters(s, 'ai', bears);
    expect(fired.stack).toHaveLength(1);
    const done = settle(fired);
    // The Dreadmaw (6) is too costly; the Bears (2) go in, stamped, and fire nothing.
    const put = done.aiBattlefield.filter(c => c.name === 'Grizzly Bears' && c.instanceId !== bears.instanceId);
    expect(put).toHaveLength(1);
    expect(put[0].putBy).toEqual({ sourceId: kodama.instanceId });
    expect(done.stack).toEqual([]);
    expect(names(done.aiHand)).toEqual(['Colossal Dreadmaw']);
  });
});

describe('the activated put-land', () => {
  it.each(['Horizon of Progress', 'PuPu UFO'])('%s puts a land from hand', name => {
    const source = card(name, 'ai');
    const ability = compileAbilities(source).find(a => a.kind === 'activated' && a.effects[0]?.kind === 'putLandFromHand');
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [source, card('Forest', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')],
      aiHand: [card('Forest', 'ai')] });
    const act = fromView(applyAiAction(viewFor(s, 'ai'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id }, 'ai', 'ai'), ctx).state, 'ai');
    expect(act.stack).toHaveLength(1);
    const done = settle(act);
    expect(done.aiHand).toEqual([]);
    const lands = done.aiBattlefield.filter(c => c.name === 'Forest');
    expect(lands).toHaveLength(4);
    if (name === 'Horizon of Progress') expect(lands.at(-1).tapped).toBe(true);
  });
});
