// Play report 2026-10-27 — Undo and the Judge's rewind, pinned in the TEXT
// because the component has no DOM runner. Where a restore lands is pinned
// on applied state in services/__tests__/table-seats.test.js
// ('undo never lands on a question').
//
// The reported game pressed Undo twelve times and never got back past
// Rhystic Study's tax: the tax handler records BEFORE it answers, so every
// Undo restored the question, its modal covered the Undo button, and the
// answer recorded the same snapshot again. A restore now walks past every
// snapshot taken mid-decision (`undoStepOf`), clears "Pass Until Resolved",
// and holds the human's first window on a restored stack once
// (`undoHoldRef`), so the loop cannot pass straight back into the question.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
const codeOf = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const CODE = codeOf(SRC);
const between = (from, to) => {
  const a = CODE.indexOf(from);
  expect(a, `anchor "${from}"`).toBeGreaterThan(-1);
  const b = CODE.indexOf(to, a);
  expect(b, `anchor "${to}" after "${from}"`).toBeGreaterThan(a);
  return CODE.slice(a, b);
};

describe('Undo and the Judge walk past an answered question', () => {
  it('both read undoStepOf, never the newest snapshot by index', () => {
    const undo = between('const handleUndoLastAction = () => {', '\n  };\n');
    expect(undo).toContain('const step = undoStepOf(undoRunStands() ? withoutReplays(stateHistory, undoRunRef.current.replays) : stateHistory);');
    expect(undo).toContain('setStateHistory(prev => prev.slice(0, step.remaining.length));');
    expect(undo).toContain('setGameState(step.target);');
    expect(undo).not.toContain('stateHistory[stateHistory.length - 1]');
    const judge = between('const handleApplyJudgeCorrection = (steps) => {', '\n  };\n');
    expect(judge).toContain('const step = undoStepOf(stateHistory, steps);');
    expect(judge).toContain('setGameState(step.target);');
    // the log names what was really rewound, not what was asked for
    expect(judge).toContain('Rewound game state by ${step.rewound} actions.');
    expect(judge).not.toContain('stateHistory.length - steps');
    expect(SRC).toMatch(/import \{[^}]*\bundoStepOf, undoHoldKeyOf\b[^}]*\} from '\.\.\/services\/tableSeats';/);
  });

  it('both clear "Pass Until Resolved" and arm the one-shot hold on the restored board', () => {
    for (const body of [between('const handleUndoLastAction = () => {', '\n  };\n'), between('const handleApplyJudgeCorrection = (steps) => {', '\n  };\n')]) {
      expect(body).toContain('setPassUntilEmpty(false);');
      expect(body).toContain('armUndoHold(step.target);');
      expect(body.indexOf('armUndoHold(step.target);')).toBeGreaterThan(body.indexOf('setGameState(step.target);'));
    }
  });
});

describe('the one-shot hold on a restored stack', () => {
  it('is a ref keyed to the restored stack and the table, never `holdingPriority` (any AI pass clears that)', () => {
    expect(SRC).toContain('const undoHoldRef = useRef(null);');
    const arm = between('const armUndoHold = (target) => {', '\n  };\n');
    expect(arm).toContain('const key = undoHoldKeyOf(target);');
    expect(arm).toContain('undoHoldRef.current = key ? { key, gen: tableGenRef.current } : null;');
    expect(arm).not.toContain('holdingPriority');
    // the block window's once-per-window notice is told again on the rolled-back log
    expect(arm).toContain('blockPassNotedRef.current = null;');
    const stands = between('const undoHoldStands = (s) => {', '\n  };\n');
    expect(stands).toContain('hold.gen === tableGenRef.current');
    expect(stands).toContain('s.priorityPlayer === human');
    expect(stands).toContain('hold.key === undoHoldKeyOf(s)');
  });

  it('the priority loop stops the human on it before reading the stops, and only while "Pass Until Resolved" is off', () => {
    const loop = codeOf(SRC.slice(SRC.indexOf('// 0.4.0 W3 — THE PRIORITY LOOP.'), SRC.indexOf('// 3A (§0.4 M11) — `spellStopsThisTurn`')));
    expect(loop.length).toBeGreaterThan(0);
    const held = loop.indexOf("if (undoHoldStands(gameState)) return trace('player stops: undo — the restored stack waits for you');");
    expect(held).toBeGreaterThan(-1);
    expect(held).toBeGreaterThan(loop.indexOf('if (!passUntilEmpty) {'));
    expect(held).toBeLessThan(loop.indexOf('const s = shouldStop(gameState, holder, stopSettings);'));
    // the AI's branch is untouched by it: the hold is the human's window only
    expect(held).toBeGreaterThan(loop.indexOf('if (seatIsAi(gameState, holder)) {'));
  });

  it('playerStoppedIn reads the same answer, so no step timer walks over it', () => {
    expect(between('const playerStoppedIn = (s) => {', '\n  };\n')).toContain('(undoHoldStands(s) || shouldStop(s, human, stopSettings).stop)');
  });

  it('it ends when the human acts or the stack changes', () => {
    const pass = between('const passPriorityFor = (side,', '\n  };\n');
    const cleared = pass.indexOf('if (manual) undoHoldRef.current = null;');
    expect(cleared).toBeGreaterThan(pass.indexOf('if (live.priorityPlayer !== side) return;'));
    expect(cleared).toBeLessThan(pass.indexOf('foldPasses('));
    const until = between('const passUntilResolved = () => {', '\n  };\n');
    expect(until.indexOf('undoHoldRef.current = null;')).toBeLessThan(until.indexOf('setPassUntilEmpty(true);'));
    expect(CODE).toContain('if (undoHoldRef.current && undoHoldRef.current.key !== undoHoldKeyOf(gameState)) undoHoldRef.current = null;');
  });
});
