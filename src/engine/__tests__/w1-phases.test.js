// 0.4.0 W1 — the turn has real steps.
//
// Combat was one phase, so there was no moment between "blockers declared" and
// "damage dealt". Every combat trick in Magic is cast in that moment. These
// tests pin the step model and, just as importantly, pin the back-compat rule:
// `currentPhase: 'combat'` is written into every undo snapshot and fixture
// made before today and must never stop working.

import { describe, it, expect } from 'vitest';
import {
  STEPS, COMBAT_STEPS, LEGACY_COMBAT,
  normalizeStep, isCombatStep, isMainPhase, isAutoAdvanceStep,
  stepIndex, nextStep, isAfter, labelOf, groupOf, firstStepOfGroup, RIBBON_GROUPS
} from '../phases';
import { progressPhase, initializeGame } from '../../services/gameEngine';
import { canCastNow } from '../../services/rules';

describe('W1 — the step model', () => {
  it('runs the eleven CR steps in order, with combat split into five', () => {
    expect(STEPS).toEqual([
      'untap', 'upkeep', 'draw', 'main1',
      'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat',
      'main2', 'end'
    ]);
    expect(COMBAT_STEPS).toHaveLength(5);
    COMBAT_STEPS.forEach(s => expect(STEPS).toContain(s));
  });

  it('walks from untap to end and stops (the turn wraps elsewhere)', () => {
    const walked = [];
    let step = 'untap';
    while (step) { walked.push(step); step = nextStep(step); }
    expect(walked).toEqual(STEPS);
    expect(nextStep('end')).toBeNull();
  });

  it('orders steps, so "is this later in the turn?" has an answer', () => {
    expect(isAfter('declareBlockers', 'declareAttackers')).toBe(true);
    expect(isAfter('declareAttackers', 'declareBlockers')).toBe(false);
    expect(isAfter('main2', 'combatDamage')).toBe(true);
    expect(isAfter('main1', 'main1')).toBe(false);
    expect(isAfter('main2', 'not-a-step')).toBe(false);
  });

  it('ticks past the two ceremonial combat steps unconditionally', () => {
    [{}, { hasAttackers: true }].forEach(ctx => {
      expect(isAutoAdvanceStep('beginCombat', ctx)).toBe(true);
      expect(isAutoAdvanceStep('endCombat', ctx)).toBe(true);
    });
  });

  it('never ticks past a step where somebody must decide', () => {
    [{}, { hasAttackers: true }].forEach(ctx => {
      ['declareAttackers', 'main1', 'main2', 'end', 'upkeep']
        .forEach(s => expect(isAutoAdvanceStep(s, ctx)).toBe(false));
    });
  });

  // The bug this pins was found by driving a real game, not by the suite:
  // declare-attackers is the ONLY combat step the AI acts in, so on the AI's
  // own turn with nothing attacking, declare-blockers had nobody to advance
  // it and the game hung there forever.
  it('ticks past blockers and damage when nothing is attacking', () => {
    ['declareBlockers', 'combatDamage'].forEach(s => {
      expect(isAutoAdvanceStep(s, { hasAttackers: false })).toBe(true);
      expect(isAutoAdvanceStep(s)).toBe(true); // absent context means empty combat
    });
  });

  it('stops at blockers and damage while a creature is attacking', () => {
    ['declareBlockers', 'combatDamage'].forEach(s => {
      expect(isAutoAdvanceStep(s, { hasAttackers: true })).toBe(false);
    });
  });

  it('walks an empty combat end-to-end without ever needing a decision', () => {
    // main1 → main2 with no attackers: only declareAttackers should stop.
    const stops = [];
    let step = 'beginCombat';
    while (step && step !== 'main2') {
      if (!isAutoAdvanceStep(step, { hasAttackers: false })) stops.push(step);
      step = nextStep(step);
    }
    expect(stops).toEqual(['declareAttackers']);
  });
});

