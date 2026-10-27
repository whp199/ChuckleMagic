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
import { combatBarModel, attackAllEntries, tableSpaceOf, owedDeclarationOf, owedBlocksSeatOf, blockWaitNoticeOf } from '../combatBarModel';
import { CONFIRM_BLOCKS_FIRST, DECLARE_BLOCKS_FIRST_RULE } from '../../engine/declarationWindow';
import { declareAttackers, proposedDeclarationEntries } from '../../engine/attackers';
import { recordBlocksDeclared } from '../../services/tableSeats';
import { turnOrdinal } from '../../engine/phases';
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

// 0.51.0 — the defects the review and the drives found in the bar's
// keyboard and its bulk declaration.
describe('a step that walks itself offers nothing to press', () => {
  it('beginning of combat with no stop: no "To attackers" flashing up before the walk; stopped there, the pass is back', () => {
    const begin = myDeclare({ currentPhase: 'beginCombat' });
    const walking = combatBarModel(begin, { walking: true });
    expect(walking.primaryKey).toBeNull();
    expect(walking.actions).toEqual([]);
    expect(walking.hint).toMatch(/Beginning of combat/);
    expect(combatBarModel(begin).primaryKey).toBe('pass');
    // The end of combat and an empty combat's later steps walk the same way.
    expect(combatBarModel(myDeclare({ currentPhase: 'endCombat' }), { walking: true }).primaryKey).toBeNull();
    expect(combatBarModel(myDeclare({ currentPhase: 'declareBlockers', attackersDeclared: true }), { walking: true }).primaryKey).toBeNull();
  });
  it('the declaration and the blocks are never walked over: their primaries stay', () => {
    expect(combatBarModel(myDeclare(), { walking: true }).primaryKey).toBe('confirmAttackers');
    const attacked = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true,
      aiBattlefield: [bears('ai', 'x', { attacking: true, tapped: true })], playerBattlefield: [bears('player', 'm')] });
    expect(combatBarModel(attacked, { walking: true }).primaryKey).toBe('confirmBlocks');
  });
});

describe('"Attack with all" keeps a band formed with the Band button', () => {
  const banded = () => myDeclare({ playerBattlefield: [
    bander('player', 'h', { proposedAttack: true, proposedBandId: '1' }),
    perm('player', 'p', 'Mesa Pegasus', 'Creature — Pegasus', { power: '1', toughness: '1', manaCost: '{1}{W}', rulesText: 'Banding\nFlying', keywords: ['Banding', 'Flying'], proposedAttack: true, proposedBandId: '1' }),
    bears('player', 'a')
  ] });
  it('the entries carry the marks\' band, and every viable creature, the unmarked one unbanded', () => {
    const entries = attackAllEntries(banded(), 'player');
    expect(entries.map(e => e.cardId)).toEqual(['player_h', 'player_p', 'player_a']);
    expect(entries.map(e => e.band)).toEqual(['1', '1', undefined]);
    expect(entries[2]).not.toHaveProperty('band');
    // The marked entries are exactly what the confirm paths build.
    expect(entries.slice(0, 2)).toEqual(proposedDeclarationEntries(banded(), 'player'));
  });
  it('declared, the two banders attack as one band and the Bears attack alone', () => {
    const { state, declared } = declareAttackers(banded(), 'player', attackAllEntries(banded(), 'player'));
    expect(declared).toHaveLength(3);
    const field = state.playerBattlefield;
    const band = field.find(c => c.instanceId === 'player_h').bandId;
    expect(band).toBeTruthy();
    expect(field.find(c => c.instanceId === 'player_p').bandId).toBe(band);
    expect(field.find(c => c.instanceId === 'player_a').bandId).toBeFalsy();
  });
});

