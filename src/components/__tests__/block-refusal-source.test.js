// 4A (fix pass, round 2) — A REFUSED BLOCK REACHES THE PLAYER, ONCE
// (four-seat series, wave 4; plan §6.3, CR 509.1a / 101.4b, §0.4 R16, M27).
//
// `handleBlockAttacker` refuses three ways — the attacker is aimed at another
// seat (CR 509.1a), an earlier seat's block window is still open (CR 101.4b),
// and the block is simply illegal (flying, menace, a landwalk grant). Each
// one has to say so on screen, not only in the game log, and has to say it
// ONCE. Those two requirements pull in opposite directions inside a React
// state updater:
//
//   · a toast fired INSIDE the updater shows TWICE, because StrictMode
//     double-invokes updaters in the development build the drivers verify —
//     which is what the illegal-block message did;
//   · a toast fired outside it never shows AT ALL unless the updater has been
//     FLUSHED, because `recordHistory()` has already scheduled an update on
//     this fiber, so React skips its eager-state path and runs the updater
//     during the later render. Round 1 of this fix moved the CR 509.1a and
//     CR 101.4b toasts out without flushing and deleted them: the log line
//     was there, the toast was not, and the step's own acceptance criterion
//     ("refused with the toast") quietly stopped holding.
//
// The answer is the idiom `commitAttackers` has used since 0.6.8 N3: flush the
// updater, hoist the message, toast after. The component has no DOM runner, so
// what a test can pin is the TEXT — that the handler has that shape and that
// no `toast(` survives inside its updater. The behaviour behind it is pinned
// on applied state next door (`services/__tests__/seats-block-declarations`
// for the window, `engine/__tests__/seats-find-named` for the name lookup).

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
// Comment-only lines go: this file's own subject is a `toast(` call, and every
// one of them is discussed in a comment somewhere above the code.
const CODE = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

/** The source of one `const NAME = …;`-shaped declaration, brace-balanced. */
const declarationOf = (name) => {
  const start = CODE.indexOf(`const ${name} = `);
  expect(start, `Tabletop.jsx declares ${name}`).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = start; i < CODE.length; i += 1) {
    const ch = CODE[i];
    if (ch === '{' || ch === '(' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ')' || ch === ']') depth -= 1;
    else if (ch === ';' && depth === 0) return CODE.slice(start, i + 1);
  }
  throw new Error(`unterminated declaration for ${name}`);
};

/** The body of the first `setGameState(prev => { … })` inside `src`. */
const updaterBody = (src) => {
  const at = src.indexOf('setGameState(prev => {');
  expect(at, 'there is a functional setGameState updater').toBeGreaterThan(-1);
  const open = src.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  throw new Error('unterminated updater');
};

