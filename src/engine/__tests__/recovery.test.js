// 0.101 — engine/recovery.js: getting a table going again after the program
// failed. The states here come out of a failure, so the engine is assumed
// broken: where a function must not need it, the test makes it throw.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  answerFault, clearFault, dropQuestions, faultItemOf, hasQuestion, isWayBack, publicItemName, redactHidden, removeStackItem, skipStep, skipTurn, stepKeyOf, turnKeyOf
} from '../recovery';
import { progressPhase } from '../../services/gameEngine';
import { basic, bear, fourSeatState, handCard, murder, perm, spellItem, twoSeatState } from './deckd.fixture';

const broken = vi.hoisted(() => ({ phases: false, statics: 0 }));
vi.mock('../../services/gameEngine', async importOriginal => {
  const real = await importOriginal();
  return { ...real, progressPhase: (...args) => { if (broken.phases) throw new TypeError('phases'); return real.progressPhase(...args); } };
});
vi.mock('../statics', async importOriginal => {
  const real = await importOriginal();
  return { ...real, computeStatics: (...args) => { broken.statics += 1; return real.computeStatics(...args); } };
});
afterEach(() => { broken.phases = false; });

const trigger = (over = {}) => ({ instanceId: 'stack_trigger', controller: 'ai', isTrigger: true, card: { name: 'Bear Trigger', instanceId: 'src' }, ...over });
const faulted = (state, over = {}) => ({ ...state, engineFault: { id: 'f1', item: null, seat: state.activePlayer, step: state.currentPhase, tries: 1, often: false, exhausted: false, logAt: (state.logHistory || []).length, ...over } });

describe('taking an item off the stack', () => {
  it('a spell goes to its owner\'s graveyard, whoever controlled it, and nothing is computed', () => {
    const state = twoSeatState({ stack: [trigger(), spellItem(murder('player'), 'ai')] });
    broken.statics = 0;
    const next = removeStackItem(state, 'stack_player_murder');
    expect(next.stack.map(item => item.instanceId)).toEqual(['stack_trigger']);
    expect(next.playerGraveyard.map(card => card.name)).toEqual(['Murder']);
    expect(next.aiGraveyard).toEqual([]);
    expect(next.logHistory.at(-1)).toBe('System: "Murder" was taken off the stack without its effect.');
    expect(broken.statics).toBe(0);
    expect(state.stack).toHaveLength(2);
  });
  it('exile is where a flashback spell was bound', () => {
    const next = removeStackItem(twoSeatState({ stack: [spellItem(murder('player'), 'player', { exileOnResolve: true })] }), 'stack_player_murder');
    expect([next.playerExile.length, next.playerGraveyard.length]).toEqual([1, 0]);
  });
  it('a trigger, an ability and a copy cease to exist', () => {
    for (const item of [trigger(), { ...trigger(), isTrigger: false, isAbility: true }, spellItem(murder('player'), 'player', { instanceId: 'stack_trigger', isCopy: true })]) {
      const next = removeStackItem(twoSeatState({ stack: [item] }), 'stack_trigger');
      expect(next.stack).toEqual([]);
      expect([...next.playerGraveyard, ...next.aiGraveyard, ...next.playerExile, ...next.aiExile]).toEqual([]);
    }
  });
  it('an item that is not there changes nothing', () => {
    const state = twoSeatState({ stack: [trigger()] });
    expect(removeStackItem(state, 'gone')).toBe(state);
  });
  it('a face-down spell is not named', () => {
    const card = perm('ai', 'morph', 'Secret Beast', 'Creature — Beast', { faceDown: true, faceDownFront: { name: 'Secret Beast' } });
    expect(publicItemName({ card })).toBe('a face-down spell');
    expect(JSON.stringify(faultItemOf(spellItem(card, 'ai')))).not.toContain('Secret Beast');
  });
});

