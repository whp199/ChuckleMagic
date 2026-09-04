// The keep-sacrifice modal's CANCEL, and the one policy behind it.
//
// TRIAGE PASS, 0.9.2 — reported by the wave-4 review of step 4B (P8: "the
// keep-sacrifice modal's Cancel computes `.slice(0, ksReq.keep)`, which is
// `slice(0, null)` for the SACRIFICE printing, so cancelling a 'sacrifice N'
// prompt sacrifices nothing"), left alone there because `Tabletop.jsx` was
// another step's file, and reachable at TWO seats by a real human in the
// shipped build.
//
// The two printings of one decision (0.6.7 M2):
//
//   KEEP      "that player chooses up to two creatures they control, then
//             sacrifices the rest" — the answer names what STAYS.
//   SACRIFICE "that player sacrifices a creature of their choice" — the
//             answer names what GOES.
//
// `keepSacrificeDecide` sets the request's `keep` to NULL on the sacrifice
// printing (only one of the two counts is ever a number, so the modal can ask
// the question the card asks). The component's own copy of the cancel policy
// sliced `keep`: `[].slice(0, null)` is `[]`, an empty answer on a SACRIFICE
// printing means "nothing was chosen to go", and a mandatory sacrifice was
// skipped by pressing a button labelled Cancel.
//
// The policy is `keepSacrificePolicy` — one function, now exported, so no
// second copy can disagree with it about which of the two printings it is
// answering.
//
// FIRST FIX PASS, 0.9.2 — this header used to claim "the AI, the auto-answer
// and the modal's Cancel all read" it. The adversarial rules review checked
// and the auto-answer did not: `answerFor` in Tabletop.jsx kept a third copy,
// correctly sized and correctly meant but ranked by CMC where the engine
// ranks by power, so an AI in the HUMAN's chair gave up a different creature
// than the same model in any other chair. That arm now reads this policy too
// and the sentence above is true as written. Pinned in
// components/__tests__/fixpass-auto-answer-source.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { twoSeatState, fourSeatState } from './seats-statics.fixture';
import { keepSacrificePolicy, resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { sacrificePool } from '../abilities';

// ── real oracle text ────────────────────────────────────────────────────────

// The SACRIFICE printing. Birth of the Imperium is in the shipped preset deck
// `Forces of the Imperium` (services/presetDecks.js), so a two-player game
// against that deck reaches this prompt: at two seats "each opponent" is the
// human, alone.
const BIRTH_II = 'Each opponent sacrifices a creature of their choice.';
const BIRTH_TEXT = `(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nII — ${BIRTH_II}`;
// The KEEP printing, for the regression half: the cancel answer must not move.
const ARCHFIEND_CLAUSE = "At the beginning of each opponent's end step, that player chooses up to two creatures they control, then sacrifices the rest.";
const ARCHFIEND_TEXT = `Flying\n${ARCHFIEND_CLAUSE}`;

// ── fixtures ────────────────────────────────────────────────────────────────

const card = (instanceId, name, typeLine, over = {}) => ({
  instanceId, name, typeLine, rulesText: '', manaCost: '', counters: 0,
  tapped: false, summoningSickness: false, ...over
});

/** A creature with a stated power, so the policy's ranking is readable. */
const beast = (seat, n, power) =>
  card(`${seat}_b${n}`, `${seat.toUpperCase()} Beast ${n}`, 'Creature — Beast',
    { owner: seat, power: String(power), toughness: String(power) });

/**
 * A step-owner trigger (Archfiend), stacked on `stepOwner`'s step.
 * `clause` is the ONE line the trigger put on the stack — a card with several
 * abilities stacks the one that fired, not its whole text box — while
 * `originalCard` keeps the printed card, which is what the rung matches on.
 */
const stepOwnerItem = (name, text, clause, typeLine, controller, stepOwner, eventType) => {
  const original = card(`src_${controller}`, name, typeLine, { owner: controller, rulesText: text, power: '6', toughness: '6' });
  return {
    instanceId: `t_${stepOwner}`,
    card: {
      name: `${name} Trigger`, typeLine: 'Triggered Ability',
      rulesText: clause, instanceId: `tc_${stepOwner}`, isTrigger: true, originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType, subjectName: name, subjectController: stepOwner, payload: null, subject: null }
  };
};

/** Birth of the Imperium's chapter II — the WALK, so a pod parks a request. */
const birthItem = (controller) => {
  const original = card(`bi_${controller}`, 'Birth of the Imperium', 'Enchantment — Saga',
    { owner: controller, rulesText: BIRTH_TEXT, counters: { lore: 2 } });
  return {
    instanceId: `bi_t_${controller}`,
    card: {
      name: 'Birth of the Imperium Chapter', typeLine: 'Triggered Ability',
      rulesText: BIRTH_II, instanceId: `bi_tc_${controller}`, isTrigger: true, originalCard: original
    },
    controller, targetCardId: null, countered: false, isTrigger: true,
    triggerContext: { eventType: 'sagaChapter', subjectName: 'Birth of the Imperium', subjectController: controller, payload: null, subject: original }
  };
};

/**
 * What the component's Cancel button used to answer with, kept here as the
 * NEGATIVE CONTROL: the defect is not "an odd order", it is that this
 * expression reads a field the sacrifice printing sets to null.
 */
const oldCancelAnswer = (candidates, req) => [...candidates]
  .sort((a, b) => (parseInt(b.power, 10) || 0) - (parseInt(a.power, 10) || 0))
  .slice(0, req.keep)
  .map(c => c.instanceId);

/** What the component's Cancel button answers with now, in its own terms. */
const cancelAnswer = (candidates, req) => {
  const sacrificing = Number.isFinite(req.sacrifice);
  const count = Math.min(sacrificing ? req.sacrifice : req.keep, candidates.length);
  return keepSacrificePolicy(candidates, sacrificing ? { sacrifice: count } : { keep: count });
};

const names = (zone) => (zone || []).map(c => c.name);

// ────────────────────────────────────────────────────────────────────────────
// Two seats — the table the owner actually plays
// ────────────────────────────────────────────────────────────────────────────

describe('two seats — cancelling a "sacrifices a creature of their choice" prompt', () => {
  const board = () => twoSeatState({
    activePlayer: 'ai', currentPhase: 'main1',
    playerBattlefield: [beast('player', 1, 1), beast('player', 2, 3), beast('player', 3, 5)],
    seats: { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } }
  });

  /** The request the rung really parks for the human at two seats. */
  const parked = () => {
    const item = birthItem('ai');
    const res = resolveScriptedItem({ ...board(), stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    // One audience is not a walk: the rung hands back the two-player request
    // and the table parks it in `pendingKeepSacrifice`.
    expect(res.requests).toHaveLength(1);
    return res.requests[0];
  };

  it('the parked request carries sacrifice 1 and keep NULL — which is why the old Cancel answered nothing', () => {
    const req = parked();
    expect(req.type).toBe('keepSacrifice');
    expect(req.sacrifice).toBe(1);
    expect(req.keep).toBeNull();
    // The reported defect, reproduced exactly: `slice(0, null)` is `[]`, and
    // an empty answer on the SACRIFICE printing means "nothing goes".
    expect(oldCancelAnswer(board().playerBattlefield, req)).toEqual([]);
  });

  it('Cancel now answers with the one creature the policy gives up — the weakest', () => {
    const req = parked();
    const pool = sacrificePool(board().playerBattlefield, req.filter || 'creature');
    const answer = cancelAnswer(pool, req);
    expect(answer).toEqual(['player_b1']);            // power 1, the worst of 1/3/5
    // …and it is the SAME answer the AI gives for the same shape, which is the
    // sentence the modal's comment has always made.
    expect(answer).toEqual(keepSacrificePolicy(pool, { sacrifice: 1 }));
  });

  it('a "chooses up to two … then sacrifices the rest" cancel is UNMOVED — the keep printing keeps the biggest', () => {
    const item = stepOwnerItem('Archfiend of Depravity', ARCHFIEND_TEXT, ARCHFIEND_CLAUSE, 'Creature — Demon', 'ai', 'player', 'endStep');
    const res = resolveScriptedItem({ ...board(), activePlayer: 'player', currentPhase: 'end', stack: [item] }, item, {});
    const req = res.requests[0];
    expect(req.keep).toBe(2);
    expect(req.sacrifice).toBeNull();
    const pool = sacrificePool(board().playerBattlefield, req.filter || 'creature');
    // Deep equality against the expression this replaced: on the KEEP
    // printing the two are the same answer, so no committed behaviour moves.
    expect(cancelAnswer(pool, req)).toEqual(oldCancelAnswer(pool, req));
    expect(cancelAnswer(pool, req)).toEqual(['player_b3', 'player_b2']);
  });

  it('a pool smaller than the printed count, and an empty pool, answer without inventing a card', () => {
    expect(keepSacrificePolicy([], { sacrifice: 1 })).toEqual([]);
    expect(keepSacrificePolicy([], { keep: 2 })).toEqual([]);
    const one = [beast('player', 1, 2)];
    // "sacrifices two" with one creature: the answer NAMES THE CASUALTY, and
    // there is one.
    expect(keepSacrificePolicy(one, { sacrifice: Math.min(2, one.length) })).toEqual(['player_b1']);
    // "keep two" with one creature: the answer NAMES THE SURVIVOR, the same
    // card — so nothing is sacrificed. The two printings agree on the board
    // and disagree only about what the list means, which is the whole reason
    // one function reads both.
    expect(keepSacrificePolicy(one, { keep: Math.min(2, one.length) })).toEqual(['player_b1']);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// Four seats — the same answer, through the walk's real settle
// ────────────────────────────────────────────────────────────────────────────

describe('four seats — the cancel answer through the walk that parks it', () => {
  it('the human cancelling a parked "each opponent sacrifices" gives up exactly one creature', () => {
    const before = fourSeatState({
      activePlayer: 'ai3',
      playerBattlefield: [beast('player', 1, 1), beast('player', 2, 4)],
      aiBattlefield: [beast('ai', 1, 2), beast('ai', 2, 3)],
      ai2Battlefield: [beast('ai2', 1, 2), beast('ai2', 2, 3)]
    });
    const item = birthItem('ai3');
    const res = resolveScriptedItem({ ...before, stack: [item] }, item, {});
    const parkedState = res.state;
    const req = parkedState.pendingKeepSacrifice;
    expect(req).toBeTruthy();
    expect(req.audience).toBe('player');
    expect(req.sacrifice).toBe(1);
    expect(req.keep).toBeNull();

    // Cancel, exactly as the component computes it: the live pool, the
    // request's own counts, one policy.
    const pool = sacrificePool(parkedState.playerBattlefield, req.filter || 'creature');
    const answer = cancelAnswer(pool, req);
    expect(answer).toEqual(['player_b1']);

    const after = resumeRequest(parkedState, req, answer, {}).state;
    expect(names(after.playerGraveyard)).toEqual(['PLAYER Beast 1']);
    expect(names(after.playerBattlefield)).toEqual(['PLAYER Beast 2']);
    // The old answer on this same request is the empty list, which the settle
    // reads as "chose nothing to go" — the human would have kept both.
    const stale = resumeRequest(parkedState, req, oldCancelAnswer(pool, req), {}).state;
    expect(names(stale.playerGraveyard)).toEqual([]);
  });
});
