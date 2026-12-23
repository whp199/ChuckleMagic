// Requirements against restrictions (CR 509.1c): a set of blocks obeys as many
// requirements as it can without breaking a restriction. Two ways that went
// wrong: a "must block" pair was let off a menace attacker, and an attacker
// that only one creature may block asked for all of them, so that no
// declaration was accepted and combat could not go on.
import { describe, it, expect } from 'vitest';
import { requiredBlockPlan, blockPlanProblem, blockingContext, lureCount, mustBeBlockedCount } from '../blockRequirements';
import { menaceError } from '../../services/combat';
import { beginChosenBlocks } from '../blockChoices';
import { randomFrom } from '../../services/__tests__/fixtures/combatBoards';

const ONE_ONLY = "This creature can't be blocked by more than one creature.";
const THREE_UP = "This creature can't be blocked except by three or more creatures.";
const LURE = 'All creatures able to block this creature do so.';
const EACH_COMBAT = 'This creature blocks each combat if able.';

const creature = (seat, id, rulesText = '', more = {}) => ({
  instanceId: `${seat}_${id}`, name: `${seat} ${id}`, typeLine: 'Creature — Bear', rulesText, power: '2', toughness: '2', colors: ['G'],
  owner: seat, controller: seat, tapped: false, counters: {}, ...more
});
const attacker = (seat, foe, id, rulesText) => creature(seat, id, rulesText, { attacking: true, attackTarget: foe, tapped: true });
const board = (attackingSeat, attackers, defenders, extras = []) => ({
  turnNumber: 5, activePlayer: attackingSeat, priorityPlayer: attackingSeat, currentPhase: 'declareBlockers', stack: [], logHistory: [],
  playerLife: 40, aiLife: 40, playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [], playerLibrary: [], aiLibrary: [],
  [`${attackingSeat}Battlefield`]: [...attackers, ...extras], [`${attackingSeat === 'ai' ? 'player' : 'ai'}Battlefield`]: defenders
});
// Whom each creature of the built-in opponent blocks, once it has declared.
const aiBlocks = (state) => beginChosenBlocks(state, 'ai').aiBattlefield.filter(c => c.blocking).map(c => ({ blockerId: c.instanceId, attackerId: c.blocking }));
const problem = (state, defender, pairs) => blockPlanProblem(state, defender, pairs.map(([blockerId, attackerId]) => ({ blockerId, attackerId })));

describe('two creatures that must block, and an attacker that needs more than one blocker', () => {
  it.each([['player', 'ai'], ['ai', 'player']])('%s defending: both block together, and declaring none is refused', (seat, foe) => {
    const brute = attacker(foe, seat, 'brute', 'Menace');
    const state = board(foe, [brute], [creature(seat, 'first', EACH_COMBAT), creature(seat, 'second', EACH_COMBAT)]);
    const both = [[`${seat}_first`, brute.instanceId], [`${seat}_second`, brute.instanceId]];
    expect(requiredBlockPlan(state, seat).score).toBe(2);
    expect(problem(state, seat, [])).toMatch(/More creatures are required to block/);
    expect(problem(state, seat, both)).toBeNull();
  });

  it('counts creatures told to block this turn, and a block that takes three', () => {
    const wall = attacker('ai', 'player', 'pathrazer', THREE_UP);
    const told = ['a', 'b', 'c'].map(id => creature('player', id, '', { mustBlockThisTurn: 1 }));
    expect(requiredBlockPlan(board('ai', [wall], told), 'player').score).toBe(3);
    expect(requiredBlockPlan(board('ai', [wall], told.slice(0, 2)), 'player').score).toBe(0);
  });

  it('the built-in opponent blocks with both', () => {
    const brute = attacker('player', 'ai', 'brute', 'Menace');
    const state = board('player', [brute], [creature('ai', 'first', EACH_COMBAT), creature('ai', 'second', EACH_COMBAT)]);
    expect(aiBlocks(state).map(p => p.blockerId).sort()).toEqual(['ai_first', 'ai_second']);
  });
});