describe('what Space does (tableSpaceOf)', () => {
  const bar = (s, opts) => combatBarModel(s, opts);
  it('the bar\'s primary, named by this combat\'s step and the action', () => {
    const s = myDeclare({ turnNumber: 5 });
    expect(tableSpaceOf(s, bar(s))).toMatchObject({ key: '5:0:declareAttackers:confirmAttackers', action: { key: 'confirmAttackers', label: 'No attacks' } });
  });
  it('the ribbon\'s pass on the human\'s turn or priority; nothing on an AI\'s turn without it', () => {
    const main = myDeclare({ currentPhase: 'main1' });
    expect(tableSpaceOf(main, null)).toEqual({ key: 'next', action: null });
    const theirs = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    expect(tableSpaceOf(theirs, null)).toBeNull();
    expect(tableSpaceOf({ ...theirs, priorityPlayer: 'player' }, null)).toEqual({ key: 'next', action: null });
  });
  it('a stack hides the bar: Space is the pass, under a different name than the primary it replaces', () => {
    const s = myDeclare({ stack: [{ instanceId: 'x', name: 'Giant Growth' }] });
    const space = tableSpaceOf(s, bar(s));
    expect(space.action).toBeNull();
    expect(space.key).not.toBe(tableSpaceOf(myDeclare(), bar(myDeclare())).key);
  });
  // 0.51.0 — the final review: the pass's key ignored the stack and who held
  // priority, so an opponent's response landing (or priority coming back to
  // you over it) never armed TableHotkeys' SETTLE_MS hold.
  it('an opponent\'s response landing, and priority coming back over it, each give the pass a new name', () => {
    const blocks = myDeclare({ currentPhase: 'declareBlockers', activePlayer: 'player' });
    const waiting = tableSpaceOf({ ...blocks, priorityPlayer: 'ai' }, null);
    const growth = { instanceId: 'gg1', name: 'Giant Growth', controller: 'ai' };
    const theirsHeld = tableSpaceOf({ ...blocks, priorityPlayer: 'ai', stack: [growth] }, null);
    const mine = tableSpaceOf({ ...blocks, priorityPlayer: 'player', stack: [growth] }, null);
    expect(new Set([waiting.key, theirsHeld.key, mine.key]).size).toBe(3);
    expect(mine).toEqual({ key: 'next:gg1:1', action: null });
    // a second response on top is a new name again
    const counter = { instanceId: 'cs1', name: 'Counterspell', controller: 'ai' };
    expect(tableSpaceOf({ ...blocks, priorityPlayer: 'player', stack: [growth, counter] }, null).key).toBe('next:cs1:1');
    // an opponent's turn: their spell comes to you under its own name
    const theirTurn = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'main1', stack: [growth] });
    expect(tableSpaceOf(theirTurn, null).key).toBe('next:gg1:1');
    // an empty stack keeps the plain pass, so walking your own steps is as quick as before
    expect(tableSpaceOf({ ...blocks, currentPhase: 'main2', priorityPlayer: 'ai' }, null).key).toBe('next');
  });
  it('the walked beginning of combat and the declaration that follows have different names (the press is held between them)', () => {
    const begin = myDeclare({ currentPhase: 'beginCombat' });
    const walk = tableSpaceOf(begin, bar(begin, { walking: true }));
    expect(walk.action).toBeNull();
    expect(walk.key).not.toBe(tableSpaceOf(myDeclare(), bar(myDeclare())).key);
  });
  it('never for an AI in the chair: no pass, no "no attackers", no damage in sandbox', () => {
    const mirror = (over) => ({ ...myDeclare(over), seats: { player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } } });
    for (const s of [mirror(), mirror({ currentPhase: 'main1' }), mirror({ currentPhase: 'beginCombat' })]) {
      expect(tableSpaceOf(s, combatBarModel(s, { viewer: null }))).toBeNull();
    }
    const sandbox = mirror({ attackersDeclared: true, playerBattlefield: [bears('player', 'a', { attacking: true, tapped: true })] });
    expect(combatBarModel(sandbox, { sandbox: true, viewer: null }).primaryKey).toBe('resolveDamage');
    expect(tableSpaceOf(sandbox, combatBarModel(sandbox, { sandbox: true, viewer: null }))).toBeNull();
    // The four-seat practice pod with nobody human: nothing either.
    expect(tableSpaceOf(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), null)).toBeNull();
  });
});

