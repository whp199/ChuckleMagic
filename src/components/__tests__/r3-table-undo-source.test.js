// A target (a mode, a cost, X, a payment) being asked for when Undo is pressed
// belongs to the board that is taken back. Left open, the next click on a
// creature still cast the undone Murder. Pinned in the text, because the
// component has no DOM runner; the click itself was tried in the running app.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CODE = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8')
  .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const body = (from, to = '\n  };\n') => {
  const a = CODE.indexOf(from), b = CODE.indexOf(to, a);
  expect(a, from).toBeGreaterThan(-1);
  expect(b).toBeGreaterThan(a);
  return CODE.slice(a, b);
};
const names = (text, re) => [...text.matchAll(re)].map(m => m[1]);

describe('Undo closes the questions of the undone board', () => {
  it.each(['const handleUndoLastAction = () => {', 'const handleApplyJudgeCorrection = (steps) => {'])('%s closes them all, before the board is put back', (from) => {
    const text = body(from), closed = text.indexOf('closeUndoneQuestions();');
    expect(closed).toBeGreaterThan(text.indexOf('if (!step)')); // nothing to undo: the question stays
    expect(closed).toBeLessThan(text.indexOf('setGameState(step.target);'));
  });
  it('through the one list of prompts, and the armed blocker with them', () => {
    const text = body('const closeUndoneQuestions = () => {');
    expect(text).toContain('closeComponentPrompts();');
    expect(text).toContain('setActiveBlockingCreatureId(null);');
  });
  it('every question the list names has its value and its setter in the bag', () => {
    const listed = names(body('const COMPONENT_PROMPTS = Object.freeze([', '\n]);'), /\{ state: '(\w+)'/g);
    expect(listed).toEqual(expect.arrayContaining(['targeting', 'zoneTargetChoice', 'castModalChoice', 'castCostChoice', 'abilityCostChoice', 'xLifeChoice', 'kickerPrompt', 'manaPayment', 'manaColorChoice', 'attackTarget']));
    const bag = names(body('const promptBag = {', '\n  };'), /^\s+(\w+): \[/gm);
    expect(listed.filter(n => !bag.includes(n))).toEqual([]);
  });
});
