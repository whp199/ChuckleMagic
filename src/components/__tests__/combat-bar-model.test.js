// 0.51.0 — the combat bar's model (combatBarModel.js): one row, one primary
// action per combat step, and nothing on screen that would only be refused.
//
// Reported: the attack phase needed streamlining. The old dashboard offered
// every control in every step, and three of them were traps: "AI Declare
// Blockers" pressed before the declaration stamped the AI's blocks for the
// whole combat (so it never blocked), "Pass to Damage" during a pending
// declaration dropped the marked attackers, and the sandbox's "AI Attack All"
// declared the AI's attack for it in rules-enforced games.

import { describe, it, expect } from 'vitest';
import { combatBarModel } from '../combatBarModel';
import { twoSeatState, fourSeatState, human, perm } from '../../engine/__tests__/deckd.fixture';

const bears = (owner, id, over = {}) => perm(owner, id, 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', manaCost: '{1}{G}', ...over });
const bander = (owner, id, over = {}) => perm(owner, id, 'Benalish Hero', 'Creature — Human Soldier', { power: '1', toughness: '1', manaCost: '{W}', rulesText: 'Banding', keywords: ['Banding'], ...over });
const keys = (m) => m.actions.map(a => a.key);
const act = (m, key) => m.actions.find(a => a.key === key);
const names = { player: 'you', ai: 'Jace', ai2: 'Liliana', ai3: 'Nissa' };
const named = { shortOf: (s) => names[s], possessiveOf: (s) => (s === 'player' ? 'Your' : `${names[s]}'s`) };

// The human's own declare attackers step, holding priority, nothing declared.
const myDeclare = (over = {}) => twoSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers',
  playerBattlefield: [bears('player', 'a'), bears('player', 'b')], aiBattlefield: [bears('ai', 'x')], ...over });

describe('the human attacking, two seats', () => {
  it('declaring with nothing marked: "No attacks" is the primary, "Attack with all (2)" beside it, no AI or damage controls', () => {
    const m = combatBarModel(myDeclare());
    expect(m.tone).toBe('attack');
    expect(m.title).toBe('Your attack');
    expect(m.primaryKey).toBe('confirmAttackers');
    expect(act(m, 'confirmAttackers')).toMatchObject({ id: 'btn-confirm-attackers', label: 'No attacks', kind: 'primary', seat: 'player' });
    expect(act(m, 'attackAll')).toMatchObject({ id: 'btn-attack-all', label: 'Attack with all (2)' });
    for (const k of ['aiBlocks', 'passToDamage', 'pass', 'aiAttackAll', 'aiClearAttackers', 'resolveDamage']) expect(keys(m)).not.toContain(k);
    expect(m.hint).toMatch(/Double-click a creature/);
  });

  it('marks count on the primary; "Attack with all" leaves once everything is marked; Clear only for two or more', () => {
    const both = myDeclare({ playerBattlefield: [bears('player', 'a', { proposedAttack: true }), bears('player', 'b', { proposedAttack: true })] });
    const m = combatBarModel(both);
    expect(act(m, 'confirmAttackers').label).toBe('Attack (2)');
    expect(keys(m)).not.toContain('attackAll');
    expect(act(m, 'clearMarks')).toMatchObject({ label: 'Clear (2)', kind: 'quiet' });
    const one = combatBarModel(myDeclare({ playerBattlefield: [bears('player', 'a', { proposedAttack: true }), bears('player', 'b')] }));
    expect(act(one, 'confirmAttackers').label).toBe('Attack (1)');
    expect(act(one, 'attackAll').label).toBe('Attack with all (2)');
    expect(keys(one)).not.toContain('clearMarks');
  });

  it('two banding-eligible marks offer "Band (2)" under its pinned id', () => {
    const m = combatBarModel(myDeclare({ playerBattlefield: [bander('player', 'h', { proposedAttack: true }), bears('player', 'a', { proposedAttack: true })] }));
    expect(act(m, 'band')).toMatchObject({ id: 'btn-band-attackers', label: 'Band (2)' });
    const unbandable = combatBarModel(myDeclare({ playerBattlefield: [bears('player', 'a', { proposedAttack: true }), bears('player', 'b', { proposedAttack: true })] }));
    expect(keys(unbandable)).not.toContain('band');
  });

  it('"Change target" only when the caller passes a sticky pod target', () => {
    expect(keys(combatBarModel(myDeclare()))).not.toContain('retarget');
    const pod = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', playerBattlefield: [bears('player', 'a')] }), 'player');
    const m = combatBarModel(pod, { ...named, retarget: { seat: 'ai2' } });
    expect(act(m, 'retarget')).toMatchObject({ id: 'btn-attack-retarget', label: 'Change target' });
    expect(act(m, 'retarget').title).toMatch(/Liliana/);
  });

  it('beginCombat: a pass "To attackers", and no "AI Declare Blockers" in any step but declare blockers (the early-press bug)', () => {
    const m = combatBarModel(myDeclare({ currentPhase: 'beginCombat' }));
    expect(m.primaryKey).toBe('pass');
    expect(act(m, 'pass').label).toBe('To attackers');
    for (const currentPhase of ['beginCombat', 'declareAttackers', 'combatDamage', 'endCombat']) {
      expect(keys(combatBarModel(myDeclare({ currentPhase })))).not.toContain('aiBlocks');
      expect(keys(combatBarModel(myDeclare({ currentPhase, attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true })] })))).not.toContain('aiBlocks');
    }
    expect(act(combatBarModel(myDeclare({ currentPhase: 'endCombat' })), 'pass').label).toBe('To Main 2');
  });

  it('after the declaration: a pass "To blocks", never a second declaration', () => {
    const m = combatBarModel(myDeclare({ attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true }), bears('player', 'b')] }));
    expect(keys(m)).toEqual(['pass']);
    expect(act(m, 'pass').label).toBe('To blocks');
    expect(m.hint).toMatch(/1 attacker declared/);
  });

  it('declare blockers while the AI declares: no primary, the AI waited on, "AI Declare Blockers" only as a stall nudge; then "Pass to Damage"', () => {
    const s = myDeclare({ currentPhase: 'declareBlockers', attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true })] });
    const m = combatBarModel(s, named);
    expect(m.primaryKey).toBeNull();
    expect(m.waitSeat).toBe('ai');
    expect(act(m, 'aiBlocks')).toMatchObject({ label: 'AI Declare Blockers', seat: 'ai', stallOnly: true });
    expect(m.hint).toBe('Waiting for Jace to declare blockers…');
    expect(m.slim).toBe(false);
    const done = combatBarModel({ ...s, blocksDeclared: true, blocksDeclaredBy: { ai: true } });
    expect(done.primaryKey).toBe('passToDamage');
    expect(act(done, 'passToDamage').label).toBe('Pass to Damage');
    expect(done.waitSeat).toBeNull();
    expect(keys(done)).not.toContain('aiBlocks');
  });

  it('combat damage: "Pass to Damage" after first strike, otherwise a pass "End combat"', () => {
    const s = myDeclare({ currentPhase: 'combatDamage', attackersDeclared: true, blocksDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true })] });
    expect(act(combatBarModel({ ...s, pendingCombatDamage: { firstStrikeDone: true } }), 'passToDamage').label).toBe('Pass to Damage');
    expect(act(combatBarModel({ ...s, combatDamageComplete: true }), 'pass').label).toBe('End combat');
  });

  it('while the AI holds priority in the human\'s combat, nothing to press and the hint names the holder', () => {
    const s = myDeclare({ priorityPlayer: 'ai', attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true })] });
    const m = combatBarModel(s, { ...named, thinkingSeat: 'ai' });
    expect(m.actions).toEqual([]);
    expect(m.slim).toBe(true);
    expect(m.hint).toBe('Jace is considering a response…');
    expect(combatBarModel(s, named).hint).toBe('Jace has priority.');
  });
});

