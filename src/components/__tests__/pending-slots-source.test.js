// 4A — THE ONE-LIST PIN (four-seat series, wave 4; plan §7, §0.4 M20).
//
// Three predicates in Tabletop.jsx answer "is a decision in flight, and whose
// is it?":
//
//   pendingDecisionOf  — the priority loop's, the automation's and the pass's
//                        gate: while it is true nothing advances
//   isSafeToSave       — the autosave gate: local prompts block saving;
//                        verified engine continuations can resume from state
//   closePromptsFor    — 4A's closer, run when a seat LEAVES the game
//                        (CR 800.4a). For the human's seat this is not
//                        cosmetic: the pod plays on, and one prompt left open
//                        parks the loop on `pendingDecisionOf` forever
//
// Before 4A the ~17 component prompts were spelled out in two of the three
// (in two DIFFERENT subsets), and the third did not exist. The rule now is
// that there are exactly TWO lists and no third place:
//
//   PENDING_REQUEST_SLOTS  (engine/requests.js) — the state-carried requests,
//                          reached through `hasPendingSlot`, `dropRequestsFor`,
//                          and `canRestorePendingRequests`
//   COMPONENT_PROMPTS      (Tabletop.jsx, module level) — this component's
//                          own prompts, reached through `anyComponentPrompt`
//                          or iterated directly
//
// The component has no DOM runner, so what a test can pin is the TEXT. This
// reads Tabletop.jsx and asserts that each of the three reaches BOTH lists
// through a named reader of that list, that each reader really does read its
// list, and that no individual slot or prompt name appears inside any of the
// three — which is the property that matters: adding a slot or a prompt must
// be one edit to one list, never three edits to three predicates.
//
// DEVIATION from the plan's step record, declared: the record says the three
// "each reference `PENDING_REQUEST_SLOTS` and `COMPONENT_PROMPTS`". Taken
// literally that would mean importing `PENDING_REQUEST_SLOTS` into
// Tabletop.jsx — which 3A's own source pin
// (`services/__tests__/tabletop-seats-source.test.js`) explicitly forbids
// ("the list is read in services/tableSeats.js, not here"), and which buys
// nothing: naming the constant at a call site does not make the list any
// more single. So the assertion is "reaches the list through a named reader
// of it", and the reader→list link is asserted here too, which closes the
// same hole without breaking the wave-3 pin.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PENDING_REQUEST_SLOTS } from '../../engine/requests';

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const SRC = read('../Tabletop.jsx');
// Comment-only lines are stripped for the scans below: a `;` inside a doc
// comment is not the end of a declaration, and a name mentioned in a comment
// is documentation, not a second list.
const codeOnly = (src) => src.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const CODE = codeOnly(SRC);
const TABLE_SEATS = read('../../services/tableSeats.js');
const REQUESTS = read('../../engine/requests.js');
const CAPTURE_ELIGIBILITY = codeOnly(read('../../services/captureEligibility.js'));

/** The source of one `const NAME = …;`-shaped declaration, brace-balanced. */
const declarationOf = (src, name) => {
  const start = src.indexOf(`const ${name} = `);
  expect(start, `Tabletop.jsx declares ${name}`).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '{' || ch === '(' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ')' || ch === ']') depth -= 1;
    else if (ch === ';' && depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`unterminated declaration for ${name}`);
};

