import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-draw-put-195.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, drawThenPutOneShape, decisionServedTrigger } from '../abilities';
import { enterBattlefield, applyMutations, completeAsEntersChoice } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';
import { canRestorePendingRequests } from '../../services/captureEligibility';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_draw_put_${++seq}`, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const setup = (side = 'ai2', land = 'Hidden Cataract', extra = {}) => fourSeatState({
  activePlayer: side, priorityPlayer: side, currentPhase: 'main1',
  [side + 'Library']: [card(land, side), ...Array.from({ length: 5 }, () => card('Forest', side))], ...extra });
const enter = (s, side = s.activePlayer) => enterBattlefield(s, card('Spelunking', side), side, { forceStackTriggers: true });
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const choose = (s, name = null) => answerResolutionChoice(s, name ? [s.pendingResolutionChoice.cards.find(c => c.name === name).instanceId] : []);
const restore = async s => {
  expect(canRestorePendingRequests(s)).toBe(true);
  const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(r.warnings).toEqual([]); return r.state;
};

describe('draw, put, and entry-dependent reward', () => {
  it.each(SEATS)('%s draws a Cave, puts it untapped and gains four life', side => {
    const pending = enter(setup(side)); expect(pending.stack).toHaveLength(1);
    const shape = drawThenPutOneShape(pending.stack[0].card.ability);
    expect(shape.bonus).toMatchObject({ subtype: 'Cave', amount: 4 });
    expect(decisionServedTrigger(pending.stack[0].card.ability)).toBe(true);
    const s = resolve(pending);
    expect(s[side + 'Library']).toHaveLength(5); expect(s[side + 'Hand']).toHaveLength(0);
    expect(s[side + 'Battlefield'].find(c => c.name === 'Hidden Cataract').tapped).toBe(false);
    expect(s[side + 'Life']).toBe(44); expect(s.stack).toEqual([]);
    expect(s.landsPlayedThisTurn || 0).toBe(0);
  });
  it('does not reward a non-Cave, an existing Cave, or a declined put', () => {
    const forest = resolve(enter(setup('ai2', 'Forest'))); expect(forest.ai2Life).toBe(40);
    let s = enter(human(setup('player'), 'player')); s = resolve(s);
    expect(s.playerHand.map(c => c.name)).toEqual(['Hidden Cataract']); expect(s.playerLife).toBe(40);
    expect(s.pendingResolutionChoice).toMatchObject({ resumeKey: 'drawThenPut', min: 0, max: 1 });
    s = choose(s); expect(s.playerHand).toHaveLength(1); expect(s.playerLife).toBe(40); expect(s.stack).toEqual([]);
    const oldCave = setup('ai2', 'Grizzly Bears', { ai2Battlefield: [card('Hidden Cataract')] });
    const noLand = resolve(enter(oldCave)); expect(noLand.ai2Life).toBe(40); expect(noLand.ai2Hand).toHaveLength(1);
  });
  it('offers the newly drawn hand, limits the choice to a land and preserves it through every view and capture', async () => {
    let s = resolve(enter(human(setup('player', 'Hidden Cataract', { playerHand: [card('Grizzly Bears', 'player'), card('Forest', 'player')] }), 'player')));
    expect(s.pendingResolutionChoice.cards.map(c => c.name)).toEqual(['Forest', 'Hidden Cataract']);
    expect(answerResolutionChoice(s, ['invented'])).toBe(s);
    s = await restore(s);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    s = choose(s, 'Hidden Cataract');
    expect(s.playerLife).toBe(44); expect(s.playerHand.map(c => c.name)).toEqual(['Grizzly Bears', 'Forest']);
    expect(s.playerLibrary).toHaveLength(5);
  });
  it('waits for dredge before offering the hand, without drawing twice after restore', async () => {
    const base = human(setup('player', 'Forest', { playerHand: [card('Hidden Cataract', 'player')],
      playerGraveyard: [card('Life from the Loam', 'player')] }), 'player');
    let s = resolve(enter(base)); expect(s.pendingResolutionChoice?.resumeKey).toBe('dredgeDraw');
    expect(s.playerHand).toHaveLength(1); expect(s.playerLife).toBe(40);
    s = answerResolutionChoice(await restore(s), 0);
    expect(s.pendingResolutionChoice?.resumeKey).toBe('drawThenPut');
    expect(s.playerLibrary).toHaveLength(3); expect(s.playerHand.map(c => c.name)).toEqual(['Hidden Cataract', 'Life from the Loam']);
    s = choose(await restore(s), 'Hidden Cataract'); expect(s.playerLibrary).toHaveLength(3); expect(s.playerLife).toBe(44);
  });
  it('uses draw and life replacements once each', () => {
    const base = setup('ai2', 'Hidden Cataract', { ai2Battlefield: [card("Alhammarret's Archive")] });
    const s = resolve(enter(base));
    expect(s.ai2Library).toHaveLength(4); expect(s.ai2Hand).toHaveLength(1); expect(s.ai2Life).toBe(48);
  });
  it('resolves independent doubled triggers with fresh hands', () => {
    const base = setup(); base.ai2Battlefield.push(card('Yarok, the Desecrated'));
    let s = enter(base); expect(s.stack).toHaveLength(2);
    s = resolve(resolve(s)); expect(s.ai2Life).toBe(44); expect(s.ai2Library).toHaveLength(4);
    expect(s.ai2Battlefield.filter(c => /Land/.test(c.typeLine))).toHaveLength(2);
  });
  it('keeps the reward after the source leaves, while losing its static untapped-entry effect', () => {
    let s = enter(setup()); const source = s.ai2Battlefield.find(c => c.name === 'Spelunking');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: source.instanceId, to: 'graveyard' }], 'ai2');
    s = resolve(s); expect(s.ai2Life).toBe(44); expect(s.ai2Battlefield[0]).toMatchObject({ name: 'Hidden Cataract', tapped: true });
  });
  it('countering the trigger neither draws nor puts nor gains life', () => {
    const s = enter(setup()); s.stack[0] = { ...s.stack[0], countered: true };
    const done = resolve(s); expect(done.ai2Library).toHaveLength(6); expect(done.ai2Battlefield).toHaveLength(1); expect(done.ai2Life).toBe(40);
  });
  it('the same draw-put path waits for a permanent\'s as-enters choice before finishing', async () => {
    const vestige = card('Anticausal Vestige', 'player');
    let s = human(setup('player', 'Phyrexian Revoker', { playerBattlefield: [vestige, card('Forest', 'player'), card('Forest', 'player')] }), 'player');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: vestige.instanceId, to: 'exile' }], 'player', { forceStackTriggers: true });
    s = choose(resolve(s), 'Phyrexian Revoker'); expect(s.pendingAsEntersChoice).toBeTruthy();
    expect(s.playerHand).toHaveLength(1); expect(s.stack).toHaveLength(1);
    const forged = structuredClone(s); forged.pendingAsEntersChoice.deferredMutation.origin.zoneKey = 'aiHand';
    expect(canRestorePendingRequests(forged)).toBe(false);
    s = completeAsEntersChoice(await restore(s), 'Sol Ring');
    expect(s.playerBattlefield.find(c => c.name === 'Phyrexian Revoker').chosenCardName).toBe('Sol Ring');
    expect(s.playerHand).toHaveLength(0); expect(s.playerLife).toBe(40); expect(s.stack).toEqual([]);
  });
  it('checks a copying land after its entry choice, including capture of the pending copy', async () => {
    let s = resolve(enter(human(setup('player', 'Vesuva', { aiBattlefield: [card('Hidden Cataract', 'ai')] }), 'player')));
    s = choose(s, 'Vesuva'); expect(s.pendingCardPick?.action).toBe('enterAsCopy'); expect(s.playerLife).toBe(40);
    s = await restore(s);
    const request = s.pendingCardPick, target = s.aiBattlefield[0];
    s = applyMutations({ ...s, pendingCardPick: null }, [{ type: 'ENTER_AS_COPY', ...request.rider, copyOfId: target.instanceId }], 'player');
    expect(s.playerBattlefield.find(c => c.name === 'Hidden Cataract')).toBeTruthy();
    expect(s.playerLife).toBe(44); expect(s.stack).toEqual([]);
  });
  it('queues landfall until the whole draw-put-reward has finished', () => {
    const base = setup(); base.ai2Battlefield.push(card('Scute Swarm'));
    const s = resolve(enter(base)); expect(s.ai2Life).toBe(44);
    expect(s.stack).toHaveLength(1); expect(s.stack[0].card.originalCard.name).toBe('Scute Swarm');
    expect(s.ai2Battlefield.some(c => c.isToken)).toBe(false);
    expect(resolve(s).ai2Battlefield.filter(c => c.isToken)).toHaveLength(1);
  });
  it('does not claim a partial or unrelated conditional reward', () => {
    const spel = card('Spelunking');
    for (const suffix of [' Then invent a rule.', ' Then you lose 2 life.']) {
      const c = { ...spel, rulesText: spel.rulesText.split('\n')[0] + suffix };
      expect(drawThenPutOneShape(compileAbilities(c)[0])).toBeNull();
    }
  });
});
