import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-blocking-333.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics } from '../statics';
import { requiredBlockPlan, blockPlanProblem } from '../blockRequirements';
import { blockPairError, isUnblockableAttacker } from '../../services/combat';
import { hasKeywordWithStatics } from '../../services/rules';
import { mustAttackEachCombat } from '../../services/triggers';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const othersOf = who => SEATS.filter(s => s !== who);
const foeOf = who => othersOf(who)[0];
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const activated = c => compileAbilities(c).filter(a => a.kind === 'activated');
const triggered = c => compileAbilities(c).filter(a => a.kind === 'triggered');
const attack = (s, who, attackers) => drain(act({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }, who, { type: 'DECLARE_ATTACKERS', attackers }));
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const attacking = (c, defender) => ({ ...c, attacking: true, attackingPlayer: defender, blockedBy: [] });
const pairs = (s, defender) => requiredBlockPlan(s, defender).assignments.map(p => [p.blockerId, p.attackerId]);

describe('the reads (EDHREC cluster 333)', () => {
  it('reads each blocking restriction', () => {
    expect(activated(card('The Black Gate', 'ai'))[0].effects).toMatchObject([{ kind: 'targetGrant', target: 'creature', unblockableBy: 'mostLife' }]);
    expect(activated(card('Anzrag, the Quake-Mole', 'ai'))[0].effects).toMatchObject([{ kind: 'selfUnblockable', flag: 'mustBeBlockedThisTurn' }]);
    expect(triggered(card('Legion Loyalist', 'ai'))[0].effects).toMatchObject([{ kind: 'massGrant', keywords: ['first strike', 'trample', 'unblockableByTokens'] }]);
    expect(triggered(card('Frontier Warmonger', 'ai'))[0].effects).toMatchObject([{ kind: 'attackersGrant', keywords: ['menace'] }]);
    expect(triggered(card('Imotekh the Stormlord', 'ai'))[1].effects).toMatchObject([{ kind: 'pump', target: 'another artifact creature you control', power: 2, toughness: 2, keywords: ['menace'] }]);
    expect(mustAttackEachCombat(card('Khârn the Betrayer', 'ai'))).toBe(true);
    expect(activated(card('Secret Tunnel', 'ai')).flatMap(a => a.effects).some(e => e.kind === 'selfUnblockable')).toBe(false);
  });
});

