// 0.51.0 — the AI POKER FACE's pure halves, on applied state:
//
//   publiclyCouldAct   — could the seat act, as far as anyone at the table
//                        can tell (hand size, command zone, any permanent,
//                        floating mana, a card it may cast from a graveyard
//                        or exile — never a hidden card's name);
//   pokerFaceDelay     — the pause a skipped window holds the thinking state
//                        for, drawn from the seat's own real decisions
//                        (`rand` injected), with no ceiling below what a
//                        real ask can take;
//   pokerFaceHistory   — the real latencies it draws from: the seat's kind,
//                        its other kind, then the seats on the same model;
//   pokerFaceFallback  — the pause before any real decision has been seen;
//   withThinkTime      — the rolling history it draws from;
//   pokerFaceFrom      — the setting: ON unless 'false' is stored;
//   recentMovesOf      — gemini.js: a bare pass line never reaches a prompt's
//                        RECENT MOVES, so the parity lines cost the seats
//                        nothing and tell them nothing.
//
// The wiring in Tabletop.jsx is pinned in
// components/__tests__/ai-poker-face-source.test.js; the live behaviour by
// scripts/drive-poker-face.mjs. Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  publiclyCouldAct, pokerFaceDelay, pokerFaceFallback, withThinkTime, pokerFaceFrom, pokerFaceHistory,
  POKER_FACE_KEY, POKER_FACE_HISTORY, POKER_FACE_SANITY_MS, POKER_FACE_STRETCH
} from '../aiTurnSkip';
import { recentMovesOf, PASS_LINE_RE, HUMAN_NOTICE_RE, compileGameStatePrompt } from '../gemini';
import { realCard } from '../../engine/__tests__/real-cards';
import { twoSeatState, fourSeatState, emptySeat, card, island, bears, counterspell, emptyPool } from './seats-prompts.fixture';

/** A seat with visibly nothing: empty hand, no commander in the zone, no permanent. */
const bare = (over = {}) => ({
  ...emptySeat('player'), ...emptySeat('ai'),
  currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'ai', stack: [], turnNumber: 3,
  aiBattlefield: [],
  ...over
});
const commander = (over = {}) => ({ commander: card('ai_cmd', 'ai', 'Rhys the Redeemed', 'Legendary Creature — Elf Warrior'), taxCount: 0, inZone: true, ...over });

/** A deterministic rand: the values in turn, then the last one forever. */
const seq = (...values) => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };

describe('publiclyCouldAct — what anyone at the table can see', () => {
  it('nothing in hand, no permanent, no commander in the zone: it visibly cannot act', () => {
    expect(publiclyCouldAct(bare(), 'ai')).toBe(false);
  });
  it('0.51.0 fix pass 2 — a TAPPED-OUT board still could act: a face-down card or a library-top permission plays for nothing untapped, and only the seat knows', () => {
    // every permanent tapped, the hand empty: the answer used to be false, and
    // the seat was asked (and paused) exactly when its hidden card had a play
    expect(publiclyCouldAct(bare({ aiBattlefield: [island('ai_l1', 'ai', true), bears('ai_b1', 'ai', { tapped: true })] }), 'ai')).toBe(true);
    const manifested = card('ai_fd1', 'ai', 'Ornithopter', 'Artifact Creature — Thopter', { faceDown: true, tapped: true });
    expect(publiclyCouldAct(bare({ aiBattlefield: [manifested] }), 'ai')).toBe(true);
    // the same answer whatever the face-down card is: an Ornithopter and a land read alike
    const land = card('ai_fd1', 'ai', 'Forest', 'Basic Land — Forest', { faceDown: true, tapped: true });
    expect(publiclyCouldAct(bare({ aiBattlefield: [land] }), 'ai')).toBe(publiclyCouldAct(bare({ aiBattlefield: [manifested] }), 'ai'));
  });
  it('a single card in hand is enough — its SIZE is public, never its name', () => {
    expect(publiclyCouldAct(bare({ aiHand: [card('ai_h1', 'ai', 'Anything', 'Sorcery')] }), 'ai')).toBe(true);
    // the same answer whatever the card is: a land and a counterspell read alike
    expect(publiclyCouldAct(bare({ aiHand: [island('ai_h1', 'ai')] }), 'ai'))
      .toBe(publiclyCouldAct(bare({ aiHand: [counterspell('ai_h1', 'ai')] }), 'ai'));
  });
  it('a commander in the command zone', () => {
    expect(publiclyCouldAct(bare({ aiCommandZone: commander() }), 'ai')).toBe(true);
    expect(publiclyCouldAct(bare({ aiCommandZone: commander({ inZone: false }) }), 'ai')).toBe(false);
  });
  it('any permanent — a land, or a creature that may carry an ability', () => {
    expect(publiclyCouldAct(bare({ aiBattlefield: [island('ai_l1', 'ai', false)] }), 'ai')).toBe(true);
    expect(publiclyCouldAct(bare({ aiBattlefield: [bears('ai_b1', 'ai')] }), 'ai')).toBe(true);
  });
  it('mana floating in its pool', () => {
    expect(publiclyCouldAct(bare({ aiManaPool: { ...emptyPool(), R: 1 } }), 'ai')).toBe(true);
  });
  it('a flashback card in its graveyard (Faithless Looting), not a plain one', () => {
    expect(publiclyCouldAct(bare({ aiGraveyard: [realCard('faithless looting', { instanceId: 'ai_fl', owner: 'ai' })] }), 'ai')).toBe(true);
    expect(publiclyCouldAct(bare({ aiGraveyard: [bears('ai_g1', 'ai')] }), 'ai')).toBe(false);
  });
  it('a card in ANY exile carrying a cast permission for the seat — a foretold card by its stamp, face down', () => {
    const permitted = bears('player_x1', 'player', { castPermission: { by: 'ai', free: true } });
    expect(publiclyCouldAct(bare({ playerExile: [permitted] }), 'ai')).toBe(true);
    const foretold = card('ai_x1', 'ai', 'Hidden', 'Instant', { faceDown: true, castPermission: { by: 'ai', foretell: { generic: 1 } } });
    expect(publiclyCouldAct(bare({ aiExile: [foretold] }), 'ai')).toBe(true);
    // …another seat's permission is not this seat's
    expect(publiclyCouldAct(bare({ playerExile: [bears('player_x1', 'player', { castPermission: { by: 'player', free: true } })] }), 'ai')).toBe(false);
  });
  it('a pod seat, by its REAL id', () => {
    const s = fourSeatState({ ai2Hand: [], ai2Battlefield: [], ai2CommandZone: { commander: null, taxCount: 0, inZone: false }, ai2Graveyard: [], ai2Exile: [], ai2ManaPool: emptyPool() });
    expect(publiclyCouldAct(s, 'ai2')).toBe(false);
    expect(publiclyCouldAct({ ...s, ai2Hand: [card('ai2_h1', 'ai2', 'X', 'Instant')] }, 'ai2')).toBe(true);
  });
  it('the fixture board the prompts render: the AI holds cards, so it could act', () => {
    expect(publiclyCouldAct(twoSeatState(), 'ai')).toBe(true);
  });
  it('no state or no seat reads as nothing to hide', () => {
    expect(publiclyCouldAct(null, 'ai')).toBe(false);
    expect(publiclyCouldAct(bare(), null)).toBe(false);
  });
});