// Play report 2026-10-27 — the reported hang: ai3 attacked the human with
// Chatterfang, the human cast Swords to Plowshares in declare blockers
// BEFORE declaring blocks, and the stack panel (drawn in place of the bar)
// offered only passes the block window refuses. Confirm Blocks, the one
// control that closes the window, was nowhere on screen.
describe('a stack over the human\'s owed blocks (play report 2026-10-27: Swords before blocks)', () => {
  const swords = { instanceId: 'stp1', name: 'Swords to Plowshares', controller: 'player', target: 'ai3_cf' };
  const stuck = (over = {}) => human(fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true, turnNumber: 3,
    blocksDeclared: false, blocksDeclaredBy: {}, ai3Battlefield: [bears('ai3', 'cf', { attacking: true, attackingPlayer: 'player', tapped: true })],
    playerBattlefield: [bears('player', 'm')], stack: [swords], ...over }), 'player');

  it('the owed declaration is the bar\'s own Confirm Blocks, whoever holds priority', () => {
    const s = stuck();
    expect(owedDeclarationOf(combatBarModel(s, named))).toMatchObject({ key: 'confirmBlocks', label: 'Confirm Blocks', seat: 'player', kind: 'primary' });
    expect(owedDeclarationOf(combatBarModel({ ...s, priorityPlayer: 'ai3' }, named))).toMatchObject({ key: 'confirmBlocks', seat: 'player' });
    expect(owedBlocksSeatOf(s)).toBe('player');
  });

  it('Space confirms the blocks under the stack (it was the dead pass), under a name with the stack top in it', () => {
    const s = stuck();
    expect(tableSpaceOf(s, combatBarModel(s, named))).toMatchObject({ key: '3:0:declareBlockers:confirmBlocks:stp1', action: { key: 'confirmBlocks' } });
    const theirs = { ...s, priorityPlayer: 'ai3' };
    expect(tableSpaceOf(theirs, combatBarModel(theirs, named))).toMatchObject({ key: '3:0:declareBlockers:confirmBlocks:stp1', action: { key: 'confirmBlocks' } });
    // The press moving from the bar to the stack panel is a new name, so
    // TableHotkeys holds a Space that lands just after the spell does.
    const bare = stuck({ stack: [] });
    expect(tableSpaceOf(bare, combatBarModel(bare, named)).key).toBe('3:0:declareBlockers:confirmBlocks');
    // …and a second object on top is a new name again.
    const growth = { instanceId: 'gg1', name: 'Giant Growth', controller: 'ai3' };
    const two = stuck({ stack: [swords, growth] });
    expect(tableSpaceOf(two, combatBarModel(two, named)).key).toBe('3:0:declareBlockers:confirmBlocks:gg1');
  });

  it('once the blocks are declared, nothing is owed and Space is the pass on the stack again', () => {
    const s = stuck();
    const done = { ...s, ...recordBlocksDeclared(s, 'player') };
    expect(owedDeclarationOf(combatBarModel(done, named))).toBeNull();
    expect(owedBlocksSeatOf(done)).toBeNull();
    expect(tableSpaceOf(done, combatBarModel(done, named))).toEqual({ key: '3:0:declareBlockers:next:stp1:1', action: null });
  });

  it('an AI seat declaring first owes nothing of the human\'s: the stall nudge stands in, and the panel draws no confirm', () => {
    const s = human(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true, turnNumber: 3,
      aiBattlefield: [bears('ai', 'x', { attacking: true, attackingPlayer: 'ai2', tapped: true }), bears('ai', 'y', { attacking: true, attackingPlayer: 'player', tapped: true })],
      stack: [swords] }), 'player');
    const m = combatBarModel(s, named);
    expect(m.waitSeat).toBe('ai2');
    expect(owedDeclarationOf(m)).toBeNull();
    expect(owedBlocksSeatOf(s)).toBeNull();
    expect(m.actions.filter(a => a.stallOnly).map(a => a.key)).toEqual(['aiBlocks']);
  });

  it('sandbox owes nothing (its bar has no Confirm Blocks), and nothing is owed outside declare blockers', () => {
    const s = stuck();
    expect(owedDeclarationOf(combatBarModel(s, { sandbox: true }))).toBeNull();
    expect(owedDeclarationOf(null)).toBeNull();
    expect(owedBlocksSeatOf(stuck({ currentPhase: 'declareAttackers' }))).toBeNull();
    expect(owedBlocksSeatOf(null)).toBeNull();
  });

  it('two seats: the same press under the same stack', () => {
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true, turnNumber: 3,
      aiBattlefield: [bears('ai', 'x', { attacking: true, tapped: true })], playerBattlefield: [bears('player', 'm')],
      stack: [{ ...swords, target: 'ai_x' }] });
    expect(owedDeclarationOf(combatBarModel(s, named))).toMatchObject({ key: 'confirmBlocks', seat: 'player' });
    expect(tableSpaceOf(s, combatBarModel(s, named))).toMatchObject({ key: '3:0:declareBlockers:confirmBlocks:stp1', action: { key: 'confirmBlocks' } });
  });

  it('when another player chooses the human\'s blockers, the press still hands them the pick, but the human owes nothing of its own', () => {
    const base = stuck();
    const s = { ...base, blockChooser: { controller: 'ai2', untilTurn: turnOrdinal(base) } };
    expect(owedDeclarationOf(combatBarModel(s, named))).toMatchObject({ key: 'confirmBlocks' });
    expect(owedBlocksSeatOf(s)).toBeNull();
  });
});

