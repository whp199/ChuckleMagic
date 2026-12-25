// 3A — a source-reading pin on Tabletop.jsx (four-seat series, wave 3; plan
// §0.4 M15, §10.7, §13.3 rule 12, architecture rule 11).
//
// The component has no DOM runner; what its tests can pin is the TEXT: that
// the loop's gate and the autosave gate read the ONE list of request slots
// through `hasPendingSlot`, that no fixed AI delay is left inline (every one
// goes through `delayFor(kind)` and every kind is in the table), that the
// 0.8.0 mirror calls are gone (the transposition serves every seat), and
// that the rule-11 guards on the pass and the step timers are wired.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// 5A — the shim (`TABLE_DELAYS`) is gone; the one table is `pacing.DELAYS`
// and the kinds Tabletop arms a timer for are `TRANSITION_KINDS`.
import { DELAYS, TRANSITION_KINDS } from '../pacing';

const TABLE_DELAYS = Object.fromEntries(TRANSITION_KINDS.map(kind => [kind, DELAYS[kind]]));

const SRC = readFileSync(fileURLToPath(new URL('../../components/Tabletop.jsx', import.meta.url)), 'utf8');
const TAPPLAN = readFileSync(fileURLToPath(new URL('../../engine/tapPlan.js', import.meta.url)), 'utf8');
const between = (from, to) => {
  const a = SRC.indexOf(from);
  expect(a, `anchor "${from}"`).toBeGreaterThan(-1);
  const b = SRC.indexOf(to, a);
  expect(b, `anchor "${to}" after "${from}"`).toBeGreaterThan(a);
  return SRC.slice(a, b);
};

describe('3A — Tabletop.jsx reads the one list of request slots (§0.4 M15)', () => {
  it('priority and autosave use shared request helpers; no slot is spelled out beside them', () => {
    // 4A — the closing anchor moved. The two GATE prompts this predicate
    // also waits on used to be named here (`|| !!payGatePrompt ||
    // !!mayGatePrompt`); they are now the `gates: true` entries of
    // `COMPONENT_PROMPTS`, the ONE list of component prompts that
    // `isSafeToSave` and 4A's `closePromptsFor` read too (§0.4 M20), so the
    // predicate names no prompt either. `pending-slots-source.test.js` pins
    // that half; this test keeps pinning the state-carried half.
    const gate = between('const pendingDecisionOf = (s) =>', '|| anyComponentPrompt(spec => spec.gates);');
    expect(gate).toContain('hasPendingSlot(s)');
    expect(gate).not.toMatch(/pending(Discard|Look|KeepSacrifice|CardPick|Land|Tax|Ward|AsEnters|Player)/);
    const save = between('const isSafeToSave = Boolean(gameState)', '&& !activeBlockingCreatureId');
    expect(save).toContain('canRestorePendingRequests(gameState)');
    expect(save).not.toMatch(/gameState\.pending/);
    expect(SRC).not.toMatch(/import \{[^}]*\bPENDING_REQUEST_SLOTS\b/);   // the list is read in services/tableSeats.js, not here
  });
});

