// 0.7.15 ZK / CR 508.1 — attackers are declared in the DECLARE ATTACKERS step.
//
// There was no such rule anywhere in the app. `CardWidget` renders the Swords
// button off the type line with no phase input at all, and `handleDeclareAttacker`
// gated only on `canDeclareAttacker` — which asks about the CREATURE (type,
// tapped, summoning sickness, defender) and never about the STEP. So the button
// worked in every step, including main1.
//
// The harm is not that the declaration is pointless. It is that declaring TAPS
// the creature, and `progressPhase`'s beginCombat reset then throws the
// declaration away WITHOUT untapping — while its sibling `handleClearAttackers`
// does untap. A creature attacked-with a step early is stranded tapped for the
// whole turn, and nothing says why.
//
// REPORTED AS A CREW BUG: "I crewed The Indomitable with Eggman, then in attack
// phase I went to attack with it and was asked to crew again, with Eggman not
// being a choice since he was already tapped." Crew was innocent — it persists
// correctly through the step change, which the p7 suite now pins. The Vehicle
// was tapped by an attack declared in main1, the attack in combat was therefore
// refused, and the crew bolt was the only affordance left on the card.
//
// The user's own earlier log carries the same misclick survived:
// debug-2026-08-28T03-46-56, entry 848 — «Combat: PLAYER declares attacking
// "Belisarius Cawl"» with the state entries reading `phase: main1`. That time
// they cancelled, and cancelling untaps, which is why it did not bite.
//
// One predicate, three call sites: the card button, the declare-all panel (which
// was wrapped only in `isCombatStep`, so four more steps reached it) and the AI
// validator (the model is asked for actions in main1 and main2 too).

import { describe, it, expect } from 'vitest';
import { canDeclareAttackersIn, STEPS } from '../phases';
import { progressPhase } from '../../services/gameEngine';

const bear = (over = {}) => ({
  instanceId: 'zk_b', owner: 'player', name: 'Grizzly Bears', typeLine: 'Creature — Bear',
  rulesText: '', power: '2', toughness: '2', counters: 0, tapped: false,
  summoningSickness: false, ...over
});
const st = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerExile: [], aiExile: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], turnNumber: 3, ...over
});

describe('ZK — the predicate', () => {
  it('is TRUE only in the active player\'s declare attackers step', () => {
    expect(canDeclareAttackersIn(
      st({ currentPhase: 'declareAttackers', activePlayer: 'player' }), 'player')).toBe(true);
    expect(canDeclareAttackersIn(
      st({ currentPhase: 'declareAttackers', activePlayer: 'ai' }), 'ai')).toBe(true);
  });

  it('is FALSE in every other step', () => {
    STEPS.filter(s => s !== 'declareAttackers').forEach(step => {
      expect({ step, ok: canDeclareAttackersIn(st({ currentPhase: step, activePlayer: 'player' }), 'player') })
        .toEqual({ step, ok: false });
    });
  });

  it('is FALSE for the NON-active player, even in the right step', () => {
    expect(canDeclareAttackersIn(
      st({ currentPhase: 'declareAttackers', activePlayer: 'ai' }), 'player')).toBe(false);
  });

  it('accepts the legacy step name, which normalizes to declare attackers', () => {
    expect(canDeclareAttackersIn(st({ currentPhase: 'combat', activePlayer: 'player' }), 'player')).toBe(true);
  });

  it('answers FALSE rather than throwing on a missing state', () => {
    expect(canDeclareAttackersIn(undefined, 'player')).toBe(false);
    expect(canDeclareAttackersIn(st({}), 'player')).toBe(false);
  });
});

describe('ZK — the harm the gate makes unreachable', () => {
  it('beginCombat clears `attacking` and does NOT untap — the strand', () => {
    // This passes TODAY and is meant to: it is the reason the gate exists, not
    // a bug in beginCombat. That reset sweeps the WHOLE battlefield, so making
    // it untap would untap permanents tapped for mana and for costs — the
    // tempting wrong fix. With the gate, nothing can be attacking when it runs.
    const declared = bear({ attacking: true, tapped: true });
    let s = st({ currentPhase: 'main1', activePlayer: 'player', playerBattlefield: [declared] });
    for (let i = 0; i < 4 && s.currentPhase !== 'beginCombat'; i++) s = progressPhase(s).state || progressPhase(s);
    const after = s.playerBattlefield[0];
    expect(after.attacking).toBe(false);
    expect(after.tapped).toBe(true);
  });
});
