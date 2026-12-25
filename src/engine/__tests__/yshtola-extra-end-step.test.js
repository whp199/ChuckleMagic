// 0.7.19 — Y'shtola Rhul, both reported halves:
//
//   (1) '"Y'shtola Rhul" resolves with no target to blink.' on a board full
//       of legal creatures — the blink registry entry claimed the trigger
//       wrapper and resolved it with a null target before the Tabletop
//       ask-flow (which sits after the scripted rung) could ever arm.
//   (2) No additional-end-step machinery existed anywhere, so "there is an
//       additional end step after this step" was silently swallowed and
//       Dr. Eggman's Roaming-Throne-doubled end-step triggers could never
//       reach 4 in a turn.
//
// Oracle text is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect } from '../effects';
import { triggerTargetSpec } from '../abilities';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { progressPhase } from '../../services/gameEngine';

const YSHTOLA_TEXT = "At the beginning of your end step, exile target creature you control, then return it to the battlefield under its owner's control. Then if it's the first end step of the turn, there is an additional end step after this step.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `ys_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '2', toughness: over.toughness ?? '4',
  counters: 0, tapped: false, cmc: 6, ...over
});

const yshtola = (side = 'player') => card("Y'shtola Rhul", 'Legendary Creature — Cat Druid',
  YSHTOLA_TEXT, { instanceId: `ys_yshtola_${side}`, owner: side });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'end',
  activePlayer: 'player', turnNumber: 7,
  ...over
});

const stackedFor = (side, battlefield) => {
  const state = baseState({ [`${side}Battlefield`]: battlefield, activePlayer: side });
  const res = emitEvent(state, { type: 'endStep', controller: side }, {});
  const item = (res.state.stack || []).find(s => s.card?.originalCard?.name === "Y'shtola Rhul");
  expect(item).toBeTruthy();
  return { state: res.state, item };
};

describe('routing and the spec', () => {
  it('0.102: the wrapper carries both sentences as read, and no named entry stands above them', () => {
    const { item } = stackedFor('player', [yshtola('player')]);
    expect(matchEffect(item.card)).toBeFalsy();
    expect(item.card.ability.effects.map(e => e.kind)).toEqual(['blinkTarget', 'additionalEndStep']);
  });

  it('casting Y\'shtola the CARD matches no entry (the S1 gate)', () => {
    expect(matchEffect(yshtola('player'))).toBeFalsy();
  });

  it('the spec narrows to own creatures', () => {
    const { item } = stackedFor('player', [yshtola('player')]);
    const spec = triggerTargetSpec(item.card.ability, item.card.originalCard);
    expect(spec.ownSideOnly).toBe(true);
    expect(spec.legal(card('Bear', 'Creature — Bear', ''))).toBe(true);
    expect(spec.legal(card('Rock', 'Artifact', '', { power: null, toughness: null }))).toBe(false);
  });
});

describe('the rung asks instead of resolving with null', () => {
  it('player wrapper with no target: handled:false (the ask-flow owns it)', () => {
    const { state, item } = stackedFor('player', [yshtola('player')]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(false);
  });

  it('with a chosen own creature: blink + an additional end step', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'ys_bear' });
    const { state, item } = stackedFor('player', [yshtola('player'), bear]);
    const withTarget = {
      ...state,
      stack: state.stack.map(s => s.instanceId === item.instanceId
        ? { ...s, targetCardId: 'ys_bear' } : s)
    };
    const out = resolveScriptedItem(withTarget, { ...item, targetCardId: 'ys_bear' }, {});
    expect(out.handled).toBe(true);
    expect(out.state.extraEndSteps).toBe(1);
    expect(out.state.logHistory.join('\n')).toMatch(/"Grizzly Bears" moves to (?:.*)exile/i);
    expect(out.state.logHistory.join('\n')).toMatch(/additional end step/i);
    // The bear went and came back, a new object (CR 400.7).
    expect(out.state.playerBattlefield.find(c => c.instanceId === 'ys_bear').enteredAt).toBeGreaterThan(0);
  });

  it('in the SECOND end step: blink, but no third end step', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'ys_bear2' });
    const { state, item } = stackedFor('player', [yshtola('player'), bear]);
    const second = {
      ...state, endStepOrdinal: 2,
      stack: state.stack.map(s => s.instanceId === item.instanceId
        ? { ...s, targetCardId: 'ys_bear2' } : s)
    };
    const out = resolveScriptedItem(second, { ...item, targetCardId: 'ys_bear2' }, {});
    expect(out.handled).toBe(true);
    expect(out.state.extraEndSteps || 0).toBe(0);
    expect(out.state.logHistory.join('\n')).toMatch(/not the first end step/);
  });

  it('its target gone, it does nothing and adds no end step (CR 608.2b)', () => {
    const { state, item } = stackedFor('player', [yshtola('player')]);
    const out = resolveScriptedItem({ ...state, playerBattlefield: [] }, item, { skipTargeting: true });
    expect(out.handled).toBe(true);
    expect(out.state.logHistory.join('\n')).toMatch(/no legal target remains/);
    expect(out.state.extraEndSteps || 0).toBe(0);
  });

  it('AI-controlled: self-picks an AI creature, never the player\'s', () => {
    const playerBear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'ys_pbear' });
    const { state, item } = stackedFor('ai', [yshtola('ai')]);
    const withPlayer = { ...state, playerBattlefield: [playerBear] };
    const out = resolveScriptedItem(withPlayer, item, {});
    expect(out.handled).toBe(true);
    // The only legal own creature is Y'shtola herself; she gets blinked and
    // the extra end step is created.
    expect(out.state.logHistory.join('\n')).toMatch(/"Y'shtola Rhul" moves to (?:.*)exile/i);
    expect(out.state.extraEndSteps).toBe(1);
    expect(out.state.playerBattlefield.some(c => c.instanceId === 'ys_pbear')).toBe(true);
  });
});

describe('the extra step machinery', () => {
  it('ADD_END_STEP increments the pending count through the applier', () => {
    const after = applyMutations(baseState(), [{ type: 'ADD_END_STEP' }], 'player', {});
    expect(after.extraEndSteps).toBe(1);
    expect(after.logHistory.join('\n')).toMatch(/additional end step/i);
  });

  it('progressPhase from end with one pending: stays in end, ordinal 2, buffs live', () => {
    const buffed = card('Pumped Bear', 'Creature — Bear', '',
      { instanceId: 'ys_pump', tempPower: 3, tempGrants: ['haste'], haste: true });
    const state = baseState({
      currentPhase: 'end', extraEndSteps: 1,
      playerBattlefield: [buffed]
    });
    const after = progressPhase(state);
    expect(after.currentPhase).toBe('end');
    expect(after.endStepOrdinal).toBe(2);
    expect(after.extraEndSteps).toBe(0);
    expect(after.turnNumber).toBe(7);
    expect(after.activePlayer).toBe('player');
    expect(after.playerBattlefield[0].tempPower).toBe(3);
    expect(after.logHistory.join('\n')).toMatch(/--- Additional end step ---/);
  });

  it('progressPhase from end with none pending: the turn wraps and resets both fields', () => {
    const state = baseState({ currentPhase: 'end', extraEndSteps: 0, endStepOrdinal: 2 });
    const after = progressPhase(state);
    expect(after.currentPhase).not.toBe('end');
    expect(after.activePlayer).toBe('ai');
    expect(after.extraEndSteps).toBe(0);
    expect(after.endStepOrdinal).toBeUndefined();
  });
});
