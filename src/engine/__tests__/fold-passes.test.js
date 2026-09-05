// The four-seat series, step 6A (plan §10.6 item 6, §0.4 M25, §5) —
// `foldPasses`: a round of no-response passes applied in ONE call so the
// table commits once, with `folded` naming every seat whose pass was applied
// so the caller can write each window's trace, capture and log line as if it
// had rendered.
//
// Every assertion is on APPLIED STATE and every four-seat case has a
// two-seat regression beside it (§11.5): at two seats the second pass is the
// settling one, so a fold is exactly one `passPriority` — the WHOLE state
// deep-equal, not a field or two.
//
// CR anchors: 117.4 (all players pass in succession — the integer against
// the live count, §0.4 R15), 117.3b (a settle grants priority afresh, which
// is why a fold stops before one), 800.4a (a departed seat is stepped past,
// not passed for).

import { describe, it, expect, vi } from 'vitest';
import { foldPasses, passPriority, PASS_RESULT } from '../priority';
import { seatIsAi } from '../seats';
import { createEmptyManaPool } from '../../services/gameEngine';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];

/** Four seats player → ai → ai2 → ai3, everyone live, `ai` active in main 1 with an empty stack. */
const fourSeat = (over = {}, { humanChair = true } = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: humanChair ? { kind: 'human', personaId: null } : { kind: 'ai', personaId: 'nissa' },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'ai', passedInSuccession: 0,
    turnNumber: 2, stack: [], logHistory: [], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
    spellsCastThisTurn: {}, lifeLostThisTurn: {}, damageToPlayersThisTurn: {}, commanderDamage: {},
    playerProtection: {}, gameOver: null, mulliganPhase: false
  };
  SEATS.forEach(seat => {
    s[`${seat}Battlefield`] = [];
    s[`${seat}Hand`] = [];
    s[`${seat}Graveyard`] = [];
    s[`${seat}Exile`] = [];
    s[`${seat}Library`] = [];
    s[`${seat}PhasedOut`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = createEmptyManaPool();
    s[`${seat}DeckedOut`] = false;
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: true };
  });
  return { ...s, ...over };
};

/** A two-seat state with no `turnOrder` — every fixture, save and scenario ever written. */
const twoSeat = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  playerManaPool: createEmptyManaPool(), aiManaPool: createEmptyManaPool(),
  currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'player', passedInSuccession: 0,
  turnNumber: 1, stack: [], logHistory: [], hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0, ...over
});

/** The table's question, in miniature: an AI seat may be folded past, a human never. */
const aiOnly = (s, seat) => seatIsAi(s, seat);

/** `passPriority` applied N times — what the fold must equal. */
const passN = (state, n) => {
  let cur = { state, action: null };
  for (let i = 0; i < n; i += 1) cur = passPriority(cur.state);
  return cur;
};

