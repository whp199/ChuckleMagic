// Undo pressed once a second came back to the same AI decision every time: the
// table made the decision again before the next press, and that is a step like
// any other. And one Undo after answering "you may draw a card" lost both the
// trigger and the question. Where a press lands is checked on histories; which
// steps the table marks is pinned in the text, because the component has no DOM
// runner. Both were tried in the running app, at three speeds.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { undoStepOf, withoutReplays, noteMidDecision, isMidDecisionSnapshot } from '../../services/tableSeats';

const CODE = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8')
  .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const body = (from, to = '\n  };\n') => {
  const a = CODE.indexOf(from), b = CODE.indexOf(to, a);
  expect(a, from).toBeGreaterThan(-1);
  expect(b).toBeGreaterThan(a);
  return CODE.slice(a, b);
};
const board = name => ({ name, stack: [], logHistory: [name] });

/** A table whose every AI board is decided again after each press, as many steps as `again` says. */
const table = (steps, again) => {
  let history = steps.map(board), replays = null;
  return {
    get left() { return history.length; },
    act: name => { replays = null; history = [...history, board(name)]; },
    press: () => {
      const step = undoStepOf(replays ? withoutReplays(history, replays) : history);
      if (!step) return null;
      history = history.slice(0, step.remaining.length);
      replays = new WeakSet();
      for (const name of again(step.target.name)) { const b = board(name); replays.add(b); history = [...history, b]; }
      return step.target.name;
    }
  };
};

describe('Undo at a calm pace', () => {
  const mine = name => !name.startsWith('ai');
  it('goes one step further back with every press, though the AI player decides again in between', () => {
    const t = table(['cast', 'attack', 'ai blocks', 'to main 2'], name => (mine(name) ? [] : [name]));
    expect([t.press(), t.press(), t.press(), t.press(), t.press()]).toEqual(['to main 2', 'ai blocks', 'attack', 'cast', null]);
  });
  it('also when the table plays several steps on between two presses', () => {
    const t = table(['cast', 'ai main 1', 'ai attack', 'ai main 2'], name => (mine(name) ? [] : [name, `${name}, then more`]));
    expect([t.press(), t.press(), t.press(), t.press()]).toEqual(['ai main 2', 'ai attack', 'ai main 1', 'cast']);
  });
  it('with nothing older left the press still lands on the oldest board', () => {
    const t = table(['ai main 1'], name => [name, `${name}, then more`]);
    expect([t.press(), t.press(), t.press()]).toEqual(['ai main 1', 'ai main 1', 'ai main 1']);
    expect(withoutReplays([], new WeakSet())).toEqual([]);
  });
  it('what the player does is undone first, and on its own', () => {
    const t = table(['cast', 'ai blocks'], name => (mine(name) ? [] : [name]));
    expect(t.press()).toBe('ai blocks');
    t.act('a trick');
    expect([t.press(), t.press(), t.press()]).toEqual(['a trick', 'ai blocks', 'cast']);
  });
});

describe('which steps are the table’s own', () => {
  it('an AI list, an AI player’s blocks and an object that resolves; every other step is the player’s and ends the run', () => {
    expect(body('const beginUndoGroup = () => {')).toContain('recordHistoryRaw(null, true);');
    expect(body('const handleAiDeclareBlockers = (')).toContain('recordHistory(null, { auto: true });');
    const resolving = body('const resolveTopStackItem = async (', '  resolveTopStackItemRef.current = options');
    expect(resolving).not.toContain('recordHistory();');
    expect(resolving.split('recordHistory(null, { auto: true });').length - 1).toBe(6);
    expect(CODE.split('recordHistory(null, { auto: true });').length - 1).toBe(7);
    expect(body('const recordHistory = (')).toMatch(/\{ auto = autoAnsweringRef\.current \} = \{\}\) => \{\s*if \(!auto\) undoRunRef\.current = null;/);
    expect(body('autoAnswerRef.current = () => {')).toMatch(/autoAnsweringRef\.current = true;[\s\S]*finally \{[\s\S]*autoAnsweringRef\.current = false;/);
  });
  it('a pass of the player ends the run too, an automatic one does not', () => {
    expect(body('const passPriorityFor = (side,')).toContain('if (manual) undoRunRef.current = null;');
    expect(body('const passUntilResolved = () => {')).toContain('undoRunRef.current = null;');
  });
  it('Undo and the Judge’s rewind both begin one, on this board only and for some seconds', () => {
    for (const from of ['const handleUndoLastAction = () => {', 'const handleApplyJudgeCorrection = (steps) => {']) expect(body(from)).toContain('beginUndoRun();');
    expect(body('const undoRunStands = () => {')).toContain('run.gen === tableGenRef.current && Date.now() - run.at < UNDO_RUN_MS');
  });
  it('a replay pushes none of the older steps out of the history', () => {
    expect(body('const recordHistoryRaw = (')).toContain('prev.slice(replay ? -39 : -19)');
  });
  it('the snapshot of a running AI list ends with the board it was taken on', () => {
    expect(body('const beginUndoRun = () => {')).toContain('endUndoGroup();');
  });
});

describe('Undo after "you may"', () => {
  it('goes back to the trigger on the stack, not to a board without trigger and question', () => {
    const before = { ...board('trigger on the stack'), stack: [{ instanceId: 'aesi' }] }, asked = board('trigger gone, question open');
    expect(undoStepOf([before, asked]).target).toBe(asked);   // nothing in the board says so
    noteMidDecision(asked);
    expect(isMidDecisionSnapshot(asked)).toBe(true);
    expect(isMidDecisionSnapshot(before)).toBe(false);
    expect(undoStepOf([before, asked])).toEqual({ target: before, remaining: [], rewound: 2 });
  });
  it('the three questions asked with their item off the stack are noted when a snapshot is taken', () => {
    const list = body('const COMPONENT_PROMPTS = Object.freeze([', '\n]);');
    expect([...list.matchAll(/state: '(\w+)'[^}]*offStack: true/g)].map(m => m[1])).toEqual(['payGatePrompt', 'mayGatePrompt', 'reanimatePick']);
    expect(body('const recordHistoryRaw = (')).toContain('if (anyComponentPrompt(spec => spec.offStack)) noteMidDecision(clone);');
  });
});
