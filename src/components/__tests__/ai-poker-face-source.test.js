// 0.51.0 — the AI POKER FACE's wiring, pinned in the TEXT because the
// component has no DOM runner. What each rule decides is pinned on applied
// state in services/__tests__/ai-poker-face.test.js; the live behaviour by
// scripts/drive-poker-face.mjs.
//
// The owner's question: an AI pass-through must not tell the player, or the
// other seats, that a seat had nothing — anyone should be able to bluff as
// in a real game. Three leaks were closed:
//
//   L1 the public log — "(done for this turn)", "(sitting out the rest of
//      this turn)", "refused N times", and the silence of a seat whose model
//      was never asked: one line now, whoever decided (`passLineDue`), and
//      no bare pass line in any prompt's RECENT MOVES;
//   L2 its own turn — an idle or sat-out window passed instantly with no
//      thinking state; with the poker face on it thinks like a decision;
//   L3 response windows — a seat with nothing it could cast, or sitting
//      out, was auto-passed silently while an asked seat thought for
//      seconds; with the poker face on it is shown as an asked window.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const SRC = read('../Tabletop.jsx');
const GEMINI = read('../../services/gemini.js');
const SKIP = read('../../services/aiTurnSkip.js');
const STORE = read('../pokerFaceStore.js');
const ROW = read('../PokerFaceSetting.jsx');
const codeOf = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).join('\n');
const CODE = codeOf(SRC);
const between = (from, to, text = SRC) => {
  const a = text.indexOf(from);
  expect(a, `anchor "${from}"`).toBeGreaterThan(-1);
  const b = text.indexOf(to, a);
  expect(b, `anchor "${to}" after "${from}"`).toBeGreaterThan(a);
  return codeOf(text.slice(a, b));
};

