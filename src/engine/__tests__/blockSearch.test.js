// The search on its own, on problems made of numbers: against every answer
// where that can be counted, and for the promises a caller relies on.
import { describe, it, expect } from 'vitest';
import { searchBlocks } from '../blockSearch';
import { randomFrom } from '../../services/__tests__/fixtures/combatBoards';

const LOSING = -50000;
// Columns: damage let in, worth lost, minus worth killed.
const scoreAt = (life) => (row) => (row[0] >= life ? -100000 * (row[0] - life + 1) : 0) - 0.1 * row[0] - row[1] - row[2];

const problemFrom = (seed, T, K, most) => {
  const r = randomFrom(seed), n = (m) => Math.floor(r() * m);
  const power = Array.from({ length: T }, () => 1 + n(6)), prize = Array.from({ length: T }, () => 1 + n(5)), hard = Array.from({ length: T }, () => 1 + n(5));
  const kinds = Array.from({ length: K }, () => ({ count: 1 + n(most), shy: r() < 0.15 })), worth = kinds.map(() => 1 + n(5)), hit = kinds.map(() => n(4)), tough = kinds.map(() => 1 + n(6));
  const threats = power.map((_, t) => ({ kind: t, min: r() < 0.25 ? 2 : 1, max: r() < 0.2 ? 2 : Infinity }));
  const legal = threats.map(() => kinds.map(() => r() < 0.7));
  const outcome = (t, members) => {
    if (!members.length) return [power[t], 0, 0];
    let left = power[t], lost = 0;
    for (const k of members) if (left >= tough[k]) { left -= tough[k]; lost += worth[k]; }
    return [0, lost, members.reduce((sum, k) => sum + hit[k], 0) >= hard[t] ? -prize[t] : 0];
  };
  const teams = threats.map((_, t) => {
    const out = [];
    for (let a = 0; a < K; a++) for (let b = a; b < K; b++) if (legal[t][a] && legal[t][b]) out.push([a, b]);
    return out;
  });
  const life = 1 + n(power.reduce((a, b) => a + b, 0));
  return { threats, kinds, legal, outcome, joins: () => true, teams, score: scoreAt(life), losing: LOSING, base: [0, 0, 0], room: r() < 0.3 ? 1 + n(4) : Infinity };
};
const bestByForce = ({ threats, kinds, legal, outcome, score, room }) => {
  let best = -Infinity;
  const free = kinds.map(k => k.count);
  const walk = (t, row, used, solo) => {
    if (t === threats.length) { if (!(used === 1 && kinds[solo].shy)) best = Math.max(best, score(row)); return; }
    const team = (k, members) => {
      if (k === kinds.length) {
        const size = members.length;
        if (used + size > room || (size && (size < threats[t].min || size > threats[t].max))) return;
        walk(t + 1, outcome(t, members).map((n, c) => n + row[c]), used + size, members[0] ?? solo);
        return;
      }
      for (let n = 0; n <= (legal[t][k] ? free[k] : 0); n++) {
        free[k] -= n; team(k + 1, [...members, ...Array(n).fill(k)]); free[k] += n;
      }
    };
    team(0, []);
  };
  walk(0, [0, 0, 0], 0, undefined);
  return best;
};
const lawful = ({ threats, kinds, legal, room }, members) => {
  const used = members.flat();
  return used.length <= room && kinds.every((kind, k) => used.filter(m => m === k).length <= kind.count) && !(used.length === 1 && kinds[used[0]].shy) &&
    members.every((m, t) => !m.length || (m.length >= threats[t].min && m.length <= threats[t].max && m.every(k => legal[t][k])));
};

describe('searchBlocks', () => {
  it('finds the best answer there is on every small problem', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const problem = problemFrom(seed, 1 + seed % 4, 1 + seed % 3, 2), answer = searchBlocks(problem);
      expect(lawful(problem, answer.members), `seed ${seed}`).toBe(true);
      expect(answer.score, `seed ${seed}`).toBeCloseTo(bestByForce(problem), 6);
    }
  });
  it('pairs creatures up when every attacker needs its own and only one pairing works', () => {
    // Creature k can block attackers k and k + 1: taking the first legal one each time strands the last.
    const T = 9, legal = Array.from({ length: T }, (_, t) => Array.from({ length: T }, (_, k) => k === t || k === t - 1));
    const { members, score } = searchBlocks({
      threats: Array.from({ length: T }, (_, t) => ({ kind: t, min: 1, max: Infinity })), kinds: Array.from({ length: T }, () => ({ count: 1 })), legal,
      outcome: (t, m) => m.length ? [0, m.length, 0] : [1, 0, 0], joins: () => false, teams: Array(T).fill([]), score: scoreAt(1), losing: LOSING, base: [0, 0, 0]
    });
    expect(score).toBeGreaterThan(LOSING);
    expect(members).toEqual(Array.from({ length: T }, (_, t) => [t]));
  });
  it('keeps the requirements it was given while it improves on the plan that met them', () => {
    // Everything must block (one point each); the seed stacks both on attacker 0, attacker 1 is the one that kills.
    const { members } = searchBlocks({
      threats: [{ kind: 0, min: 1, max: Infinity }, { kind: 1, min: 1, max: Infinity }], kinds: [{ count: 1 }, { count: 1 }], legal: [[true, true], [true, false]],
      outcome: (t, m) => m.length ? [0, 5 * m.length, 0] : [t ? 9 : 1, 0, 0], joins: () => true, teams: [[[0, 1]], []], score: scoreAt(9), losing: LOSING, base: [0, 0, 0],
      needed: 2, pull: [[1, 1], [1, 1]], must: [0, 0], seed: [[0, 1], []]
    });
    expect(members).toEqual([[1], [0]]);
  });
  it('a problem far too big to finish still ends, with the same answer every time', () => {
    const problem = problemFrom(7, 25, 25, 1);
    problem.teams = problem.teams.map(teams => teams.slice(0, 10));
    const first = searchBlocks(problem);
    expect(lawful(problem, first.members)).toBe(true);
    expect(searchBlocks(problem)).toEqual(first);
  });
});