describe('what a pass pressed in an open block window is told (blockWaitNoticeOf, play report 2026-10-27)', () => {
  const short = { shortOf: (s) => names[s] };
  const blockWindow = (over = {}) => human(fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'player', currentPhase: 'declareBlockers', attackersDeclared: true,
    ai3Battlefield: [bears('ai3', 'cf', { attacking: true, attackingPlayer: 'player', tapped: true })], ...over }), 'player');

  it('the human\'s own window: press Confirm Blocks — the cast refusal\'s own words, and the stack named only when there is one', () => {
    expect(blockWaitNoticeOf(blockWindow(), short)).toBe(CONFIRM_BLOCKS_FIRST);
    expect(DECLARE_BLOCKS_FIRST_RULE.startsWith(CONFIRM_BLOCKS_FIRST)).toBe(true);
    expect(blockWaitNoticeOf(blockWindow({ stack: [{ instanceId: 'stp1', name: 'Swords to Plowshares', controller: 'player', target: 'ai3_cf' }] }), short))
      .toBe(`${CONFIRM_BLOCKS_FIRST} The stack resolves once every defender has declared.`);
  });
  it('an AI seat still declaring: it is named', () => {
    const s = blockWindow({ ai3Battlefield: [bears('ai3', 'cf', { attacking: true, attackingPlayer: 'ai', tapped: true })] });
    expect(blockWaitNoticeOf(s, short)).toBe('Waiting for Jace to declare blockers.');
  });
  it('another player choosing the human\'s blockers: that player is named', () => {
    const base = blockWindow();
    expect(blockWaitNoticeOf({ ...base, blockChooser: { controller: 'ai2', untilTurn: turnOrdinal(base) } }, short)).toBe('Waiting for Liliana to choose your blockers.');
  });
  it('nothing to say once every defender has declared, outside declare blockers, or for the human\'s window in sandbox', () => {
    const s = blockWindow();
    expect(blockWaitNoticeOf({ ...s, ...recordBlocksDeclared(s, 'player') }, short)).toBeNull();
    expect(blockWaitNoticeOf(blockWindow({ currentPhase: 'declareAttackers' }), short)).toBeNull();
    expect(blockWaitNoticeOf(s, { ...short, sandbox: true })).toBeNull();
  });
  it('sandbox: an AI window names the button that declares it, since nothing declares it automatically there', () => {
    const s = blockWindow({ ai3Battlefield: [bears('ai3', 'cf', { attacking: true, attackingPlayer: 'ai', tapped: true })] });
    expect(blockWaitNoticeOf(s, { ...short, sandbox: true })).toBe('Jace has not declared blockers — press AI Declare Blockers to declare them.');
    expect(blockWaitNoticeOf(null)).toBeNull();
  });
});

describe('the defender\'s hint in the attacker\'s declare attackers step (play report 2026-10-27)', () => {
  it('names the last window to answer an attacker before blocks; later steps keep the plain line', () => {
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'declareAttackers', attackersDeclared: true,
      aiBattlefield: [bears('ai', 'x', { attacking: true, tapped: true }), bears('ai', 'y', { attacking: true, tapped: true })] });
    const m = combatBarModel(s, named);
    expect(m.hint).toBe('Jace attacks you with 2 creatures — answer an attacker now, or pass to blocks.');
    expect(m.primaryKey).toBe('pass');
    expect(combatBarModel({ ...s, currentPhase: 'endCombat' }, named).hint).toBe('Jace attacks you with 2 creatures.');
    // Not holding priority, the holder is named as before.
    expect(combatBarModel({ ...s, priorityPlayer: 'ai' }, named).hint).toBe('Jace has priority.');
  });
});
