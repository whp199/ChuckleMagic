// 4C (the four-seat series, wave 4) — what the model is SENT: the actor
// prompt's board budget (plan §8.2), the chat prompt for N voices (§10.4),
// and the response window that a pod answers without a model call (§8.5).
//
// Three questions, all on APPLIED STATE:
//
//  1. A four-seat board is three opponents' worth of oracle text. Above
//     `PROMPT_BUDGET_CHARS` the seats the decision is not about drop to a
//     one-line summary per permanent — and the seats it IS about (the acting
//     seat, the active seat, every seat being attacked) never do, so a combat
//     is never decided from a summary.
//  2. A two-seat prompt is byte-identical to the file 3C captured before any
//     of this existed. The budget cannot bind there at any board size.
//  3. `responsePolicy: 'practice-for-responses'` answers a NON-ACTIVE seat's
//     response window from the practice actor with no network at all, and
//     changes nothing about the two-seat path.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { twoSeatState, fourSeatState, card, forest } from './seats-prompts.fixture';
import { viewFor } from '../../engine/mirror';

vi.mock('../debugLog', () => ({ record: vi.fn(), recordDecks: vi.fn() }));
vi.mock('../aiConfig', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getAiConfig: vi.fn(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' })) };
});

import { record } from '../debugLog';
import { getAiConfig } from '../aiConfig';
import { compileGameStatePrompt, compileChatPrompt, queryAiChat, queryAiResponse, seatShortOf, PROMPT_BUDGET_CHARS } from '../gemini';
import { resolveAddressee } from '../tableTalk';
import { getOpponent } from '../opponents';

const SNAP = (name) => fileURLToPath(new URL(`./__snapshots__/seats-prompts.${name}.txt`, import.meta.url));
const requests = () => record.mock.calls.filter(([kind]) => kind === 'ai-request').map(([, payload]) => payload);

const installFetch = (body = { thoughtProcess: 'ok', dialogue: 'hm', actions: [{ type: 'PASS_PHASE' }] }) => {
  const fetch = vi.fn(async () => ({
    ok: true, status: 200,
    headers: { get: () => null },
    text: async () => '',
    json: async () => ({ choices: [{ message: { content: JSON.stringify(body) } }] })
  }));
  globalThis.fetch = fetch;
  return fetch;
};

beforeEach(() => {
  record.mockClear();
  getAiConfig.mockImplementation(() => ({ provider: 'openrouter', apiKey: 'k', model: 'test-model' }));
});

// ─── A late-game board, at the size the budget exists for ───────────────────

// One real card's oracle text, at the length a complex Commander permanent
// actually prints at (Sheoldred, the Apocalypse is 168 characters; a build-
// around like this one is nearer 450). The size test needs cards that cost
// what real cards cost, not placeholders.
const LONG_ORACLE =
  'Flying, vigilance, trample.\nWhenever this creature attacks, each opponent loses 2 life unless that player sacrifices a nonland permanent or discards a card. ' +
  'Whenever another creature you control dies, put a +1/+1 counter on this creature and scry 1.\n' +
  '{2}{B}{G}, {T}: Return target creature card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step. Activate only as a sorcery.';

/** `n` distinct creatures on one seat's battlefield, each with a real card's worth of rules text. */
const fatBoard = (seat, n, lands = 4) => [
  ...Array.from({ length: lands }, (_, i) => forest(`${seat}_l${i}`, seat)),
  ...Array.from({ length: n - lands }, (_, i) => card(`${seat}_p${i}`, seat, `Thornwood Sovereign ${i}`, 'Creature — Elemental Horror', {
    manaCost: '{4}{B}{G}', cmc: 6, power: '5', toughness: '5', rulesText: LONG_ORACLE
  }))
];

/**
 * A four-seat table with thirty permanents on every battlefield. `attacker`
 * puts one of `ai`'s creatures into combat aimed at `aimedAt`, so the test can
 * ask whether an ATTACKED seat keeps its oracle text.
 */
