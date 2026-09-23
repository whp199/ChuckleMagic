// EDHREC cluster 132c — the attack and block limits: Silent Arbiter,
// Crawlspace, The Eternal Wanderer, Mirri, Weatherlight Duelist (its tapped
// cap and its attack trigger), Pathrazer of Ulamog and Troll of Khazad-dûm
// (three or more blockers), Moat, Stormtide Leviathan and Sandwurm
// Convergence (keyword attack restrictions), Brazen Borrower (blocks only
// fliers). Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-stax-132.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { declareAttackers, attackOptionsFor } from '../attackers';
import { blockPlanProblem, requiredBlockPlan } from '../blockRequirements';
import { blockRoomFor, liveAttackLimits } from '../combatLimits';
import { canDeclareAttacker } from '../../services/rules';
import { blockPairError, blockDeclarationError, menaceError, assignAiBlocks } from '../../services/combat';
import { generateDummyActions } from '../../services/dummyAi';
import { progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name || c.name.split(' // ')[0] === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const combat = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', ...over });
const attacking = (c, seat, extra = {}) => ({ ...c, attacking: true, attackingPlayer: seat, tapped: true, ...extra });

describe('attack caps', () => {
  it('Silent Arbiter: one attacker a combat, and a creature that must attack takes the slot', () => {
    const bears = card('Grizzly Bears'), giant = card('Hill Giant', 'player', { mustAttackThisTurn: 1 });
    const s = combat({ playerBattlefield: [bears, giant], aiBattlefield: [card('Silent Arbiter', 'ai')] });
    const out = declareAttackers(s, 'player', [{ cardId: bears.instanceId, defender: 'ai' }], { defaultDefender: 'ai' });
    expect(out.declared.map(c => c.name)).toEqual(['Hill Giant']);
    expect(out.refused[0].reason).toContain('"Silent Arbiter": no more than 1 creature can attack each combat.');
  });
  it('Crawlspace: two attackers at its controller; its planeswalker is not "you"', () => {
    const [a, b, c] = [card('Grizzly Bears'), card('Hill Giant'), card('Serra Angel')];
    const teferi = card('Teferi, Time Raveler', 'ai');
    const s = combat({ playerBattlefield: [a, b, c], aiBattlefield: [card('Crawlspace', 'ai'), teferi] });
    const three = declareAttackers(s, 'player', [a, b, c].map(x => ({ cardId: x.instanceId, defender: 'ai' })));
    expect(three.declared).toHaveLength(2);
    expect(three.refused[0].reason).toContain('can attack AI each combat');
    const walker = declareAttackers(s, 'player', [{ cardId: a.instanceId, defender: 'ai' }, { cardId: b.instanceId, defender: 'ai' },
      { cardId: c.instanceId, defender: 'ai', walkerId: teferi.instanceId }]);
    expect(walker.declared).toHaveLength(3);
  });
  it('The Eternal Wanderer: one attacker at it', () => {
    const [a, b] = [card('Grizzly Bears'), card('Hill Giant')];
    const wanderer = card('The Eternal Wanderer', 'ai');
    const s = combat({ playerBattlefield: [a, b], aiBattlefield: [wanderer] });
    const out = declareAttackers(s, 'player', [a, b].map(x => ({ cardId: x.instanceId, defender: 'ai', walkerId: wanderer.instanceId })));
    expect(out.declared).toHaveLength(1);
  });
  it("Mirri's cap holds only while Mirri is tapped", () => {
    expect(liveAttackLimits(combat({ aiBattlefield: [card('Mirri, Weatherlight Duelist', 'ai')] }))).toEqual([]);
    expect(liveAttackLimits(combat({ aiBattlefield: [card('Mirri, Weatherlight Duelist', 'ai', { tapped: true })] })))
      .toEqual([expect.objectContaining({ max: 1, scope: 'you', defender: 'ai' })]);
  });
  it('the practice seat declares one attacker under Silent Arbiter, its strongest', () => {
    const s = combat({ activePlayer: 'ai', priorityPlayer: 'ai', turnNumber: 8, playerBattlefield: [card('Silent Arbiter')],
      aiBattlefield: [card('Grizzly Bears', 'ai'), card('Serra Angel', 'ai')] });
    const attacks = (generateDummyActions(s).actions || []).filter(a => a.type === 'DECLARE_ATTACK');
    expect(attacks).toHaveLength(1);
    expect(s.aiBattlefield.find(c => c.instanceId === attacks[0].cardId).name).toBe('Serra Angel');
  });
});

describe('block caps', () => {
  it('Silent Arbiter: one blocker a combat', () => {
    const [x, y] = [attacking(card('Grizzly Bears', 'ai'), 'player'), attacking(card('Hill Giant', 'ai'), 'player')];
    const [b1, b2] = [card('Grizzly Bears'), card('Serra Angel')];
    const s = combat({ activePlayer: 'ai', currentPhase: 'declareBlockers', aiBattlefield: [card('Silent Arbiter', 'ai'), x, y], playerBattlefield: [b1, b2] });
    expect(blockPlanProblem(s, 'player', [{ blockerId: b1.instanceId, attackerId: x.instanceId }, { blockerId: b2.instanceId, attackerId: y.instanceId }]))
      .toContain('Silent Arbiter');
    expect(blockPlanProblem(s, 'player', [{ blockerId: b2.instanceId, attackerId: y.instanceId }])).toBeNull();
    const ai = assignAiBlocks({ attackers: [x, y], blockers: [b1, b2], defenderLife: 5, staticsMap: computeStatics(s), maxBlockers: 1 });
    expect(Object.values(ai.assignments).flat()).toHaveLength(1);
  });
  it("Mirri's attack: each opponent can't block with more than one creature this combat", () => {
    const mirri = card('Mirri, Weatherlight Duelist', 'ai');
    const trigger = compileAbilities(mirri).find(a => a.kind === 'triggered' && /attacks/i.test(a.trigger || ''));
    expect(trigger.effects).toEqual([{ kind: 'blockLimit', max: 1 }]);
    let s = combat({ activePlayer: 'ai', aiBattlefield: [mirri] });
    s = applyMutations(s, toMutations({ effects: trigger.effects }, { controller: 'ai', sourceCard: mirri, state: s }), 'ai', { tokensData: [] });
    expect(blockRoomFor(s, 'player').room).toBe(1);
    expect(blockRoomFor(s, 'ai').room).toBe(Infinity);
    // The next combat begins without it.
    const n = progressPhase({ ...s, currentPhase: 'main1', activePlayer: 'ai' });
    expect(n.currentPhase).toBe('beginCombat');
    expect(blockRoomFor(n, 'player').room).toBe(Infinity);
    let wrapped = { ...s, currentPhase: 'cleanup' };
    for (let i = 0; i < 3 && wrapped.activePlayer === 'ai'; i++) wrapped = progressPhase(wrapped);
    expect(wrapped.blockLimits || []).toEqual([]);
  });
});

describe('three or more blockers', () => {
  it('Pathrazer of Ulamog: one or two blockers are refused, three accepted', () => {
    const pathrazer = attacking(card('Pathrazer of Ulamog', 'ai'), 'player');
    const statics = computeStatics(combat({ aiBattlefield: [pathrazer] }));
    expect(menaceError(pathrazer, 1, statics)).toContain("can't be blocked except by 3 or more creatures");
    expect(menaceError(pathrazer, 2, statics)).toBeTruthy();
    expect(menaceError(pathrazer, 3, statics)).toBeNull();
    const [b1, b2, b3] = [card('Grizzly Bears'), card('Grizzly Bears'), card('Hill Giant')];
    expect(blockDeclarationError(pathrazer, b1, { sideCreatures: [b1, b2], staticsMap: statics })).toContain('3 or more');
    expect(blockDeclarationError(pathrazer, b1, { sideCreatures: [b1, b2, b3], staticsMap: statics })).toBeNull();
  });
  it('a required blocker is completed with two helpers; under Silent Arbiter it cannot block at all', () => {
    const pathrazer = attacking(card('Pathrazer of Ulamog', 'ai'), 'player');
    const [b1, b2, b3] = [card('Grizzly Bears', 'player', { mustBlockThisTurn: 1 }), card('Grizzly Bears'), card('Hill Giant')];
    const s = combat({ activePlayer: 'ai', currentPhase: 'declareBlockers', aiBattlefield: [pathrazer], playerBattlefield: [b1, b2, b3] });
    expect(requiredBlockPlan(s, 'player').assignments).toHaveLength(3);
    const capped = { ...s, aiBattlefield: [...s.aiBattlefield, card('Silent Arbiter', 'ai')] };
    expect(requiredBlockPlan(capped, 'player').assignments).toEqual([]);
    expect(blockPlanProblem(capped, 'player', [{ blockerId: b1.instanceId, attackerId: pathrazer.instanceId }])).toBeTruthy();
  });
});

describe('keyword attack restrictions', () => {
  it('Stormtide Leviathan: creatures without flying or islandwalk cannot attack; every land is an Island', () => {
    const bears = card('Grizzly Bears'), angel = card('Serra Angel'), forest = card('Forest');
    const s = combat({ playerBattlefield: [bears, angel, forest], aiBattlefield: [card('Stormtide Leviathan', 'ai')] });
    const statics = computeStatics(s);
    expect(canDeclareAttacker(bears, statics).reason).toBe('"Grizzly Bears" can\'t attack ("Stormtide Leviathan").');
    expect(canDeclareAttacker(angel, statics).ok).toBe(true);
    expect(effectiveTypeLine(forest, statics)).toMatch(/Island/);
  });
  it('Moat stops the ground creatures, its controller\'s too', () => {
    const s = combat({ playerBattlefield: [card('Grizzly Bears'), card('Serra Angel')], aiBattlefield: [card('Moat', 'ai')] });
    const statics = computeStatics(s);
    expect(canDeclareAttacker(s.playerBattlefield[0], statics).ok).toBe(false);
    expect(canDeclareAttacker(s.playerBattlefield[1], statics).ok).toBe(true);
  });
  it('Sandwurm Convergence: a flier cannot attack its controller or their planeswalkers', () => {
    const angel = card('Serra Angel');
    const s = combat({ playerBattlefield: [angel], aiBattlefield: [card('Sandwurm Convergence', 'ai'), card('Teferi, Time Raveler', 'ai')] });
    const seats = attackOptionsFor(s, 'player', angel).map(o => o.defender);
    expect(seats).not.toContain('ai');
    expect(seats).toContain('ai2');
  });
});

describe('Brazen Borrower', () => {
  it('can block only creatures with flying', () => {
    const borrower = card('Brazen Borrower');
    const statics = computeStatics(combat({ playerBattlefield: [borrower] }));
    expect(blockPairError(attacking(card('Serra Angel', 'ai'), 'player'), borrower, statics)).toBeFalsy();
    expect(blockPairError(attacking(card('Grizzly Bears', 'ai'), 'player'), borrower, statics)).toContain('can block only creatures with flying');
  });
});

describe('found in review', () => {
  it('a named creature that must attack keeps the slot (CR 508.1d)', () => {
    const bears = card('Grizzly Bears'), giant = card('Hill Giant', 'player', { mustAttackThisTurn: 1 });
    const s = combat({ playerBattlefield: [bears, giant], aiBattlefield: [card('Silent Arbiter', 'ai')] });
    const out = declareAttackers(s, 'player', [{ cardId: bears.instanceId, defender: 'ai' }, { cardId: giant.instanceId, defender: 'ai' }]);
    expect(out.declared.map(c => c.name)).toEqual(['Hill Giant']);
  });
  it('a compelled creature meeting a full target goes to an open one', () => {
    const cs = [card('Grizzly Bears', 'player', { mustAttackThisTurn: 1 }), card('Hill Giant', 'player', { mustAttackThisTurn: 1 }), card('Serra Angel', 'player', { mustAttackThisTurn: 1 })];
    const s = combat({ playerBattlefield: cs, aiBattlefield: [card('Crawlspace', 'ai')] });
    const out = declareAttackers(s, 'player', cs.map(c => ({ cardId: c.instanceId, defender: 'ai' })));
    expect(out.declared).toHaveLength(3);
    expect(out.state.playerBattlefield.filter(c => c.attackingPlayer === 'ai')).toHaveLength(2);
  });
  it('a second declaration in the same combat counts the creatures already attacking', () => {
    const [b1, b2] = [card('Grizzly Bears'), card('Grizzly Bears')];
    const s = combat({ playerBattlefield: [b1, b2], aiBattlefield: [card('Silent Arbiter', 'ai')] });
    const first = declareAttackers(s, 'player', [{ cardId: b1.instanceId, defender: 'ai' }]).state;
    const second = declareAttackers(first, 'player', [{ cardId: b2.instanceId, defender: 'ai' }]);
    expect(second.declared).toHaveLength(0);
    expect(second.state.playerBattlefield.filter(c => c.attacking)).toHaveLength(1);
  });
  it('under a block budget the practice seat answers the biggest threat', () => {
    const small = attacking(card('Grizzly Bears', 'ai'), 'player'), big = attacking({ ...card('Hill Giant', 'ai'), power: '6', toughness: '6' }, 'player');
    const wall = { ...card('Grizzly Bears'), toughness: '6', power: '0' };
    const statics = computeStatics(combat({ aiBattlefield: [small, big], playerBattlefield: [wall] }));
    const out = assignAiBlocks({ attackers: [small, big], blockers: [wall], defenderLife: 5, staticsMap: statics, maxBlockers: 1 });
    expect(out.assignments[big.instanceId]).toEqual([wall.instanceId]);
  });
});
