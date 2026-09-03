// The CHOOSE_PLAYER carrier — the shape the compiler emits when a HUMAN
// controller's "target opponent" (or a multi-defender "defending player")
// atom needs a seat chosen at a table of three or more (four-seat series,
// step 3D; plan §9.2, §9.3, §0.4 M18). Shared with step 3E, whose applier
// meets it inside `applyMutations`: an AI controller is answered inline
// through `chooseOpponent`; a human with two or more candidates is PARKED in
// the single `pendingPlayerChoice` slot with `payload.rest` = the batch's
// remaining mutations. Both answer through `resumeRequest(state, request,
// seatId)` and the `'compiledAudience'` resumer abilityTriggers.js registers,
// which re-runs `toMutations` for `payload.atoms` with the chosen seat and
// then applies `payload.rest`.
//
// Every field is a plain value — the carrier lives in game state and has to
// survive JSON (the autosave, the debug capture) and the transposition
// (`controller`, `among`, `chosenSeat` and `payload.ctx.controller` are seat
// values mirror.js swaps; `payload.atoms` carries no seat id at all).
//
// `CHOOSE_PLAYER_MUTATION` below is byte for byte what `toMutations` emits for
// the fixture in `choose-player.fixture.test`-style pins (seats-audiences.test.js
// asserts the emitter's output deep-equals it); 3E's tests import the same
// object so the two ends of the contract can never drift.

import { fourSeatState, card } from './seats-statics.fixture';

export const TARGET_DISCARD_TEXT = 'Target opponent discards a card.';

/** The source the fixture mutation was emitted for. */
export const choosePlayerSource = () =>
  card('player_probe_discard', 'Probe Discard', 'Sorcery', { owner: 'player', rulesText: TARGET_DISCARD_TEXT, manaCost: '{B}' });

/** The compiled atom the fixture carries (parseEffectAtoms' output for the text above). */
export const TARGET_DISCARD_ATOM = Object.freeze({
  kind: 'discard', amount: 1, who: 'opponent', scope: 'target', raw: TARGET_DISCARD_TEXT
});

/**
 * The four-seat state the fixture was emitted on: the human at `player`,
 * three live AI opponents (every seat holds a card, so the choice is real).
 */
export const choosePlayerState = () => fourSeatState({
  playerHand: [card('player_h1', 'Island', 'Basic Land — Island', { owner: 'player' })],
  aiHand: [card('ai_h1', 'Island', 'Basic Land — Island', { owner: 'ai' })],
  ai2Hand: [card('ai2_h1', 'Island', 'Basic Land — Island', { owner: 'ai2' }), card('ai2_h2', 'Forest', 'Basic Land — Forest', { owner: 'ai2' })],
  ai3Hand: [card('ai3_h1', 'Island', 'Basic Land — Island', { owner: 'ai3' })]
});

/**
 * The pseudo-mutation, exactly as emitted for `choosePlayerSource()` cast by
 * the human on `choosePlayerState()`:
 *
 *   type          'CHOOSE_PLAYER'
 *   controller    the seat that must choose (the atom's controller)
 *   purpose       the threat.js purpose the AI policy would use for the same atom
 *   among         the live candidates, in turn order after the controller
 *   resumeKey     'compiledAudience'
 *   sourceCardName / prompt   for the surface that renders the choice
 *   payload.atom  the atom that needs the seat
 *   payload.atoms the atom AND every atom after it in its list — all re-run
 *                 with `chosenSeat` (one choice serves a whole "target
 *                 opponent discards a card and loses 2 life")
 *   payload.rest  the batch's remaining mutations, filled by the APPLIER (3E)
 *   payload.ctx   the emit context minus `state`/functions, so the resumer
 *                 re-runs the emitter with the same source, targets and X
 */
export const CHOOSE_PLAYER_MUTATION = Object.freeze({
  type: 'CHOOSE_PLAYER',
  controller: 'player',
  purpose: 'discard',
  among: ['ai', 'ai2', 'ai3'],
  resumeKey: 'compiledAudience',
  sourceCardName: 'Probe Discard',
  prompt: '"Probe Discard" — choose a target opponent',
  payload: {
    atom: TARGET_DISCARD_ATOM,
    atoms: [TARGET_DISCARD_ATOM],
    rest: [],
    ctx: {
      controller: 'player',
      sourceCard: choosePlayerSource(),
      targetId: null
    }
  }
});

/**
 * The `choosePlayer` REQUEST 3E parks in `pendingPlayerChoice` for a human
 * controller (plan §9.3): the same fields plus the request vocabulary —
 * `who` (the addressee `PENDING_REQUEST_SLOTS` reads), `audience` (the seat
 * `resumeRequest` records the answer for) and an empty `remainingSeats`
 * (nothing else to walk; the continuation fields make `hasContinuation`
 * true so `dropRequestsFor` and `resumeRequest` treat it as a parked walk).
 * `rest` is the batch's remaining mutations at the moment of parking.
 */
export const choosePlayerRequestOf = (mutation, rest = []) => ({
  type: 'choosePlayer',
  who: mutation.controller,
  controller: mutation.controller,
  audience: mutation.controller,
  remainingSeats: [],
  answers: [],
  mode: 'simultaneous',
  purpose: mutation.purpose,
  among: [...mutation.among],
  sourceCardName: mutation.sourceCardName ?? null,
  prompt: mutation.prompt ?? null,
  resumeKey: mutation.resumeKey,
  payload: { ...mutation.payload, rest: [...rest] }
});