const bigPod = ({ aimedAt = null, activePlayer = 'ai' } = {}) => {
  const state = fourSeatState({
    activePlayer, priorityPlayer: 'ai', currentPhase: aimedAt ? 'declareBlockers' : 'main1',
    aiHand: [card('ai_h1', 'ai', 'Grim Tutor', 'Sorcery', { manaCost: '{1}{B}{B}', cmc: 3, rulesText: 'Search your library for a card and put it into your hand. You lose 3 life. Then shuffle.' })],
    aiBattlefield: fatBoard('ai', 30),
    ai2Battlefield: fatBoard('ai2', 30),
    ai3Battlefield: fatBoard('ai3', 30),
    playerBattlefield: fatBoard('player', 30),
    aiCommandZone: { commander: null, taxCount: 0, inZone: false },
    aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }
  });
  if (!aimedAt) return state;
  return {
    ...state,
    aiBattlefield: state.aiBattlefield.map((c, i) =>
      (i === 4 ? { ...c, attacking: true, attackingPlayer: aimedAt } : c))
  };
};

/** The same four seats, four permanents each — far below the budget. */
const smallPod = () => fourSeatState({
  aiBattlefield: fatBoard('ai', 4, 1),
  ai2Battlefield: fatBoard('ai2', 4, 1),
  ai3Battlefield: fatBoard('ai3', 4, 1),
  playerBattlefield: fatBoard('player', 4, 1),
  aiCommandZone: { commander: null, taxCount: 0, inZone: false }
});

/** A section header for one seat's battlefield, and the block under it. */
const sectionFor = (prompt, short) => {
  const start = prompt.indexOf(`-- ${short.toUpperCase()} BATTLEFIELD (`);
  expect(start, `${short}'s battlefield section`).toBeGreaterThan(-1);
  const end = prompt.indexOf('\n\n-- ', start + 1);
  return prompt.slice(start, end < 0 ? prompt.length : end);
};