describe('the human defending', () => {
  const attacked = (over = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true,
    aiBattlefield: [bears('ai', 'x', { attacking: true, tapped: true })], playerBattlefield: [bears('player', 'm')], ...over });

  it('in its own block window: "Confirm Blocks" (exact) for the human\'s seat, with the count and the armed blocker in the hint', () => {
    const m = combatBarModel(attacked(), named);
    expect(m.tone).toBe('defend');
    expect(m.title).toBe('Jace\'s attack');
    expect(m.primaryKey).toBe('confirmBlocks');
    expect(act(m, 'confirmBlocks')).toMatchObject({ label: 'Confirm Blocks', seat: 'player', kind: 'primary' });
    expect(m.hint).toMatch(/0 blockers assigned/);
    expect(combatBarModel(attacked({ playerBattlefield: [bears('player', 'm', { blocking: 'ai_x' })] }), named).hint).toMatch(/1 blocker assigned/);
    expect(combatBarModel(attacked(), { ...named, armedBlockerId: 'player_m' }).hint).toBe('"Grizzly Bears" is ready — click the attacker it blocks (Esc cancels).');
    // The confirm is the human's decision: it shows whoever holds priority.
    expect(combatBarModel(attacked({ priorityPlayer: 'ai' }), named).primaryKey).toBe('confirmBlocks');
  });

  it('after the blocks, with the AI holding priority: nothing to press, the holder named', () => {
    const m = combatBarModel(attacked({ priorityPlayer: 'ai', blocksDeclared: true, blocksDeclaredBy: { player: true } }), named);
    expect(m.actions).toEqual([]);
    expect(m.slim).toBe(true);
    expect(m.hint).toBe('Jace has priority.');
    const mine = combatBarModel(attacked({ blocksDeclared: true, blocksDeclaredBy: { player: true } }), named);
    expect(act(mine, 'passToDamage').label).toBe('Pass to Damage');
  });

  it('never "AI Attack All" or "Clear AI Attackers" on an AI turn with the rules on', () => {
    for (const currentPhase of ['beginCombat', 'declareAttackers', 'declareBlockers', 'combatDamage', 'endCombat']) {
      for (const s of [attacked({ currentPhase }), twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase, aiBattlefield: [bears('ai', 'x')] })]) {
        const k = keys(combatBarModel(s));
        expect(k).not.toContain('aiAttackAll');
        expect(k).not.toContain('aiClearAttackers');
      }
    }
    const choosing = combatBarModel(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareAttackers', aiBattlefield: [bears('ai', 'x')] }), named);
    expect(choosing.hint).toBe('Jace is choosing attackers…');
    expect(choosing.actions).toEqual([]);
  });
});

