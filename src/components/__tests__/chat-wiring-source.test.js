// Play report 2026-10-27 — the pod chat wiring, pinned in the TEXT because
// the component has no DOM runner. What the prompt says is pinned on applied
// state in services/__tests__/prompt-budget.test.js and
// chat-situation.test.js; this file pins that Tabletop actually hands it over.
//
// The reported game's ai3 chat request credited the other AIs' lines to the
// human, named the turn by a swapped seat id ("Turn: ai" on ai3's own turn),
// showed neither the stack nor the open block window, and never carried the
// human's own line — so the model answered "No blockers? … let the three
// through" with Swords to Plowshares on the stack aimed at its attacker.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
const codeOf = (text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
const CODE = codeOf(SRC);
const body = (name) => {
  const at = CODE.indexOf(`const ${name} = `);
  expect(at, `Tabletop.jsx declares ${name}`).toBeGreaterThan(-1);
  return CODE.slice(at, CODE.indexOf('\n  };\n', at));
};

describe('the pod chat call sites hand the model the table as it is', () => {
  it('every pod prompt carries the turn and the situation, read from the REAL state', () => {
    const reply = body('replyAcrossTable');
    expect(reply).toContain('...tableNowFor(live, seat)');
    const send = body('handleChatSend');
    expect(send).toContain('...tableNowFor(st, target)');
    const taunt = body('maybeTaunt');
    expect(taunt).toContain('...tableNowFor(st, speakerSeat)');
  });

  it("the human's line enters the transcripts before the wait, and even when no seat answers it", () => {
    const send = body('handleChatSend');
    const guard = send.indexOf("const heardByTable = pod && !seatIsAi(st, 'player');");
    expect(guard).toBeGreaterThan(-1);
    expect(send).toContain("if (!target) { if (heardByTable) rememberTableTalk('player', text); return; }");
    const remembered = send.indexOf("if (heardByTable) rememberTableTalk('player', text);\n");
    expect(remembered).toBeGreaterThan(guard);
    expect(remembered).toBeLessThan(send.indexOf('await queryAiChat('));
    // …after the prompt's arguments are built, so the line being answered is not printed twice
    expect(remembered).toBeGreaterThan(send.indexOf('const args = pod'));
  });

  it("an event seed is never printed as the human's line, at a pod or a duel", () => {
    const taunt = body('maybeTaunt');
    const pod = taunt.slice(taunt.indexOf('const args = pod'), taunt.indexOf('queryAiChat(apiKey, ...args)'));
    expect(pod.match(/trigger: 'event'/g)).toHaveLength(2);
  });

  it("a heard line already in the transcript is not sent twice in the reply's prompt", () => {
    const reply = body('replyAcrossTable');
    expect(reply).toContain("const history = pod && last?.role === 'player' && last.text === heard ? transcript.slice(0, -1) : transcript;");
    expect(reply).toContain('queryAiChat(apiKey, promptViewOf(liveFor(seat), seat), history, heard, persona, options)');
  });
});
