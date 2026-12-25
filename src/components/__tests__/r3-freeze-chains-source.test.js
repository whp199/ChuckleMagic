import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The table is not rendered in these tests. engine/endlessChain.js is tested by
// itself; this keeps it plugged in: every state of the table is followed, and
// what an endless chain has on the stack is taken off the live table.
it('the table follows every chain of abilities and ends one without an end (CR 732)', () => {
  const source = readFileSync(new URL('../Tabletop.jsx', import.meta.url), 'utf8');
  const at = source.indexOf('followStack(chainsRef.current, gameState)');
  expect(at).toBeGreaterThan(0);
  const effect = source.slice(at, source.indexOf('}, [gameState]);', at));
  expect(effect.length).toBeLessThan(900);
  expect(effect).toMatch(/endChain\(prev, chains\)/);
  // never under an open question: its answer still belongs to the object that asked it
  expect(effect).toMatch(/pendingDecisionOf\(gameState\)\) return;/);
});
