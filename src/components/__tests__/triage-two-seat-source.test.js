// TRIAGE PASS, 0.9.2 — the two component-level fixes of this pass, pinned in
// the TEXT because `Tabletop.jsx` has no DOM runner. What each one does is
// pinned on applied state next door:
//
//   the keep-sacrifice Cancel  engine/__tests__/keep-sacrifice-cancel
//   the queue's falsy entry    services/__tests__/table-seats (queueForSeat /
//                              parkedQueue read a non-object entry as
//                              everybody's)
//
// Both are defects a two-player game in the SHIPPED build reaches, which is
// the only reason they are fixed in a pass whose job was triage.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
// Comment-only lines go: both subjects below are discussed at length in the
// comments above the code, in the words that would otherwise match.
const CODE = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('the keep-sacrifice modal’s Cancel answers with the engine’s one policy', () => {
  it('imports `keepSacrificePolicy` and hands it the request’s own count', () => {
    expect(CODE).toMatch(/import \{[^}]*keepSacrificePolicy[^}]*\} from '\.\.\/engine\/resolution'/);
    expect(CODE).toMatch(/onCancel=\{\(\) => handleCompleteKeepSacrifice\(keepSacrificePolicy\(\s*ksCandidates, ksSacrificing \? \{ sacrifice: ksCount \} : \{ keep: ksCount \}\)\)\}/);
  });

  it('keeps no second copy of the policy — `ksReq.keep` is not sliced anywhere', () => {
    // The reported defect in one string: the request sets `keep` to NULL on
    // the "sacrifices N of their choice" printing, so this expression
    // answered [] and a mandatory sacrifice was skipped by pressing Cancel.
    expect(CODE).not.toMatch(/slice\(0, ksReq\.keep\)/);
    // `ksCount` — the count the modal itself asks for — is the only number
    // either branch of the cancel takes.
    expect(CODE).toMatch(/const ksCount = Math\.min\(ksSacrificing \? ksReq\.sacrifice : ksReq\.keep, ksCandidates\.length\)/);
  });
});

describe('a model’s action list reaches the shared queue with no falsy entry', () => {
  /** Every `executeAiActionList(<first argument>` in the component. */
  const listArguments = [...CODE.matchAll(/executeAiActionList\(([^;]*?),\s*\{/g)].map(m => m[1].trim());

  it('both AI-decision paths filter, not just the response one', () => {
    // 3A gave the queue an OWNER per entry, and a non-object entry has none:
    // `queueForSeat` reads `tagOf(entry) ?? seat`, so every seat claims it,
    // and `parkedQueue` removes by `Set` membership, so one seat's park takes
    // another seat's copy with it. Two seats reach that with an AI in the
    // human's chair. The turn path used to hand the queue `response.actions`
    // raw while the response path already filtered.
    expect(listArguments.length).toBeGreaterThanOrEqual(3);
    // A model's raw list is never handed straight to the queue: wherever a
    // `.actions` field is read at the call, it is filtered at the call.
    const rawAtTheCall = listArguments.filter(arg => /\.actions\b/.test(arg));
    expect(rawAtTheCall.length).toBe(1);                       // `triggerAiDecision`
    rawAtTheCall.forEach(arg => expect(arg, arg).toMatch(/filter\(Boolean\)/));
    // …and the response path, which reads its list into a variable first,
    // filters it there. Both halves, so neither can be the one that forgets.
    // (0.51.0 fix pass 2 — `let`: a list that would come to nothing is emptied, `responseDryRun`)
    expect(CODE).toMatch(/let actions = \(res\.actions \|\| \[\]\)\.filter\(Boolean\)/);
  });
});