describe('blocking restrictions II (EDHREC cluster 333)', () => {
  it.each(ENGINE)("%s: Khârn the Betrayer blocks each combat if able", who => {
    const foe = foeOf(who), kharn = card('Khârn the Betrayer', who), giant = attacking(card('Hill Giant', foe), who);
    const s = board(foe, { [who + 'Battlefield']: [kharn], [foe + 'Battlefield']: [giant], currentPhase: 'declareBlockers' });
    expect(pairs(s, who)).toEqual([[kharn.instanceId, giant.instanceId]]);
    expect(blockPlanProblem(s, who, [])).toMatch(/required to block/);
    expect(blockPlanProblem(s, who, [{ blockerId: kharn.instanceId, attackerId: giant.instanceId }])).toBeNull();
  });

  it.each(ENGINE)("%s: Shifting Sliver's Slivers, anyone's, can be blocked only by Slivers", who => {
    const foe = foeOf(who), shifting = card('Shifting Sliver', who), mine = card('Muscle Sliver', who), theirs = card('Muscle Sliver', foe);
    const s = board(who, { [who + 'Battlefield']: [shifting, mine], [foe + 'Battlefield']: [theirs] }), map = computeStatics(s);
    expect(blockPairError(mine, card('Grizzly Bears', foe), map)).toMatch(/except by Sliver/);
    expect(blockPairError(mine, theirs, map)).toBeNull();
    expect(blockPairError(theirs, card('Grizzly Bears', who), map)).toMatch(/except by Sliver/);
  });

  it.each(ENGINE)("%s: Serpent of Yawning Depths' sea creatures, its controller's only, are blocked only by their kind", who => {
    const foe = foeOf(who), serpent = card('Serpent of Yawning Depths', who), kraken = card('Kraken Hatchling', who), theirs = card('Kraken Hatchling', foe);
    const s = board(who, { [who + 'Battlefield']: [serpent, kraken], [foe + 'Battlefield']: [theirs] }), map = computeStatics(s);
    expect(blockPairError(kraken, card('Grizzly Bears', foe), map)).toMatch(/except by Kraken, Leviathan, Octopus, Serpent/);
    expect(blockPairError(kraken, theirs, map)).toBeNull();
    expect(blockPairError(serpent, card('Hill Giant', foe), map)).toMatch(/except by/);
    expect(blockPairError(theirs, card('Grizzly Bears', who), map)).toBeNull();
  });

  it.each(ENGINE)('%s: Anzrag must be blocked once its controller pays', who => {
    const foe = foeOf(who), anzrag = card('Anzrag, the Quake-Mole', who), bears = card('Grizzly Bears', foe);
    const s0 = board(who, { [who + 'Battlefield']: [anzrag], [who + 'ManaPool']: pool({ R: 2, G: 2, C: 3 }) });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: anzrag.instanceId, abilityId: activated(anzrag)[0].id }));
    expect(on(s, who, anzrag).mustBeBlockedThisTurn).toBe(true);
    const combat = { ...s, [who + 'Battlefield']: [attacking(on(s, who, anzrag), foe)], [foe + 'Battlefield']: [bears], currentPhase: 'declareBlockers' };
    expect(pairs(combat, foe)).toEqual([[bears.instanceId, anzrag.instanceId]]);
    expect(blockPlanProblem(combat, foe, [])).toMatch(/must be blocked if able/);
    const plain = { ...combat, [who + 'Battlefield']: [attacking(anzrag, foe)] };
    expect(blockPlanProblem(plain, foe, [])).toBeNull();
  });

  it.each(ENGINE)("%s: The Masamune's attacking host has first strike and must be blocked", who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), sword = card('The Masamune', who, { attachedTo: giant.instanceId }), bears = card('Grizzly Bears', foe);
    const idle = board(who, { [who + 'Battlefield']: [giant, sword], [foe + 'Battlefield']: [bears] });
    expect(hasKeywordWithStatics(giant, 'first strike', computeStatics(idle))).toBe(false);
    const combat = { ...idle, [who + 'Battlefield']: [attacking(giant, foe), sword], currentPhase: 'declareBlockers' };
    expect(hasKeywordWithStatics(combat[who + 'Battlefield'][0], 'first strike', computeStatics(combat))).toBe(true);
    expect(pairs(combat, foe)).toEqual([[bears.instanceId, giant.instanceId]]);
    expect(blockPlanProblem(combat, foe, [])).toMatch(/must be blocked if able/);
  });

  it.each(ENGINE)('%s: The Black Gate frees a creature from the blocks of the player with the most life', who => {
    const [a, b] = othersOf(who), gate = card('The Black Gate', who), giant = card('Hill Giant', who);
    const s0 = board(who, { [who + 'Battlefield']: [gate, giant], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [a + 'Life']: 45 });
    const s = drain(act(s0, who, { type: 'ACTIVATE_ABILITY', cardId: gate.instanceId, abilityId: activated(gate)[0].id, targetCardId: giant.instanceId }));
    expect(on(s, who, giant).unblockableBySeats).toEqual([a]);
    expect(blockPairError(attacking(on(s, who, giant), a), card('Grizzly Bears', a), computeStatics(s))).toMatch(/can't be blocked/);
    expect(blockPairError(attacking(on(s, who, giant), b), card('Grizzly Bears', b), computeStatics(s))).toBeNull();
    // Tied with an opponent, the engine seat names the opponent.
    const t0 = board(who, { [who + 'Battlefield']: [card('The Black Gate', who), card('Hill Giant', who)], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Life']: 50, [b + 'Life']: 50 });
    const [tGate, tGiant] = t0[who + 'Battlefield'];
    const t = drain(act(t0, who, { type: 'ACTIVATE_ABILITY', cardId: tGate.instanceId, abilityId: activated(tGate)[0].id, targetCardId: tGiant.instanceId }));
    expect(on(t, who, tGiant).unblockableBySeats).toEqual([b]);
  });

  it.each(ENGINE)("%s: Legion Loyalist's battalion keeps creature tokens from blocking", who => {
    const foe = foeOf(who), loyalist = card('Legion Loyalist', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = attack(board(who, { [who + 'Battlefield']: [loyalist, bears, giant] }), who, [loyalist, bears, giant].map(c => ({ cardId: c.instanceId, defender: foe })));
    const map = computeStatics(s), g = on(s, who, giant);
    expect(hasKeywordWithStatics(g, 'first strike', map)).toBe(true);
    expect(hasKeywordWithStatics(g, 'trample', map)).toBe(true);
    expect(blockPairError(g, card('Grizzly Bears', foe, { isToken: true }), map)).toMatch(/creature tokens/);
    expect(blockPairError(g, card('Grizzly Bears', foe), map)).toBeNull();
  });

  it.each(ENGINE)("%s: Frontline Medic's battalion makes its controller's creatures indestructible, and not with one partner", who => {
    const foe = foeOf(who), medic = card('Frontline Medic', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who);
    const s = attack(board(who, { [who + 'Battlefield']: [medic, bears, giant] }), who, [medic, bears, giant].map(c => ({ cardId: c.instanceId, defender: foe })));
    expect([medic, bears, giant].every(c => hasKeywordWithStatics(on(s, who, c), 'indestructible', computeStatics(s)))).toBe(true);
    const lone = card('Frontline Medic', who), partner = card('Grizzly Bears', who);
    const t = attack(board(who, { [who + 'Battlefield']: [lone, partner] }), who, [lone, partner].map(c => ({ cardId: c.instanceId, defender: foe })));
    expect(hasKeywordWithStatics(on(t, who, partner), 'indestructible', computeStatics(t))).toBe(false);
  });

  it.each(ENGINE)("%s: Frontier Warmonger gives menace to the creatures attacking its controller's opponents", who => {
    const [a, b] = othersOf(who), warmonger = card('Frontier Warmonger', who), giant = card('Hill Giant', a);
    const s = attack(board(who, { [who + 'Battlefield']: [warmonger], [a + 'Battlefield']: [giant] }), a, [{ cardId: giant.instanceId, defender: b }]);
    expect(hasKeywordWithStatics(on(s, a, giant), 'menace', computeStatics(s))).toBe(true);
    const elves = card('Llanowar Elves', a);
    const t = attack(board(who, { [who + 'Battlefield']: [card('Frontier Warmonger', who)], [a + 'Battlefield']: [elves] }), a, [{ cardId: elves.instanceId, defender: who }]);
    expect(hasKeywordWithStatics(on(t, a, elves), 'menace', computeStatics(t))).toBe(false);
  });

  it.each(ENGINE)('%s: Imotekh pumps another artifact creature its controller controls and gives it menace', who => {
    const imotekh = card('Imotekh the Stormlord', who), thopter = card('Ornithopter', who);
    const s = step(board(who, { [who + 'Battlefield']: [imotekh, thopter] }), 'beginCombat', who);
    const t = on(s, who, thopter);
    expect(Number(t.tempPower)).toBe(2);
    expect(hasKeywordWithStatics(t, 'menace', computeStatics(s))).toBe(true);
  });

  it.each(ENGINE)("%s: Secret Tunnel can't be blocked", who => {
    const tunnel = card('Secret Tunnel', who);
    expect(isUnblockableAttacker(tunnel, null)).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 333)', () => {
  it('chooses among the players tied for the most life at The Black Gate', () => {
    const gate = card('The Black Gate', 'player'), giant = card('Hill Giant', 'player');
    const s0 = human(board('player', { playerBattlefield: [gate, giant], aiLife: 50, ai2Life: 50 }), 'player');
    const item = { instanceId: 'gate_item', card: { ...gate, isAbility: true, ability: activated(gate)[0], originalCard: gate }, controller: 'player', targetCardId: giant.instanceId };
    const s = drain({ ...s0, stack: [item] });
    expect(s.pendingPlayerChoice).toMatchObject({ type: 'choosePlayer', who: 'player', among: ['ai', 'ai2'] });
  });

  it("is refused an empty block against Anzrag once it must be blocked", () => {
    const anzrag = card('Anzrag, the Quake-Mole', 'ai', { mustBeBlockedThisTurn: true }), bears = card('Grizzly Bears', 'player');
    const s = human(board('ai', { aiBattlefield: [attacking(anzrag, 'player')], playerBattlefield: [bears], currentPhase: 'declareBlockers' }), 'player');
    expect(blockPlanProblem(s, 'player', [])).toMatch(/"Anzrag, the Quake-Mole" must be blocked if able/);
    expect(blockPlanProblem(s, 'player', [{ blockerId: bears.instanceId, attackerId: anzrag.instanceId }])).toBeNull();
  });
});