describe('L1 — the public log reads the same whoever decided', () => {
  it('no pass line carries a suffix: not "done for this turn", not "sitting out", not "refused N times"', () => {
    // ('done for this turn' survives only as a capture `reason` — `aiDecisionSkipOf`'s)
    expect(CODE).not.toMatch(/doneNote|\(done for this turn\)/);
    expect(CODE).not.toMatch(/sitting out the rest of this turn/);
    expect(CODE).not.toMatch(/response to this window was refused/);
    expect(CODE).not.toMatch(/passes priority(?: \/ phase)?(?:\$\{[^}]*\})? \(/);
    for (const line of CODE.split('\n').filter(l => /passes priority/.test(l))) {
      expect(line).not.toMatch(/done for this turn|sitting out|refused/);
    }
    // every pass line the table writes is one of the two plain shapes
    const lines = [...CODE.matchAll(/`\$\{labelFor\((?:seat|holder)\)\} passes priority[^`]*`/g)].map(m => m[0]);
    expect(lines.length).toBeGreaterThanOrEqual(4);
    for (const line of lines) expect(line).toMatch(/passes priority(?: \/ phase)?\.`$/);
  });
  it('what the suffixes said is kept for the capture', () => {
    expect(CODE).toContain("record('ai-skip', { seat, skip: 'passThroughSet', from,");
    expect(CODE).toContain("record('ai-skip', { seat, skip: 'refusalCap', refused, by: byPolicy ? 'practice' : 'model',");
  });
  it('a seat that publicly could act writes the pass line in every window its model could be asked in, asked or not', () => {
    const due = between('const passLineDue = (s, seat) =>', '\n');
    expect(due).toContain("seatIsAi(s, seat) && aiHasResponseWindow(viewFor(s, seat)) && publiclyCouldAct(s, seat);");
    const pass = between('const passPriorityFor = (side, { manual = false, noteHolder = false } = {}) =>', 'const noteStalePass = ');
    expect(pass).toContain('const passLines = folded.filter(seat => (seat !== side || noteHolder) && passLineDue(live, seat))');
    expect(pass).toContain('.map(seat => `${labelFor(seat)} passes priority.`);');
    // appended INSIDE every branch's updater (a dropped pass writes nothing), never outside one
    expect((pass.match(/withPassLines\(\{/g) || []).length).toBe(3);
    expect(pass).toContain('return withPassLines({');
    expect(pass).toContain('advanceStepFrom(withPassLines({');
    expect(pass).toContain('setGameState(prev => (dropped(prev) ? prev : withPassLines({');
    expect(pass).not.toMatch(/addLog\(/);
    // the loop's auto-pass asks for the holder's own line; a run that decided wrote its own
    const loop = between('// 0.4.0 W3 — THE PRIORITY LOOP.', '// 3A (§0.4 M11) — `spellStopsThisTurn`');
    expect(loop).toContain('const timer = setTimeout(() => passPriorityFor(holder, { noteHolder: true }), delay);');
    expect((CODE.match(/noteHolder: true/g) || []).length).toBe(1);
  });
  it('the model seats\' prompts drop bare pass lines from RECENT MOVES, then keep the last five', () => {
    expect(GEMINI).toContain("export const PASS_LINE_RE = /^\\S+ passes priority( \\/ phase)?\\.$/;");
    expect(GEMINI).toContain('export const recentMovesOf = (logHistory, n = 5) => (logHistory || []).filter(line => !PASS_LINE_RE.test(line)).slice(-n);');
    expect((GEMINI.match(/-- RECENT MOVES LOG --\n\$\{recentMovesOf\(logHistory\)\.join\('\\n'\)/g) || []).length).toBe(2);
    expect(GEMINI).not.toMatch(/logHistory\.slice\(-5\)/);
  });
});

describe('the setting — ON by default, a row in the Settings & Judge panel, a dev verb', () => {
  it("is stored under 'ai_poker_face' and reads ON unless 'false' is stored", () => {
    expect(SKIP).toContain("export const POKER_FACE_KEY = 'ai_poker_face';");
    expect(SKIP).toContain("export const pokerFaceFrom = (stored) => stored !== 'false';");
    expect(STORE).toContain('try { return pokerFaceFrom(localStorage.getItem(POKER_FACE_KEY)); } catch { return true; }');
    expect(STORE).toContain("localStorage.setItem(POKER_FACE_KEY, next ? 'true' : 'false');");
  });
  it('the row sits in "The table" beside the response windows, labelled and explained', () => {
    expect(ROW).toContain('data-cm-setting="pokerFace"');
    expect(ROW).toContain('>AI poker face</span>');
    expect(ROW).toContain("'AI seats pause as if deciding even when they have nothing to do, so how fast they pass never reveals their hand. Turn off for faster AI turns.'");
    expect(ROW).toContain('useSyncExternalStore(subscribePokerFace, readPokerFace, readPokerFace)');
    const table = SRC.slice(SRC.indexOf('<div data-cm-table-settings="1"'), SRC.indexOf('{debugCapture && ('));
    expect(table.indexOf('<PokerFaceSetting />')).toBeGreaterThan(table.indexOf("key: 'responsePolicy', label: 'Response windows'"));
  });
  it('Tabletop reads it where it is used, through the store; the dev verb reads and sets it', () => {
    expect(CODE).toContain('const pokerFaceTiming = (s = gameStateRef.current || gameState) => humanAtTable(s) && readPokerFace();');
    expect(CODE).toContain('pokerFace: (on) => (on === undefined ? readPokerFace() : writePokerFace(on)),');
    expect(CODE).not.toMatch(/localStorage\.(?:get|set)Item\(['"]ai_poker_face/);
  });
});

describe('L2 — its own turn: a skipped window thinks like a decision', () => {
  const fn = between('const triggerAiDecision = async', '  const handleCompleteLibrarySearch');
  const branch = fn.slice(fn.indexOf('const skip = aiDecisionSkipOf(currentState, seat);'), fn.indexOf('const gen = tableGenRef.current;'));
  it('only when the poker face is on and the seat publicly could act; then the thinking state, a drawn pause, the window re-checked', () => {
    expect(branch).toContain('if (pokerFaceTiming(real) && publiclyCouldAct(real, seat)) {');
    expect(branch).toContain('setThinkingSeat(seat);');
    expect(branch).toContain('setIsAiThinking(true);');
    expect(branch).toContain("const ms = pokerFaceMs(seat, 'turn', { realWait: delayFor('stagger', transitionInvolvesHuman(real)) });");
    expect(branch).toContain('const held = await pokerFaceWait(seat, ms, s => `${turnKeyOf(s)}:${s?.currentPhase}:${s?.priorityPlayer}:${(s?.stack || []).length}`);');
    expect(branch).toContain('if (tableGenRef.current !== faceGen) return;');
    expect(branch).toContain('if (!held) { setIsAiThinking(false); return; }');
    // …and then the SAME pass a model's pass takes
    expect(branch.indexOf("executeAiActionList([{ type: 'PASS_PHASE' }], { seat });")).toBeGreaterThan(branch.indexOf('if (!held)'));
  });
  it('every real decision\'s duration — thinking state up to the list applied — is what the pauses are drawn from', () => {
    const real = fn.slice(fn.indexOf('const gen = tableGenRef.current;'));
    expect(real).toContain('const thinkFrom = Date.now();');
    const noted = real.indexOf("noteThinkTime(seat, 'turn', Date.now() - thinkFrom);");
    expect(noted).toBeGreaterThan(real.indexOf('await queryGeminiAi('));
    expect(noted).toBeLessThan(real.indexOf('executeAiActionList('));
  });
});

describe('L3 — response windows: a window not asked is shown as an asked one', () => {
  const loop = between('// 0.4.0 W3 — THE PRIORITY LOOP.', '// 3A (§0.4 M11) — `spellStopsThisTurn`');
  const resp = between('const runAiResponse = async', '  // Phase controller.');
  it('the loop arms the poker face after the ask gate, with the ask\'s own pre-delay, before the silent auto-pass', () => {
    const ask = loop.indexOf("const timer = setTimeout(() => runAiResponse({ seat: holder }), delayFor('response', transitionInvolvesHuman(gameState)));");
    const face = loop.indexOf('if (!aiRespondingRef.current && pokerFaceTiming(gameState) && passLineDue(gameState, holder)) {');
    const auto = loop.indexOf('trace(`${tag} auto-pass armed`);');
    expect(ask).toBeGreaterThan(-1);
    expect(face).toBeGreaterThan(ask);
    expect(auto).toBeGreaterThan(face);
    expect(loop).toContain("const timer = setTimeout(() => runAiResponse({ seat: holder, faceOnly: true }), delayFor('response', transitionInvolvesHuman(gameState)));");
    expect(loop).toContain('trace(`${tag} poker face armed`);');
    // still behind the response-run guard (G1): a run in flight is waited on, never doubled
    expect(loop.indexOf('if (responseRunHolds(aiRunRef.current, gameState, holder, tableGenRef.current)) {')).toBeLessThan(face);
  });
  it('the fold never takes a seat the poker face shows deciding', () => {
    const fold = between('const foldablePass = (s, seat) => {', '\n  };\n');
    expect(fold).toContain('if (pokerFaceTiming(s) && passLineDue(s, seat)) return false;');
    expect(fold).not.toMatch(/gameState\b|Ref\.current/);
  });
  it('runAiResponse holds the window through the same flags and generation, and passes with the asked window\'s line', () => {
    expect(resp).toContain("const runAiResponse = async ({ seat = 'ai', faceOnly = false } = {}) => {");
    expect(resp).toContain("const modelDecides = seatHasModel(seat) && !(responsePolicy === 'practice-for-responses' && real?.activePlayer !== seat);");
    const hold = resp.slice(resp.indexOf('const faceHold = async () => {'), resp.indexOf('if (faceOnly) {'));
    expect(hold).toContain('if (!pokerFaceTiming(real) || !publiclyCouldAct(real, seat)) return true;');
    expect(hold).toContain("pokerFaceMs(seat, 'response', { model: modelDecides })");
    expect(hold).toContain('const held = await pokerFaceWait(seat, ms, s => `${responseWindowKey(s, seat)}:${s?.priorityPlayer}`);');
    expect(hold).toContain('if (tableGenRef.current !== gen) return false;');
    expect(hold).toContain('if (!held) setIsAiThinking(false);');
    const only = resp.slice(resp.indexOf('if (faceOnly) {'), resp.indexOf("if (!byPolicy) noteLlmCall(seat, 'response');"));
    expect(only).toContain('if (!(await faceHold())) return;');
    expect(only).toContain('addLog(`${labelFor(seat)} passes priority.`);');
    expect(only).toContain('passPriorityFor(seat);');
    expect(only).not.toMatch(/noteLlmCall|noteThinkTime|queryAiResponse|generateDummyResponse/);
  });
  it('a window the practice actor answers for a model seat (not its concern) is held for a model\'s pause first; only real decisions are timed', () => {
    const held = resp.indexOf('if (byPolicy && modelDecides && !(await faceHold())) return;');
    expect(held).toBeGreaterThan(resp.indexOf('if (refused >= (byPolicy ? 3 : 2)) {'));
    expect(held).toBeLessThan(resp.indexOf('generateDummyResponse(liveFor(seat))'));
    expect(resp).toContain('const decided = !byPolicy || !seatHasModel(seat);');
    expect(resp).toContain("if (decided) noteThinkTime(seat, 'response', Date.now() - thinkFrom);");
    expect(resp.indexOf("if (decided) noteThinkTime(")).toBeLessThan(resp.indexOf('executeAiActionList(actions, { isResponse: true, seat });'));
  });
});

describe('a pause can never hold the table', () => {
  it('it ends on the same board and window, or stands down; undo, the judge\'s rewind, a dev load and a fed list end it at once', () => {
    const wait = between('const pokerFaceWait = (seat, ms, windowOf) => new Promise(resolve => {', '\n  });\n');
    expect(wait).toContain('const gen = tableGenRef.current;');
    expect(wait).toContain('stop(tableGenRef.current === gen && !!now && !now.gameOver && !pendingDecisionOf(now) && windowOf(now) === key);');
    expect(wait).toContain('aiSkipRef.current.faceWaits = { ...aiSkipRef.current.faceWaits, [seat]: stop };');
    expect(wait).toContain('clearTimeout(timer);');
    expect((CODE.match(/stopPokerFaces\(\);/g) || []).length).toBe(4);
    expect(between('const handleUndoLastAction = () => {', '\n  };\n')).toContain('stopPokerFaces();');
    expect(between('const handleApplyJudgeCorrection = (steps) => {', '\n  };\n')).toContain('stopPokerFaces();');
    const load = CODE.slice(CODE.indexOf('stopPokerFaces();\n        aiSkipRef.current = {'));
    expect(load).toMatch(/^stopPokerFaces\(\);\n {8}aiSkipRef\.current = \{ passThrough: \{\}, counts: \{\}, noted: null, thinkTimes: \{\}, faceWaits: \{\} \};/);
  });
  it('the durations are kept in the existing pass-through ref, per seat and kind, and start over with a new board', () => {
    const note = between('const noteThinkTime = (seat, kind, ms) => {', '\n  };\n');
    expect(note).toContain('[kind]: withThinkTime(bySeat[kind], ms)');
    expect(CODE).toContain('pokerFaceDelay((aiSkipRef.current.thinkTimes[seat] || {})[kind], pokerFaceFallback({ model, realWait }));');
    expect(CODE).toContain('const aiSkipRef = useRef({ passThrough: {}, counts: {}, noted: null, thinkTimes: {}, faceWaits: {} });');
  });
  it('the timing half needs a human seated; the log half does not', () => {
    expect(CODE).toContain('humanAtTable(s) && readPokerFace()');
    expect(between('const passLineDue = (s, seat) =>', '\n')).not.toMatch(/pokerFace/);
  });
});