/** One row per `COMPONENT_PROMPTS` entry, read out of the source, in order. */
const componentPromptEntries = () => declarationOf(CODE, 'COMPONENT_PROMPTS')
  .split('\n').filter(l => /state:\s*'/.test(l))
  .map(l => ({ name: l.match(/state:\s*'([A-Za-z]+)'/)[1], answerable: /\banswerable:/.test(l) }));

/** The names in `COMPONENT_PROMPTS`, read out of the source, in order. */
const componentPromptNames = () => componentPromptEntries().map(e => e.name);

const THE_THREE = ['pendingDecisionOf', 'isSafeToSave', 'closePromptsFor'];

describe('4A — the one list of request slots and the one list of component prompts (§0.4 M20)', () => {
  it('COMPONENT_PROMPTS is the plan\'s list, and every entry has a state, a closed value and a bag entry', () => {
    const names = componentPromptNames();
    // The §7 names, exactly. A prompt added to the component that is NOT here
    // is a prompt the eliminated seat's closer will not close.
    //
    // CHANGED in the wave-4 fix pass, and this is the reason: the plan's §7
    // list is eighteen, and the first cut of 4A left the six cast-time
    // choices out of it on the reasoning that nothing addresses them to a
    // seat. They are still the human CHAIR's modals — an eliminated human
    // keeps one on screen over the spectate banner, and `isSafeToSave` reads
    // them, so one left open stops the pod's autosave for good. None of them
    // carries `gates`, so the priority loop is untouched. Damage allocation
    // now lives in the engine's pendingResolutionChoice, not a local slot.
    expect(names).toEqual([
      'castCostChoice', 'abilityCostChoice', 'zoneTargetChoice', 'targeting', 'manaPayment', 'modalChoice',
      'castModalChoice', 'payGatePrompt', 'mayGatePrompt', 'choicePrompt', 'manaColorChoice',
      'xLifeChoice', 'abilityPicker', 'commanderChoice', 'reorderTop',
      'brainstormState', 'librarySearch', 'attackTarget',
      'kickerPrompt', 'squadPrompt', 'multikickerPrompt', 'reanimatePick',
      'overloadChoice', 'evokeChoice', 'giftChoice', 'splitFacePrompt',
      // 0.101 — the unread-card question, and the by-hand panel.
      'unreadPrompt', 'byHandPanel'
    ]);
    const block = declarationOf(CODE, 'COMPONENT_PROMPTS');
    expect([...block.matchAll(/closed:/g)]).toHaveLength(names.length);
    // Every name has a `useState` behind it and a row in the one bag the
    // list is read through — a name with no bag entry is a silent hole.
    const bag = declarationOf(CODE, 'promptBag');
    for (const name of names) {
      expect(SRC, `${name} is component state`).toContain(`const [${name}, `);
      expect(bag, `${name} is in promptBag`).toContain(`${name}: [${name}, `);
    }
  });

  it('the named readers really do read their lists', () => {
    expect(TABLE_SEATS).toMatch(/export const hasPendingSlot[\s\S]{0,120}PENDING_REQUEST_SLOTS/);
    expect(REQUESTS).toMatch(/export const dropRequestsFor[\s\S]{0,400}PENDING_REQUEST_SLOTS/);
    // Saving may retain a verified continuation, but it must still inspect
    // every registered slot. Its request enumeration uses the same registry.
    const eligibility = declarationOf(CAPTURE_ELIGIBILITY, 'canRestorePendingRequests');
    expect(eligibility).toContain('for (const spec of PENDING_REQUEST_SLOTS)');
    expect(eligibility).toContain('openRequestsOf(state).every(');
    expect(declarationOf(codeOnly(REQUESTS), 'openRequestsOf')).toContain('PENDING_REQUEST_SLOTS');
    expect(declarationOf(CODE, 'anyComponentPrompt')).toContain('COMPONENT_PROMPTS');
    // Round 3 of the fix pass — the list's SECOND named reader, so the
    // closer and the scenario loader clear the same twenty-four names.
    expect(declarationOf(CODE, 'closeComponentPrompts')).toContain('COMPONENT_PROMPTS.forEach');
    expect(declarationOf(CODE, 'closeComponentPrompts')).toContain('promptIsOpen(');
  });

  it('each of the three predicates reaches BOTH lists, through a named reader of each', () => {
    const stateReader = /hasPendingSlot\(|dropRequestsFor\(|canRestorePendingRequests\(/;
    // CHANGED in round 3 of the fix pass: `closeComponentPrompts` is the
    // list's second named reader, extracted so the scenario `load` verb can
    // stop keeping a fifth hand-written copy of the prompt names. The rule
    // this asserts is unchanged — "reaches the list through a named reader".
    const promptReader = /anyComponentPrompt\(|closeComponentPrompts\(|COMPONENT_PROMPTS\./;
    for (const name of THE_THREE) {
      const body = declarationOf(CODE, name);
      expect(body, `${name} reads PENDING_REQUEST_SLOTS`).toMatch(stateReader);
      expect(body, `${name} reads COMPONENT_PROMPTS`).toMatch(promptReader);
    }
  });

  it('no slot name and no prompt name appears inside any of the three', () => {
    const names = [...PENDING_REQUEST_SLOTS.map(s => s.key), ...componentPromptNames()];
    expect(names.length).toBeGreaterThan(20);
    for (const fn of THE_THREE) {
      const body = declarationOf(CODE, fn);
      for (const name of names) {
        // `closePromptsFor` iterates the list, so `spec.state` is how it says
        // every name at once; no literal name may appear.
        expect(body, `${fn} spells out "${name}" instead of reading the list`).not.toContain(name);
      }
    }
  });

  it('closePromptsFor closes the component prompts and drops the seat\'s parked requests', () => {
    const body = declarationOf(CODE, 'closePromptsFor');
    // CHANGED in round 3: the forEach moved one function out, into
    // `closeComponentPrompts` — the reader the scenario loader shares — and
    // the loop itself is asserted there ("the two readers really do read
    // their lists"). What matters here is that the closer reaches both lists.
    expect(body).toContain('closeComponentPrompts();');
    expect(body).toContain('dropRequestsFor(');
    // It takes the SEAT, not "the human": the closer is the departure's, and
    // the departure is any seat's (CR 800.4a).
    expect(body).toMatch(/const closePromptsFor = \(seat\)/);
  });
});

// ROUND 3 of the fix pass (the adversarial verifier's problem 3) — THE TWO
// LISTS THAT WERE STILL HIDING.
//
// The rule above is "exactly TWO lists and no third place", and the round-2
// pin only reached the three predicates. Two more hand-written copies of the
// prompt names survived it, and round 2 widened `COMPONENT_PROMPTS` from 18
// names to 24 without touching either:
//
//   · `componentPromptOpen` — a fourth list, feeding `openPromptOf` /
//     `answeringSeatOf`, i.e. WHOSE ANSWER the table is waiting on. It is the
//     `answerable` flag on the one list now.
//   · the scenario `load` verb's clear list — a fifth, which named TWELVE of
//     the twenty-four (round 3 wrote "eleven" here and in Tabletop.jsx; round
//     4's verifier counted the deleted `setX(null)` calls — twelve named,
//     twelve unnamed, twenty-four in all), so a Brainstorm, a library search
//     or a kicker question left open by one scenario stayed on screen over
//     the next. It calls `closeComponentPrompts` now.
describe('round 3 — componentPromptOpen and the scenario loader read the one list too', () => {
  it('componentPromptOpen is derived from the list, and spells out no prompt name', () => {
    const decl = declarationOf(CODE, 'componentPromptOpen');
    expect(decl).toContain('anyComponentPrompt(');
    for (const name of componentPromptNames()) {
      expect(decl, `componentPromptOpen spells out "${name}" instead of reading the list`).not.toContain(name);
    }
  });

  it('`answerable` marks EXACTLY the prompts the auto-answer has an arm for', () => {
    // THE INVARIANT. `openPromptOf` returns the component prompt ahead of
    // every state-carried slot, so a prompt reported open that `answerFor`
    // cannot answer would mask a real request behind it and stop the table.
    // The seven round 2 added — attackTarget and the six cast-time choices —
    // have no arm, which is why widening the fourth list to match the one
    // list would have been the wrong repair.
    const body = declarationOf(CODE, 'answerFor');
    const entries = componentPromptEntries();
    expect(entries).toHaveLength(28);
    expect(entries.filter(e => e.answerable)).toHaveLength(17);
    for (const { name, answerable } of entries) {
      expect(body.includes(name), answerable
        ? `${name} is marked answerable but answerFor has no arm for it`
        : `answerFor has an arm for ${name} but it is not marked answerable`).toBe(answerable);
    }
    // The seven with no arm, named, so a later step that adds one has to
    // come back here and say so.
    expect(entries.filter(e => !e.answerable).map(e => e.name)).toEqual([
      'attackTarget', 'kickerPrompt', 'squadPrompt', 'multikickerPrompt',
      'reanimatePick', 'overloadChoice', 'evokeChoice', 'giftChoice', 'splitFacePrompt',
      'unreadPrompt', 'byHandPanel'
    ]);
  });

  it('librarySearch is answerable only while `isSearchingLibrary`, and says so in the list', () => {
    // The one entry whose flag is a game-state field name rather than `true`
    // — `answerFor`'s own arm is `s.isSearchingLibrary && librarySearch?.isOpen`,
    // and the fourth list carried that conjunct by hand.
    const block = declarationOf(CODE, 'COMPONENT_PROMPTS');
    expect(block).toMatch(/state: 'librarySearch',[^\n]*answerable: 'isSearchingLibrary'/);
    expect(declarationOf(CODE, 'answerFor')).toContain('s.isSearchingLibrary && librarySearch?.isOpen');
    expect(declarationOf(CODE, 'componentPromptOpen')).toContain('gameState?.[spec.answerable]');
  });

  it('the scenario loader clears prompts through the list, not through a fifth copy', () => {
    // The `load` verb is not a `const NAME =` declaration, so it is read as
    // the slice between its own key and the `save:` verb that follows it.
    const from = CODE.indexOf('load: async (spec) => {');
    const to = CODE.indexOf("save: (name = 'captured'", from);
    expect(from, 'the scenario load verb').toBeGreaterThan(-1);
    expect(to, 'the scenario save verb after it').toBeGreaterThan(from);
    const load = CODE.slice(from, to);
    expect(load).toContain('closeComponentPrompts();');
    for (const name of componentPromptNames()) {
      const setter = `set${name[0].toUpperCase()}${name.slice(1)}(`;
      expect(load, `the loader spells out ${setter} instead of reading the list`).not.toContain(setter);
    }
  });
});