describe('pokerFaceDelay — a pause drawn from the seat\'s own decisions', () => {
  it('with no history it is the fallback, rounded (only the sanity ceiling binds)', () => {
    expect(pokerFaceDelay([], 1234.4, () => 0.5)).toBe(1234);
    expect(pokerFaceDelay(undefined, 900)).toBe(900);
    expect(pokerFaceDelay([], 99999, () => 0.5)).toBe(99999);
    expect(pokerFaceDelay([], 10 * POKER_FACE_SANITY_MS, () => 0.5)).toBe(POKER_FACE_SANITY_MS);
    expect(pokerFaceDelay([], undefined, () => 0.5)).toBe(0);
  });
  it('a random entry of the history: the first rand picks it, the second jitters it ±15%', () => {
    const history = [1000, 2000, 3000, 4000];
    expect(pokerFaceDelay(history, 0, seq(0, 0.5))).toBe(1000);          // entry 0, no jitter
    expect(pokerFaceDelay(history, 0, seq(0.6, 0.5))).toBe(3000);        // entry 2
    expect(pokerFaceDelay(history, 0, seq(0.99, 0.5))).toBe(4000);       // the last entry
    expect(pokerFaceDelay(history, 0, seq(0.25, 0))).toBe(1700);         // entry 1, −15%
    expect(pokerFaceDelay(history, 0, seq(0.25, 1))).toBe(2300);         // entry 1, +15%
  });
  it('a rand of exactly 1 still lands on the last entry', () => {
    expect(pokerFaceDelay([500, 700], 0, seq(1, 0.5))).toBe(700);
  });
  it('0.51.0 fix pass 2 — NO LOW CEILING: a seat whose real decisions take 20 s fakes 20 s, never 8', () => {
    // the old cap made any think over 8 s a certain real ask
    expect(pokerFaceDelay([20000], 0, seq(0, 0.5))).toBe(20000);
    expect(pokerFaceDelay([95000, 30000], 0, seq(0, 0.5))).toBe(95000);     // a roomy retry's ~100 s, reproduced
    // the only ceiling over a draw: 1.1× the longest latency it was drawn from…
    expect(POKER_FACE_STRETCH).toBe(1.1);
    expect(pokerFaceDelay([20000], 0, seq(0, 1))).toBe(22000);             // +15% jitter, held to +10%
    expect(pokerFaceDelay([20000, 10000], 0, seq(0.6, 1))).toBe(11500);    // a shorter entry keeps its whole jitter
    // …and the sanity ceiling, the longest any real ask can hold the table (60 s + the 180 s roomy retry)
    expect(POKER_FACE_SANITY_MS).toBe(240000);
    expect(pokerFaceDelay([10 * POKER_FACE_SANITY_MS], 0, seq(0, 0.5))).toBe(POKER_FACE_SANITY_MS);
  });
  it('never negative; a broken entry is ignored', () => {
    expect(pokerFaceDelay([NaN, -5], 777, () => 0.5)).toBe(777);
    expect(pokerFaceDelay([NaN, 600], 0, seq(0, 0.5))).toBe(600);
  });
  it('the fakes reproduce the real distribution, slow tail included: every entry is drawn, none exceeded by more than the stretch', () => {
    // a fast model's usual 2 s with one 40 s reasoning outlier
    const history = [1800, 2100, 2500, 1900, 40000];
    const draws = Array.from({ length: 2000 }, (_, i) => pokerFaceDelay(history, 0, (() => { let k = 0; const r = [(i % 5) / 5 + 0.01, (i % 7) / 7]; return () => r[k++]; })()));
    expect(Math.max(...draws)).toBeGreaterThan(8000);                       // the outlier is faked too
    expect(Math.max(...draws)).toBeLessThanOrEqual(40000 * POKER_FACE_STRETCH);
    expect(Math.min(...draws)).toBeGreaterThanOrEqual(Math.floor(1800 * 0.85));
    expect(draws.filter(ms => ms > 8000).length / draws.length).toBeCloseTo(1 / 5, 1);
  });
  it('every draw stays inside the history\'s jittered range', () => {
    const history = [800, 1200, 2500];
    for (let i = 0; i < 200; i += 1) {
      const ms = pokerFaceDelay(history);
      expect(ms).toBeGreaterThanOrEqual(Math.floor(800 * 0.85));
      expect(ms).toBeLessThanOrEqual(Math.ceil(2500 * 1.15));
    }
  });
});

describe('pokerFaceHistory — the real latencies a pause draws from (0.51.0 fix pass 2)', () => {
  const times = {
    ai: { turn: [21000, 19000], response: [] },
    ai2: { turn: [], response: [] },
    ai3: { turn: [], response: [4000] }
  };
  it('the seat\'s own kind first', () => {
    expect(pokerFaceHistory(times, 'ai', 'turn', ['ai2', 'ai3'])).toEqual([21000, 19000]);
    expect(pokerFaceHistory(times, 'ai3', 'response')).toEqual([4000]);
  });
  it('else its OTHER kind — a seat whose own-turn asks take 20 s does not fake 1.5–4.5 s responses', () => {
    expect(pokerFaceHistory(times, 'ai', 'response', ['ai2', 'ai3'])).toEqual([21000, 19000]);
    expect(pokerFaceHistory(times, 'ai3', 'turn')).toEqual([4000]);
  });
  it('else the seats running the same model — that kind, then the other — and never itself twice', () => {
    expect(pokerFaceHistory(times, 'ai2', 'turn', ['ai', 'ai3'])).toEqual([21000, 19000]);
    expect(pokerFaceHistory(times, 'ai2', 'response', ['ai', 'ai3'])).toEqual([4000]);
    expect(pokerFaceHistory(times, 'ai2', 'response', ['ai'])).toEqual([21000, 19000]);
    expect(pokerFaceHistory(times, 'ai2', 'turn', ['ai2'])).toEqual([]);
  });
  it('empty when nothing real has been seen: the caller falls back', () => {
    expect(pokerFaceHistory(times, 'ai2', 'turn')).toEqual([]);
    expect(pokerFaceHistory({}, 'ai', 'response', ['ai2'])).toEqual([]);
    expect(pokerFaceHistory(undefined, 'ai', 'turn')).toEqual([]);
    expect(pokerFaceHistory({ ai: { turn: [NaN, -1] } }, 'ai', 'turn')).toEqual([]);
  });
});