describe('skipping what the table is stuck on', () => {
  it('the open question first, then the top of the stack, then the step', () => {
    const state = twoSeatState({ stack: [trigger()], pendingDiscardRequest: { side: 'ai', count: 1 } });
    expect(hasQuestion(state)).toBe(true);
    const closed = skipStep(state);
    expect([hasQuestion(closed), closed.stack.length, closed.currentPhase]).toEqual([false, 1, 'main1']);
    const cleared = skipStep(closed);
    expect([cleared.stack.length, cleared.currentPhase]).toEqual([0, 'main1']);
    expect(skipStep(cleared).currentPhase).not.toBe('main1');
  });
  it('every kind of question is closed', () => {
    const next = dropQuestions(twoSeatState({ pendingTaxRequests: [{ side: 'ai' }], pendingCardPick: { who: 'ai' }, isSearchingLibrary: true, pendingSplice: { request: {} } }));
    expect(hasQuestion(next)).toBe(false);
    expect(next.pendingTaxRequests).toEqual([]);
  });
  it('goes on by hand when the step change itself is what fails', () => {
    broken.phases = true;
    let state = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', aiLibrary: [handCard('ai', 'one')],
      aiBattlefield: [bear('ai', 'bear', { tapped: true, attacking: true })], playerBattlefield: [basic('player', 'l', 'Forest', 'G')] });
    const visited = [];
    for (let i = 0; i < 24 && state.currentPhase !== 'draw'; i += 1) { state = skipStep(state); visited.push(`${state.activePlayer}/${state.currentPhase}`); }
    expect(new Set(visited).size).toBe(visited.length);
    expect(visited).toContain('ai/untap');
    expect(state.activePlayer).toBe('ai');
    expect(state.aiHand.map(card => card.name)).toEqual(['Hand one']);
    expect(state.aiBattlefield[0]).toMatchObject({ tapped: false, attacking: false });
    expect(state.priorityPlayer).toBe('ai');
  });
  it('the round counter grows once a round, and an eliminated seat is passed over', () => {
    broken.phases = true;
    let state = fourSeatState({ activePlayer: 'ai2', currentPhase: 'end' });
    state = { ...state, seats: { ...state.seats, ai3: { ...state.seats.ai3, eliminated: { reason: 'life' } } } };
    const next = skipStep(state);
    expect([next.activePlayer, next.turnNumber]).toEqual(['player', 6]);
    expect(skipTurn(next)).toMatchObject({ activePlayer: 'ai', turnNumber: 6, currentPhase: 'untap' });
  });
  // CR 103.8a: only the player who starts a two-player game misses a draw, and only once.
  it('the first turn of a two-player game ends by hand as it would have ended: no card for the first player, one for the second', () => {
    const cards = (seat) => ['one', 'two', 'three'].map(id => handCard(seat, id));
    const opening = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', turnNumber: 1, currentPhase: 'upkeep', twoPlayerOpening: true,
      playerHand: [], aiHand: [], playerLibrary: cards('player'), aiLibrary: cards('ai') });
    const over = skipTurn(opening);
    expect(over).toMatchObject({ activePlayer: 'ai', currentPhase: 'untap', playerHand: [] });
    expect(over.logHistory.filter(line => /skips the draw step/.test(line))).toHaveLength(1);
    let played = over;
    while (played.currentPhase !== 'main1') played = progressPhase(played);
    expect([played.playerHand.length, played.aiHand.length]).toEqual([0, 1]);
    // And one step at a time, when the engine cannot take any.
    broken.phases = true;
    let state = opening;
    const drew = [];
    for (let i = 0; i < 40 && state.turnNumber < 3; i += 1) {
      state = skipStep(state);
      if (state.currentPhase === 'main1') drew.push([state.playerHand.length, state.aiHand.length]);
    }
    expect(drew).toEqual([[0, 0], [0, 1], [1, 1], [1, 2]]);
  });
  it('the opening hands are kept as they are', () => {
    const next = skipStep(twoSeatState({ mulliganPhase: { stage: 'choose' }, playerMulliganState: 'deciding', aiMulliganState: 'deciding' }));
    expect(next).toMatchObject({ mulliganPhase: null, playerMulliganState: 'kept', aiMulliganState: 'kept' });
  });
  it('ending the turn clears the stack and starts the next player\'s turn without the engine', () => {
    broken.phases = true;
    broken.statics = 0;
    const next = skipTurn(fourSeatState({ stack: [trigger(), spellItem(murder('ai3'), 'ai3')], pendingCardPick: { who: 'ai' } }));
    expect(next).toMatchObject({ activePlayer: 'ai3', currentPhase: 'untap', stack: [] });
    expect(next.ai3Graveyard.map(card => card.name)).toEqual(['Murder']);
    expect(hasQuestion(next)).toBe(false);
    expect(broken.statics).toBe(0);
  });
});

