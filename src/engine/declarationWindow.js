// CR 509.1 — the declare blockers step opens with a turn-based action, and
// nobody receives priority in it until every defending player has declared.
// While a declaration is owed no player casts a spell or activates a nonmana
// ability; mana abilities stay (CR 509.1d–f: a block's costs are paid with
// them). Shaped like engine/splitSecond.js and asked beside it: by
// `printedCastTimingProblem` (every cast, the AI's and the card menu's too),
// by `validateCosts` (every activation), and by the two special actions the
// ACTIVE seat could otherwise still take in the window — turning a
// permanent face up and foretelling — because the priority loop parks
// priority on the active seat while it waits, so "does it hold priority?"
// answered yes for it.
//
// Play report 2026-10-27 (debug-2026-10-27T01-52-29, entries 1759–1783): a
// pod opponent attacked the human with Chatterfang, and the human cast
// Swords to Plowshares in declare blockers BEFORE declaring blocks. The
// table waits on exactly this window ('waiting for blocker declarations' in
// Tabletop's priority loop), so the spell sat on a stack nothing could
// resolve, the stack panel hid Confirm Blocks — the one control that closes
// the window — and the game hung. The cast is refused now, saying what to
// do instead; the attacked seat's legal windows are the two attacked stops
// in engine/stops.js (the attacker's declare attackers step, and after its
// own blocks), which is what makes the refusal's "you get priority after
// that, before combat damage" true at the default stops.
//
// The declare attackers step keeps its own gate (DECLARE_FIRST_RULE in
// engine/attackers.js, for the active seat only): an AI seat that attacks
// with nothing never stamps `attackersDeclared`, so a gate there for every
// seat would refuse the defenders' legal window after the declaration.
import { normalizeStep } from './phases';
import { labelFor, seatIsAi } from './seats';
import { blockChooserFor } from './blockingControl';
import { blockWindowOf } from '../services/tableSeats';

/** What the human who owes blocks is told to do — the first sentence of the
 * cast refusal below and the whole of the table's pass notice
 * (combatBarModel.js `blockWaitNoticeOf`), so the two never drift apart. */
export const CONFIRM_BLOCKS_FIRST = 'Declare your blockers first — click Confirm Blocks (with no blockers if you want none).';

export const DECLARE_BLOCKS_FIRST_RULE = `${CONFIRM_BLOCKS_FIRST} ` +
  'Nobody receives priority in the declare blockers step until every defending player has declared (CR 509.1); ' +
  'you get priority after that, before combat damage.';

/**
 * The seat whose blocks are still owed in this declare blockers step, or
 * null — `blockWindowOf`'s `pendingSeat`, the very predicate the priority
 * loop freezes on, so the gate and the wait can never disagree.
 */
export const blocksOwedBy = (state) =>
  normalizeStep(state?.currentPhase) === 'declareBlockers' ? blockWindowOf(state).pendingSeat : null;

/**
 * Why `side` may not put an object on the stack right now because a block
 * declaration is owed, or null. A mana ability is never refused. The seat
 * that must declare (the defender, or whoever chooses its blockers — Master
 * Warcraft) is told to declare; everyone else is told whom the table waits
 * on.
 */
export const combatDeclarationProblem = (state, side, ability = null) => {
  if (ability?.kind === 'mana') return null;
  const seat = blocksOwedBy(state);
  if (!seat) return null;
  const chooser = blockChooserFor(state, seat);
  if (side && chooser === side) {
    // Master Warcraft: the chooser declares ANOTHER seat's blocks, and the
    // Confirm Blocks button is drawn only for a seat's own window. An AI
    // seat's refusal note is read by a model, which has no button to click.
    if (chooser !== seat) return `Choose ${labelFor(seat)}'s blockers first — nobody receives priority in the declare blockers step until every defending player has declared (CR 509.1).`;
    if (seatIsAi(state, side)) return 'Declare your blockers first — nobody receives priority in the declare blockers step until every defending player has declared (CR 509.1).';
    return DECLARE_BLOCKS_FIRST_RULE;
  }
  const who = chooser !== seat
    ? `${labelFor(chooser)} has not declared ${labelFor(seat)}'s blockers yet`
    : `${labelFor(seat)} has not declared blockers yet`;
  return `Wait for blocks — ${who}, and nobody receives priority until every defending player has (CR 509.1).`;
};
