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

// 0.51.0 — the AI poker face: the skip still asks no model and takes no
// stagger of its own, but with the setting on (and a human seated) a seat
// that publicly could act shows the thinking state for a drawn pause first
// (pinned in full in ai-poker-face-source.test.js).
describe('the own-turn skip: no model call; the thinking flag only as the poker face', () => {
  const fn = codeOf(between('const triggerAiDecision = async', '  const handleCompleteLibrarySearch'));
  it('asks aiDecisionSkipOf before anything else, and passes through the ordinary PASS_PHASE path', () => {
    const skipAt = fn.indexOf('const skip = aiDecisionSkipOf(currentState, seat);');
    const realAt = fn.indexOf('const gen = tableGenRef.current;');
    expect(skipAt).toBeGreaterThan(-1);
    expect(skipAt).toBeLessThan(realAt);
    expect(skipAt).toBeLessThan(fn.indexOf("noteLlmCall(seat, 'actor');"));
    const branch = fn.slice(skipAt, realAt);
    expect(branch).toContain("executeAiActionList([{ type: 'PASS_PHASE' }], { seat });");
    expect(branch).toContain('noteAiSkip(seat, skip.kind,');
    expect(branch).not.toMatch(/noteLlmCall|setTimeout/);
    // the thinking flag is raised only under the poker face's own condition,
    // and the pass waits for the pause
    const face = branch.indexOf('if (pokerFaceTiming(real) && publiclyCouldAct(real, seat)) {');
    expect(face).toBeGreaterThan(-1);
    // 0.51.0 fix pass 2 — raised as the pause's own token (`raiseThinking`)
    expect(branch.indexOf('const thinker = raiseThinking(seat);')).toBeGreaterThan(face);
    expect(branch.indexOf('executeAiActionList(')).toBeGreaterThan(branch.indexOf('const held = await pokerFaceWait('));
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
    const note = run.indexOf("if (doneForTurn && !isResponse) notePassThrough(seat, 'turn', rawAction?.passThroughAt);");
    expect(note).toBeGreaterThan(at);
    expect(note).toBeLessThan(run.indexOf('const liveState = liveFor(seat);', at));
    expect(run).toContain("const doneForTurn = action.until === 'endOfTurn';");
    // 0.51.0 — the poker face: the pass line no longer says so (the capture does)
    expect(run).not.toContain('done for this turn');
    expect(run).toContain('logHistory: [...state.logHistory, `${labelFor(seat)} passes priority.`]');
  });
  // 0.51.0 fix pass — the hand the record stands against is the one the
  // seat DECIDED with: taken before the model is asked, stamped on the
  // list's pass-through (whatever the reply held), read off the raw entry
  // when the PASS_PHASE finally runs after the list's own spells resolved.
  it('the record is taken when the seat decides, not when its PASS_PHASE runs', () => {
    const fn = codeOf(between('const triggerAiDecision = async', '  const handleCompleteLibrarySearch'));
    const decided = fn.indexOf('const decided = passThroughRecord(gameStateRef.current || gameState, seat, gen);');
    expect(decided).toBeGreaterThan(-1);
    expect(decided).toBeLessThan(fn.indexOf('await queryGeminiAi('));
    expect(fn).toContain(".map(a => (a?.type === 'PASS_PHASE' && a.until === 'endOfTurn' ? { ...a, passThroughAt: decided } : a)), { seat });");
    const note = codeOf(between('const notePassThrough = (seat, from, at = null) => {', '\n  };\n'));
    expect(note).toContain('const record_ = Array.isArray(at?.handIds) ? at : passThroughRecord(real, seat, tableGenRef.current);');
  });
  // 0.51.0 fix pass — and a response's sit-out only on another seat's turn:
  // on its own turn it would have skipped the seat's attack and main 2.
  // 0.51.0 — the poker face: …and records it without saying so.
  it('the response path honours a model\'s pass-through on another seat\'s turn only, and records it without announcing it', () => {
    const resp = codeOf(between('const runAiResponse = async', '  // Phase controller.'));
    expect(resp).toContain("const sitsOut = res.passThrough === 'endOfTurn' && real?.activePlayer !== seat;");
    expect(resp).toContain("if (sitsOut) notePassThrough(seat, 'response');");
    expect(resp).not.toContain("if (res.passThrough === 'endOfTurn') notePassThrough(");
    expect(resp).not.toContain('sitting out');
    expect(resp).toContain('addLog(`${labelFor(seat)} passes priority.`);');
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
    // 0.51.0 — the poker face's durations and pauses ride in the same ref, and reset with it
    // 0.51.0 fix pass 2 — and the private refusals, the thinking flag's token and the held health announcements
    expect(SRC).toContain('aiSkipRef.current = { passThrough: {}, counts: {}, noted: null, thinkTimes: {}, faceWaits: {}, refusals: {}, refusalLog: [], thinker: null, health: [] };');
    expect((SRC.match(/useRef\(\{ passThrough: \{\}, counts: \{\}, noted: null, thinkTimes: \{\}, faceWaits: \{\}, refusals: \{\}, refusalLog: \[\], thinker: null, health: \[\] \}\)/g) || []).length).toBe(1);
  });
});