describe('4C — the actor prompt\'s board budget (§8.2)', () => {
  it('a four-seat prompt with 30 permanents per board stays under the ceiling', () => {
    const prompt = compileGameStatePrompt(bigPod(), 'jace');
    expect(prompt.length).toBeLessThanOrEqual(PROMPT_BUDGET_CHARS);
    expect(prompt).toContain('SUMMARISED');
  });

  it('the acting seat and the ACTIVE seat keep their full oracle text; the rest are summarised', () => {
    // ai3's turn, nobody attacking: the acting seat (Jace, "ai") and the
    // active seat (Chandra, "ai3") are the decision; Liliana and the human
    // are context.
    const prompt = compileGameStatePrompt(bigPod({ activePlayer: 'ai3' }), 'jace');
    expect(sectionFor(prompt, 'chandra')).toContain('Rules: Flying, vigilance, trample.');
    expect(sectionFor(prompt, 'chandra')).not.toContain('SUMMARISED');
    for (const short of ['liliana', 'player']) {
      const section = sectionFor(prompt, short);
      expect(section, short).toContain('SUMMARISED — names, types and current stats only');
      expect(section, short).not.toContain('Rules:');
      // A summary is still enough to NAME and judge the permanent.
      expect(section, short).toContain('" | Type: Creature — Elemental Horror — 5/5');
      expect(section, short).toMatch(/\[ID: (ai2|player)_p0\]/);
    }
    // The acting seat's own board is never summarised.
    expect(prompt).toContain('-- YOUR BATTLEFIELD (AI) --');
    expect(prompt.slice(prompt.indexOf('-- YOUR BATTLEFIELD (AI) --'))).toContain('Rules: Flying, vigilance, trample.');
  });

  it('an ATTACKED seat keeps its full text — a combat is never decided from a summary', () => {
    const prompt = compileGameStatePrompt(bigPod({ aimedAt: 'ai2' }), 'jace');
    expect(sectionFor(prompt, 'liliana')).not.toContain('SUMMARISED');
    expect(sectionFor(prompt, 'liliana')).toContain('Rules: Flying, vigilance, trample.');
    // …and the seats not in this combat still are summarised.
    expect(sectionFor(prompt, 'chandra')).toContain('SUMMARISED');
    expect(sectionFor(prompt, 'player')).toContain('SUMMARISED');
    expect(prompt.length).toBeLessThanOrEqual(PROMPT_BUDGET_CHARS);
  });

  it('below the ceiling nothing is summarised — the budget is a trigger, not a style', () => {
    const prompt = compileGameStatePrompt(smallPod(), 'jace');
    expect(prompt.length).toBeLessThan(PROMPT_BUDGET_CHARS);
    expect(prompt).not.toContain('SUMMARISED');
    for (const short of ['liliana', 'chandra', 'player']) {
      expect(sectionFor(prompt, short), short).toContain('Rules: Flying, vigilance, trample.');
    }
  });

  it('a TWO-seat prompt is never summarised, however big the board (the byte-identity pin outranks the budget)', () => {
    const huge = twoSeatState({
      aiBattlefield: fatBoard('ai', 60),
      playerBattlefield: fatBoard('player', 60),
      aiCommandZone: { commander: null, taxCount: 0, inZone: false }
    });
    const prompt = compileGameStatePrompt(huge, 'jace');
    expect(prompt.length).toBeGreaterThan(PROMPT_BUDGET_CHARS);   // it WOULD have tripped
    expect(prompt).not.toContain('SUMMARISED');
    expect(prompt).toContain('-- PLAYER BATTLEFIELD (Opponent) --');
    expect(prompt.slice(prompt.indexOf('-- PLAYER BATTLEFIELD (Opponent) --'))).toContain('Rules: Flying, vigilance, trample.');
  });

  // FIX ROUND 1. A summary drops ORACLE TEXT; it must not drop the attachment.
  // 0.7.3 S3 is the recorded failure: a host-referencing clause ("enchanted
  // creature") resolves by guesswork when the LLM cannot see what the Aura is
  // on, which is how Endless Evil copied the wrong creature. The full
  // formatter has carried `attachedToName` since; the brief one now does too,
  // and the seven characters it costs are not a budget.
  const auraOn = (seat, host) => card(`${seat}_aura`, seat, 'Kenrith\'s Transformation', 'Enchantment — Aura', {
    manaCost: '{1}{G}', cmc: 2, rulesText: 'Enchant creature\nEnchanted creature loses all abilities and is a green Elk with base power and toughness 3/3.',
    attachedTo: `${seat}_p0`, attachedToName: host
  });

  it('a SUMMARISED Aura still says which permanent it is attached to', () => {
    const state = bigPod();
    const section = sectionFor(compileGameStatePrompt({
      ...state, ai2Battlefield: [...state.ai2Battlefield, auraOn('ai2', 'Thornwood Sovereign 0')]
    }, 'jace'), 'liliana');
    expect(section).toContain('SUMMARISED');
    expect(section).not.toContain('Rules:');                       // the oracle text IS dropped
    expect(section).toContain('(attached to "Thornwood Sovereign 0")');
  });

  it('and the two-seat full formatter still prints it exactly as it did', () => {
    const huge = twoSeatState({
      aiBattlefield: fatBoard('ai', 60),
      playerBattlefield: [...fatBoard('player', 60), auraOn('player', 'Thornwood Sovereign 0')],
      aiCommandZone: { commander: null, taxCount: 0, inZone: false }
    });
    const prompt = compileGameStatePrompt(huge, 'jace');
    expect(prompt).not.toContain('SUMMARISED');
    expect(prompt).toContain('(attached to "Thornwood Sovereign 0")');
  });

  it('the two-seat actor prompt is byte-identical to 3C\'s captured snapshot', () => {
    expect(compileGameStatePrompt(twoSeatState(), 'jace')).toBe(readFileSync(SNAP('actor-ai-active'), 'utf8'));
  });
});