describe('answering a fault', () => {
  const item = spellItem(murder('player'), 'player');
  const state = faulted(twoSeatState({ stack: [item], passedInSuccession: 2, priorityPlayer: 'player' }), { item: faultItemOf(item) });

  it('clears it and hands out new objects, so that everything keyed on them starts again', () => {
    const open = { side: 'ai', count: 1 };
    const next = clearFault({ ...state, pendingDiscardRequest: open });
    expect('engineFault' in next).toBe(false);
    expect(next.passedInSuccession).toBe(0);
    expect(next.stack).not.toBe(state.stack);
    expect(next.seats).not.toBe(state.seats);
    expect(next.pendingDiscardRequest).toEqual(open);
    expect(next.pendingDiscardRequest).not.toBe(open);
  });
  it('the round of passes starts with the active player, unless something else is still waiting on the stack', () => {
    expect(clearFault(state).priorityPlayer).toBe('ai');
    expect(clearFault(faulted(twoSeatState({ priorityPlayer: 'player' }))).priorityPlayer).toBe('ai');
    expect(clearFault(faulted(twoSeatState({ priorityPlayer: 'player', stack: [trigger()] }))).priorityPlayer).toBe('player');
    expect(clearFault(faulted(twoSeatState({ priorityPlayer: null }))).priorityPlayer).toBe(null);
  });
  it('drop, carry, skip, turn; anything else changes nothing', () => {
    expect(answerFault(state, 'drop').stack).toEqual([]);
    expect(answerFault(state, 'carry').stack).toEqual([item]);
    expect(answerFault(state, 'turn')).toMatchObject({ activePlayer: 'player', stack: [] });
    expect(answerFault(state, 'back')).toBe(state);
    expect(answerFault(twoSeatState(), 'drop').engineFault).toBeUndefined();
  });
  it('a skip that has failed before goes one further each time', () => {
    const two = [trigger({ instanceId: 'a' }), trigger({ instanceId: 'b' }), trigger({ instanceId: 'c' })];
    expect(answerFault(faulted(twoSeatState({ stack: two }), { tries: 2 }), 'skip').stack).toHaveLength(2);
    expect(answerFault(faulted(twoSeatState({ stack: two }), { tries: 4 }), 'skip').stack).toHaveLength(0);
  });
});

describe('what counts as a way back', () => {
  const item = spellItem(murder('player'), 'player');
  const then = twoSeatState({ logHistory: ['one'] });
  const now = faulted({ ...then, stack: [item], logHistory: ['one', 'two', 'System: failed'] }, { item: faultItemOf(item), logAt: 2 });

  it('an earlier quiet board of this very match', () => { expect(isWayBack(then, now)).toBe(true); });
  it('not a board with the failing item on it, an open question, a fault, or a line since taken back', () => {
    expect(isWayBack({ ...then, stack: [item] }, now)).toBe(false);
    expect(isWayBack({ ...then, pendingCardPick: { who: 'ai' } }, now)).toBe(false);
    expect(isWayBack(now, now)).toBe(false);
    expect(isWayBack({ ...then, logHistory: ['other'] }, now)).toBe(false);
    expect(isWayBack({ ...then, logHistory: ['one', 'two', 'three'] }, now)).toBe(false);
  });
  it('a step fault does not go back to the moment that failed', () => {
    const step = faulted({ ...then, logHistory: ['one', 'System: failed'] }, { logAt: 1 });
    expect(isWayBack(structuredClone(then), step)).toBe(false);
    expect(isWayBack({ ...then, currentPhase: 'draw' }, step)).toBe(true);
  });
  it('two steps, two turns and an extra turn have different keys', () => {
    const extra = { ...then, currentExtraTurn: { n: 1 } };
    expect(new Set([then, { ...then, currentPhase: 'end' }, { ...then, turnNumber: 6 }, { ...then, activePlayer: 'player' }].map(stepKeyOf)).size).toBe(4);
    expect(turnKeyOf(then)).toBe(turnKeyOf({ ...then, currentPhase: 'end' }));
    expect(typeof turnKeyOf(extra)).toBe('string');
  });
});

describe('an error\'s own words', () => {
  it('lose the names only somebody else may know, and keep those in plain sight', () => {
    const state = twoSeatState({ aiHand: [murder('ai')], aiLibrary: [bear('ai', 'x')], playerHand: [handCard('player', 'mine')], playerBattlefield: [perm('player', 'e', 'Everlasting Torment', 'Enchantment')] });
    const said = redactHidden('cannot read Murder / Bear x / Hand mine / Everlasting Torment', state);
    expect(said).toBe('cannot read a hidden card / a hidden card / Hand mine / Everlasting Torment');
  });
  it('a hidden card with a public twin gives nothing away by its name', () => {
    expect(redactHidden('Murder', twoSeatState({ aiHand: [murder('ai')], playerGraveyard: [murder('player')] }))).toBe('Murder');
    expect(redactHidden(undefined, null)).toBe('');
  });
});