describe('the response double-ask', () => {
  it('a response run names its seat and its window, and the loop neither re-asks nor passes for it while THAT window stands', () => {
    // 0.51.0 fix pass — keyed to the window (`responseRunHolds`), not to
    // "still a response window": a response whose cast fired an opponent's
    // cast trigger was a response window again inside its own commit, and
    // the table froze once the run had parked.
    expect(SRC).toContain('const run = { gen, owned, responseSeat: isResponse ? seat : null,');
    expect(SRC).toContain('windowKey: isResponse ? responseWindowKey(gameStateRef.current || gameState, seat) : null };');
    expect(SRC).toContain('aiRunRef.current = run;');
    const loop = codeOf(between('// 0.4.0 W3 — THE PRIORITY LOOP.', '// 3A (§0.4 M11) — `spellStopsThisTurn`'));
    expect(loop).toContain('if (responseRunHolds(aiRunRef.current, gameState, holder, tableGenRef.current)) {');
    expect(loop).not.toMatch(/aiRunRef\.current\?\.responseSeat === holder/);
    expect(loop).toContain('return trace(`${tag} response running`);');
    // …ahead of the response gate it guards
    expect(loop.indexOf('response running')).toBeLessThan(loop.indexOf('runAiResponse({ seat: holder })'));
  });
  it('every response run settles its own window when it ends with that window still open — whichever exit it took', () => {
    // 0.51.0 fix pass — once the WHOLE run is over (each step awaits the
    // next), with the run's own token: completion, any park, a failed step.
    const run = codeOf(between('const executeAiActionList = async (actionsList', '  // Anything the opponent says'));
    const completion = run.slice(run.indexOf('if (index >= currentQueue.length) {'), run.indexOf('if (isEliminated(gameStateRef.current, seat)) {'));
    expect(completion).toContain('parkRunExit(seat, owned);');
    expect(completion).not.toContain('settleResponseRun(');
    const tail = run.slice(run.indexOf('await runNext(0, owned);'));
    expect(tail).toContain('if (isResponse) settleResponseRun(seat, run);');
    expect(run).toContain('await runNext(index + 1, currentQueue);');
    expect(run).toContain('await runNext(index + consumed, currentQueue);');
    const settle = codeOf(between('const settleResponseRun = (seat, run) => {', '\n  };\n'));
    expect(settle).toContain('if (!live || live.gameOver || !responseRunHolds(run, live, seat, tableGenRef.current)) return;');
    expect(settle).toContain('if (live.priorityPlayer !== seat) return;');
    // 0.51.0 fix pass 2 — with the asked window's own pass line (`passLineDue`)
    expect(settle).toContain('passPriorityFor(seat, { noteHolder: true });');
    expect(settle).toContain("record('priority', { at, decision: why, stack: (live.stack || []).length });");
  });
  it('a step that fails leaves through the ordinary exit — the token cleared, the flag following the queue', () => {
    const run = codeOf(between('const executeAiActionList = async (actionsList', '  // Anything the opponent says'));
    const from = run.indexOf('await runNext(0, owned);');
    const failed = run.slice(run.indexOf('} catch (error) {', from), run.indexOf('if (isResponse) settleResponseRun(seat, run);'));
    expect(failed).toContain('if (tableGenRef.current === gen) {');
    expect(failed).toContain('if (aiRunRef.current === run) parkRunExit(seat, owned);');
    expect(failed).toContain('endUndoGroup();');
    expect(failed).toContain("record('queue',");
  });
  it('the per-window cap binds a model seat as a backstop, and counts the responses that came to nothing', () => {
    // 0.51.0 fix pass — not every ask: two instants cast into one window
    // that resolves back to the same stack are two plays, not two refusals.
    const resp = codeOf(between('const runAiResponse = async', '  // Phase controller.'));
    expect(resp).toContain('const windowKey = responseWindowKey(real, seat);');
    expect(resp).toContain('const refused = practiceResponseAsksRef.current[windowKey] || 0;');
    expect(resp).toContain('if (refused >= (byPolicy ? 3 : 2)) {');
    // 0.51.0 — the poker face: the capped pass is an ordinary pass in the log; the cap is the capture's
    expect(resp).not.toContain('was refused');
    expect(resp).toContain("record('ai-skip', { seat, skip: 'refusalCap', refused, by: byPolicy ? 'practice' : 'model',");
    // 0.51.0 fix pass 2 — one count in the ask itself: a list that would come
    // to nothing (`responseDryRun`) is answered as a pass without a run, and
    // is counted as the run that came to nothing it would have been
    expect((resp.match(/practiceResponseAsksRef\.current\[windowKey\] =/g) || []).length).toBe(1);
    const nothing = resp.slice(resp.indexOf('if (!dry.acts) {'));
    expect(nothing.indexOf('practiceResponseAsksRef.current[windowKey] = (practiceResponseAsksRef.current[windowKey] || 0) + 1;')).toBeGreaterThan(-1);
    expect(nothing.indexOf('practiceResponseAsksRef.current[windowKey] =')).toBeLessThan(nothing.indexOf('actions = [];'));
    const settle = codeOf(between('const settleResponseRun = (seat, run) => {', '\n  };\n'));
    const count = settle.indexOf('practiceResponseAsksRef.current[run.windowKey] = (practiceResponseAsksRef.current[run.windowKey] || 0) + 1;');
    expect(count).toBeGreaterThan(settle.indexOf('responseRunHolds('));
    expect(count).toBeLessThan(settle.indexOf('passPriorityFor(seat, { noteHolder: true });'));
  });
});