describe('a four-seat pod', () => {
  it('an attack aimed at somebody else: "nothing is aimed at you", and only the stall nudge while that seat declares', () => {
    const s = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareBlockers', attackersDeclared: true,
      ai2Battlefield: [bears('ai2', 'x', { attacking: true, attackingPlayer: 'ai3', tapped: true })] }), 'player');
    const m = combatBarModel(s, named);
    expect(m.tone).toBe('watch');
    expect(m.title).toBe('Liliana\'s attack → Nissa');
    expect(m.waitSeat).toBe('ai3');
    expect(m.actions.every(a => a.stallOnly)).toBe(true);
    expect(keys(m)).toEqual(['aiBlocks']);
    const after = combatBarModel({ ...s, blocksDeclared: true, blocksDeclaredBy: { ai3: true } }, named);
    expect(after.hint).toBe('Liliana attacks Nissa — nothing is aimed at you.');
    expect(after.actions).toEqual([]);
  });

  it('the human attacked after an earlier seat in APNAP order: wait for it, then Confirm Blocks', () => {
    const s = human(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'declareBlockers', attackersDeclared: true,
      aiBattlefield: [bears('ai', 'x', { attacking: true, attackingPlayer: 'ai2', tapped: true }), bears('ai', 'y', { attacking: true, attackingPlayer: 'player', tapped: true })],
      playerBattlefield: [bears('player', 'm')] }), 'player');
    const first = combatBarModel(s, named);
    expect(first.waitSeat).toBe('ai2');
    expect(first.tone).toBe('defend');
    expect(first.title).toBe('Jace\'s attack → Liliana, you');
    expect(first.primaryKey).toBeNull();
    const mine = combatBarModel({ ...s, blocksDeclaredBy: { ai2: true } }, named);
    expect(mine.waitSeat).toBeNull();
    expect(mine.primaryKey).toBe('confirmBlocks');
  });

  it('nobody human at the table: status only', () => {
    const m = combatBarModel(fourSeatState({ currentPhase: 'declareAttackers' }));
    expect(m.actions).toEqual([]);
    expect(m.primaryKey).toBeNull();
  });
});

describe('sandbox mode keeps the toolbox', () => {
  it('the human\'s turn: confirm, attack-all, AI blocks and "Resolve Damage & Clash" as the primary once something attacks', () => {
    const s = myDeclare({ attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true }), bears('player', 'b')] });
    const m = combatBarModel(s, { sandbox: true });
    expect(m.tone).toBe('sandbox');
    expect(act(m, 'confirmAttackers').id).toBe('btn-confirm-attackers');
    expect(act(m, 'attackAll')).toMatchObject({ id: 'btn-attack-all', label: 'Attack with all' });
    expect(act(m, 'aiBlocks').label).toBe('AI Declare Blockers');
    expect(act(m, 'aiBlocks').stallOnly).toBeUndefined();
    expect(act(m, 'clearMarks').label).toBe('Clear attackers');
    expect(m.primaryKey).toBe('resolveDamage');
    expect(act(m, 'resolveDamage')).toMatchObject({ label: 'Resolve Damage & Clash', kind: 'primary' });
    // Marks in the declare step: the confirm is the primary instead.
    const marked = combatBarModel(myDeclare({ playerBattlefield: [bears('player', 'a', { proposedAttack: true })] }), { sandbox: true });
    expect(marked.primaryKey).toBe('confirmAttackers');
    expect(act(marked, 'resolveDamage').kind).toBe('secondary');
    // An empty combat: the button is there, Space is the ribbon's.
    expect(combatBarModel(myDeclare({ currentPhase: 'beginCombat' }), { sandbox: true }).primaryKey).toBeNull();
  });

  it('an AI seat\'s turn at a pod: "AI Attack All" and "Clear AI Attackers" act for the ACTIVE seat', () => {
    const s = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', currentPhase: 'declareAttackers', ai2Battlefield: [bears('ai2', 'x')] }), 'player');
    const m = combatBarModel(s, { sandbox: true });
    expect(act(m, 'aiAttackAll')).toMatchObject({ label: 'AI Attack All', seat: 'ai2' });
    expect(act(m, 'aiClearAttackers')).toMatchObject({ label: 'Clear AI Attackers', seat: 'ai2' });
  });
});

describe('outside combat', () => {
  it('describes nothing', () => {
    const m = combatBarModel(myDeclare({ currentPhase: 'main1' }));
    expect(m.actions).toEqual([]);
    expect(m.stepKey).toBeNull();
  });
  it('names the step of this combat in its stepKey', () => {
    expect(combatBarModel(myDeclare({ turnNumber: 7, combatOrdinal: 2 })).stepKey).toBe('7:2:declareAttackers');
  });
});