describe('4C — the chat prompt for N voices (§10.4)', () => {
  const others = [
    { short: 'Liliana', life: 18, boardSize: 6, commander: 'Meren of Clan Nel Toth' },
    { short: 'Chandra', life: 33, boardSize: 4, commander: 'Krenko, Mob Boss' },
    { short: 'Player', life: 31, boardSize: 9, commander: 'Muldrotha, the Gravetide' }
  ];

  it('lists three others as one line each and never four battlefields', () => {
    const view = viewFor(smallPod(), 'ai');
    const prompt = compileChatPrompt(view, [], 'Well played.', 'jace', { speaker: 'Liliana', others });
    expect(prompt).toContain('at a 4-player table — Liliana, Chandra, Player, and it is Liliana you are answering');
    expect(prompt).toContain('Liliana: life 18, 6 permanents, leading "Meren of Clan Nel Toth"');
    expect(prompt).toContain('Chandra: life 33, 4 permanents, leading "Krenko, Mob Boss"');
    expect(prompt).toContain('Player: life 31, 9 permanents, leading "Muldrotha, the Gravetide"');
    expect(prompt).toMatch(/^You: life 40, 4 permanents$/m);
    // Four one-liners, not four boards: no seat's card names are listed.
    expect(prompt).not.toContain('AI battlefield:');
    expect(prompt).not.toContain('Player battlefield:');
    expect(prompt).not.toContain('Thornwood Sovereign');
    // A board block that is a fixed size whatever the boards hold: the
    // header, one line per seat, and the turn line.
    const board = prompt.slice(prompt.indexOf('Current board:'), prompt.indexOf('Recent conversation:'));
    expect(board.trim().split('\n')).toHaveLength(6);
  });

  it('one other is one line — the pod-of-2 case is still a table, not a duel', () => {
    const prompt = compileChatPrompt(viewFor(smallPod(), 'ai'), [], 'hi', 'jace', { others: [others[0]] });
    expect(prompt).toContain('at a 2-player table — Liliana.');
    expect(prompt).toContain('Liliana: life 18, 6 permanents');
  });

  it('without `others` the prompt is byte-identical to 3C\'s two captures', () => {
    const state = twoSeatState();
    expect(compileChatPrompt(state, [{ role: 'player', text: 'Nice board.' }, { role: 'ai', text: 'I know.' }], 'Your move?', 'jace', {}))
      .toBe(readFileSync(SNAP('chat'), 'utf8'));
    expect(compileChatPrompt(state, [], 'Your move?', 'jace', { speaker: 'Liliana' }))
      .toBe(readFileSync(SNAP('chat-across-table'), 'utf8'));
    // An empty `others` is "no table given", not "a table of nobody".
    expect(compileChatPrompt(state, [], 'Your move?', 'jace', { speaker: 'Liliana', others: [] }))
      .toBe(readFileSync(SNAP('chat-across-table'), 'utf8'));
  });

  it('a singular permanent reads singular', () => {
    const prompt = compileChatPrompt(viewFor(smallPod(), 'ai'), [], 'hi', 'jace', {
      others: [{ short: 'Liliana', life: 40, boardSize: 1, commander: null }]
    });
    expect(prompt).toContain('Liliana: life 40, 1 permanent\n');
  });

  // FIX ROUND 2 (problem 4). The rows were rendered verbatim, so a ragged one
  // — 5A builds them, and a seat that has just left or has not been read yet
  // is exactly how one goes ragged — put the literal word "undefined" into a
  // model prompt, which the persona would then cheerfully talk about.
  it('a ragged row never prints "undefined", and a nameless one is not a seat', () => {
    const prompt = compileChatPrompt(viewFor(smallPod(), 'ai'), [], 'hi', 'jace', {
      others: [
        { short: undefined, life: undefined, boardSize: undefined },
        null,
        { short: 'Liliana', life: null, boardSize: null, commander: '' }
      ]
    });
    expect(prompt).not.toContain('undefined');
    // A missing number reads as the honest '?' rather than an invented total
    // (`Number(null)` is 0, which would have claimed a seat was dead).
    //
    // FIX ROUND 3 (problem 4). `boardSize` used to fall back to 0 while `life`
    // fell back to '?', so the guard against inventing a total invented one
    // itself: "0 permanents" tells the persona a seat's board is EMPTY when
    // what is true is that nobody read it. Both unknowns read as '?' now.
    expect(prompt).toContain('Liliana: life ?, ? permanents');
    // The nameless rows are not voices and do not inflate the table either.
    expect(prompt).toContain('at a 2-player table — Liliana.');
  });

  it('a table of nothing but ragged rows is "no table given", not a table of nobody', () => {
    for (const others of [[{ life: 3 }], [{ short: undefined, life: undefined, boardSize: undefined }], [null]]) {
      const prompt = compileChatPrompt(twoSeatState(), [], 'Your move?', 'jace', { speaker: 'Liliana', others });
      expect(prompt).not.toContain('undefined');
      // Nothing nameable given → the two-seat prompt, byte for byte.
      expect(prompt).toBe(readFileSync(SNAP('chat-across-table'), 'utf8'));
    }
  });

  // FIX ROUND 3 (problem 5). The name guard was `String(row?.short ?? '')`,
  // which removes the literal word "undefined" and nothing else — every other
  // way a row goes ragged printed ITSELF as a seat's name, in the board block
  // and in the "N-player table" seat list both. A name is a string or the row
  // has no name, and a row with no name was already not a voice at this table.
  it('a name that is not a string is not a name, in the board block or the seat list', () => {
    const garbage = [{}, NaN, false, ['a', 'b'], 42, { toString: () => 'sneaky' }];
    const prompt = compileChatPrompt(viewFor(smallPod(), 'ai'), [], 'hi', 'jace', {
      others: [
        ...garbage.map(short => ({ short, life: 40, boardSize: 3 })),
        { short: 'Liliana', life: 18, boardSize: 6, commander: 'Meren of Clan Nel Toth' }
      ]
    });
    for (const junk of ['[object Object]', 'NaN', 'false', 'a,b', '42', 'sneaky']) {
      expect(prompt, junk).not.toContain(junk);
    }
    // One nameable seat is left, so the table is two, not seven.
    expect(prompt).toContain('at a 2-player table — Liliana.');
    expect(prompt).toContain('Liliana: life 18, 6 permanents, leading "Meren of Clan Nel Toth"');
  });

  it('the guard is transparent: a well-formed row renders exactly as it did', () => {
    const view = viewFor(smallPod(), 'ai');
    const canonical = compileChatPrompt(view, [], 'Well played.', 'jace', { speaker: 'Liliana', others });
    // Numeric strings and extra keys are the same prompt, byte for byte.
    const loose = others.map(row => ({ ...row, life: String(row.life), boardSize: String(row.boardSize), seat: 'ai2' }));
    expect(compileChatPrompt(view, [], 'Well played.', 'jace', { speaker: 'Liliana', others: loose })).toBe(canonical);
    expect(canonical).toContain('Liliana: life 18, 6 permanents, leading "Meren of Clan Nel Toth"');
  });

  // FIX ROUND 3 (problem 3). The transparency claim above compares the guard
  // against ITSELF with looser inputs, which cannot show that a well-formed
  // pod row still renders what it rendered before the guard existed — only
  // the TWO-SEAT prompts were pinned against captured files. This is the
  // missing half: the whole four-seat chat prompt against a capture, and the
  // capture was taken from 4C's pre-guard builder (`8480160:gemini.js`) and
  // verified byte-identical to this tree's before it was committed. Any
  // change to a well-formed row's rendering now fails here.
  it('the four-seat chat prompt is byte-identical to the pre-guard capture', () => {
    const history = [{ role: 'player', text: 'Nice board.' }, { role: 'ai', text: 'I know.' }];
    expect(compileChatPrompt(viewFor(smallPod(), 'ai'), history, 'Your move?', 'jace', { speaker: 'Liliana', others }))
      .toBe(readFileSync(SNAP('chat-pod'), 'utf8'));
  });

  // Play report 2026-10-27 — a four-seat game's chat prompts, read back from
  // the capture. The human's profile name is a placeholder here ("Hum").
  const withHum = (state) => ({ ...state, seats: { ...state.seats, player: { ...state.seats.player, profile: { name: 'Hum' } } } });

  // Every `player` line was printed under ONE name — the human's — so
  // Liliana's "looks lonely without anyone to block" read as the human's own.
  it('each heard line keeps its own speaker; a line without one keeps the old label', () => {
    const history = [
      { role: 'player', from: 'Liliana', text: 'Run along, little elves.' },
      { role: 'player', from: 'Chandra', text: 'Mana first.' },
      { role: 'player', text: 'Nice board.' },
      { role: 'player', from: 42, text: 'A ragged stamp.' },
      { role: 'player', from: '  ', text: 'A blank stamp.' },
      { role: 'ai', text: 'I know.' }
    ];
    const prompt = compileChatPrompt(viewFor(withHum(smallPod()), 'ai'), history, 'Your move?', 'jace', { others });
    expect(prompt).toContain([
      'LILIANA: Run along, little elves.', 'CHANDRA: Mana first.', 'HUM: Nice board.',
      'HUM: A ragged stamp.', 'HUM: A blank stamp.', 'YOU: I know.'
    ].join('\n'));
    expect(prompt).toContain('\n\nHUM: Your move?\n\n');
  });

  it('a duel transcript stamped with its speaker is the two-seat prompt byte for byte, and a duel never reads `turn` or `situation`', () => {
    // The AI-vs-AI duel's one other voice IS the speaker named, so the
    // stamp changes nothing there.
    const plain = [{ role: 'player', text: 'Nice board.' }, { role: 'ai', text: 'I know.' }];
    const stamped = [{ role: 'player', from: 'Liliana', text: 'Nice board.' }, { role: 'ai', text: 'I know.' }];
    expect(compileChatPrompt(twoSeatState(), stamped, 'Your move?', 'jace', { speaker: 'Liliana' }))
      .toBe(compileChatPrompt(twoSeatState(), plain, 'Your move?', 'jace', { speaker: 'Liliana' }));
    expect(compileChatPrompt(twoSeatState(), [], 'Your move?', 'jace', { speaker: 'Liliana', turn: 'yours', situation: ['Stack 1 (top): "Counterspell" (yours)'] }))
      .toBe(readFileSync(SNAP('chat-across-table'), 'utf8'));
  });

  // The pod board printed the VIEW's `activePlayer`, and a view swaps the
  // asked seat into the `ai` chair: on ai3's own turn ai3 read "Turn: ai".
  it('the turn is named, never a view seat id', () => {
    const view = viewFor({ ...smallPod(), activePlayer: 'ai3' }, 'ai3');
    expect(view.activePlayer).toBe('ai');
    expect(compileChatPrompt(view, [], 'hi', 'chandra', { others })).toContain('Turn: ai, phase: main1');
    const yours = compileChatPrompt(view, [], 'hi', 'chandra', { others, turn: 'yours' });
    expect(yours).toContain('Turn: yours, phase: main1');
    expect(yours).not.toContain('Turn: ai');
    expect(compileChatPrompt(view, [], 'hi', 'chandra', { others, turn: 'Liliana' })).toContain('Turn: Liliana, phase: main1');
  });

  // The pod board had life and board sizes only: Swords to Plowshares on
  // the stack at Chatterfang and the human's blocks still to come were
  // nowhere in ai3's prompt.
  it('the stack and combat lines ride between the seat rows and the turn line, and only when given', () => {
    const situation = [
      'Stack 1 (top): "Swords to Plowshares" (Hum\'s), targeting "Chatterfang, Squirrel General" (yours)',
      'Combat: your "Chatterfang, Squirrel General" attacking Hum — blockers not declared yet'
    ];
    const view = viewFor(withHum(smallPod()), 'ai');
    const boardOf = (prompt) => prompt.slice(prompt.indexOf('Current board:'), prompt.indexOf('Recent conversation:')).trim().split('\n');
    expect(boardOf(compileChatPrompt(view, [], 'I pass priority!', 'jace', { others, turn: 'yours', situation }))).toEqual([
      'Current board:',
      'You: life 40, 4 permanents',
      'Liliana: life 18, 6 permanents, leading "Meren of Clan Nel Toth"',
      'Chandra: life 33, 4 permanents, leading "Krenko, Mob Boss"',
      'Player: life 31, 9 permanents, leading "Muldrotha, the Gravetide"',
      ...situation,
      'Turn: yours, phase: main1'
    ]);
    // Nothing going on, or a ragged list: the prompt of before, byte for byte.
    const quiet = compileChatPrompt(view, [], 'hi', 'jace', { others });
    for (const none of [[], null, [undefined, 42, '  ', null]]) {
      const prompt = compileChatPrompt(view, [], 'hi', 'jace', { others, situation: none });
      expect(prompt).toBe(quiet);
      expect(boardOf(prompt)).toHaveLength(6);
      expect(prompt).not.toContain('undefined');
    }
  });

  // maybeTaunt passes no speaker, so its "[event: …]" seed was printed as a
  // line the human said ("HUM: [event: the AI commander …]").
  it('an event seed is not printed as anyone\'s line', () => {
    const view = viewFor(withHum(smallPod()), 'ai');
    const seed = '[event: Liliana just cast their commander]';
    const said = compileChatPrompt(view, [], seed, 'jace', { others });
    expect(said).toContain(`HUM: ${seed}`);
    const event = compileChatPrompt(view, [], seed, 'jace', { others, trigger: 'event' });
    expect(event).toContain(`\n\n${seed}\n\n`);
    expect(event).not.toContain('HUM:');
    expect(event).toBe(said.replace(`HUM: ${seed}`, seed));
  });
});