describe('6A — foldPasses: a round of no-response passes in one call', () => {
  it('folds three AI passes into one HAND_OVER chain, `folded` naming them in order, and stops before the pass that would settle', () => {
    // Every chair an AI (the headless pod): ai passes, ai2 passes, ai3
    // passes — three passes, three hand-overs — and the fourth, the
    // player-chair's, would settle (4 ≥ 4), so the fold leaves it to the
    // caller's beat.
    const state = fourSeat({}, { humanChair: false });
    const asked = [];
    const res = foldPasses(state, { canPass: (s, seat) => { asked.push([seat, s.priorityPlayer, s.passedInSuccession]); return aiOnly(s, seat); } });
    expect(res.action).toBe(PASS_RESULT.HAND_OVER);
    expect(res.folded).toEqual(['ai', 'ai2', 'ai3']);
    expect(res.state.priorityPlayer).toBe('player');
    expect(res.state.passedInSuccession).toBe(3);
    // The whole state is what three `passPriority` calls produce.
    expect(res.state).toEqual(passN(state, 3).state);
    // `canPass` is asked of the state the PREVIOUS pass produced — the seat
    // it names already holds priority there, with the count so far — and
    // never about the settling holder.
    expect(asked).toEqual([['ai2', 'ai2', 1], ['ai3', 'ai3', 2]]);
    // …and the settle is the caller's: one more pass ends the step.
    expect(passPriority(res.state).action).toBe(PASS_RESULT.ADVANCE_STEP);
  });

  it('stops at a human holder (never folded past, whatever it could do)', () => {
    // ai3 passes; the next holder is the human at count 1 (2 < 4 would not
    // settle) — the fold ends there because the table's question says so.
    const state = fourSeat({ priorityPlayer: 'ai3' });
    const res = foldPasses(state, { canPass: aiOnly });
    expect(res.folded).toEqual(['ai3']);
    expect(res.action).toBe(PASS_RESULT.HAND_OVER);
    expect(res.state.priorityPlayer).toBe('player');
    expect(res.state.passedInSuccession).toBe(1);
    expect(res.state).toEqual(passPriority(state).state);
  });

  it('stops at a responder (canPass false) and leaves priority with it', () => {
    const state = fourSeat({}, { humanChair: false });
    const canPass = vi.fn((s, seat) => seat !== 'ai2');   // ai2 could respond
    const res = foldPasses(state, { canPass });
    expect(res.folded).toEqual(['ai']);
    expect(res.state.priorityPlayer).toBe('ai2');
    expect(res.state.passedInSuccession).toBe(1);
    expect(res.action).toBe(PASS_RESULT.HAND_OVER);
    expect(canPass).toHaveBeenCalledTimes(1);
    expect(res.state).toEqual(passPriority(state).state);
  });

  it('stops at a settle: the pass that would resolve the stack is never folded', () => {
    // Something on the stack, the player already passed (count 1): ai (2),
    // ai2 (3) fold; ai3's pass would be the fourth and would RESOLVE.
    const spell = { instanceId: 'stack_x', controller: 'player', card: { name: 'Lightning Bolt', typeLine: 'Instant', rulesText: '' } };
    const state = fourSeat({ activePlayer: 'player', priorityPlayer: 'ai', passedInSuccession: 1, stack: [spell] }, { humanChair: false });
    const res = foldPasses(state, { canPass: aiOnly });
    expect(res.folded).toEqual(['ai', 'ai2']);
    expect(res.action).toBe(PASS_RESULT.HAND_OVER);
    expect(res.state.priorityPlayer).toBe('ai3');
    expect(res.state.passedInSuccession).toBe(3);
    expect(res.state.stack).toBe(state.stack);                         // untouched — nothing resolved
    expect(res.state).toEqual(passN(state, 2).state);
    expect(passPriority(res.state).action).toBe(PASS_RESULT.RESOLVE);   // the settle is the caller's
  });

  it('a first pass that settles is returned as `passPriority` returns it — with the settling holder in `folded`', () => {
    // The holder's OWN pass is the caller's decision and always applies;
    // when it is the settling one the action says so and nothing follows.
    const state = fourSeat({ priorityPlayer: 'ai3', passedInSuccession: 3 }, { humanChair: false });
    const res = foldPasses(state, { canPass: aiOnly });
    const one = passPriority(state);
    expect(res.action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(res.folded).toEqual(['ai3']);
    expect(res.state).toEqual(one.state);
  });

  it('skips a seat eliminated mid-fold: stepped past, not asked, not counted, not named (CR 800.4a)', () => {
    const state = fourSeat({
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 5, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra' }
      }
    });
    const canPass = vi.fn(aiOnly);
    const res = foldPasses(state, { canPass });
    // ai passes (1); ai2 is out, so priority goes to ai3, which passes (2);
    // the human's pass would settle (3 ≥ 3 live).
    expect(res.folded).toEqual(['ai', 'ai3']);
    expect(res.state.priorityPlayer).toBe('player');
    expect(res.state.passedInSuccession).toBe(2);
    expect(canPass.mock.calls.map(([, seat]) => seat)).toEqual(['ai3']);
    expect(res.state).toEqual(passN(state, 2).state);
  });

  it('a departed HOLDER is stepped past without a pass: `folded` starts with the first live seat that passed', () => {
    const state = fourSeat({
      priorityPlayer: 'ai2',
      seats: {
        player: { kind: 'human', personaId: null },
        ai: { kind: 'ai', personaId: 'jace' },
        ai2: { kind: 'ai', personaId: 'liliana', eliminated: { reason: 'life', turn: 5, sweep: 1, by: null } },
        ai3: { kind: 'ai', personaId: 'chandra' }
      }
    });
    const res = foldPasses(state, { canPass: aiOnly });
    expect(res.folded).toEqual(['ai3']);
    expect(res.state.priorityPlayer).toBe('player');
    expect(res.state.passedInSuccession).toBe(1);
    expect(res.state).toEqual(passN(state, 2).state);
  });

  it('never folds when holdingPriority is set (the human asked for the next window)', () => {
    const state = fourSeat({ holdingPriority: true }, { humanChair: false });
    const res = foldPasses(state, { canPass: aiOnly });
    expect(res.folded).toEqual(['ai']);
    expect(res.state.priorityPlayer).toBe('ai2');
    expect(res.state).toEqual(passPriority(state).state);
  });

  it('without a canPass, and when nobody holds priority, it is passPriority with `folded` beside it', () => {
    const state = fourSeat({}, { humanChair: false });
    expect(foldPasses(state)).toEqual({ ...passPriority(state), folded: ['ai'] });
    const nobody = fourSeat({ priorityPlayer: null });
    expect(foldPasses(nobody, { canPass: aiOnly })).toEqual({ state: nobody, action: PASS_RESULT.NONE, folded: [] });
  });
});

describe('6A — two seats: a fold is exactly one passPriority (the table nobody may move)', () => {
  it('N=2, the AI opponent cannot respond: exactly one pass is folded and the WHOLE state deep-equals one passPriority', () => {
    // The human passes; the AI's pass would be the second and would settle,
    // so the fold ends at the hand-over — whatever `canPass` says.
    const state = twoSeat();
    const canPass = vi.fn(() => true);
    const res = foldPasses(state, { canPass });
    const one = passPriority(state);
    expect(res.folded).toEqual(['player']);
    expect(res.action).toBe(PASS_RESULT.HAND_OVER);
    expect(res.state).toEqual(one.state);
    expect(canPass).not.toHaveBeenCalled();
  });

  it('N=2 from the AI side: the same, in both directions', () => {
    const state = twoSeat({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const res = foldPasses(state, { canPass: () => true });
    expect(res.folded).toEqual(['ai']);
    expect(res.state).toEqual(passPriority(state).state);
    expect(res.state.priorityPlayer).toBe('player');
    expect(res.state.passedInSuccession).toBe(1);
  });

  it('N=2, the settling pass: the action and the state are passPriority\'s, `folded` names the settler', () => {
    const state = twoSeat({ priorityPlayer: 'ai', passedInSuccession: 1 });
    const res = foldPasses(state, { canPass: () => true });
    const one = passPriority(state);
    expect(res.action).toBe(PASS_RESULT.ADVANCE_STEP);
    expect(res.folded).toEqual(['ai']);
    expect(res.state).toEqual(one.state);
  });
});
