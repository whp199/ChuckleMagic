// Hundreds of permanents: the work grows with the board, not with its square.
// Counted in calls of the engine's functions, never in time.
import { describe, it, expect } from 'vitest';
import { landTable, playLand, many, table, workOf } from './r4-boards-table.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { searchBlocks } from '../blockSearch';
import { stackPermanents } from '../../services/stackPermanents';

const attackTable = n => table({ ai: { bf: many(n, 'Scute Swarm') }, player: { bf: ['Grizzly Bears'] } }, { currentPhase: 'declareAttackers' });
const attack = s => declareAttackers(s, 'ai', s.aiBattlefield.map(c => ({ cardId: c.instanceId, defender: 'player' })));
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1), { tokensData: {} }).state;
// The board after the first of `n` landfall triggers: what is remembered by text is known.
const midLandfall = n => resolveTop(playLand(landTable(n, 'Scute Swarm')));

describe('the work on a very large board', () => {
  // CR 508.1: one declaration, whatever the number of creatures in it.
  it('an attack asks the table once, not once for each attacker', async () => {
    attack(attackTable(20));
    const s = attackTable(200);
    expect(attack(s).declared).toHaveLength(200);
    expect(await workOf(() => attack(s))).toBeLessThan(200 * 10000);
  });

  it('one trigger costs so much for each permanent, and no more for each of them on a larger board', async () => {
    const [small, large] = [midLandfall(100), midLandfall(300)];
    expect(large.stack).toHaveLength(299);
    const few = await workOf(() => resolveTop(small)), more = await workOf(() => resolveTop(large));
    expect(more).toBeLessThan(few * 3.3);
    expect(more).toBeLessThan(300 * 2000);
  });

  it('the search for blocks looks no further than there are creatures to block with', async () => {
    const problem = T => ({ threats: Array.from({ length: T }, () => ({ kind: 0, min: 1, max: 9 })), kinds: [{ count: 2, shy: false }],
      legal: Array.from({ length: T }, () => [true]), outcome: (t, m) => [m.length ? 0 : 1], joins: () => false, score: row => 1000 - row[0], losing: 0,
      base: [0], teams: Array.from({ length: T }, () => []) });
    expect(searchBlocks(problem(300)).members.filter(m => m.length)).toHaveLength(2);
    // Every attacker's line of the table is as long as the two creatures, not as the attack.
    const sizes = [];
    const Real = Float64Array;
    const count = async T => { let n = 0; globalThis.Float64Array = class extends Real { constructor(...a) { super(...a); n++; } }; try { searchBlocks(problem(T)); } finally { globalThis.Float64Array = Real; } sizes.push(n); };
    await count(100); await count(200);
    expect(sizes[1]).toBeLessThan(sizes[0] * 3);
  });

  it('drawing the board asks once what is attached to what', async () => {
    const boards = [100, 400].map(n => many(n, 'Scute Swarm', 'ai', { enteredAt: 1 }));
    expect(stackPermanents(boards[1], boards[1])).toMatchObject([{ count: 400 }]);
    const [few, more] = [await workOf(() => stackPermanents(boards[0], boards[0])), await workOf(() => stackPermanents(boards[1], boards[1]))];
    expect(more).toBeLessThan(few * 5);
  });
});