describe('W1 — legacy `combat` never stops working', () => {
  it('normalizes the pre-0.4.0 phase name to declareAttackers', () => {
    expect(normalizeStep(LEGACY_COMBAT)).toBe('declareAttackers');
    expect(normalizeStep('main1')).toBe('main1');
  });

  it('treats it as a combat step everywhere that asks', () => {
    expect(isCombatStep(LEGACY_COMBAT)).toBe(true);
    COMBAT_STEPS.forEach(s => expect(isCombatStep(s)).toBe(true));
    expect(isCombatStep('main1')).toBe(false);
    expect(isCombatStep('end')).toBe(false);
  });

  it('places it in the turn and under the combat chip', () => {
    expect(stepIndex(LEGACY_COMBAT)).toBe(STEPS.indexOf('declareAttackers'));
    expect(groupOf(LEGACY_COMBAT)).toBe('combat');
    expect(labelOf(LEGACY_COMBAT)).toBe('Declare Attackers');
  });

  it('advances out of it into the rest of combat, not past it', () => {
    // An undo snapshot restored mid-combat must not skip to main2.
    expect(nextStep(LEGACY_COMBAT)).toBe('declareBlockers');
  });

  it('still permits sorcery-speed casting nowhere it did not before', () => {
    expect(isMainPhase(LEGACY_COMBAT)).toBe(false);
    expect(isMainPhase('main1')).toBe(true);
    expect(isMainPhase('main2')).toBe(true);
  });
});

describe('W1 — the ribbon stays seven chips', () => {
  it('groups the five combat steps under one chip', () => {
    expect(RIBBON_GROUPS).toHaveLength(7);
    COMBAT_STEPS.forEach(s => expect(groupOf(s)).toBe('combat'));
    expect(firstStepOfGroup('combat')).toBe('beginCombat');
  });

  it('gives every step exactly one chip', () => {
    STEPS.forEach(s => expect(groupOf(s)).not.toBeNull());
    const covered = RIBBON_GROUPS.flatMap(g => g.steps);
    expect([...new Set(covered)].sort()).toEqual([...STEPS].sort());
  });
});

describe('W1 — progressPhase drives the new steps', () => {
  const gameAt = (phase) => ({
    ...initializeGame([], [], null, null),
    currentPhase: phase,
    mulliganPhase: null
  });

  it('steps through combat one step at a time instead of jumping to main2', () => {
    let state = gameAt('main1');
    const seen = [];
    for (let i = 0; i < 6; i++) {
      state = progressPhase(state);
      seen.push(state.currentPhase);
    }
    expect(seen).toEqual([
      'beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat', 'main2'
    ]);
  });

  it('resets combat flags on entering beginCombat, not partway through combat', () => {
    let state = gameAt('main1');
    state.playerBattlefield = [{ instanceId: 'p1', name: 'Grizzly Bears', attacking: true, blockedBy: ['x'] }];
    state = progressPhase(state);
    expect(state.currentPhase).toBe('beginCombat');
    expect(state.playerBattlefield[0].attacking).toBe(false);
    expect(state.playerBattlefield[0].blockedBy).toEqual([]);

    // …and NOT again on the way to damage, which would wipe the declarations.
    state.playerBattlefield = [{ instanceId: 'p1', name: 'Grizzly Bears', attacking: true, blockedBy: ['x'] }];
    state = progressPhase(state); // declareAttackers
    state = progressPhase(state); // declareBlockers
    expect(state.playerBattlefield[0].attacking).toBe(true);
    expect(state.playerBattlefield[0].blockedBy).toEqual(['x']);
  });

  it('accepts a legacy `combat` state and continues from declare attackers', () => {
    const state = progressPhase(gameAt(LEGACY_COMBAT));
    expect(state.currentPhase).toBe('declareBlockers');
  });

  it('still wraps the turn at `end` with cleanup intact', () => {
    let state = gameAt('end');
    state.playerBattlefield = [{ instanceId: 'p1', name: 'Bear', power: 4, originalPower: 2, tempGrants: ['flying'], flying: true }];
    state = progressPhase(state);
    expect(state.currentPhase).toBe('untap');
    expect(state.activePlayer).toBe('ai');
    expect(state.playerBattlefield[0].power).toBe(2);
    expect(state.playerBattlefield[0].flying).toBeUndefined();
  });
});

describe('W1 — timing rules read the step model', () => {
  const sorcery = { name: 'Rampant Growth', typeLine: 'Sorcery', rulesText: '' };

  it('refuses a sorcery in any combat step, by any of its names', () => {
    [...COMBAT_STEPS, LEGACY_COMBAT].forEach(phase => {
      const res = canCastNow(sorcery, { activePlayer: 'player', currentPhase: phase, stack: [] }, 'player');
      expect(res.ok).toBe(false);
      expect(res.reason).toMatch(/main phase/i);
    });
  });

  it('still allows it in both main phases', () => {
    ['main1', 'main2'].forEach(phase => {
      expect(canCastNow(sorcery, { activePlayer: 'player', currentPhase: phase, stack: [] }, 'player').ok).toBe(true);
    });
  });
});
