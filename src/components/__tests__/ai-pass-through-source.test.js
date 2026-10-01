// 0.51.0 — the AI pass-through's wiring in Tabletop.jsx, pinned in the TEXT
// because the component has no DOM runner. What each rule decides is pinned
// on applied state next door:
//
//   the idle predicate                 engine/__tests__/turn-idle
//   idle skip, pass-through, relevance services/__tests__/ai-turn-skip(-gap)
//   the validator keeping `until`      services/__tests__/aiValidation
//   the practice actor's pass-through  services/__tests__/practice-pass-through
//   the response service               services/__tests__/prompt-budget
//
// and the live behaviour by scripts/drive-ai-pass-through.mjs.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
const between = (from, to) => {
  const a = SRC.indexOf(from);
  expect(a, `anchor "${from}"`).toBeGreaterThan(-1);
  const b = SRC.indexOf(to, a);
  expect(b, `anchor "${to}" after "${from}"`).toBeGreaterThan(a);
  return SRC.slice(a, b);
};
const codeOf = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('the own-turn skip: no thinking flag, no stagger, no model call', () => {
  const fn = codeOf(between('const triggerAiDecision = async', '  const handleCompleteLibrarySearch'));
  it('asks aiDecisionSkipOf before anything else, and passes through the ordinary PASS_PHASE path', () => {
    const skipAt = fn.indexOf('const skip = aiDecisionSkipOf(currentState, seat);');
    expect(skipAt).toBeGreaterThan(-1);
    expect(skipAt).toBeLessThan(fn.indexOf('setThinkingSeat(seat);'));
    expect(skipAt).toBeLessThan(fn.indexOf("noteLlmCall(seat, 'actor');"));
    const branch = fn.slice(skipAt, fn.indexOf('setThinkingSeat(seat);'));
    expect(branch).toContain("executeAiActionList([{ type: 'PASS_PHASE' }], { seat });");
    expect(branch).toContain('noteAiSkip(seat, skip.kind,');
    expect(branch).not.toMatch(/noteLlmCall|setIsAiThinking|setTimeout/);
  });
  it('the skip is a standing pass-through first, then the idle window; a gap is recorded and asked', () => {
    const skip = codeOf(between('const aiDecisionSkipOf = (view, seat) => {', '\n  };\n'));
    expect(skip).toContain('if (passThroughHonoured(standing, real, seat, tableGenRef.current)) {');
    // a record that no longer stands is dropped: the seat decides for the rest of the turn
    expect(skip).toContain('delete rest[seat];');
    expect(skip).toContain("record('ai-skip', { seat, skip: 'passThroughCleared',");
    expect(skip).toContain("'a new card in hand'");
    expect(skip).toContain('const skip = idleWindowSkip(view);');
    expect(skip).toContain("noteAiSkip(seat, 'gap',");
  });
});

describe('the model-chosen pass-through', () => {
  const run = codeOf(between('const executeAiActionList = async (actionsList', '  // Anything the opponent says'));
  it('the PASS_PHASE branch notes it first — before the attackers hand-over — and only from the seat\'s own decision', () => {
    const at = run.indexOf("if (action.type === 'PASS_PHASE') {");
    const note = run.indexOf("if (doneForTurn && !isResponse) notePassThrough(seat, 'turn');");
    expect(note).toBeGreaterThan(at);
    expect(note).toBeLessThan(run.indexOf('const liveState = liveFor(seat);', at));
    expect(run).toContain("const doneForTurn = action.until === 'endOfTurn';");
    expect(run).toContain("const doneNote = doneForTurn ? ' (done for this turn)' : '';");
  });
  it('the response path honours a model\'s pass-through and says so', () => {
    const resp = codeOf(between('const runAiResponse = async', '  // Phase controller.'));
    expect(resp).toContain("if (res.passThrough === 'endOfTurn') notePassThrough(seat, 'response');");
    expect(resp).toContain('passes priority (sitting out the rest of this turn).');
  });
  it('the priority loop sits the seat out unless the window threatens it, and counts each window once', () => {
    const loop = codeOf(between('// 0.4.0 W3 — THE PRIORITY LOOP.', '// 3A (§0.4 M11) — `spellStopsThisTurn`'));
    expect(loop).toContain('passThroughHonoured(aiSkipRef.current.passThrough[holder], gameState, holder, tableGenRef.current) && !windowThreatensSeat(view);');
    expect(loop).toContain('if (responseWanted && !sittingOut) {');
    expect(loop).toContain("noteAiSkip(holder, 'responsePassThrough',");
    expect(loop).toContain('if (aiSkipRef.current.noted !== windowKey) {');
  });
  it('undo, the judge\'s rewind and a dev load clear it; nothing persists it', () => {
    expect(codeOf(between('const handleUndoLastAction = () => {', '\n  };\n'))).toContain('aiSkipRef.current.passThrough = {};');
    expect(codeOf(between('const handleApplyJudgeCorrection = (steps) => {', '\n  };\n'))).toContain('aiSkipRef.current.passThrough = {};');
    expect(SRC).toContain('aiSkipRef.current = { passThrough: {}, counts: {}, noted: null };');
    expect((SRC.match(/useRef\(\{ passThrough: \{\}, counts: \{\}, noted: null \}\)/g) || []).length).toBe(1);
  });
});