// FIX ROUND 4 (problem 4). `seatShortOf` is the ONE function that decides what
// a seat is called — the human's chair "Player", an AI seat its persona's
// short, a seat with no persona its log token — and it had a single consumer
// inside gemini.js. `tableTalk.resolveAddressee` wants exactly those names as
// a `[{ seat, short }]` table, so a caller that could not import the rule had
// to rewrite it, persona lookup and unknown-id fallback and all. Exported so
// the two modules cannot start disagreeing about a seat's name.
describe('4C — one rule names a seat, and both modules use it', () => {
  const nameTable = (state) => (state.turnOrder || ['player', 'ai'])
    .map(seat => ({ seat, short: seatShortOf(state, seat) }));

  it('names every seat of a pod and both seats of a duel', () => {
    expect(nameTable(fourSeatState()))
      .toEqual([
        { seat: 'player', short: 'Player' },
        { seat: 'ai', short: 'Jace' },
        { seat: 'ai2', short: 'Liliana' },
        { seat: 'ai3', short: 'Chandra' }
      ]);
    // The two-seat board, which carries no `seats` record at all: the human's
    // chair and, with no `opponentId`, the log token.
    expect(nameTable(twoSeatState())).toEqual([
      { seat: 'player', short: 'Player' },
      { seat: 'ai', short: 'AI' }
    ]);
    expect(seatShortOf(twoSeatState({ opponentId: 'liliana' }), 'ai')).toBe('Liliana');
  });

  it('an un-personified pod seat is "AI2", which is why the sigil rule covers it', () => {
    const unnamed = fourSeatState({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: null },
        ai3: { kind: 'ai', personaId: 'chandra' }
      }
    });
    expect(seatShortOf(unnamed, 'ai2')).toBe('AI2');
    // The end-to-end of the round-4 naming fix: the table this function builds,
    // and a line ABOUT that seat going to the seat the play hurt instead.
    expect(resolveAddressee(nameTable(unnamed), 'The AI2 board is the problem.', { speaker: 'ai', hurt: 'ai3' }))
      .toBe('ai3');
    expect(resolveAddressee(nameTable(unnamed), '@AI2, you are wide open.', { speaker: 'ai', hurt: 'ai3' }))
      .toBe('ai2');
  });

  it('the two senses of `speaker` are the two ends of this conversion', () => {
    // `resolveAddressee` compares SEAT IDS; `compileChatPrompt` writes a NAME
    // into prose. The same wiring passes `seat` to one and its short to the
    // other, and this is the pin that says so.
    const pod = fourSeatState();
    const to = resolveAddressee(nameTable(pod), 'Someone deal with that.', { speaker: 'ai', hurt: 'ai2' });
    expect(to).toBe('ai2');
    const prompt = compileChatPrompt(viewFor(pod, 'ai2'), [], 'Someone deal with that.', 'liliana', {
      speaker: seatShortOf(pod, 'ai'),
      others: [{ short: 'Player', life: 40, boardSize: 0 }]
    });
    expect(prompt).toContain('and it is Jace you are answering');
  });
});

