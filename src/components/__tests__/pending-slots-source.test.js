// 4A — THE ONE-LIST PIN (four-seat series, wave 4; plan §7, §0.4 M20).
//
// Three predicates in Tabletop.jsx answer "is a decision in flight, and whose
// is it?":
//
//   pendingDecisionOf  — the priority loop's, the automation's and the pass's
//                        gate: while it is true nothing advances
//   isSafeToSave       — the autosave gate: only `gameState` is serialised,
//                        so a half-answered prompt would be dropped on resume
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
//                          reached through its two readers, `hasPendingSlot`
//                          (services/tableSeats.js) and `dropRequestsFor`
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

/** The names in `COMPONENT_PROMPTS`, read out of the source, in order. */
const componentPromptNames = () => {
  const block = declarationOf(CODE, 'COMPONENT_PROMPTS');
  return [...block.matchAll(/state:\s*'([A-Za-z]+)'/g)].map(m => m[1]);
};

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
    // carries `gates`, so the priority loop is untouched. Twenty-four now,
    // and the eighteen are still the first eighteen, in the plan's order.
    expect(names).toEqual([
      'castCostChoice', 'abilityCostChoice', 'targeting', 'manaPayment', 'modalChoice',
      'castModalChoice', 'payGatePrompt', 'mayGatePrompt', 'choicePrompt', 'manaColorChoice',
      'xLifeChoice', 'abilityPicker', 'commanderChoice', 'damageOrderPrompt', 'reorderTop',
      'brainstormState', 'librarySearch', 'attackTarget',
      'kickerPrompt', 'squadPrompt', 'multikickerPrompt', 'reanimatePick',
      'overloadChoice', 'evokeChoice'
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

  it('the two readers really do read their lists', () => {
    // `hasPendingSlot` and `dropRequestsFor` are the ONLY things that walk
    // `PENDING_REQUEST_SLOTS`; `anyComponentPrompt` is the only thing that
    // walks `COMPONENT_PROMPTS` other than the closer itself.
    expect(TABLE_SEATS).toMatch(/export const hasPendingSlot[\s\S]{0,120}PENDING_REQUEST_SLOTS/);
    expect(REQUESTS).toMatch(/export const dropRequestsFor[\s\S]{0,400}PENDING_REQUEST_SLOTS/);
    expect(declarationOf(CODE, 'anyComponentPrompt')).toContain('COMPONENT_PROMPTS');
  });

  it('each of the three predicates reaches BOTH lists, through a named reader of each', () => {
    const stateReader = /hasPendingSlot\(|dropRequestsFor\(/;
    const promptReader = /anyComponentPrompt\(|COMPONENT_PROMPTS\./;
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
    expect(body).toContain('COMPONENT_PROMPTS.forEach');
    expect(body).toContain('promptIsOpen(');
    expect(body).toContain('dropRequestsFor(');
    // It takes the SEAT, not "the human": the closer is the departure's, and
    // the departure is any seat's (CR 800.4a).
    expect(body).toMatch(/const closePromptsFor = \(seat\)/);
  });
});