describe('an attacker that only one creature may block', () => {
  const two = (seat, text) => [creature(seat, 'first', text), creature(seat, 'second', text)];

  it('asks for one creature, whichever it is, when a lure is on it', () => {
    const tiger = attacker('ai', 'player', 'tiger', `${LURE}\n${ONE_ONLY}`);
    const state = board('ai', [tiger], two('player'));
    expect(requiredBlockPlan(state, 'player').score).toBe(1);
    expect(problem(state, 'player', [])).toMatch(/More creatures are required to block/);
    expect(problem(state, 'player', [['player_first', tiger.instanceId]])).toBeNull();
    expect(problem(state, 'player', [['player_second', tiger.instanceId]])).toBeNull();
    expect(problem(state, 'player', [['player_first', tiger.instanceId], ['player_second', tiger.instanceId]])).toMatch(/can't be blocked by more than one creature/);
  });

  it('asks for one of two creatures that each must block', () => {
    const rhino = attacker('ai', 'player', 'rhino', ONE_ONLY);
    const state = board('ai', [rhino], two('player', EACH_COMBAT));
    expect(requiredBlockPlan(state, 'player')).toMatchObject({ score: 1 });
    expect(problem(state, 'player', [['player_second', rhino.instanceId]])).toBeNull();
  });

  it('the built-in opponent makes a legal block', () => {
    const rhino = attacker('player', 'ai', 'rhino', ONE_ONLY);
    const state = board('player', [rhino], two('ai', EACH_COMBAT));
    const plan = aiBlocks(state);
    expect(plan).toHaveLength(1);
    expect(blockPlanProblem(state, 'ai', plan)).toBeNull();
  });
});

describe('an attacker that needs two blockers and may have only one', () => {
  it.each([['player', 'ai'], ['ai', 'player']])('can not be blocked, so nothing makes %s block it', (seat, foe) => {
    const hydra = attacker(foe, seat, 'hydra', `Menace\n${ONE_ONLY}\n${LURE}`);
    const plain = attacker(foe, seat, 'plain', '');
    const ready = ['first', 'second'].map(id => creature(seat, id, EACH_COMBAT));
    expect(requiredBlockPlan(board(foe, [hydra], ready), seat).score).toBe(0);
    expect(problem(board(foe, [hydra], ready), seat, [])).toBeNull();
    // Nor with a second creature that would only be there to help.
    const helped = board(foe, [attacker(foe, seat, 'hydra', `Menace\n${ONE_ONLY}`)], [ready[0], creature(seat, 'helper')]);
    expect(requiredBlockPlan(helped, seat)).toEqual({ score: 0, assignments: [] });
    expect(problem(helped, seat, [])).toBeNull();
    // A second attacker is still blocked by the creatures that must block.
    expect(requiredBlockPlan(board(foe, [hydra, plain], ready), seat).score).toBe(2);
  });
});

describe('against every declaration there is', () => {
  // Every way to block on a small table, scored by CR 509.1c.
  const bestByForce = (state, defender) => {
    const { attackers, blockers, legal, map } = blockingContext(state, defender);
    const points = new Map(attackers.map(a => [a, { lure: lureCount(state, a, map), must: mustBeBlockedCount(state, a) }]));
    const count = new Map(attackers.map(a => [a, 0]));
    let best = 0;
    const walk = (i, score) => {
      if (i === blockers.length) {
        if (attackers.some(a => menaceError(a, count.get(a), map))) return;
        best = Math.max(best, score + attackers.reduce((n, a) => n + (count.get(a) ? points.get(a).must : 0), 0));
        return;
      }
      walk(i + 1, score);
      const own = (blockers[i].mustBlockThisTurn || 0) + (blockers[i].rulesText === EACH_COMBAT ? 1 : 0);
      attackers.filter(a => legal(blockers[i], a)).forEach(a => {
        count.set(a, count.get(a) + 1);
        walk(i + 1, score + own + points.get(a).lure);
        count.set(a, count.get(a) - 1);
      });
    };
    walk(0, 0);
    return best;
  };

  it('requires exactly what can be obeyed, by a declaration that is accepted', () => {
    const texts = ['', 'Menace', 'Flying', ONE_ONLY, THREE_UP, LURE, `${LURE}\nMenace`, `${LURE}\n${ONE_ONLY}`, 'This creature must be blocked if able.'];
    for (let seed = 1; seed <= 400; seed++) {
      const roll = randomFrom(seed), pick = list => list[Math.floor(roll() * list.length)];
      const attackers = Array.from({ length: 1 + Math.floor(roll() * 3) }, (_, i) => attacker('ai', 'player', i, pick(texts)));
      const defenders = Array.from({ length: 1 + Math.floor(roll() * 4) }, (_, i) => creature('player', i, pick(['', 'Reach', EACH_COMBAT]), roll() < 0.35 ? { mustBlockThisTurn: 1 } : {}));
      const state = board('ai', attackers, defenders);
      const { score, assignments } = requiredBlockPlan(state, 'player');
      const told = `seed ${seed}: ${attackers.map(a => a.rulesText || '-').join(' / ')} into ${defenders.map(d => d.rulesText || '-').join(' / ')}`;
      expect(score, told).toBe(bestByForce(state, 'player'));
      expect(blockPlanProblem(state, 'player', assignments), told).toBeNull();
    }
  });
});