describe('4C — practice-mode chat goes through the seeded picker (§10.4 item 6)', () => {
  // FIX ROUND 2 (problem 5). The canned line was indexed by the message
  // LENGTH, so every two-character message got one line and, in a pod, three
  // personas answering the same remark moved in lockstep down their pools.
  // `practicePick` is the seeded picker the rest of table talk uses, keyed by
  // persona AND message, so it is still deterministic — a practice game says
  // the same thing on the same board every run, which is what lets a driver
  // diff its transcript.
  const practice = () => {
    getAiConfig.mockImplementation(() => ({ provider: 'practice' }));
    return installFetch();
  };

  it('spreads messages of one length and never calls the model', async () => {
    const fetch = practice();
    const pool = getOpponent('chandra').banter;
    const lines = new Set();
    for (const message of ['hi', 'yo', 'ok', 'no', 'so', 'ha']) {
      const { reply } = await queryAiChat('k', {}, [], message, 'chandra');
      expect(pool).toContain(reply);
      lines.add(reply);
    }
    // The old rule made all six the same line; the seeded one spreads them.
    expect(lines.size).toBeGreaterThan(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is deterministic per (persona, message) and still keyed by persona', async () => {
    practice();
    const first = (await queryAiChat('k', {}, [], 'nice board', 'chandra')).reply;
    expect((await queryAiChat('k', {}, [], 'nice board', 'chandra')).reply).toBe(first);
    // The 0.2.2 pin: two personas answering the same message sound different.
    expect((await queryAiChat('k', {}, [], 'nice board', 'teferi')).reply).not.toBe(first);
    expect(getOpponent('teferi').banter).toContain((await queryAiChat('k', {}, [], 'nice board', 'teferi')).reply);
  });
});

describe('4C — the response window a pod answers itself (§8.5, §0.4 P6)', () => {
  /** ai3's view of a pod in which `ai` is the active seat: in the view ai3 IS `ai`. */
  const nonActiveView = () => viewFor(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai3' }), 'ai3');
  /** ai3's view of a pod on ai3's OWN turn. */
  const activeView = () => viewFor(fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' }), 'ai3');

  it('a NON-ACTIVE seat under practice-for-responses never touches the network', async () => {
    const fetch = installFetch();
    const res = await queryAiResponse('k', nonActiveView(), 'chandra',
      { seat: 'ai3', persona: 'chandra', responsePolicy: 'practice-for-responses' });
    expect(Array.isArray(res.actions)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(requests()).toHaveLength(0);
  });

  it('the seat whose TURN it is keeps its model, under the same policy', async () => {
    const fetch = installFetch();
    const res = await queryAiResponse('k', activeView(), 'chandra',
      { seat: 'ai3', persona: 'chandra', responsePolicy: 'practice-for-responses' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(requests()).toHaveLength(1);
    expect(res.actions).toEqual([]);   // PASS_PHASE is not a response action
  });

  it("policy 'llm' asks the model for a non-active seat too — today's two-seat game", async () => {
    const fetch = installFetch();
    await queryAiResponse('k', nonActiveView(), 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm' });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(requests()).toHaveLength(1);
  });

  it('with NO options at all the two-seat path is exactly what it was', async () => {
    const fetch = installFetch({ thoughtProcess: 'ok', dialogue: 'hm', actions: [{ type: 'CAST_SPELL', cardId: 'x' }, { type: 'PLAY_LAND', cardId: 'y' }] });
    const res = await queryAiResponse('k', twoSeatState(), 'jace');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(res.actions).toEqual([{ type: 'CAST_SPELL', cardId: 'x' }]);   // instant-speed only
    expect(requests()).toHaveLength(1);
    expect(requests()[0]).toMatchObject({ seat: null, persona: 'jace' });
  });

  // 0.51.0 — 'llm-relevant': the model only in a window that concerns the
  // seat (services/aiTurnSkip.js); the practice actor in the rest.
  it("'llm-relevant' answers a window that does not concern the seat from the practice actor, with no network", async () => {
    const fetch = installFetch();
    const view = viewFor(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai3', passedInSuccession: 1,
      stack: [{ instanceId: 'stack_x', controller: 'ai', card: card('ai_s1', 'ai', 'Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2 }) }],
      ai3Battlefield: [forest('ai3_l1', 'ai3')] }), 'ai3');
    const res = await queryAiResponse('k', view, 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm-relevant' });
    expect(Array.isArray(res.actions)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("'llm-relevant' asks the model when the window threatens the seat", async () => {
    const fetch = installFetch();
    const view = viewFor(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai3', passedInSuccession: 1,
      stack: [{ instanceId: 'stack_x', controller: 'ai', targetCardId: 'ai3', card: card('ai_s1', 'ai', 'Lightning Bolt', 'Instant', { manaCost: '{R}', cmc: 1, rulesText: 'Lightning Bolt deals 3 damage to any target.' }) }],
      ai3Battlefield: [forest('ai3_l1', 'ai3')] }), 'ai3');
    await queryAiResponse('k', view, 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm-relevant' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('a reply that sits the seat out comes back as passThrough, its pass filtered like any other', async () => {
    installFetch({ thoughtProcess: 'ok', dialogue: '', actions: [{ type: 'PASS_PHASE', until: 'endOfTurn' }] });
    const res = await queryAiResponse('k', nonActiveView(), 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm' });
    expect(res.actions).toEqual([]);
    expect(res.passThrough).toBe('endOfTurn');
    installFetch({ thoughtProcess: 'ok', dialogue: '', actions: [{ type: 'PASS_PHASE' }] });
    const plain = await queryAiResponse('k', nonActiveView(), 'chandra', { seat: 'ai3', persona: 'chandra', responsePolicy: 'llm' });
    expect(plain.passThrough).toBeUndefined();
  });

  it('practice mode answers every window whatever the policy says', async () => {
    getAiConfig.mockImplementation(() => ({ provider: 'practice' }));
    const fetch = installFetch();
    for (const responsePolicy of ['llm', 'llm-relevant', 'practice-for-responses', undefined]) {
      const res = await queryAiResponse('k', activeView(), 'chandra', { responsePolicy });
      expect(Array.isArray(res.actions)).toBe(true);
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(requests()).toHaveLength(0);
  });
});
