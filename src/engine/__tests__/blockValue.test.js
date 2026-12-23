import { describe, it, expect } from 'vitest';
import { SUM, LOSING, creatureWorth, lifeWorth, planScore } from '../blockValue';
import { blockStakesFor, blockPumpsOf } from '../blockStakes';
import { requiredBlockPlan } from '../blockRequirements';
import { attackOn, creature, randomBoard, token } from '../../services/__tests__/fixtures/combatBoards';

const settle = (life, damage, gain) => life - damage + gain;
const score = (columns, stakes = {}) => {
  const all = { life: 20, poison: 0, commanders: [], attacked: [], cannotLose: false, settle, bodies: 3, ...stakes };
  const row = new Array(SUM.FIXED + all.commanders.length + all.attacked.length).fill(0);
  for (const [column, n] of Object.entries(columns)) row[SUM[column] ?? SUM.FIXED + Number(column)] = n;
  return planScore(row, all);
};

describe('what a set of blocks is worth', () => {
  it('a creature: size, cost and abilities count, and a token goes first', () => {
    const bear = creature('Bear', '2/2');
    expect(creatureWorth(token('Bear', '2/2'))).toBeLessThan(creatureWorth(bear));
    expect(creatureWorth(creature('Bear', '2/2', { text: 'Deathtouch' }))).toBeGreaterThan(creatureWorth(bear));
    expect(creatureWorth(creature('Bear', '2/2', { isCommander: true }))).toBeGreaterThan(creatureWorth(creature('Ogre', '3/3', { cmc: 3 })));
    expect(creatureWorth(token('Wall', '0/1'))).toBe(1);
  });
  it('life is worth more the less there is of it', () => {
    expect(lifeWorth(5) - lifeWorth(2)).toBeGreaterThan(lifeWorth(13) - lifeWorth(10));
    expect(lifeWorth(13) - lifeWorth(10)).toBeGreaterThan(lifeWorth(40) - lifeWorth(37));
  });
  it('no kill makes up for a loss of the game, and the nearest miss is the best of the losses', () => {
    expect(score({ REGULAR: 20, KILLED: -500 })).toBeLessThan(LOSING);
    expect(score({ REGULAR: 19, LOST: 500 })).toBeGreaterThan(LOSING);
    expect(score({ REGULAR: 21 })).toBeGreaterThan(score({ REGULAR: 25, KILLED: -500 }));
    expect(score({ POISON: 1 }, { poison: 9 })).toBeLessThan(LOSING);
    expect(score({ 0: 5 }, { commanders: [16] })).toBeLessThan(LOSING);
    expect(score({ 0: 4, 1: 4 }, { commanders: [16, 16] })).toBeGreaterThan(LOSING);
  });
  it('life gained in the regular step is too late for a seat the first-strike step killed', () => {
    expect(score({ FIRST: 20, REGULAR_GAIN: -10 })).toBeLessThan(LOSING);
    expect(score({ REGULAR: 20, REGULAR_GAIN: -10 })).toBeGreaterThan(LOSING);
    expect(score({ FIRST_GAIN: -10, REGULAR: 25 })).toBeGreaterThan(LOSING);
  });
  it('a seat that cannot lose still minds its life', () => {
    expect(score({ REGULAR: 30 }, { cannotLose: true })).toBeGreaterThan(LOSING);
    expect(score({ REGULAR: 30 }, { cannotLose: true })).toBeLessThan(score({ REGULAR: 25 }, { cannotLose: true }));
  });
});

describe('what the table adds', () => {
  const bear = () => creature('Bear', '2/2');
  it('reads poison, commander damage and the way life moves from the modules that own them', () => {
    const state = attackOn({ attackers: [creature('Ogre', '3/3')], blockers: [bear()], playerCounters: { ai: { poison: 4 } }, commanderDamage: { ai: { captain: 7 } } });
    const stakes = blockStakesFor(state, 'ai');
    expect(stakes).toMatchObject({ poison: 4, commanderDamage: { captain: 7 }, cannotLose: false, attackerSide: 'player', defenderSide: 'ai', maxBlockers: Infinity, requirements: null });
    expect([stakes.settleLife(20, 5, 0), stakes.settleLife(20, 5, 3)]).toEqual([15, 18]);
  });
  it('size gained by blocking or being blocked', () => {
    const plain = blockPumpsOf(bear());
    expect(plain).toBeNull();
    const samurai = creature('Samurai', '2/2', { text: 'Bushido 2 (Whenever this creature blocks or becomes blocked, it gets +2/+2 until end of turn.)', keywords: ['Bushido'] });
    expect(blockPumpsOf(samurai)).toMatchObject({ blocks: { power: 2, toughness: 2 }, blocked: { power: 2, toughness: 2 } });
    const knight = creature('Knight', '2/2', { text: 'Flanking (Whenever a creature without flanking blocks this creature, the blocking creature gets -1/-1 until end of turn.)', keywords: ['Flanking'] });
    expect(blockPumpsOf(knight)).toMatchObject({ flanking: 1 });
  });
  // Lures among the attackers, beside menace and creatures that can't block.
  // Going through every plan took seven seconds on the first board and half a
  // minute on the second, and these are the scores it came back with.
  it.each([[41, 14, 11], [161, 12, 11]])('finds what several requirements ask for without going through every plan (board %i)', (seed, size, best) => {
    const state = randomBoard(seed, { attackers: size, blockers: size, least: size });
    const start = performance.now();
    expect(requiredBlockPlan(state, 'ai').score).toBe(best);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