describe('the response double-ask', () => {
  it('a response run names its seat, and the loop neither re-asks nor passes for it while its window stands', () => {
    expect(SRC).toContain('aiRunRef.current = { gen, owned, responseSeat: isResponse ? seat : null };');
    const loop = codeOf(between('// 0.4.0 W3 — THE PRIORITY LOOP.', '// 3A (§0.4 M11) — `spellStopsThisTurn`'));
    expect(loop).toContain('if (aiRunRef.current?.responseSeat === holder && aiRunRef.current.gen === tableGenRef.current && aiHasResponseWindow(view)) {');
    expect(loop).toContain('return trace(`${tag} response running`);');
    // …ahead of the response gate it guards
    expect(loop.indexOf('response running')).toBeLessThan(loop.indexOf('runAiResponse({ seat: holder })'));
  });
  it('a response run that put nothing on the stack settles its own window', () => {
    const run = codeOf(between('const executeAiActionList = async (actionsList', '  // Anything the opponent says'));
    const completion = run.slice(run.indexOf('if (index >= currentQueue.length) {'), run.indexOf('if (isEliminated(gameStateRef.current, seat)) {'));
    expect(completion).toContain('if (isResponse) settleResponseRun(seat);');
    expect(completion.indexOf('parkRunExit(seat, owned);')).toBeLessThan(completion.indexOf('settleResponseRun(seat)'));
    const settle = codeOf(between('const settleResponseRun = (seat) => {', '\n  };\n'));
    expect(settle).toContain('if (!live || live.gameOver || live.priorityPlayer !== seat) return;');
    expect(settle).toContain('passPriorityFor(seat);');
    expect(settle).toContain("record('priority', { at, decision: why, stack: (live.stack || []).length });");
  });
  it('the per-window ask cap binds a model seat as a backstop', () => {
    const resp = codeOf(between('const runAiResponse = async', '  // Phase controller.'));
    expect(resp).toContain('const windowKey = responseWindowKey(real, seat);');
    expect(resp).toContain('if (asks > (byPolicy ? 3 : 2)) {');
  });
});

describe("the 'llm-relevant' response policy", () => {
  it("an irrelevant window is the practice actor's, counted for a model seat, with one noteLlmCall site", () => {
    const resp = codeOf(between('const runAiResponse = async', '  // Phase controller.'));
    expect(resp).toContain("const irrelevant = responsePolicy === 'llm-relevant' && !responseWindowRelevant(live);");
    expect(resp).toContain("const byPolicy = (responsePolicy === 'practice-for-responses' && real?.activePlayer !== seat) || irrelevant;");
    expect(resp).toContain("if (!byPolicy) noteLlmCall(seat, 'response');");
    expect(resp).toContain("noteAiSkip(seat, 'responseByRelevance',");
    expect((resp.match(/noteLlmCall\(/g) || []).length).toBe(1);
  });
  it('the settings offer it, and keep every-window as an option', () => {
    expect(SRC).toContain("{ value: 'llm-relevant', label: 'when relevant' }");
    expect(SRC).toContain("{ value: 'llm', label: 'every window' }");
  });
});

describe('the counters', () => {
  it('ensurePerf carries the skips by kind and by seat; the GAME OVER summary carries them per turn', () => {
    const perf = between('const ensurePerf = () => {', '\n};\n');
    expect(perf).toContain('perf.aiSkipsByKind');
    expect(perf).toContain('perf.aiSkipsBySeat');
    expect(SRC).toContain('aiSkipsByTurn: { ...aiSkipRef.current.counts }');
    const note = codeOf(between('const noteAiSkip = (seat, kind, detail = {}) => {', '\n  };\n'));
    // the skip's kind rides as `skip`: a payload `kind` would overwrite the entry's own
    expect(note).toContain("record('ai-skip', { seat, skip: kind, ...detail });");
    expect(SRC).toContain("record('ai-skip', { seat, skip: 'passThroughSet', from,");
    expect(SRC).not.toMatch(/record\('ai-skip', \{[^}]*\bkind\b:/);
  });
});