describe('4A — the block refusals reach the screen, exactly once (§6.3)', () => {
  const body = declarationOf('handleBlockAttacker');

  it('the updater is flushed, and nothing inside it toasts', () => {
    expect(body).toContain('flushSync(() => {');
    // The flush wraps the updater, not the other way round.
    expect(body.indexOf('flushSync(() => {')).toBeLessThan(body.indexOf('setGameState(prev => {'));
    // THE PIN. A `toast(` in here is a message the player sees twice.
    expect(updaterBody(body), 'handleBlockAttacker toasts inside its updater').not.toMatch(/\btoast\(/);
  });

  it('all four refusals are hoisted into the one variable and toasted after the flush', () => {
    // CR 509.1a, CR 101.4b, the illegal-block message and (EDHREC cluster
    // 132) the combat's block room — one channel: the `let` that declares
    // it, and four assignments.
    expect(body).toContain('let refusal = null;');
    expect((body.match(/(?<!let )\brefusal = /g) || []).length).toBe(4);
    expect(body).toContain('refusal = declErr;');
    expect(body).toContain("if (refusal) toast(refusal, 'error');");
    // The read is AFTER the flush closes, or it reads the value it had before
    // the updater ran, which is null.
    const flushEnd = body.lastIndexOf('    });');
    expect(body.indexOf("if (refusal) toast(refusal, 'error');")).toBeGreaterThan(flushEnd);
    // Every refusal also puts its reason in the game log — the drivers read
    // the log, a person reads the toast, and they say the same sentence.
    expect((body.match(/Combat: (illegal )?block refused/g) || []).length).toBe(4);
  });

  it('the idiom is the one commitAttackers already used — this is a copy, not an invention', () => {
    const commit = declarationOf('commitAttackers');
    expect(commit).toContain('flushSync(() => {');
    expect(updaterBody(commit)).not.toMatch(/\btoast\(/);
    expect(commit).toContain("result?.refused.forEach(r => toast(r.reason, 'warn'));");
  });
});

describe('4A — the harness resolves a block to TWO seats (§0.4 M27)', () => {
  // CHANGED in round 3 of the fix pass, and this is the reason: round 2
  // asked for the blocker with `prefer: h => h.seat === 'player'`, which
  // `findPermanentNamed` documents as a RANK and not a filter. A blocker name
  // absent from the human's board therefore fell through to an opponent's
  // permanent, and the attacker — searched on every seat but that one — then
  // resolved to the human's own creature: `d.block('Swamp','Grizzly Bears')`
  // on the two-seat mirror wrote `Combat: "Swamp" blocks "Grizzly Bears"`,
  // set `blocking` on a land, aimed it at a creature that was not attacking,
  // and threw nothing. `onlySeat` is the filter that half meant all along.
  it("d.block() searches the two halves differently: the blocker ONLY on the human's board, the attacker anywhere else", () => {
    expect(CODE).toContain("const b = findAnywhere(blocker, { onlySeat: 'player' });");
    expect(CODE).toContain('const a = findAnywhere(attacker, { exceptSeat: b.seat, prefer: h => !!h.card.attacking });');
    expect(CODE).toContain('return handleBlockAttacker(b.card.instanceId, a.card.instanceId);');
    // The blocker half must not be a RANK — that is the defect itself.
    expect(CODE).not.toContain("findAnywhere(blocker, { prefer:");
    // The search itself is the engine's, not a second copy in the component.
    expect(declarationOf('findAnywhere')).toContain('findPermanentNamed(state, name, opts)');
  });

  it('a miss on the human\'s own board raises the pre-4A error, naming that board', () => {
    // `No "Swamp" in playerBattlefield. Present: …` — the message
    // `find(name, 'playerBattlefield')` raised before 4A, word for word, so a
    // scenario script that asks for a blocker the human does not have gets
    // its old failure back instead of a silent wrong block.
    const decl = declarationOf('findAnywhere');
    expect(decl).toContain('if (opts?.onlySeat) {');
    expect(decl).toContain('const key = zoneKey(opts.onlySeat, \'Battlefield\');');
    expect(decl).toMatch(/No "\$\{name\}" in \$\{key\}\. Present:/);
  });
});

describe('the armed blocker is readable from the harness (round 4, verifier problem 2)', () => {
  // WHY THIS IS A TEST AND NOT JUST A LINE OF CODE. Rounds 2 and 3 of this fix
  // pass both claimed "the armed blocker is cleared after the flush", and
  // neither could actually see it: `window.__chuckleFlags` carried six keys and
  // `activeBlockingCreatureId` was not among them, so a probe reading
  // `__chuckleFlags.activeBlockingCreatureId` compared `undefined` against
  // `null` and passed no matter what the component did. A vacuous assertion is
  // worse than a missing one — it reads as a gate in a report. Driven on this
  // tree after the fix, through the real click path (the Shield button arms,
  // a click on the attacker assigns), reading the mirror at each step:
  //
  //   · two seats, `block-harald-menace` — null, then the blocker's own
  //     instance id, then null again; and the third reading is on the REFUSAL
  //     path, because Harald has menace, so this is precisely the "cleared
  //     after the flush" claim rounds 2 and 3 could not see;
  //   · four seats, the human defending an `ai` attacker with two more live
  //     seats — the same three readings, with the block landing
  //     (`Combat: "Wall of Omens" blocks "Deathrite Shaman"`).
  //
  // Nothing outside the mirror reads the key by name (`drive-aivai.mjs` prints
  // the truthy keys of the whole object, so its line keeps its shape), which is
  // why the pin is on the mirror itself.
  it('`__chuckleFlags` mirrors activeBlockingCreatureId, under the DEV guard', () => {
    const at = CODE.indexOf('window.__chuckleFlags = {');
    expect(at, 'Tabletop.jsx installs the flag mirror').toBeGreaterThan(-1);
    const mirror = CODE.slice(at, CODE.indexOf('};', at) + 2);
    expect(mirror, 'the armed blocker is not observable from the harness').toContain('activeBlockingCreatureId');
    // The ID, not a boolean: the key's name promises one, and a click-path
    // driver's question is WHICH creature is armed.
    expect(mirror).not.toContain('activeBlockingCreatureId: !!');
    // Same DEV guard as the rest of the mirror — a production build installs
    // nothing.
    expect(CODE.slice(Math.max(0, at - 200), at)).toContain('if (!import.meta.env.DEV) return;');
  });
});

describe('the fallback seat of "AI Declare Blockers" (round 3, verifier problem 2)', () => {
  it('the press reads `classicBlockerSeat`, never a hard-coded seat behind a live-count guard', () => {
    // `podTable` is `liveSeats(...) > 2`, so a four-seat pod worn down to two
    // survivors read as a classic table again and the fallback named `'ai'`
    // even when that seat had left the game. The predicate is the table's
    // SIZE now, and it lives in services/tableSeats.js where applied state
    // can reach it (services/__tests__/seats-block-declarations.test.js).
    expect(CODE).toContain('const classicAiBlockerSeat = classicBlockerSeat(gameState);');
    expect(CODE).toContain(': classicAiBlockerSeat;');
    expect(CODE).not.toContain("(podTable ? null : 'ai')");
  });
});
