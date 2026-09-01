// 0.7.20 ZC / CR 508.1 — attackers are declared as ONE turn-based action.
//
// Reported live: "A player should declare ALL of their attackers first before
// confirming, THEN attack triggers, chances to respond to attacks, etc." The
// Swords button used to tap, tax and trigger each creature the moment it was
// clicked, so the log for one combat read (debug-2026-09-01T14-17-56):
//   1423  Combat: PLAYER declares attacking "Kefka"
//   1424  [Trigger] "Kefka" attacks — trigger(s) go on the Stack.
//   1431  Combat: PLAYER declares attacking "Thopter Token"
//   1439  PLAYER must discard 1 card(s).            ← Kefka resolving
// A trigger resolved, and a discard was demanded, between two attackers of
// the same declaration.
//
// engine/attackers.js is the one declaration now, for the player's handlers
// AND the AI executor: legality, the attack tax, tapping, one log line, the
// attack events in order — and `attackersDeclared` stamped on the state, so
// the step knows its turn-based action has happened and can hand out
// priority. Until it has, the active player can neither cast nor activate
// (the beginning of combat step is the window for crew and manlands, and
// stops.js pauses there for exactly those).

import { describe, it, expect } from 'vitest';
import {
  declareAttackers, toggleProposedAttacker, clearProposedAttackers, viableAttackers, proposedAttackers,
  DECLARE_FIRST_RULE
} from '../attackers';
import { declarationPending, canDeclareAttackersIn } from '../phases';
import { hasTurnBasedAction, shouldStop, combatPrepOptions, DEFAULT_STOPS } from '../stops';
import { progressPhase } from '../../services/gameEngine';
import { applyAiAction } from '../aiExecutor';
import { realCard } from './real-cards';

const creature = (id, side, over = {}) => ({
  instanceId: `${side}_${id}`, owner: side, name: `Bear ${id}`, typeLine: 'Creature — Bear',
  rulesText: '', power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false, ...over
});
const land = (id, side) => ({
  instanceId: `${side}_${id}`, owner: side, name: 'Forest', typeLine: 'Basic Land — Forest',
  rulesText: '({T}: Add {G}.)', counters: 0, tapped: false
});
const lib = (side, n) => Array.from({ length: n }, (_, i) => ({
  instanceId: `${side}_lib${i}`, owner: side, name: `Card ${i}`, typeLine: 'Instant', rulesText: '', counters: 0
}));
const TAX_TEXT = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: lib('player', 6), aiLibrary: lib('ai', 6),
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], turnNumber: 5, activePlayer: 'player', priorityPlayer: 'player',
  currentPhase: 'declareAttackers', passedInSuccession: 0, ...over
});
const entries = (...ids) => ids.map(cardId => ({ cardId }));
const field = (s, side = 'player') => s[`${side}Battlefield`];