describe('pokerFaceFallback — before any real decision is seen', () => {
  it('a model seat: what its real path waits with the thinking state up, plus a model latency of 1.5–4.5 s', () => {
    expect(pokerFaceFallback({ model: true, realWait: 800 }, () => 0)).toBe(2300);
    expect(pokerFaceFallback({ model: true, realWait: 800 }, () => 1)).toBe(5300);
    expect(pokerFaceFallback({ model: true }, () => 0.5)).toBe(3000);   // a response window: the pre-delay is waited outside
  });
  it('a practice seat: exactly its real path\'s wait — so a practice table at \'instant\' stays instant', () => {
    expect(pokerFaceFallback({ model: false, realWait: 800 }, () => 0.9)).toBe(800);
    expect(pokerFaceFallback({ model: false, realWait: 50 })).toBe(50);
    expect(pokerFaceFallback({ model: false })).toBe(0);
  });
});

describe('withThinkTime — the rolling history', () => {
  it(`keeps the last ${POKER_FACE_HISTORY}, rounded, and refuses what is not a duration`, () => {
    let h = [];
    for (let i = 1; i <= 15; i += 1) h = withThinkTime(h, i * 100 + 0.4);
    expect(h).toHaveLength(POKER_FACE_HISTORY);
    expect(h[0]).toBe(400);
    expect(h[h.length - 1]).toBe(1500);
    expect(withThinkTime(h, NaN)).toBe(h);
    expect(withThinkTime(undefined, -1)).toEqual([]);
    expect(withThinkTime(undefined, 0)).toEqual([0]);
  });
});

describe('the setting — on unless turned off', () => {
  it(`'${POKER_FACE_KEY}' reads ON when absent, ON for anything but 'false'`, () => {
    expect(POKER_FACE_KEY).toBe('ai_poker_face');
    expect(pokerFaceFrom(null)).toBe(true);
    expect(pokerFaceFrom(undefined)).toBe(true);
    expect(pokerFaceFrom('true')).toBe(true);
    expect(pokerFaceFrom('')).toBe(true);
    expect(pokerFaceFrom('false')).toBe(false);
  });
});

describe('recentMovesOf — the prompts\' RECENT MOVES never carry a bare pass', () => {
  const log = [
    'AI casts "Lightning Bolt" targeting PLAYER.',
    'PLAYER passes priority.',
    'AI2 passes priority.',
    'AI passes priority / phase.',
    'System: PLAYER passes until the stack resolves.',
    'AI3 passes priority.',
    'Combat: PLAYER takes 3 total damage.',
    'AI2 passes priority.'
  ];
  it('pure pass lines are dropped first, then the last five kept; the System pass-until line stays', () => {
    expect(recentMovesOf(log)).toEqual([
      'AI casts "Lightning Bolt" targeting PLAYER.',
      'System: PLAYER passes until the stack resolves.',
      'Combat: PLAYER takes 3 total damage.'
    ]);
    expect(recentMovesOf(['a', 'b', 'c', 'd', 'e', 'f', 'AI passes priority.'])).toEqual(['b', 'c', 'd', 'e', 'f']);
    expect(recentMovesOf(undefined)).toEqual([]);
  });
  it('the human\'s own rule notices never reach a seat: a cast refused before blocks says what they were about to do', () => {
    const notices = [
      'AI3 attacks! Declare blockers, then resolve combat damage.',
      'Rules: Declare your blockers first — click Confirm Blocks (with no blockers if you want none).',
      "Rules: AI's Lavinia, Azorius Renegade: you can't cast noncreature spells with mana value greater than the number of lands you control (this one is 4; you control 3).",
      'Combat: PLAYER takes 3 total damage.'
    ];
    expect(recentMovesOf(notices)).toEqual(['AI3 attacks! Declare blockers, then resolve combat damage.', 'Combat: PLAYER takes 3 total damage.']);
    expect(HUMAN_NOTICE_RE.test('[Rules] Cannot skip ahead while something is on the stack — resolve it first.')).toBe(false);
  });
  it('the pass line is exactly the table\'s own two shapes', () => {
    expect(PASS_LINE_RE.test('AI passes priority.')).toBe(true);
    expect(PASS_LINE_RE.test('AI2 passes priority / phase.')).toBe(true);
    expect(PASS_LINE_RE.test('AI passes priority (done for this turn).')).toBe(false);
    expect(PASS_LINE_RE.test('AI responds!')).toBe(false);
  });
  it('the actor prompt renders the filtered slice', () => {
    const s = twoSeatState({ logHistory: ['AI casts "Counterspell".', 'PLAYER passes priority.', 'AI2 passes priority.', 'AI passes priority / phase.'] });
    const prompt = compileGameStatePrompt(s, 'jace');
    const moves = prompt.slice(prompt.indexOf('-- RECENT MOVES LOG --'), prompt.indexOf('LEGAL ACTIONS & INSTRUCTIONS'));
    expect(moves).toContain('AI casts "Counterspell".');
    expect(moves).not.toMatch(/passes priority/);
  });
});