// 0.51.0 fix pass — CR 508.2: after an AI seat declares attackers the step
// has its priority round. The hand-over used to `progressPhase` straight
// into declare blockers, so the human's opponents' Declare Attackers stop
// (and an attacked seat's response) never had a window after a real attack.
describe('the declare attackers round after an AI attack', () => {
  const run = codeOf(between('const executeAiActionList = async (actionsList', '  // Anything the opponent says'));
  const handOver = run.slice(run.indexOf('const humanAttacked = attacked.some(s => seatIsHuman(real, s));'), run.indexOf('setIsAiExecuting(true);', run.indexOf('const humanAttacked')));
  it('the seat passes priority in declare attackers instead of walking to declare blockers', () => {
    expect(handOver).toContain('const { state, action } = passPriority(prev.holdingPriority ? { ...prev, holdingPriority: false } : prev);');
    expect(handOver).toContain('return noted(action === PASS_RESULT.ADVANCE_STEP ? progressPhase(state) : state);');
    expect(handOver).toMatch(/if \(normalizeStep\(prev\.currentPhase\) !== 'declareAttackers' \|\|\s*\(prev\.stack \|\| \[\]\)\.length > 0 \|\| prev\.priorityPlayer !== seat\) return noted\(prev\);/);
    expect(handOver).not.toMatch(/=== 'declareAttackers' \? progressPhase\(prev\) : prev/);
    expect(handOver).toContain('parkRunExit(seat, owned);');
  });
  it('the attacker is not asked again once its declaration is made', () => {
    const skip = codeOf(between('const aiDecisionSkipOf = (view, seat) => {', '\n  };\n'));
    const declared = skip.indexOf("if (normalizeStep(view?.currentPhase) === 'declareAttackers' && view?.attackersDeclared) {");
    expect(declared).toBeGreaterThan(-1);
    expect(declared).toBeLessThan(skip.indexOf('const standing = aiSkipRef.current.passThrough[seat];'));
    expect(skip).toContain("return { kind: 'idle', reason: 'attackers already declared' };");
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