describe('3A — every AI delay comes from the table (§10.7, rule 12)', () => {
  // The literal timeouts that are NOT AI pacing and may stay: 0 / 16 / 50 /
  // 80 ms yields to the next tick (the resolver re-entry, the dev API's
  // settle polls), the 250 ms drag-click swallow (a pointer gesture, 0.7.6
  // V0) and the 500 ms autosave debounce.
  const YIELDS = new Set([0, 16, 50, 80, 250, 500]);
  it('no setTimeout in the component carries a literal delay other than a tick yield or the autosave debounce', () => {
    const literals = [];
    for (const line of SRC.split('\n')) {
      const inline = line.match(/setTimeout\((?:[^()]|\([^()]*\))*,\s*(\d+)\s*\)/);
      if (inline) literals.push({ ms: Number(inline[1]), line: line.trim() });
      const closing = line.match(/^\s*\},\s*(\d+)\);\s*$/);
      if (closing) literals.push({ ms: Number(closing[1]), line: line.trim() });
    }
    const offenders = literals.filter(l => !YIELDS.has(l.ms));
    expect(offenders, offenders.map(o => o.line).join('\n')).toEqual([]);
    expect(literals.length).toBeGreaterThan(0);
  });
  it('every delayFor(kind, …) names a kind in the table, and every transition kind in the table is used', () => {
    // 5A — changed on purpose: every call now carries a SECOND argument, the
    // per-transition `involvesHuman` flag (§10.7), so the kind is followed by
    // a comma rather than the closing paren, and the component's wrapper is
    // `delayFor(kind, involvesHuman)` over `pacing.delayFor` (imported as
    // `pacedDelay` so this regex never reads the pure module's call as a
    // dynamic kind).
    const code = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const used = new Set([...code.matchAll(/\bdelayFor\('([A-Za-z]+)'[,)]/g)].map(m => m[1]));
    const dynamic = [...code.matchAll(/\bdelayFor\(([^')][^)]*)\)/g)].map(m => m[1]).filter(a => a !== 'kind');
    for (const kind of used) expect(Object.keys(TABLE_DELAYS), `delayFor('${kind}')`).toContain(kind);
    // the two dynamic reads (the mulligan seat and the pass) pick between named kinds
    expect(dynamic.length).toBe(2);
    for (const kind of Object.keys(TABLE_DELAYS)) expect(SRC, `TABLE_DELAYS.${kind} unused`).toContain(`'${kind}'`);
    // …and the flag is never left to its default: every call site says whether the human is in the transition.
    expect((code.match(/\bdelayFor\('[A-Za-z]+'\)/g) || []).length).toBe(0);
    expect(code).toContain('import { delayFor as pacedDelay');
  });
});

describe('3A — the transposition serves every seat; the rule-11 guards are wired', () => {
  it('the 0.8.0 mirror calls are gone from the component (viewFor / fromView / swapLogLine / chairUpdate instead)', () => {
    expect(SRC).not.toMatch(/\bmirror(State|LogLine|Action)\(/);
    expect(SRC).toMatch(/\bviewFor\(/);
    expect(SRC).toMatch(/\bchairUpdate\(prev, seat, 'ai', updater\)/);
    expect(SRC).toMatch(/\bchairUpdate\(prev, seat, 'player', next\)/);   // the auto-answer's lens
  });
  it('a pass is re-checked against the committed table in every branch; a step timer applies only to its step', () => {
    const pass = between('const passPriorityFor = (side, { manual = false, noteHolder = false } = {}) =>', 'const noteStalePass = ');
    // Wave-4 fix pass (problem 1) — three branches still consult `dropped`,
    // but RESOLVE is no longer a bare ternary: it must also GATE the
    // resolution it schedules, which used to run whether the pass applied or
    // not. Two ternaries (ADVANCE_STEP, HAND_OVER) plus the guarded branch.
    expect((pass.match(/dropped\(prev\)/g) || []).length).toBe(3);            // RESOLVE, ADVANCE_STEP, HAND_OVER
    expect((pass.match(/dropped\(prev\) \? prev :/g) || []).length).toBe(2);  // ADVANCE_STEP, HAND_OVER
    expect(pass).toContain('if (dropped(prev)) { passApplied = false; return prev; }');
    expect(pass).toContain('scheduleStackResolution({ run: runsAllowed() }, 0, () => passApplied);');
    // A committed pass authorizes only this table's delayed resolution.
    // Restoring a capture keeps engine IDs, so the scheduler also checks the
    // table generation before invoking the latest resolver.
    const scheduler = between('const scheduleStackResolution = ', '  // 0.8.0 S4 — one transcript');
    expect(scheduler).toContain('const generation = tableGenRef.current;');
    expect(scheduler).toContain('setTimeout(() => {');
    expect(scheduler).toMatch(/if \(tableGenRef\.current === generation && shouldResolve\(\)\) resolveTopStackItemRef\.current\?\.\(options\)/);
    expect(pass).not.toMatch(/\n\s*setTimeout\(\(\) => resolveTopStackItemRef\.current\?\.\(\), 0\);/);
    expect(pass).toContain('passIsStale(prev, live, side)');
    expect((SRC.match(/stepStillArmed\(prev, armed\) \? advanceStepFrom\(prev\) : prev/g) || []).length).toBe(3);   // passive step, end step, empty combat step
    expect(SRC).not.toMatch(/setGameState\(advanceStepFrom\((live|gameStateRef\.current \|\| gameState)\)\)/);
  });
  it('the loop lets an idle declaration pass and the blocks window comes from blockWindowOf', () => {
    expect(SRC).toContain("hasTurnBasedAction(view, 'ai') && !idleDeclarationWindow(view, queueIdle)");
    expect(SRC).toContain('const { pendingSeat, humanInvolved } = blockWindowOf(gameState);');
    expect(SRC).toContain('const turnSeat = turnSeatOf(gameState);');
    expect(SRC).toContain('beginOpeningHandActions(prev)'); // one completion path after every seat has kept
    expect(SRC).not.toMatch(/aiMulliganState === 'kept'\) \{/);
  });
});

describe('3A (fix pass) — the queue resumes for its tagged seat; every model call is counted; the funnel keys by seat', () => {
  const code = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  it('no resume site names a seat itself: ONE resume gate, one resume path, and it reads the tag', () => {
    expect(code).not.toMatch(/executeAiActionList\(aiActionQueueRef\.current/);
    // Wave-4 fix pass (problem 6) — there were THREE resume GATES and two of
    // them read the render closure's `isAiExecuting`, the value
    // `resumeAiQueueIfIdle`'s own comment says is routinely false while a
    // queue is genuinely suspended. The library search and the Brainstorm now
    // call that gate, so exactly one site arms the timer and exactly one
    // reads `isAiExecutingRef`.
    // WAVE-5 fix pass (problem 1) — the one timer moved INTO `armQueueResume`,
    // the single-slot armer, because it is no longer the only wake-up: every
    // exit that leaves entries parked arms one too. Changed on purpose: the
    // property this line pinned — exactly ONE site schedules the resume — is
    // now pinned harder, since the slot itself makes a second schedule a
    // no-op. `resumeAiQueueIfIdle` and every run exit arm THROUGH it.
    expect((code.match(/resumeAiQueue\(\);/g) || []).length).toBe(1);                                       // armQueueResume's timer, and nothing else calls it
    // 5A — the call carries the per-transition `involvesHuman` flag now (`delayFor('queueResume', …)`).
    expect((code.match(/delayFor\('queueResume',/g) || []).length).toBe(1);                                // …scheduled in one place
    expect(code).toContain('const armQueueResume = () => {');
    // SECOND fix pass (problem 4) — changed on purpose: the slot still allows
    // only one timer, but an arm that meets it occupied is REMEMBERED rather
    // than dropped (a pending timer can bail without rescheduling, and then
    // the swallowed arm was the last one). The bare early return is gone.
    expect(code).toMatch(/if \(queueResumeRef\.current\) \{ queueResumeMissedRef\.current = true; return; \}/);
    expect(code).not.toMatch(/if \(queueResumeRef\.current\) return;/);
    expect(code).not.toMatch(/setTimeout\(resumeAiQueue,/);                                                  // no site schedules it directly any more
    expect((code.match(/resumeAiQueueIfIdle\(updated\);/g) || []).length).toBe(3);                          // the search, the Brainstorm, the look's `return` form
    expect(code).not.toMatch(/updated\.stack\.length === 0 && isAiExecuting\b/);
    // Second fix pass (problem 1) — the resume adopts every untagged entry
    // BEFORE it splits, so the objects the run is handed are the objects the
    // queue holds and ownership can be by identity.
    expect(code).toContain('const shared = adoptUntagged(queue, seat);');
    expect(code).toContain('executeAiActionList(queueForSeat(shared, seat), { seat });');
    expect(code).toContain('const owned = tagQueue(actionsList, seat);');
    expect(code).toContain('runNext(0, owned);');
    expect(code).not.toMatch(/runNext\(0, tagQueue\(/);
    expect((code.match(/untagAction\(currentQueue\[/g) || []).length).toBe(2);   // the entry and the DECLARE_ATTACK look-ahead
  });
  it('one queue, N seats, one OWNER: every queue write a run makes goes through parkQueueFor (problem 2)', () => {
    // No run may clear the shared queue wholesale: `setAiActionQueue([])`
    // destroyed another seat's parked remainder. The six writes inside
    // `executeAiActionList` (its two completions, the stack park, the two
    // PASS_PHASE exits and the shouldPause park) are `parkQueueFor(seat, …)`,
    // which re-appends every other seat's entries; the elimination flush is
    // the one other writer and it filters by the TAG (problem 3).
    //
    // Second fix pass (problem 1) — and every one of the six passes `owned`,
    // the list the run was handed: a park removes THAT, by identity, and
    // nothing else. Without it a park deleted every entry carrying the seat's
    // tag, so a response run destroyed the same seat's parked turn queue.
    //
    // WAVE-5 fix pass (problems 1 and 4) — changed on purpose, and the
    // property is stronger, not weaker. The four exits that END a run now go
    // through `parkRunExit`, which parks, sets the flag AND arms the wake-up
    // in one place (a queue flagged parked with nothing scheduled to run it
    // was the hang); the two that park ON A RESOLUTION still call
    // `parkQueueFor` directly, because the resolution is their wake-up. And
    // `owned` has no default any more, so a seventh call site cannot silently
    // fall back to the old, wrong semantics — this counts the sites, the
    // signature refuses the omission.
    const run = between('const executeAiActionList = async (actionsList', '  // Anything the opponent says');
    expect(run).not.toMatch(/setAiActionQueue\(/);
    // 0.51.0 fix pass — and a FIFTH plain one: a step that failed leaves the
    // run through the ordinary exit (the catch around `await runNext(0,
    // owned)`), instead of rejecting with the token and the flag still set.
    // 0.102 — and a sixth: a list whose plays were all refused ends without its
    // pass, and the seat is asked again (refusedPlays.js).
    expect((run.match(/parkRunExit\(seat, owned\)/g) || []).length).toBe(6);   // the two completions, the three PASS_PHASE exits and the failed step
    // Faceoff 2026-09-16 — the move-to-combat exit is a FIFTH `parkRunExit`,
    // with a remainder: the declaration and everything after it are parked
    // and the wake-up timer brings them back once the table has walked to
    // the declare-attackers step (the 2026-09-15 cut re-entered after a
    // beat and, at a pod, validated in Begin Combat).
    expect((run.match(/parkRunExit\(seat, owned, currentQueue\.slice\(index\)\)/g) || []).length).toBe(1);
    expect((run.match(/parkQueueFor\(seat, currentQueue\.slice\([^)]*\), owned\)/g) || []).length).toBe(2);   // the stack park and the shouldPause park
    expect((run.match(/parkQueueFor\(/g) || []).length).toBe(2);           // …and those two are ALL the direct parks: no park without its owner
    expect(run).not.toMatch(/setIsAiExecuting\(false\)/);                   // the flag follows what is left parked
    expect(run).toContain('cancelQueueResume();');                          // a run in flight cancels the wake-up armed for the queue
    // The exit helper itself: the park, the flag and the wake-up are one
    // decision, and `parkQueueFor` takes `owned` with no default (nit 4).
    expect(code).toContain('const parkRunExit = (seat, owned, rest = []) => {');
    expect(code).toContain('if (next.length > 0) armQueueResume(); else cancelQueueResume();');
    expect(code).toContain('const parkQueueFor = (seat, rest, owned) => {');
    expect(code).not.toMatch(/const parkQueueFor = \(seat, rest = \[\], owned = rest\)/);
    // SECOND fix pass (problem 5) — the run token is set once at the entry
    // and dropped in `parkQueueFor`, so "a run is in flight" cannot disagree
    // with "the run has left the queue".
    // 0.51.0 — the token also names a RESPONSE run's seat, which the loop
    // reads to neither re-ask nor pass for that seat mid-response.
    // 0.51.0 fix pass — and the WINDOW it is answering (`responseRunHolds`).
    expect(run).toContain('const run = { gen, owned, responseSeat: isResponse ? seat : null,');
    expect(run).toContain('aiRunRef.current = run;');
    expect((code.match(/aiRunRef\.current = null;/g) || []).length).toBe(1);
    expect(between('const parkQueueFor = (seat, rest, owned) => {', "  // Wave-5 fix pass (problem 1) — a RUN'S EXIT"))
      .toContain('aiRunRef.current = null;');
    // Second fix pass (problem 2) — the flush reads EVERY tag. `queueSeatOf`
    // names the FIRST tagged entry and `parkedQueue` puts the parking seat's
    // own remainder first, so a departed seat hides behind a live one.
    const flush = between('// Wave-4 fix pass (adversarial review of 3A, problem 3)', '}, [gameState?.seats]);');
    expect(flush).toContain('const { queue: rest, departed } = flushDepartedSeats(queue, gameState, aiQueueSeatRef.current);');
    expect(flush).toContain('if (departed.length === 0) return;');
    expect(flush).toContain('aiQueueSeatRef.current = queueSeatOf(rest, defaultQueueSeat(gameState));');
    expect(flush).not.toMatch(/isEliminated\(gameState, seat\)/);
    expect(flush).not.toMatch(/: 'ai';/);                                   // never re-point the ref at a seat that may have left
    // Wave-5 fix pass (problem 1) — the survivor's remainder is ARMED, not
    // just flagged: this exit is the third of the three that could leave
    // `isAiExecuting` true for a queue nothing was scheduled to run.
    expect(flush).toContain('if (rest.length > 0) armQueueResume(); else cancelQueueResume();');
  });
  it('SECOND fix pass (problem 7): every exit of a run is an ACCOUNTED-FOR exit — the counts above are the whole set', () => {
    // The counts in the test above say "there are four `parkRunExit` sites and
    // two direct parks". They do NOT say those are all the ways out of
    // `runNext`, and problem 1 was precisely an exit that armed nothing — so
    // an eighth exit added later would regress it silently while every count
    // above still passed. This is the missing assertion: enumerate every way
    // control leaves the run and require each one to be classified.
    //
    // Two kinds of exit exist and both are safe by construction:
    //   · a bare `return;` on its own line, which must be preceded (within
    //     four code lines) by `parkRunExit(` — park, flag and ARM — or by
    //     `parkQueueFor(seat, currentQueue.slice(` — a park ON a resolution,
    //     whose wake-up is that resolution — or by `runNext(`, which is not
    //     an exit at all but the tail call after a validator refusal.
    //   · `if (tableGenRef.current !== gen) return;`, the dev `load` verb's
    //     guard: the verb clears the queue and both flags itself, so there is
    //     nothing left to schedule.
    const run = between('const executeAiActionList = async (actionsList', '  // Anything the opponent says');
    const lines = run.split('\n');
    const guards = lines.filter(l => /^\s*if \(tableGenRef\.current !== gen\) return;\s*$/.test(l));
    expect(guards.length).toBe(4);                     // the top of runNext, the two awaits (the move-to-combat await left on 2026-09-16: the walk parks instead) and, 0.101, the commit of an action that failed to draw
    // 0.101 — by-hand work holds the run in ONE place, which parks through
    // `parkRunExit`; the two awaits go back there instead of leaving.
    expect(run).toMatch(/if \(byHandTask\(gameStateRef\.current\)\) \{\n\s*endUndoGroup\(\);\n\s*parkRunExit\(seat, owned, isResponse \? \[\] : currentQueue\.slice\(index\)\);\n\s*return;/);
    expect(lines.filter(l => /^\s*if \(byHandTask\(gameStateRef\.current\)\) \{ await runNext\(index, currentQueue\); return; \}/.test(l))).toHaveLength(2);
    const code_ = (l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && l.trim() !== '';
    const unclassified = [];
    lines.forEach((line, i) => {
      if (!/^\s*return;\s*$/.test(line)) return;
      const before = lines.slice(0, i).filter(code_).slice(-4).join('\n');
      const ok = before.includes('parkRunExit(')
        || /parkQueueFor\(seat, currentQueue\.slice\(/.test(before)
        || /\brunNext\(/.test(before);
      if (!ok) unclassified.push(`${i + 1}: ${line.trim()} after\n${before}`);
    });
    expect(unclassified).toEqual([]);
    // And there is no OTHER shape of exit. The ONE `return <value>;` in the
    // region belongs to the `setSeatState` updater inside `flushSync` — a
    // nested pure function, not a way out of the run — and it is listed here
    // so that a second one has to be justified rather than slipped in.
    // 0.51.0 fix pass — and the attackers hand-over's updater, another
    // nested pure function (the seat's pass in declare attackers, CR 508.2).
    // 0.102 — and the answer of `asksAgain`, a helper declared before the run.
    expect(lines.filter(l => /^\s*return .+;\s*$/.test(l) && !/=>/.test(l)))
      .toEqual(['        return noted(action === PASS_RESULT.ADVANCE_STEP ? progressPhase(state) : state);', '      return again;', '          return res.state;']);
    expect(run).not.toMatch(/\bthrow\b/);
  });
  it('SECOND fix pass (problems 4 and 5): a swallowed wake-up is remembered, and one is refused while the run still owns the queue', () => {
    // problem 3 — the stop's "commit-time re-check" this test used to pin is
    // GONE, deliberately, and the pin with it. It compared `prev.stack`'s top
    // against an id computed from `prev.stack`'s top one line above, so it
    // could never fail; the previous pass normalised its `undefined`/`null`
    // mismatch and pinned a branch the table cannot reach in the false
    // direction. The `?? null` contract lives in `noteSpellStopSeen`, which
    // owns it, and table-seats.test.js pins it there.
    expect(code).not.toMatch(/\?\.instanceId \?\? null\) !== instanceId/);
    expect(code).toContain('const { seen, counted } = noteSpellStopSeen(record, prev, side);');
    // problem 4 — the single slot swallows arms; the pending timer must hand
    // a swallowed one on when it cannot run the queue itself.
    expect(code).toContain('if (queueResumeRef.current) { queueResumeMissedRef.current = true; return; }');
    expect(code).toContain('if (missed && (gameStateRef.current?.stack || []).length > 0) { armQueueResume(); return; }');
    expect(between('const cancelQueueResume = () => {', 'const aiRunOwnsQueued'))
      .toContain('queueResumeMissedRef.current = false;');                  // a cancelled wake-up carries no arm forward
    // problem 5 — and the timer refuses to hand a run's own entries to a
    // second run. The gate is the overlap, not "any run": a RESPONSE run's
    // list is in no queue, so nothing about that beat changes.
    expect(code).toContain('if (aiRunOwnsQueued()) { armQueueResume(); return; }');
    expect(code).toContain('const aiRunOwnsQueued = () => runOwnsQueued(aiRunRef.current, aiActionQueueRef.current, tableGenRef.current);');
    expect(code).toMatch(/import \{[^}]*\brunOwnsQueued\b/s);   // the predicate is pure and pinned in table-seats.test.js
  });
  it('the mulligan modal asks mulliganBottomCount for every "how many go to the bottom" (problem 9)', () => {
    expect(code).not.toMatch(/MulliganCount - 1/);
    expect((code.match(/mulliganBottomCount\(/g) || []).length).toBe(11);   // 3 commit paths + 8 display/enable sites (0.101.0: what keeping costs is services/openingText.js's, which asks it too)
  });
  it('every query site notes a model call at request time — actor, response, enactor and the three chat sites (6B’s four kinds)', () => {
    const sites = ['queryGeminiAi(', 'queryAiResponse(', 'queryAiEnactor(', 'queryAiChat('];
    const calls = sites.reduce((n, s) => n + (code.split(s).length - 1), 0);
    expect(calls).toBe(6);
    expect((code.match(/\bnoteLlmCall\(/g) || []).length).toBe(calls);
    for (const kind of ['actor', 'response', 'enactor', 'chat']) expect(code).toContain(`'${kind}')`);
    expect(code).toContain("noteLlmCall(asSeat(itemToResolve.controller, 'player'), 'enactor');");
    expect(code).toContain("noteLlmCall(seat, 'chat');");
    expect(code).toContain('llmCallsByKind');
  });
  it('the auto-answer’s seat comes from answeringSeatOf in both places (the effect and the answerer) — the lens is refused for the tax and the ward there', () => {
    expect((code.match(/answeringSeatOf\((gameState|real), \{ componentPromptOpen \}\)/g) || []).length).toBe(2);
    expect(code).not.toMatch(/openPromptOf\(/);
    expect(code).toContain('if (answering?.refused) {');
  });
  it('the resolution funnel keys a look and a chosen item’s bin by seat; the revealed-hand predicates read every other seat’s field', () => {
    expect(code).not.toMatch(/'playerGraveyard' : 'aiGraveyard'/);
    expect(code).not.toMatch(/libraryOwner === 'ai'/);
    expect(code).toContain("const lookOwner = asSeat(request.libraryOwner, 'player');");
    expect(code).toContain("const chooseGraveKey = zoneKey(asSeat(itemToResolve.controller, 'ai'), 'Graveyard');");
    expect(code).toContain("isAiHandRevealed({ playerBattlefield: fieldsOfOthers('ai'), aiHand: gsAiHand })");
    expect(code).toContain("isPlayerHandRevealed({ playerBattlefield: gsPlayerBf, aiBattlefield: fieldsOfOthers('player') })");
  });
});

/**
 * 0.9.2 fix pass — THE REFUSAL LINE, AND THE GATE THAT READS IT.
 *
 * A cross-artifact contract, so it is pinned from both ends in one place: the
 * component writes one validator-refusal line, and `scripts/drive-aivai.mjs`
 * decides whether a pod drive passes by matching it. The four-seat gate failed
 * about one run in five because the two disagreed about the seat token — the
 * component hard-coded `AI` for every seat (and the auto-answer's lens could
 * then rewrite that `AI` to `PLAYER` on its way into the log), while the
 * driver's allowlist matched only the literal `AI`. Neither half is allowed to
 * drift back on its own.
 */
describe('0.9.2 fix pass — the validator refusal names the acting seat, and the pod gate matches every seat', () => {
  const DRIVER = readFileSync(fileURLToPath(new URL('../../../scripts/drive-aivai.mjs', import.meta.url)), 'utf8');

  it('the component writes the refusal through ONE seat-aware helper — no bare setGameState, no pasted label', () => {
    // 0.51.0 fix pass 2 — and that helper no longer writes to the table at
    // all: a refusal is the refused seat's alone (its next prompt and the
    // capture — `noteRefusals`), relabelled there with the ACTING seat's own
    // transposition, never through whatever chair a lens is holding.
    expect(SRC).toContain('const noteRejection = (reason) => noteRefusals(seat, [refusalNote(reason)]);');
    expect(TAPPLAN).toContain('export const refusalNote = (reason) => `[Validator] Rejected AI action: ${reason}`;');
    expect(SRC).toContain("const real = fresh.map(line => (seat === 'ai' ? line : swapLogLine(line, seat, 'ai')));");
    // One `[Validator] Rejected` string left in the file: the enactor's
    // mutation refusal, which is not a seat's action (and names a card on
    // the stack, which is public).
    expect((SRC.match(/\[Validator\] Rejected/g) || []).length).toBe(1);
    expect((SRC.match(/\[Validator\] Rejected AI action/g) || []).length).toBe(0);
    expect((SRC.match(/noteRejection\(/g) || []).length).toBe(2);   // the queue's two refusal sites, and no third writer
    // The line is written in the VIEW's vocabulary (`AI`), because the reason
    // beside it comes from `validateAiAction(liveFor(seat), …)` and is in the
    // view's vocabulary too; `chairUpdate` relabels the whole line for the
    // real table. A `labelFor(seat)` pasted in here would be swapped a second
    // time and arrive inverted.
    expect(SRC).not.toMatch(/\[Validator\] Rejected \$\{/);
  });

  it('the pod gate’s allowlist matches that line at EVERY seat, not only at AI', () => {
    // 0.51.0 fix pass 2 — read from the dev `refusals` verb, not the game log
    expect(DRIVER).toContain('window.__chuckle?.do?.refusals?.()');
    expect(SRC).toContain('refusals: () => [...(aiSkipRef.current.refusalLog || [])],');
    const re = DRIVER.match(/^const KNOWN_REJECTION_RE = (\/.*\/);$/m);
    expect(re, 'KNOWN_REJECTION_RE is declared on one line').toBeTruthy();
    const known = new RegExp(re[1].slice(1, -1));
    const line = (label) => `[Validator] Rejected ${label} action: ACTIVATE_ABILITY: "Chittering Witch"'s ability targets creature, and no target was named.`;
    for (const label of ['AI', 'AI2', 'AI3', 'PLAYER']) {
      expect(known.test(line(label)), label).toBe(true);
    }
    // …and it is still an allowlist for THAT refusal alone: a different
    // refusal at the same seat is a real finding and must stay unmatched.
    expect(known.test('[Validator] Rejected AI2 action: CAST_SPELL: "Pacifism" can\'t enchant "Serra Angel".')).toBe(false);
  });
});

// 5A fix round 1 (verifier 1, problems 2–4) — a pod's conversation keys on
// the table AS SEATED, a departed seat never speaks, and the greeting audit
// is reset and deduped. The step adds no behaviour tests by design (its
// gates are the drivers); these pin the three lines the fix rests on so a
// later edit cannot quietly put the live count back.
describe('5A fix round 1 — a pod stays a pod in the table talk', () => {
  const code = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  it('every pod-only talk rule asks isPodTable (seated count) — no talk site keys on the live count', () => {
    expect(code).toMatch(/const isPodTable = \(st\) => !!st && seatsOf\(st\)\.length > 2;/);
    for (const fn of ['const replyAcrossTable = ', 'const handleChatSend = ', 'const maybeTaunt = ']) {
      const body = between(fn, '\n  };\n');
      expect(body, fn).toContain('isPodTable(st)');
      expect(body, fn).not.toMatch(/liveSeats\(st\)\.length > 2/);
    }
    // `talkAllowance` decides on the seated size everywhere it is asked.
    const calls = code.match(/talkAllowance\(talkRecordRef\.current, \{[^}]*\}\)/g) || [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const call of calls) expect(call).toContain('liveSeats: talkTableSize(st)');
  });
  it('maybeTaunt refuses a speaker that has left the game, whichever branch chose it', () => {
    const body = between('const maybeTaunt = ', '\n  };\n');
    expect(body).toContain('if (!speakerSeat || !st || isEliminated(st, speakerSeat)) return;');
  });
  it('a pod greeting resets the audit in place and records a seat once', () => {
    const body = between('if (setupData.pod) {', '} else {');
    expect(body).toContain('Object.assign(chatAuditRef.current, emptyChatAudit());');
    expect(body).toContain("if (audit.chain.some(e => e.kind === 'greeting' && e.seat === seat)) return;");
  });
});

// 5A fix round 2 (verifiers 1 and 2, problems 1–5 and 8) — the lane props a
// pod hands `React.memo(SeatLane)` keep their identity per state object, the
// pacing keys its pod default on the table as seated, a taunt names the seat
// it is about, the crosshair dims a lane with nothing to click, the rail
// counts a stack, and the dev API sees and answers a parked player choice.
// Source pins again: the behaviour gates are the drivers (the four-seat
// drive's `__chuckle.perf.rendersByLane` is where the memo is measured).
describe('5A fix round 2 — what a lane\'s memo compares, and the pod rules that key on the seated table', () => {
  const code = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  const LANE = readFileSync(fileURLToPath(new URL('../../components/SeatLane.jsx', import.meta.url)), 'utf8');
  it('every fixed delay keys the pod default on the seated count — no pacing site reads the live count', () => {
    const body = between('const delayFor = (kind, involvesHuman = true) => pacedDelay(kind, {', '});');
    expect(body).toContain('liveSeats: seatsOf(gameStateRef.current || gameState).length');
    expect(code).not.toMatch(/liveSeats: liveSeats\(/);
    // the reply delay too (the talk sites already decided on `talkTableSize`)
    expect(code).toMatch(/replyDelay\(`\$\{seat\}\|\$\{turn\}\|\$\{heard\}`, \{ speed: tableSpeedRef\.current, involvesHuman: true, liveSeats: talkTableSize\(st\) \}\)/);
  });
  it('the popover rows, the "out" view and the choose-player prompt are cached per state object, and the prompt answers through the stable bag', () => {
    expect(code).toContain('const laneViewCache = new WeakMap();');
    expect(code).toContain('const laneViews = laneViewsFor(gameState);');
    expect(code).toContain('const cmdRowsOf = (seatId) => cachedView(laneViews.cmdRows, seatId, () => {');
    expect(code).toContain('cmdRows: cmdRowsOf(seatId),');
    expect(code).toContain("cmdRows={podSized ? cmdRowsOf('player') : null}");
    expect(code).toContain('const promptFor = (seatId) => cachedView(laneViews.prompt, seatId, () => (playerPrompt');
    expect(code).toContain('onPick: () => laneHandlers.choosePlayer(seatId),');
    expect(code).not.toContain('onPick: () => handlePlayerChoice(seatId)');
    expect(code).toContain('const eliminatedViewOf = (seatId, rec) => cachedView(laneViews.eliminated, seatId, () => (rec');
    // no inline `|| []` / `|| { … }` fallback in the props a pod lane takes
    const props = between('  const laneProps = (seatId) => {', '\n  };\n');
    for (const [key, zone] of [['library', 'Library'], ['graveyard', 'Graveyard'], ['exile', 'Exile'], ['hand', 'Hand'], ['field', 'Battlefield']]) {
      expect(props, key).toContain(`${key}: gameState[zoneKey(seatId, '${zone}')] || EMPTY_LIST`);
    }
    expect(props).toContain("commandZone: gameState[zoneKey(seatId, 'CommandZone')] || EMPTY_COMMAND_ZONE");
    expect(props).not.toMatch(/\|\| \{ inZone/);
  });
  it('a taunt is addressed to the seat the event is about, and only in a pod', () => {
    const body = between('const maybeTaunt = ', '\n  };\n');
    expect(body).toContain('const to = pod && facts.about && facts.about !== speakerSeat && seatsOf(st).includes(facts.about) ? facts.about : null;');
    expect(body).not.toContain('facts.about || null');
    expect((body.match(/\{ kind: 'taunt', to \}/g) || []).length).toBe(2);
    // the watcher names it: the wipe's caster, the commander's owner, the low seat
    expect(code).toMatch(/maybeTaunt\('boardWipe', [^)]*about: gameState\.activePlayer \}\)/);
    expect(code).toMatch(/maybeTaunt\('commanderCast', [^)]*about: casters\[0\] \}\)/);
    expect(code).toMatch(/maybeTaunt\('lowLife', [^)]*about: 'player' \}\)/);
  });
  it('the dev API sees a parked player choice, answers it, and load() drops the previous game\'s departure stamps', () => {
    const prompt = between('      prompt: () => {', '\n      },\n');
    expect(prompt).toContain("return { kind: 'playerChoice', source: pc.sourceCardName");
    expect(code).toContain('      choosePlayer: (seat) => {');
    const load = between('      load: async (spec) => {', 'closeComponentPrompts();');
    expect(load).toContain('delete kept.eliminated;');
    expect(load).toContain('delete kept.spectating;');
    expect(load).toContain('seats: reseatAll(seated)');
    expect(load).toContain('player: reseat(seated.player)');
    expect(load).not.toContain('player: { ...seated.player }');
  });
  it('SeatLane dims a lane with no legal target to 0.5 in every layout, and a rail thumbnail carries its stack count', () => {
    const lane = LANE.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    expect(lane).toContain('opacity: targetCount === 0 ? 0.5 : (isActive ? 1 : 0.8)');                       // the rail
    expect(lane).toContain('opacity: targetCount === 0 ? 0.5 : (isActive ? 1.0 : (focused ? 0.9 : 0.7))');   // the lane
    expect(lane).toContain('opacity: targetCount === 0 ? 0.5 : (isActive ? 1.0 : 0.9)');                     // the column (mine, in a pod; 0.51.0: 0.9, was 0.65)
    expect(lane).toContain('{groups.map(({ rep: card, count }) => (');
    expect(lane).toContain('<span data-cm-stack-count={count} style={{');
    // …and my own lane is handed the count in a pod only
    expect(code).toContain("targetCount={podSized ? targetCountOf('player') : null}");
  });
});

// 6A (the four-seat series, wave 6; plan §10.6 items 5–7, §0.4 M25, §3
// items 24/26/31/32) — folded passes keep the capture, the trace and the
// log; the lanes off focus render less; the three player-lens blemishes.
// Source pins again (the component has no DOM runner): the engine half is
// `engine/__tests__/fold-passes.test.js`, the behaviour gates are the
// drivers and the 6A probe's numbers in the step report.
describe('6A — one commit for a round of passes: the fold keeps the capture, the trace and the log', () => {
  const code = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  const LANE = readFileSync(fileURLToPath(new URL('../../components/SeatLane.jsx', import.meta.url)), 'utf8');
  const RIBBON = readFileSync(fileURLToPath(new URL('../../components/PhaseTracker.jsx', import.meta.url)), 'utf8');
  it('passPriorityFor applies the round through foldPasses with the table\'s canPass, and nothing else in the component calls passPriority for the loop', () => {
    const pass = between('const passPriorityFor = (side, { manual = false, noteHolder = false } = {}) =>', 'const noteStalePass = ');
    expect(pass).toContain('const { state, action, folded } = foldPasses(');
    expect(pass).toContain('{ canPass: foldablePass });');
    expect(pass).toContain('noteFoldedPasses(live, folded);');
    expect(pass).not.toMatch(/\bpassPriority\(/);
    // the three branches are unchanged — the fold's `state`/`action` are the last pass's
    expect((pass.match(/dropped\(prev\)/g) || []).length).toBe(3);
    expect(code).toMatch(/import \{[^}]*\bfoldPasses\b[^}]*\} from '\.\.\/engine\/priority'/);
    // the queue's PASS_PHASE keeps its own inline pass (its log line is its own)
    expect((code.match(/const \{ state, action \} = passPriority\(base\);/g) || []).length).toBe(1);
  });
  it('canPass is the loop\'s own answer for the next holder: an AI seat, no turn-based window, no response — asked of the state, never of a render', () => {
    const fn = between('const foldablePass = (s, seat) => {', '\n  };\n');
    expect(fn).toContain('if (!seatIsAi(s, seat)) return false;');
    expect(fn).toContain('const view = viewFor(s, seat);');
    expect(fn).toContain("if (hasTurnBasedAction(view, 'ai')) return false;");
    expect(fn).toContain("if (aiHasResponseWindow(view) && canRespond(view, 'ai')) return false;");
    expect(fn).not.toMatch(/gameState\b|Ref\.current/);
  });
  // 0.51.0 — the AI poker face's LOG PARITY gave the loop's auto-pass a
  // line in a window a model could be asked in; the fold writes the same
  // lines from `passPriorityFor` (pinned in ai-poker-face-source.test.js),
  // so this helper still writes none and folded and unfolded logs agree.
  it('every folded seat gets its two trace lines and two capture entries, in order, in the loop\'s vocabulary — and NO log line of its own (§0.4 M25; the deterministic log is the gate)', () => {
    const fn = between('const noteFoldedPasses = (live, folded) => {', '\n  };\n');
    expect(fn).toContain('folded.slice(1).forEach((seat) => {');
    expect(fn).toContain('passes += 1;');
    expect(fn).toContain('const at = `${live.currentPhase}/${seat}/${passes}`;');
    expect(fn).toContain('const tag = traceTagOf(seat);');
    expect(fn).toContain('for (const why of [`loop for ${seat}`, `${tag} auto-pass armed`]) {');
    expect(fn).toContain("record('priority', { at, decision: why, stack });");
    expect(fn).toContain('(window.__chuckleTrace = window.__chuckleTrace || []).push(`${at} ${why}`);');
    expect(fn).not.toMatch(/addLog|logHistory|passes priority/);
    // the loop writes the same vocabulary through the same helper
    expect(code).toContain('const traceTagOf = (seat) =>');
    // 0.51.0 — a third reader: a response run that settles its own window
    // traces `<tag> response done — auto-pass` through the same helper.
    expect((code.match(/traceTagOf\((holder|seat)\)/g) || []).length).toBe(3);
    expect(code).toContain('trace(`${tag} auto-pass armed`);');
    expect(code).toContain('trace(`loop for ${holder}`);');
    // …and the pass counters the probe reads
    expect(fn).toContain('perf.passes.applied += folded.length;');
    expect(fn).toContain('perf.passes.folded += Math.max(0, folded.length - 1);');
  });
  it('__chuckle.perf reports ms per commit, the pass-priority commits alone and the passes, beside the lanes\' renders and the model calls', () => {
    const perf = between('const ensurePerf = () => {', '\n};\n');
    for (const field of ['rendersByLane', 'lastCommitMs', 'llmCallsByTurn', 'commitMs', 'passCommitMs', 'passes']) expect(perf).toContain(`perf.${field}`);
    expect(code).toContain('const isPassCommit = (prev, next) =>');
    expect(code).toContain('if (isPassCommit(gameStateRef.current, gameState)) {');
    expect(code).toContain('bumpMs(perf.commitMs, ms);');
    expect(code).toContain('bumpMs(perf.passCommitMs, ms);');
  });
  it('keys 1–4 ignore a keypress while any component prompt, the zone browser, the token creator, the judge modal or the settings pop-out is open (§3 item 26)', () => {
    expect(code).toContain('keyGuardRef.current = anyComponentPrompt() || judgePanelOpen || isJudgeModalOpen || tokenCreatorOpen || !!zoneBrowser;');
    const effect = between('const req = gameState?.pendingPlayerChoice;', 'laneHandlersRef.current.choosePlayer?.(seat);');
    expect(effect).toContain('if (keyGuardRef.current) return;');
  });
  it('the game-over card wears the winning seat\'s persona in a pod (or the seat that took you out), and the duel\'s one opponent at two seats (§3 item 31)', () => {
    const face = between('const gameOverFace = (() => {', '\n  })();\n');
    expect(face).toContain('if (!over || !podSized) return null;');
    expect(face).toContain('let seat = winner && seatIsAi(gameState, winner) ? winner : null;');
    expect(face).toContain("const rec = seatOf(gameState, 'player').eliminated;");
    expect(face).toContain('return seat ? getOpponent(personaFor(seat)) : null;');
    expect(code).toContain('opponent={podSized ? gameOverFace : opponent}');
  });
  it('the ribbon says "Waiting for your blocks" while the human\'s blockers window is the open one, and "AI Deciding..." otherwise (§3 item 32)', () => {
    expect(code).toContain("waitingLabel={blockConfirmSeat ? 'Waiting for your blocks' : null}");
    expect(RIBBON).toContain("{waitingLabel || 'AI Deciding...'}");
    expect(RIBBON).toContain('waitingLabel = null');
  });
  it('a pod on a short window gives the top row the larger share; the duel keeps the even split (§3 item 24)', () => {
    // 0.51.0 (fix pass) — no 300px floor (the pod lanes fit themselves), and my lane keeps 150px
    expect(code).toContain("gridTemplateRows: podLanes && viewportHeight <= 900 ? 'minmax(0, 1.5fr) auto minmax(150px, 1fr)' : '1fr auto 1fr',");
    expect(code).toContain('const onResize = () => { setViewportWidth(window.innerWidth); setViewportHeight(window.innerHeight); };');
  });
  it('a pod lane off focus and off the pointer draws LiteCards; the column layout (the duel) never does (§10.6 item 5)', () => {
    const lane = LANE.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    expect(lane).toContain("const lite = layout === 'lane' && !focused && !hovered;");
    expect(lane).toContain('{lite ? <LiteCard key={card.instanceId} card={card} live={live} onHover={handlers.hover} /> : (');
    expect(lane).toContain('function LiteCard({ card, live, onHover }) {');
    expect(lane).toContain('data-cm-card-lite="1"');
    expect(lane).toMatch(/className="card-art-img" draggable=\{false\} loading="lazy"/);
    expect(lane).toContain('onMouseEnter: () => { setHovered(true); handlers.hoverSeat?.(seatId); },');
    // the wrapper that targeting and the block lines click stays the lane's, outside the swap
    expect(lane).toContain('data-cm-card={card.instanceId}');
    // no ability compile in the lite path
    const liteFn = LANE.slice(LANE.indexOf('function LiteCard('), LANE.indexOf('const THEMES = {'));
    expect(liteFn).not.toMatch(/activatableAbilities|orphanedManaAbilities|CardWidget/);
  });
});
