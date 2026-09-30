import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-manifest-210.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { faceDownObject, faceUpOptions, isFaceDownObject } from '../faceDown';
import { turnFaceUp } from '../faceDownAction';
import { effectiveCost } from '../statics';
import { parseManaCost } from '../../services/rules';
import { toScenario, loadScenario } from '../../services/scenario';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_mf_${++seq}`, owner, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const lib = (who, names) => names.map(n => card(n, who));

describe('manifest and cloak', () => {
  it.each(SEATS)('%s casts Soul Summons: the top card enters face down as a 2/2', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const summons = card('Soul Summons', who);
    s[who + 'Hand'] = [summons]; s[who + 'ManaPool'] = { W: 1, U: 0, B: 0, R: 0, G: 0, C: 1 };
    s[who + 'Library'] = lib(who, ['Exalted Angel', 'Forest']);
    const done = resolveTop(act(s, who, { type: 'CAST_SPELL', cardId: summons.instanceId }));
    const perm = done[who + 'Battlefield'].find(c => c.faceDown);
    expect(isFaceDownObject(perm)).toBe(true);
    expect(perm).toMatchObject({ faceDownBy: 'manifest', power: '2', toughness: '2', faceDownFront: { name: 'Exalted Angel' } });
    expect(done[who + 'Library']).toHaveLength(1);
    expect(done.logHistory.join('\n')).not.toContain('Exalted Angel');
    // A manifested creature card turns face up for its mana cost or its morph cost.
    expect(faceUpOptions(perm).map(o => o.kind).sort()).toEqual(['manaCost', 'morph']);
  });

  it('a manifested noncreature card cannot be turned face up', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    s.ai2Library = lib('ai2', ['Lightning Bolt']);
    const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai2Library[0].instanceId, to: 'battlefield', controller: 'ai2', manifest: 'manifest' }], 'ai2');
    const perm = done.ai2Battlefield[0];
    expect(isFaceDownObject(perm)).toBe(true);
    expect(faceUpOptions(perm)).toEqual([]);
    const died = applyMutations(done, [{ type: 'MOVE_CARD', cardId: perm.instanceId, to: 'graveyard' }], 'ai2');
    expect(died.ai2Graveyard[0].name).toBe('Lightning Bolt');
  });

  it('turning a manifested creature face up pays its mana cost and keeps its counters', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' });
    s.ai3Battlefield = [{ ...faceDownObject(card('Grizzly Bears', 'ai3'), 'manifest'), counters: { '+1/+1': 1 } }];
    s.ai3ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 };
    const r = turnFaceUp(s, s.ai3Battlefield[0].instanceId, 'ai3');
    expect(r.ok).toBe(true);
    expect(r.state.ai3Battlefield[0]).toMatchObject({ name: 'Grizzly Bears', counters: { '+1/+1': 1 } });
  });

  it('Reality Shift exiles the creature and its controller manifests their own top card', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const shift = card('Reality Shift', 'ai2');
    const bears = card('Grizzly Bears', 'ai3');
    s.ai2Hand = [shift]; s.ai2ManaPool = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 1 };
    s.ai3Battlefield = [bears]; s.ai3Library = lib('ai3', ['Swamp', 'Swamp']);
    const done = resolveTop(act(s, 'ai2', { type: 'CAST_SPELL', cardId: shift.instanceId, targetCardId: bears.instanceId }));
    expect(done.ai3Exile.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.ai3Battlefield).toHaveLength(1);
    expect(done.ai3Battlefield[0]).toMatchObject({ faceDown: true, faceDownFront: { name: 'Swamp' } });
    expect(done.ai2Battlefield).toHaveLength(0);
  });

  it('a cloaked card has ward {2}; a face-down card from a zone other than the battlefield keeps its overlay', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    s.ai2Exile = [card('Grizzly Bears', 'ai2')];
    const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai2Exile[0].instanceId, to: 'battlefield', controller: 'ai2', manifest: 'cloak' }], 'ai2');
    expect(done.ai2Battlefield[0]).toMatchObject({ faceDown: true, faceDownBy: 'cloak', rulesText: 'Ward {2}' });
  });
});

describe('manifest dread', () => {
  const twins = who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const t = card('Unsettling Twins', who);
    s[who + 'Battlefield'] = [t];
    s[who + 'Library'] = lib(who, ['Forest', 'Exalted Angel', 'Island']);
    return { s, t };
  };
  const fire = (s, who, t) => {
    const fired = emitEvent(s, { type: 'etb', controller: who, subject: t }, { forceStackTriggers: true }).state;
    expect(fired.stack).toHaveLength(1);
    return fired;
  };

  it.each(SEATS)('%s (an engine seat) manifests the creature card and bins the other', who => {
    const { s, t } = twins(who);
    const done = resolveTop(fire(s, who, t));
    expect(done.stack).toHaveLength(0);
    const perm = done[who + 'Battlefield'].find(c => c.faceDown);
    expect(perm.faceDownFront.name).toBe('Exalted Angel');
    expect(done[who + 'Graveyard'].map(c => c.name)).toEqual(['Forest']);
    expect(done[who + 'Library'].map(c => c.name)).toEqual(['Island']);
    expect(decisionServedTrigger(compileAbilities(t)[0])).toBe(true);
  });

  it('a human chooses which card to manifest, and the choice survives capture', async () => {
    const { s, t } = twins('player');
    let pending = resolveTop(fire(human(s, 'player'), 'player', t));
    const req = pending.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'manifestDread', min: 1, max: 1, audience: 'player' });
    expect(req.cards.map(c => c.name)).toEqual(['Forest', 'Exalted Angel']);
    expect(canRestorePendingRequests(pending)).toBe(true);
    const restored = await loadScenario(JSON.parse(JSON.stringify(toScenario(pending, { mode: 'capture' }))));
    expect(restored.warnings).toEqual([]);
    pending = restored.state;
    const done = answerResolutionChoice(pending, [req.cards[0].instanceId]);
    expect(done.playerBattlefield.find(c => c.faceDown).faceDownFront.name).toBe('Forest');
    expect(done.playerGraveyard.map(c => c.name)).toEqual(['Exalted Angel']);
    expect(done.stack).toHaveLength(0);
  });

  it('manifest dread twice asks twice, and an empty library does nothing', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const pipes = card('They Came from the Pipes', 'ai');
    s.aiBattlefield = [pipes];
    s.aiLibrary = lib('ai', ['Forest', 'Island', 'Grizzly Bears', 'Swamp']);
    const done = resolveTop(emitEvent(s, { type: 'etb', controller: 'ai', subject: pipes }, { forceStackTriggers: true }).state);
    expect(done.aiBattlefield.filter(c => c.faceDown)).toHaveLength(2);
    expect(done.aiGraveyard).toHaveLength(2);
    const empty = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    empty.aiBattlefield = [pipes];
    expect(resolveTop(emitEvent(empty, { type: 'etb', controller: 'ai', subject: pipes }, { forceStackTriggers: true }).state).aiBattlefield).toHaveLength(1);
  });
});

describe('face-down payoffs', () => {
  it('Kadena draws when a face-down creature enters under its controller, not for others', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    s.ai2Battlefield = [card('Kadena, Slinking Sorcerer', 'ai2')];
    s.ai2Library = lib('ai2', ['Grizzly Bears', 'Island', 'Island']);
    s.ai3Library = lib('ai3', ['Swamp']);
    let done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai2Library[0].instanceId, to: 'battlefield', controller: 'ai2', manifest: 'manifest' }], 'ai2');
    while (done.stack.length) done = resolveTop(done);
    expect(done.ai2Hand).toHaveLength(1);
    done = applyMutations(done, [{ type: 'MOVE_CARD', cardId: s.ai3Library[0].instanceId, to: 'battlefield', controller: 'ai3', manifest: 'manifest' }], 'ai3');
    while (done.stack.length) done = resolveTop(done);
    expect(done.ai2Hand).toHaveLength(1);
    const bears = applyMutations(done, [{ type: 'MOVE_CARD', cardId: done.ai2Library[0].instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(bears.stack).toHaveLength(0);
  });

  it('Threats Around Every Corner fetches a basic land for a face-down permanent entering', () => {
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' });
    s.ai3Battlefield = [card('Threats Around Every Corner', 'ai3')];
    s.ai3Library = lib('ai3', ['Grizzly Bears', 'Forest', 'Lightning Bolt']);
    let done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: s.ai3Library[0].instanceId, to: 'battlefield', controller: 'ai3', manifest: 'manifest' }], 'ai3');
    expect(done.stack).toHaveLength(1);
    while (done.stack.length) done = resolveTop(done);
    expect(done.ai3Battlefield.map(c => c.name)).toContain('Forest');
  });

  it('Dream Chisel discounts only face-down spells; Kadena the first face-down spell each turn', () => {
    const fd = owner => ({ ...faceDownObject(card('Exalted Angel', owner), 'morph'), castFaceDown: true });
    const s = fourSeatState();
    s.ai2Battlefield = [card('Dream Chisel', 'ai2')];
    expect(effectiveCost(card('Grizzly Bears', 'ai2'), parseManaCost('{1}{G}'), s, 'ai2').generic).toBe(1);
    expect(effectiveCost(fd('ai2'), parseManaCost('{3}'), s, 'ai2').generic).toBe(2);
    s.ai2Battlefield = [card('Kadena, Slinking Sorcerer', 'ai2')];
    expect(effectiveCost(fd('ai2'), parseManaCost('{3}'), s, 'ai2').generic).toBe(0);
    expect(effectiveCost(card('Grizzly Bears', 'ai2'), parseManaCost('{1}{G}'), s, 'ai2').generic).toBe(1);
    const later = { ...s, spellsCastThisTurn: { ai2: { all: 1, noncreature: 0, faceDown: 1 } } };
    expect(effectiveCost(fd('ai2'), parseManaCost('{3}'), later, 'ai2').generic).toBe(3);
  });

  it('a Kadena face-down cast is counted, and the next one pays in full', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    s.ai2Battlefield = [card('Kadena, Slinking Sorcerer', 'ai2')];
    const a = card('Exalted Angel', 'ai2'), b = card('Den Protector', 'ai2');
    s.ai2Hand = [a, b];
    let next = act(s, 'ai2', { type: 'CAST_SPELL', cardId: a.instanceId, faceDown: true });
    expect(next.stack).toHaveLength(1);
    expect(next.spellsCastThisTurn.ai2.faceDown).toBe(1);
    next = resolveTop(next);
    while (next.stack.length) next = resolveTop(next);
    expect(act(next, 'ai2', { type: 'CAST_SPELL', cardId: b.instanceId, faceDown: true }).stack).toHaveLength(0);
  });

  it('Yarus draws only when a face-down creature connects', () => {
    const base = () => {
      const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
      s.ai2Battlefield = [card('Yarus, Roar of the Old Gods', 'ai2')];
      s.ai2Library = lib('ai2', ['Island', 'Island']);
      return s;
    };
    const faceUp = card('Grizzly Bears', 'ai2'), down = faceDownObject(card('Exalted Angel', 'ai2'), 'morph');
    let s = emitEvent(base(), { type: 'combatDamageBatch', controller: 'ai2', defender: 'ai3', payload: { defender: 'ai3', attackers: [faceUp] } }).state;
    while (s.stack.length) s = resolveTop(s);
    expect(s.ai2Hand).toHaveLength(0);
    s = emitEvent(base(), { type: 'combatDamageBatch', controller: 'ai2', defender: 'ai3', payload: { defender: 'ai3', attackers: [faceUp, down] } }).state;
    while (s.stack.length) s = resolveTop(s);
    expect(s.ai2Hand).toHaveLength(1);
  });
});