describe('ZC — the declaration', () => {
  it('declares every legal entry at once: tapped, attacking, one log line, and the flag', () => {
    const s = state({ playerBattlefield: [creature('a', 'player'), creature('b', 'player')] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b'));
    expect(res.declared.map(c => c.name)).toEqual(['Bear a', 'Bear b']);
    expect(res.refused).toEqual([]);
    expect(field(res.state).every(c => c.attacking && c.tapped)).toBe(true);
    expect(res.state.attackersDeclared).toBe(true);
    const lines = res.state.logHistory.filter(l => /^Combat:/.test(l));
    expect(lines).toEqual(['Combat: PLAYER declares attackers: "Bear a", "Bear b".']);
  });

  it('refuses an illegal entry with its reason and charges it nothing; the rest still attack', () => {
    const s = state({ playerBattlefield: [creature('a', 'player'), creature('sick', 'player', { summoningSickness: true })] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_sick'));
    expect(res.declared.map(c => c.name)).toEqual(['Bear a']);
    expect(res.refused).toHaveLength(1);
    expect(res.refused[0].reason).toMatch(/summoning sickness/);
    const sick = field(res.state).find(c => c.instanceId === 'player_sick');
    expect(sick.attacking).toBeFalsy();
    expect(sick.tapped).toBe(false);
    expect(res.state.logHistory.join('\n')).toMatch(/Combat: "Bear sick" has summoning sickness/);
  });

  it('vigilance (through statics) stays untapped', () => {
    const s = state({ playerBattlefield: [creature('v', 'player', { rulesText: 'Vigilance' })] });
    const res = declareAttackers(s, 'player', entries('player_v'));
    expect(field(res.state)[0]).toMatchObject({ attacking: true, tapped: false });
  });

  it('with nothing to declare it is still a declaration: "no attackers", flag set', () => {
    const res = declareAttackers(state({ playerBattlefield: [creature('a', 'player')] }), 'player', []);
    expect(res.declared).toEqual([]);
    expect(res.state.attackersDeclared).toBe(true);
    expect(res.state.logHistory).toContain('Combat: PLAYER declares no attackers.');
    expect(field(res.state)[0].attacking).toBeFalsy();
  });

  it('records the planeswalker an entry aims at, and ignores a target that is not one', () => {
    const walker = { instanceId: 'ai_pw', owner: 'ai', name: 'Teferi', typeLine: 'Legendary Planeswalker — Teferi', counters: { loyalty: 4 }, rulesText: '' };
    const s = state({ playerBattlefield: [creature('a', 'player'), creature('b', 'player')], aiBattlefield: [walker, creature('x', 'ai')] });
    const res = declareAttackers(s, 'player', [{ cardId: 'player_a', walkerId: 'ai_pw' }, { cardId: 'player_b', walkerId: 'ai_x' }]);
    expect(field(res.state).find(c => c.instanceId === 'player_a').attackingWalkerId).toBe('ai_pw');
    expect(field(res.state).find(c => c.instanceId === 'player_b').attackingWalkerId).toBeUndefined();
    expect(res.state.logHistory.join('\n')).toMatch(/"Bear a" → attacking "Teferi", "Bear b"\./);
  });

  it('consumes every proposal, including one not in the entries, and dedupes the entries', () => {
    const s = state({ playerBattlefield: [
      creature('a', 'player', { proposedAttack: true }), creature('b', 'player', { proposedAttack: true })
    ] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_a'));
    expect(res.declared.map(c => c.name)).toEqual(['Bear a']);
    expect(field(res.state).some(c => c.proposedAttack)).toBe(false);
  });

  it('sandbox skips legality: a summoning-sick creature attacks', () => {
    const s = state({ playerBattlefield: [creature('sick', 'player', { summoningSickness: true })] });
    const res = declareAttackers(s, 'player', entries('player_sick'), { sandbox: true });
    expect(res.declared).toHaveLength(1);
  });
});

describe('ZC — the attack tax, per attacker, from sources that are not attacking', () => {
  const propaganda = { instanceId: 'ai_prop', owner: 'ai', name: 'Propaganda', typeLine: 'Enchantment', manaCost: '{2}{U}', rulesText: TAX_TEXT, counters: 0 };

  it('pays {2} per attacker from the lands and taps them; the pool is conserved', () => {
    const s = state({
      aiBattlefield: [propaganda],
      playerBattlefield: [creature('a', 'player'), creature('b', 'player'), land('f1', 'player'), land('f2', 'player'), land('f3', 'player'), land('f4', 'player')]
    });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b'));
    expect(res.declared).toHaveLength(2);
    expect(field(res.state).filter(c => /Forest/.test(c.name) && c.tapped)).toHaveLength(4);
    expect(Object.values(res.state.playerManaPool).every(v => !v)).toBe(true);
    expect(res.state.logHistory.filter(l => /^\[Attack tax\]/.test(l))).toHaveLength(2);
  });

  it('refuses the attacker the tax cannot be paid for, after the one it can', () => {
    const s = state({
      aiBattlefield: [propaganda],
      playerBattlefield: [creature('a', 'player'), creature('b', 'player'), land('f1', 'player'), land('f2', 'player')]
    });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b'));
    expect(res.declared.map(c => c.name)).toEqual(['Bear a']);
    expect(res.refused[0].reason).toMatch(/"Bear b" can't attack — "Propaganda" taxes each attacker \{2\}/);
    expect(field(res.state).find(c => c.instanceId === 'player_b')).toMatchObject({ tapped: false });
  });

  it('never taps a sibling attacker to pay the tax', () => {
    // Two 2/2 mana creatures and no lands: neither may pay for the other.
    const dork = (id) => creature(id, 'player', { name: `Dork ${id}`, rulesText: '{T}: Add {G}.' });
    const s = state({ aiBattlefield: [propaganda], playerBattlefield: [dork('a'), dork('b')] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b'));
    expect(res.declared).toEqual([]);
    expect(res.refused).toHaveLength(2);
  });
});

describe('ZC — the triggers fire after the whole declaration, in order', () => {
  // Synthetic listeners: the two wordings CR 603.2 distinguishes, not a
  // specific printing. "One or more" is one trigger per declaration.
  const batchListener = { instanceId: 'player_batch', owner: 'player', name: 'Batch Listener', typeLine: 'Enchantment', counters: 0,
    rulesText: 'Whenever one or more creatures you control attack, draw a card.' };
  const eachListener = { instanceId: 'player_each', owner: 'player', name: 'Each Listener', typeLine: 'Enchantment', counters: 0,
    rulesText: 'Whenever a creature you control attacks, draw a card.' };

  it('"one or more creatures attack" draws ONCE for three attackers', () => {
    const s = state({ playerBattlefield: [batchListener, creature('a', 'player'), creature('b', 'player'), creature('c', 'player')] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b', 'player_c'));
    expect(res.declared).toHaveLength(3);
    expect(res.state.playerHand).toHaveLength(1);
  });

  it('"a creature you control attacks" draws once PER attacker', () => {
    const s = state({ playerBattlefield: [eachListener, creature('a', 'player'), creature('b', 'player'), creature('c', 'player')] });
    const res = declareAttackers(s, 'player', entries('player_a', 'player_b', 'player_c'));
    expect(res.state.playerHand).toHaveLength(3);
  });

  it('a self-trigger the compiler cannot read stacks AFTER every attacker is marked attacking', () => {
    // Synthetic: a self attack trigger with an effect no template reads, so
    // it goes to the stack for the enactor rather than resolving inline.
    const stacker = creature('stk', 'player', { name: 'Stack Listener', rulesText: 'Whenever this creature attacks, chaos ensues.' });
    const s = state({ playerBattlefield: [stacker, creature('a', 'player')] });
    const res = declareAttackers(s, 'player', entries('player_stk', 'player_a'));
    expect(field(res.state).filter(c => c.attacking && c.tapped)).toHaveLength(2);
    expect(res.state.stack.map(i => i.card?.name)).toEqual(['Stack Listener Attack Trigger']);
  });

  it('Kefka (compiled, resolves inline) demands its discard only once BOTH attackers are declared', () => {
    // This is the reported log, fixed: entry 1439's "PLAYER must discard"
    // arrived between two declarations. Now the declaration is whole first.
    const kefka = { ...realCard('kefka, court mage // kefka, ruler of ruin', { instanceId: 'player_kefka', owner: 'player' }), tapped: false, summoningSickness: false, counters: 0 };
    const s = state({ playerBattlefield: [kefka, creature('a', 'player')], playerHand: [creature('h1', 'player'), creature('h2', 'player')], aiHand: [creature('x', 'ai')] });
    const res = declareAttackers(s, 'player', entries('player_kefka', 'player_a'));
    expect(field(res.state).filter(c => c.attacking && c.tapped)).toHaveLength(2);
    expect(res.state.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
    expect(res.state.pendingDiscardRequest.thenMutations[0]).toMatchObject({ type: 'DRAW_PER_DISCARDED_TYPES', controller: 'player' });
    const log = res.state.logHistory;
    expect(log.findIndex(l => /declares attackers: "Kefka/.test(l))).toBeLessThan(log.findIndex(l => /PLAYER must discard/.test(l)));
  });
});

describe('ZC — proposals', () => {
  it('toggleProposedAttacker marks and unmarks without tapping or triggering', () => {
    const s = state({ playerBattlefield: [creature('a', 'player')] });
    const marked = toggleProposedAttacker(s, 'player', 'player_a');
    expect(field(marked)[0]).toMatchObject({ proposedAttack: true, tapped: false });
    expect(field(marked)[0].attacking).toBeFalsy();
    expect(proposedAttackers(marked, 'player').map(c => c.name)).toEqual(['Bear a']);
    const unmarked = toggleProposedAttacker(marked, 'player', 'player_a');
    expect(field(unmarked)[0].proposedAttack).toBe(false);
    expect(unmarked.logHistory.slice(-2)).toEqual(['Combat: PLAYER marks "Bear a" to attack.', 'Combat: PLAYER unmarks "Bear a".']);
  });

  it('clearProposedAttackers drops every mark and touches nothing else', () => {
    const s = state({ playerBattlefield: [creature('a', 'player', { proposedAttack: true }), creature('b', 'player', { attacking: true, tapped: true })] });
    const cleared = clearProposedAttackers(s, 'player');
    expect(field(cleared)[0].proposedAttack).toBe(false);
    expect(field(cleared)[1]).toMatchObject({ attacking: true, tapped: true });
    expect(clearProposedAttackers(cleared, 'player')).toBe(cleared);
  });

  it('viableAttackers is the "attack with everything" set', () => {
    const s = state({ playerBattlefield: [creature('a', 'player'), creature('t', 'player', { tapped: true }), creature('s', 'player', { summoningSickness: true }), land('f', 'player')] });
    expect(viableAttackers(s, 'player').map(c => c.instanceId)).toEqual(['player_a']);
  });
});

describe('ZC — the step owes its turn-based action until the declaration', () => {
  it('declarationPending: active player, declare attackers, not yet declared', () => {
    expect(declarationPending(state(), 'player')).toBe(true);
    expect(declarationPending(state({ attackersDeclared: true }), 'player')).toBe(false);
    expect(declarationPending(state({ currentPhase: 'beginCombat' }), 'player')).toBe(false);
    expect(declarationPending(state(), 'ai')).toBe(false);
    expect(canDeclareAttackersIn(state({ attackersDeclared: true }), 'player')).toBe(true);
    expect(DECLARE_FIRST_RULE).toMatch(/508\.1/);
  });

  it('hasTurnBasedAction: the PLAYER\'s window closes once declared; the AI\'s queue keeps its whole step', () => {
    expect(hasTurnBasedAction(state(), 'player')).toBe(true);
    expect(hasTurnBasedAction(state({ attackersDeclared: true }), 'player')).toBe(false);
    const aiTurn = state({ activePlayer: 'ai', priorityPlayer: 'ai' });
    expect(hasTurnBasedAction(aiTurn, 'ai')).toBe(true);
    expect(hasTurnBasedAction({ ...aiTurn, attackersDeclared: true }, 'ai')).toBe(true);
  });

  it('after declaring, the step is an ordinary priority window: no instant, no stop', () => {
    const s = state({ attackersDeclared: true, playerBattlefield: [creature('a', 'player', { attacking: true, tapped: true })] });
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toMatchObject({ stop: false, reason: 'nothing to respond with' });
  });

  it('progressPhase into beginCombat clears the flag and every stale proposal', () => {
    const s = state({ currentPhase: 'main1', attackersDeclared: true, playerBattlefield: [creature('a', 'player', { proposedAttack: true })] });
    const next = progressPhase(s);
    expect(next.currentPhase).toBe('beginCombat');
    expect(next.attackersDeclared).toBe(false);
    expect(field(next)[0].proposedAttack).toBe(false);
  });
});

describe('ZC — the beginning of combat stop for crew and manlands', () => {
  const junker = () => ({
    instanceId: 'player_junker', owner: 'player', name: 'Demonic Junker', typeLine: 'Artifact — Vehicle', counters: 0,
    rulesText: 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen this Vehicle enters, for each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.\nCrew 2',
    power: '4', toughness: '3', tapped: false, summoningSickness: false
  });
  const atBeginCombat = (over = {}) => state({ currentPhase: 'beginCombat', ...over });

  it('stops at YOUR beginning of combat when a Vehicle can be crewed', () => {
    const s = atBeginCombat({ playerBattlefield: [junker(), creature('a', 'player')] });
    expect(combatPrepOptions(s, 'player').map(o => o.card.name)).toEqual(['Demonic Junker']);
    expect(shouldStop(s, 'player', DEFAULT_STOPS)).toMatchObject({ stop: true });
    expect(shouldStop(s, 'player', DEFAULT_STOPS).reason).toMatch(/"Demonic Junker" can be crewed/);
  });

  it('does not stop when the crew cannot be paid, when it is already crewed, or on the opponent\'s turn', () => {
    expect(shouldStop(atBeginCombat({ playerBattlefield: [junker()] }), 'player', DEFAULT_STOPS).stop).toBe(false);
    const crewed = { ...junker(), typeLine: 'Artifact Creature — Vehicle' };
    expect(shouldStop(atBeginCombat({ playerBattlefield: [crewed, creature('a', 'player')] }), 'player', DEFAULT_STOPS).stop).toBe(false);
    const theirs = atBeginCombat({ activePlayer: 'ai', playerBattlefield: [junker(), creature('a', 'player')] });
    expect(shouldStop(theirs, 'player', DEFAULT_STOPS).stop).toBe(false);
  });

  it('stops for a land that can animate itself (Creeping Tar Pit)', () => {
    const pit = { ...realCard('creeping tar pit', { instanceId: 'player_pit', owner: 'player' }), tapped: false, counters: 0 };
    const lands = ['u1', 'b1', 'g1'].map(id => ({ ...land(id, 'player'), name: 'Underground River', rulesText: '{T}: Add {C}.\n{T}: Add {U} or {B}. This land deals 1 damage to you.' }));
    const s = atBeginCombat({ playerBattlefield: [pit, ...lands] });
    const prep = combatPrepOptions(s, 'player');
    expect(prep.map(o => o.card.name)).toEqual(['Creeping Tar Pit']);
    expect(shouldStop(s, 'player', DEFAULT_STOPS).reason).toMatch(/can be animated/);
  });
});

describe('ZC — the AI executor declares through the same function', () => {
  it('DECLARE_ATTACKERS marks and taps the batch and fires once per batch listener', () => {
    const batchListener = { instanceId: 'ai_batch', owner: 'ai', name: 'Batch Listener', typeLine: 'Enchantment', counters: 0,
      rulesText: 'Whenever one or more creatures you control attack, draw a card.' };
    const s = state({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [batchListener, creature('a', 'ai'), creature('b', 'ai')] });
    const res = applyAiAction(s, { type: 'DECLARE_ATTACKERS', attackers: [{ cardId: 'ai_a' }, { cardId: 'ai_b' }] }, {});
    expect(res.state.aiBattlefield.filter(c => c.attacking && c.tapped)).toHaveLength(2);
    expect(res.state.aiHand).toHaveLength(1);
    expect(res.state.attackersDeclared).toBe(true);
    expect(res.state.logHistory.join('\n')).toMatch(/Combat: AI declares attackers: "Bear a", "Bear b"\./);
  });

  it('a single DECLARE_ATTACK still works, unbatched', () => {
    const s = state({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [creature('a', 'ai')] });
    const res = applyAiAction(s, { type: 'DECLARE_ATTACK', cardId: 'ai_a' }, {});
    expect(res.state.aiBattlefield[0]).toMatchObject({ attacking: true, tapped: true });
  });
});
