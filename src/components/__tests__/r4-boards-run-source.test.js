import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The table is not rendered in these tests. services/stackRuns.js is tested by
// itself; this keeps it plugged in.
const source = readFileSync(new URL('../Tabletop.jsx', import.meta.url), 'utf8');
const between = (from, to) => { const at = source.indexOf(from); expect(at, from).toBeGreaterThan(0); return source.slice(at, source.indexOf(to, at)); };

it('a run begins only where a round of passes ended, and never in "Full control" or without rules', () => {
  expect(between('if (action === PASS_RESULT.RESOLVE) {', 'if (action === PASS_RESULT.ADVANCE_STEP) {')).toContain('scheduleStackResolution({ run: runsAllowed() }, 0, () => passApplied);');
  expect(between('const runsAllowed = ', ';')).toContain('!sandboxMode && !(stopSettings.mode === STOP_MODES.FULL && humanAtTable())');
  expect(source.match(/\(\{ run: true/g)).toHaveLength(1);
});

it('"Hold", an undo and any change of the stack end it, before the next slice and while it is waited for', () => {
  const goesOn = between('const runGoesOn = ', ';');
  for (const part of ['s.stack === runRef.current', '!s.holdingPriority', '!undoHoldStands(s)']) expect(goesOn).toContain(part);
  // the passes of the others clear the flag of "Hold": it is kept for the human's next window
  const held = between('if (runRef.current && gameState.stack === runRef.current && gameState.holdingPriority) {', '\n    }\n');
  expect(held).toContain('runRef.current = null;');
  expect(held).toContain('undoHoldRef.current = { key: undoHoldKeyOf(gameState), gen: tableGenRef.current };');
  const loop = between('if (runsAllowed() && runGoesOn(gameState)) {', 'trace(`loop for ${holder}`);');
  expect(loop).toContain('if (runGoesOn(gameStateRef.current)) resolveTopStackItemRef.current?.({ run: true });');
  expect(loop).toContain('return () => clearTimeout(timer);');
});

it('one step of Undo takes the whole run back, and the drawn stack has one tile for it', () => {
  const run = between('if (run && !enactorFirst) {', 'if (seatAuto && (');
  expect(run).toContain('if (!begun) recordHistory(null, { auto: true });');
  expect(source).toContain('{stackTiles.map(({ item, index, times }, place) => {');
});
