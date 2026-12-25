// src/services/tableSeats.js — the pure seat-routing decisions the table
// makes (four-seat series, wave 3, step 3A; plan §5's loop paragraph, §8.3,
// §9.3, §10.7, §0.4 M11–M15).
//
// Tabletop.jsx keeps the state and the handlers (architecture rule 3:
// extract AROUND the state model); what lives here is every decision its
// priority loop, its phase automation, its mulligan, its blocks window and
// its auto-answer make that can be stated as a pure function of a state —
// so the four-seat behaviour is pinned on APPLIED STATE by
// `__tests__/table-seats.test.js`, a two-seat regression beside every case,
// which a component with no DOM runner cannot give. Nothing here reads a
// ref, a timer or the DOM; the component passes in what it knows.
//
// Imports the engine's vocabulary (seats, the transposition, the stored
// defender, the step names, the one list of request slots). The pacing table
// it carried as a shim until 5A is `services/pacing.js` (pure) and is read
// by Tabletop directly.

import { seatsOf, liveSeats, seatIsAi, seatIsHuman, isEliminated, apnapOrder, zoneKey, isSeatId, findPermanent } from '../engine/seats';
import { swapSeats, swapLogLine } from '../engine/mirror';
import { attackersAimedAt } from '../engine/attackers';
import { normalizeStep, extraTurnTag, isCombatStep, additionalStepTag } from '../engine/phases';
import { stackTargetsOf } from '../engine/stackTargets';
import { isFaceDownObject } from '../engine/faceDown';
import {blockChooserFor} from '../engine/blockingControl';
import { isBudgetedSpellStop, spellStopSpentOn } from '../engine/stops';
import { respondableOptions } from '../engine/priority';
import { PENDING_REQUEST_SLOTS, slotFor, addresseeOf } from '../engine/requests';
import { commanderEntries } from '../engine/commandZone';
import { freeMulligans } from '../engine/twoPlayerOpening';

// ─── Pacing (§10.7, §0.4 P1) ─────────────────────────────────────────────
//
// 3A shipped the delay numbers here as a stand-in; 4C moved them to their own
// pure module (`services/pacing.js`: three speeds, the `involvesHuman` rule,
// and `INSTANT_MS` with the measurement that justifies it); 5A deleted the
// two-speed shim that used to sit here (`TABLE_DELAYS` / `TABLE_SPEEDS` /
// `tableSpeedOf` / `delayForSpeed`) once Tabletop called
// `pacing.delayFor(kind, { speed, involvesHuman, liveSeats })` per transition
// itself. Nothing about pacing lives in this file any more — a reader who
// wants a number goes to pacing.js, and the source pin in
// `__tests__/tabletop-seats-source.test.js` reads `DELAYS`/`TRANSITION_KINDS`
// from there.

// ─── The one list of request slots (§0.4 M15, M20) ─────────────────────────

/** Is any state-carried request slot occupied? Read from `PENDING_REQUEST_SLOTS` by the loop's gate and the autosave gate. */
export const hasPendingSlot = (state) => PENDING_REQUEST_SLOTS.some(slot =>
  (slot.list ? (state?.[slot.key] || []).length > 0 : !!state?.[slot.key])) || !!state?.pendingSplice?.request;

// ─── Undo (play report 2026-10-27) ──────────────────────────────────────────

/**
 * A snapshot taken while a question was open. The answer handlers record
 * BEFORE they answer (Rhystic Study's tax, a land request, keep-sacrifice, a
 * card pick, a resolution cast), and the library search / Brainstorm /
 * choose / Ponder pickers record with their "a picker is open" flag set
 * while the stack item lives only in component state. Restored, the first
 * reopens a full-screen modal over the only Undo button, and answering it
 * records the same snapshot again: the reported game pressed Undo twelve
 * times and never got back past Rhystic Study's tax. The second freezes the
 * table on a flag no modal is left to clear. Read through `hasPendingSlot`,
 * so a new slot is covered by the one list.
 */
export const isMidDecisionSnapshot = (state) =>
  !!state && (hasPendingSlot(state) || !!state.isSearchingLibrary || !!state.isBrainstorming || midDecision.has(state));

/**
 * Some questions of a resolution live in the table's component alone ("you
 * may", "you may pay", which card of the graveyard), while their item has
 * already left the stack: Aesi's "you may draw a card" was answered, undone,
 * and neither the trigger nor the question was there. Nothing in the state
 * tells such a snapshot, so the table notes it when it takes one.
 */
const midDecision = new WeakSet();
export const noteMidDecision = (snapshot) => { midDecision.add(snapshot); };

/** So long after an Undo the next press still belongs to it (Tabletop, `undoRunStands`). */
export const UNDO_RUN_MS = 15000;

/**
 * The history without the steps at its end that only play again what the last
 * Undo took back. When there is nothing below them the oldest stays, the board
 * that Undo landed on: a press always lands somewhere.
 */
export const withoutReplays = (history, replays) => {
  let end = history.length;
  while (end > 1 && replays.has(history[end - 1])) end -= 1;
  return history.slice(0, end);
};

/**
 * Where an Undo (or a Judge rewind of `steps`) lands: `steps` back, then on
 * back past every mid-decision snapshot, so an answered question is undone
 * together with the action that asked it. When nothing older is clean the
 * oldest snapshot is used, so Undo always moves. `{ target, remaining,
 * rewound }` (`remaining` is the history left behind, `rewound` how many
 * snapshots the press spent, which is what the log reports), or null for an
 * empty history.
 */
export const undoStepOf = (history, steps = 1) => {
  const list = Array.isArray(history) ? history : [];
  if (list.length === 0) return null;
  const n = Number.isFinite(steps) ? Math.max(1, Math.floor(steps)) : 1;
  let i = Math.max(0, list.length - n);
  while (i > 0 && isMidDecisionSnapshot(list[i])) i -= 1;
  return { target: list[i], remaining: list.slice(0, i), rewound: list.length - i };
};

/**
 * The stack a restore put back, named, or null for an empty one. Walking past
 * an answered question usually lands on the snapshot taken just before the
 * object resolved, so the object is back on the stack — and a human with
 * nothing to respond with has no stop there, so the loop passed straight
 * back into the same question two pass beats later. Tabletop arms a one-shot
 * hold on a restore with a stack, standing while the stack is still this one
 * (`undoHoldRef`): the human gets one window on the restored board.
 */
export const undoHoldKeyOf = (state) => {
  const stack = state?.stack || [];
  return stack.length ? stack.map((item, i) => item?.instanceId ?? `#${i}`).join('|') : null;
};

// ─── The transposition write (§8.3) ─────────────────────────────────────────

/**
 * One functional update run with `seat` sitting in `chair`: the state is
 * transposed (`swapSeats`), the updater runs on that view, the log lines it
 * appended are relabelled for the real table, and the result is transposed
 * back. `chair: 'ai'` is `setSeatState` — the machinery that thinks as "ai"
 * acting for any seat (the identity for `ai` itself, which the caller short-
 * circuits); `chair: 'player'` is the auto-answer's lens — the human chair's
 * handlers answering a request addressed to another AI seat. The same
 * reference back when the updater changed nothing.
 */
export const chairView = (state, seat, chair) => (seat === chair ? state : swapSeats(state, seat, chair));
export const chairUpdate = (prev, seat, chair, updater) => {
  if (!prev) return prev;
  if (seat === chair) return updater(prev);
  const before = swapSeats(prev, seat, chair);
  const after = updater(before);
  if (!after || after === before) return prev;
  const n = (before.logHistory || []).length;
  const logs = after.logHistory || [];
  const fixed = logs.length > n
    ? [...logs.slice(0, n), ...logs.slice(n).map(line => swapLogLine(line, seat, chair))]
    : logs;
  return swapSeats(fixed === logs ? after : { ...after, logHistory: fixed }, seat, chair);
};

// ─── The loop (§5) ──────────────────────────────────────────────────────────

/**
 * 0.4.0 W4 / 3A — is this a window where consulting the AI is worth a
 * round-trip? `view` is the deciding seat's VIEW, in which it is `ai`. Three
 * shapes, and no others: something it does not control on the stack; a
 * creature attacking IT (the stored defender through `attackersAimedAt`;
 * at two seats every attacker on the other field, as before) with the stack
 * empty; another seat's end step with the stack empty. Its OWN turn and its
 * own spells are the action queue's job.
 */
export const aiHasResponseWindow = (view) => {
  const stack = view?.stack || [];
  const top = stack[stack.length - 1];
  if (top) return top.controller !== 'ai';
  // EDHREC cluster 124 — on its own turn the seat is asked in one window: its
  // declare blockers step once blocks are made, when it holds a ninjutsu it
  // could activate (the queue that declared its attackers has closed by then).
  // EDHREC cluster 554 — and its upkeep, with the stack empty, when it holds
  // a forecast it can activate (payable, with a legal target): the passive
  // walk holds while it is asked (Tabletop's `aiStepWindowPending`).
  if (view?.activePlayer === 'ai' && normalizeStep(view?.currentPhase) === 'upkeep')
    return respondableOptions(view, 'ai').abilities.some(o => o.ability?.keyword === 'forecast');
  if (view?.activePlayer === 'ai') return normalizeStep(view?.currentPhase) === 'declareBlockers' && !!view?.blocksDeclared &&
    // EDHREC cluster 552 — or a sneak it could cast (engine/sneak.js).
    (respondableOptions(view, 'ai').abilities.some(o => o.ability?.keyword === 'ninjutsu') || respondableOptions(view, 'ai').spells.some(o => o.sneaked));
  const step = normalizeStep(view?.currentPhase);
  if (step === 'end') return true;
  if (step === 'declareAttackers' || step === 'declareBlockers') {
    return attackersAimedAt(view, 'ai').length > 0;
  }
  return false;
};

/**
 * EDHREC cluster 554 — does the seat's DECK hold a card with forecast? Every
 * card it owns wherever it is, its library included, so the answer is the
 * same all game and says nothing about what is in its hand this upkeep.
 */
const FORECAST_LINE = /(?:^|\n)\s*Forecast\s*[—–-]/i;
export const deckHasForecast = (view, seat = 'ai') => {
  const forecast = c => !!c && !c.isToken && FORECAST_LINE.test(String(c.rulesText || ''));
  if (['Library', 'Hand', 'Graveyard', 'Exile'].some(zone => (view?.[zoneKey(seat, zone)] || []).some(forecast))) return true;
  if (commanderEntries(view?.[zoneKey(seat, 'CommandZone')]).some(entry => forecast(entry.commander))) return true;
  return seatsOf(view).some(s => ['Battlefield', 'Graveyard', 'Exile'].some(zone => (view?.[zoneKey(s, zone)] || [])
    .some(c => forecast(c) && (c.owner ?? s) === seat)));
};

/**
 * 0.51.0 — fix pass 2: the window as anyone at the table sees it — the one
 * the AI poker face's pass line and pause key on (Tabletop's `passLineDue`).
 * `aiHasResponseWindow`, except on the seat's OWN turn: its declare blockers
 * step, once blocks are made, with an unblocked attacker of its own on the
 * battlefield, whatever its hand holds. The hidden half — does it hold a
 * ninjutsu it could activate? — still decides whether the model is ASKED
 * (`aiHasResponseWindow` and `canRespond`), never whether the table shows a
 * decision: keyed on the hand, the pass line and the "considering" pause
 * appeared exactly when it held a usable ninjutsu and declined it.
 */
// EDHREC cluster 554 — and its own upkeep, when its deck holds a forecast
// card (`deckHasForecast`), whatever its hand holds: the walk holds, the
// pause and the pass line come, alike whether it can forecast or not; only
// `aiHasResponseWindow` (a usable forecast in hand) decides that it is ASKED.
// A seat whose deck has none passes its upkeep as before.
export const publicResponseWindow = (view) => {
  if ((view?.stack || []).length > 0 || view?.activePlayer !== 'ai') return aiHasResponseWindow(view);
  if (normalizeStep(view?.currentPhase) === 'upkeep') return deckHasForecast(view);
  return normalizeStep(view?.currentPhase) === 'declareBlockers' && !!view?.blocksDeclared &&
    (view?.aiBattlefield || []).some(c => c?.attacking && !c.phasedOut && !(c.blockedBy || []).length);
};

/**
 * 0.51.0 — fix pass 2: may the parked queue's wake-up run now? Not while a
 * DECISION holds the table — a response being asked (`responding`, the
 * table's `aiRespondingRef`), the thinking flag up, or an AI poker-face pause
 * in flight (`pauses`, the count of `faceWaits`): the resumed run would clear
 * the thinking flag of a seat that is still deciding (or pretending to), and
 * the priority loop then auto-passed that seat — and every other AI window —
 * while the pause still held the responding flag. The timer re-arms instead;
 * whatever it would have run is a remainder parked on a busy stack, which
 * nothing loses by waiting the beat out.
 */
export const queueResumeWaits = ({ responding = false, thinking = false, pauses = 0 } = {}) =>
  !!responding || !!thinking || pauses > 0;

/**
 * An AI seat at its OWN declare-attackers step with the declaration already
 * made and nothing deciding, executing or parked for it holds an ORDINARY
 * priority window, not a turn-based one: `hasTurnBasedAction` keeps
 * answering "the queue owns it" for an AI seat there (architecture rule 10a
 * — the queue declares through DECLARE_ATTACK and closes with PASS_PHASE, and
 * the loop must not pass for a seat still deciding), but with no queue there
 * is nobody left to close the step — a scenario loaded mid-declaration, a
 * save resumed there — and the loop passes for it as it would for the human.
 * `queued` is the parked queue's length; the flags are the component's.
 */
export const idleDeclarationWindow = (view, { thinking = false, executing = false, queued = 0 } = {}) =>
  normalizeStep(view?.currentPhase) === 'declareAttackers' &&
  view?.activePlayer === 'ai' && !!view?.attackersDeclared &&
  (view?.stack || []).length === 0 && !thinking && !executing && queued === 0;

/**
 * Architecture rule 11 for a pass: `live` is the committed state the pass was
 * computed from (the ref), `prev` the state the functional update meets. A
 * pass is stale — and is DROPPED, never re-applied — when anything it was
 * decided on has moved: the holder, the step, the turn, the count of passes
 * in succession, or the stack. The race this closes (found driving the
 * three-seat round): the passive-step timer moved the game on while a pass
 * armed for the previous step was in flight, and the pass then ate the
 * active seat's main phase — at three or more seats a round of passes is
 * longer than the step beat, so it was systematic, not rare.
 *
 * Wave-5 fix pass (adversarial review of 5bb24cc, problem 4) — the stack is
 * compared by the TOP OBJECT'S IDENTITY as well as by its height. A
 * same-length replacement — one object resolves and its own trigger takes its
 * place in the same tick — left every compared field equal, so a pass decided
 * against object A was applied to object B, and in the RESOLVE branch that
 * pass's consequence resolves B. Height alone cannot catch it and cannot need
 * to catch anything else: any change of height is already a change. The
 * identity is present in both states (`instanceId` on the top item), and two
 * empty stacks compare equal, so nothing this guard used to let through on an
 * empty stack — every stale-pass record a pod run produces is a phase change
 * at height 0 — moves. Firing costs at worst one extra decision cycle: a
 * dropped pass is re-armed by the priority effect on the next commit.
 */
/*
 * SECOND fix pass (adversarial review of that pass, problem 6) — AN ANONYMOUS
 * TOP IS NOT AN IDENTITY. The first pass answered `null` for a top carrying no
 * `instanceId`, so two DIFFERENT anonymous objects compared EQUAL and a stale
 * pass went through: the same "two objects both carrying undefined counted as
 * one" defect the very same commit's problem 5 fixed in `noteSpellStopSeen`.
 * Fixed there and shipped here, and the two halves of one series must not
 * answer one question two ways. An object that cannot be named cannot be shown
 * to be the same object, so the honest answer is "not the same" — which is
 * also the safe direction (a dropped pass costs one decision cycle; a stale
 * pass applied to the wrong object RESOLVES that object in the RESOLVE
 * branch). `null` stays for the EMPTY stack, which IS an identity — "nothing"
 * — and is what every live stale-pass record is about, so no phase change at
 * height 0 moves. Unreachable while every stack item is minted with an id:
 * `pushSpellToStack`'s two callers, `buildStackItem`, both activated-ability
 * paths, the copy in mutations.js and `loadScenario`'s two branches all mint
 * one — this is the shape of the comparison, not a live case.
 */
const anonymousTop = () => ({ noInstanceId: true });   // never `===` another read
const stackTopIdOf = (state) => {
  const stack = state?.stack || [];
  if (stack.length === 0) return null;
  return stack[stack.length - 1]?.instanceId ?? anonymousTop();
};
export const passIsStale = (prev, live, side) =>
  !prev || !live || prev.priorityPlayer !== side ||
  prev.currentPhase !== live.currentPhase ||
  prev.turnNumber !== live.turnNumber ||
  prev.activePlayer !== live.activePlayer ||
  // EDHREC cluster 122 — an extra turn of the same seat in the same round.
  extraTurnTag(prev) !== extraTurnTag(live) ||
  (prev.passedInSuccession || 0) !== (live.passedInSuccession || 0) ||
  (prev.stack || []).length !== (live.stack || []).length ||
  stackTopIdOf(prev) !== stackTopIdOf(live);

/**
 * The same rule for a timer that advances a step: the advance armed for one
 * step may only be applied to THAT step — same phase, same turn, same active
 * seat, stack still empty.
 */
export const stepStillArmed = (prev, armed) =>
  !!prev && !!armed && prev.currentPhase === armed.currentPhase &&
  prev.turnNumber === armed.turnNumber && prev.activePlayer === armed.activePlayer &&
  extraTurnTag(prev) === (armed.extraTurn || '') &&
  additionalStepTag(prev) === (armed.additionalStep || '') &&
  (prev.stack || []).length === 0;

/**
 * The fields a step-advance timer is armed on — the step, the turn and the
 * active seat, (EDHREC cluster 122) which extra turn, if any, and (cluster
 * 542) which additional beginning phase or upkeep step.
 */
export const stepArmedOn = (state) => (state
  ? { currentPhase: state.currentPhase, turnNumber: state.turnNumber, activePlayer: state.activePlayer,
    ...(extraTurnTag(state) ? { extraTurn: extraTurnTag(state) } : {}),
    ...(additionalStepTag(state) ? { additionalStep: additionalStepTag(state) } : {}) }
  : null);

/**
 * 3A (§8.5, §0.4 P6) — how a NON-ACTIVE AI seat's response window is
 * answered: 'llm' asks the model (the two-seat default until 0.51.0);
 * 'practice-for-responses' lets the practice actor answer on the view, so a
 * pod costs one model call per decision cycle. Read from the stop settings
 * when a stored blob carries it (5A adds the control), else by seat count.
 * A seat with its own model selection asks that model by default.
 *
 * 0.51.0 — and "asks the model" by default means 'llm-relevant': only in the
 * windows that concern the seat (it is attacked or targeted, a sweeper is
 * coming, it holds an answer to the stack, or it is the end step before its
 * turn — services/aiTurnSkip.js `responseWindowRelevant`); the practice
 * actor answers the rest. Every captured game showed the model passing in
 * nearly all of the others. A stored 'llm' still asks in EVERY window, and a
 * stored 'practice-for-responses' still never does.
 */
export const responsePolicyFor = (state, settings, { seatModel = false } = {}) =>
  settings?.responsePolicy || (!seatModel && liveSeats(state).length > 2 ? 'practice-for-responses' : 'llm-relevant');

// ─── Phase automation (§8.3) ────────────────────────────────────────────────

/**
 * Which AI, if any, owns this turn's playable windows: the ACTIVE seat when
 * an AI sits there and it is still in the game. A seat that left mid-turn
 * stays named as `activePlayer` for the positional stamps (CR 800.4) but
 * owes nothing; the loop hands its windows to the next live seat.
 */
export const turnSeatOf = (state) => {
  const active = state?.activePlayer;
  return active && seatIsAi(state, active) && !isEliminated(state, active) ? active : null;
};

/**
 * CR 509.1a (§6.3, §0.4 R16) — the blocks window: every ATTACKED seat (one
 * or more attackers aimed at it) in APNAP order; `pendingSeat` is the first
 * not yet in `blocksDeclaredBy` (null once `blocksDeclared`, the aggregate,
 * is set); `humanInvolved` says a live human is the attacker or an attacked
 * seat, in which case the damage waits for the human's own pass (the combat
 * bar's "Pass to Damage") instead of the timer. At two seats: the one other
 * seat when the active seat's creatures attack, as before.
 */
const attackedSeatsOf = (state) => {
  const attackerSeat = state?.activePlayer || null;
  return apnapOrder(state).filter(s => s !== attackerSeat && attackersAimedAt(state, s).length > 0);
};

export const blockWindowOf = (state) => {
  const attackerSeat = state?.activePlayer || null;
  const attacked = attackedSeatsOf(state);
  const declaredBy = state?.blocksDeclaredBy || {};
  const pendingSeat = state?.blocksDeclared ? null : (attacked.find(s => !declaredBy[s]) || null);
  const humanInvolved = [attackerSeat, ...attacked, ...attacked.map(s=>blockChooserFor(state,s))]
    .some(s => !!s && seatIsHuman(state, s) && !isEliminated(state, s));
  return { attackerSeat, attacked, pendingSeat, humanInvolved };
};

// ─── What table talk can see (play report 2026-10-27) ───────────────────────

// `stackTargetsOf`'s verb, as the participle a chat line reads.
const AIM_VERBS = Object.freeze({ Targets: 'targeting', Counters: 'countering', Copies: 'copying', Exiles: 'exiling' });
// The chat prompt is one sentence's worth of context: the top of a deep
// stack and a count, and a handful of attacker names per defender.
const CHAT_STACK_LINES = 4;
const CHAT_ATTACKER_NAMES = 5;

/**
 * Play report 2026-10-27 — what is going on at the table RIGHT NOW, as the
 * lines a pod seat's chat prompt carries (`gemini.compileChatPrompt`'s
 * `situation`). Reported from a four-seat game: Chatterfang attacked the
 * human, the human cast Swords to Plowshares at it before declaring blocks,
 * and ai3's chat reply was "No blockers? Smart logistics … Chatterfang takes
 * the open road" — its prompt had life totals and board sizes, and nothing
 * about the stack or the blocks still to come.
 *
 *   Stack 1 (top): "Swords to Plowshares" (Hum's), targeting "Chatterfang, Squirrel General" (yours)
 *   Combat: your "Chatterfang, Squirrel General" attacking Hum — blockers not declared yet
 *
 * PUBLIC information only (the no-hidden-info rule): what the stack panel
 * and the combat HUD already show every seat. A stack object goes by its
 * own name (a face-down spell is already masked, CR 708.2, and is called
 * one); its targets come from `stackTargetsOf`, the panel's own read — a
 * card in a hand is never named, a face-down card in exile neither, a seat
 * is named, and a target that has left says so instead of printing
 * "undefined". Combat is one line per ATTACKED seat (a pod's attack can be
 * split across players and their planeswalkers), each with its own block
 * status from `blocksDeclaredBy` — a single `pendingSeat` cannot say which
 * of two defenders has declared.
 *
 * `seat` is the seat asked, always "you"; `nameOf(seat)` names everyone
 * else (Tabletop passes gemini's `seatShortOf` — passed in, so this file
 * keeps importing nothing but the engine). Read from the REAL state, never
 * a seat view: a view swaps the asked seat into the `ai` chair. [] when
 * nothing is going on, so a quiet board's prompt is the prompt it was.
 */
export const chatSituationOf = (state, seat, nameOf) => {
  if (!state) return [];
  const name = (s) => {
    if (s === seat) return 'you';
    const named = typeof nameOf === 'function' ? nameOf(s) : null;
    return typeof named === 'string' && named.trim() ? named.trim() : 'another player';
  };
  const your = (s) => (s === seat ? 'your' : `${name(s)}'s`);
  const yours = (s) => (s === seat ? 'yours' : `${name(s)}'s`);
  const quoted = (text, fallback) => (typeof text === 'string' && text.trim() ? `"${text.trim()}"` : fallback);

  const aimedAt = (t) => {
    if (t.kind === 'stack') return `${quoted(t.name, 'a spell')} on the stack`;
    if (t.kind === 'seat') return name(t.seat);
    if (t.kind === 'permanent') return `${quoted(t.name, 'a permanent')} (${yours(t.seat)})`;
    if (t.kind === 'card') {
      if (t.zone === 'Hand') return `a card in ${your(t.seat)} hand`;
      if (t.zone === 'Exile') {
        const found = (state[zoneKey(t.seat, 'Exile')] || []).find(c => c?.instanceId === t.id);
        return found?.faceDown ? 'a face-down card in exile' : `${quoted(t.name, 'a card')} in exile`;
      }
      return `${quoted(t.name, 'a card')} in ${your(t.seat)} graveyard`;
    }
    return 'a target that has left';
  };
  const aimsOf = (item) => {
    const runs = [];
    stackTargetsOf(item, state).forEach(t => {
      const verb = AIM_VERBS[t.verb] || 'targeting';
      const last = runs[runs.length - 1];
      if (last && last.verb === verb) last.targets.push(aimedAt(t));
      else runs.push({ verb, targets: [aimedAt(t)] });
    });
    return runs.map(run => `${run.verb} ${run.targets.join(', ')}`).join('; ');
  };

  const stack = Array.isArray(state.stack) ? [...state.stack].reverse().filter(Boolean) : [];
  const stackLines = stack.slice(0, CHAT_STACK_LINES).map((item, i) => {
    const what = isFaceDownObject(item.card) ? 'a face-down spell' : quoted(item.card?.name, 'an ability');
    const aims = aimsOf(item);
    return `Stack ${i + 1}${i === 0 ? ' (top)' : ''}: ${what} (${yours(item.controller)})${aims ? `, ${aims}` : ''}`;
  });
  if (stack.length > CHAT_STACK_LINES) stackLines.push(`Stack: ${stack.length - CHAT_STACK_LINES} more below`);

  const combatLines = !isCombatStep(state.currentPhase) ? [] : blockWindowOf(state).attacked.map(defender => {
    const aimed = attackersAimedAt(state, defender);
    // A token army is "Squirrel" ×4, not four names; an attacker aimed at a
    // planeswalker says which one.
    const groups = [];
    aimed.forEach(c => {
      const walker = c.attackingWalkerId ? findPermanent(state, c.attackingWalkerId)?.card : null;
      const label = `${quoted(c.name, 'a creature')}${walker ? ` (at ${quoted(walker.name, 'a planeswalker')})` : ''}`;
      const group = groups.find(g => g.label === label);
      if (group) group.count += 1; else groups.push({ label, count: 1 });
    });
    const shown = groups.slice(0, CHAT_ATTACKER_NAMES).map(g => (g.count > 1 ? `${g.label} ×${g.count}` : g.label));
    const rest = groups.slice(CHAT_ATTACKER_NAMES).reduce((n, g) => n + g.count, 0);
    const declared = !!state.blocksDeclared || !!state.blocksDeclaredBy?.[defender];
    const blocked = aimed.filter(c => c.blockedBy?.length > 0).length;
    const blocks = !declared ? 'blockers not declared yet'
      : blocked === 0 ? 'blocks declared, none blocked' : `blocks declared, ${blocked} of ${aimed.length} blocked`;
    return `Combat: ${your(state.activePlayer)} ${shown.join(', ')}${rest ? ` and ${rest} more` : ''} attacking ${name(defender)} — ${blocks}`;
  });

  return [...stackLines, ...combatLines];
};

/**
 * The seat "AI Declare Blockers" falls back to when no block window is open:
 * `'ai'` at the CLASSIC TWO-SEAT TABLE, where that button has meant "the
 * opponent declares" since 0.1, and null anywhere else — a pod answers the
 * press from `blockWindowOf().pendingSeat` or not at all.
 *
 * Round 3 of the wave-4 fix pass (verifier problem 2). The fallback used to
 * be guarded by "are there more than two LIVE seats", which is the wrong
 * question: a four-seat pod worn down to two survivors reads as a two-seat
 * game again, so the press ran `handleAiDeclareBlockers` on the hard-coded
 * `'ai'` even when that seat had LEFT the game — an `AI is declaring
 * blockers...` line and a `blocksDeclaredBy.ai` for a departed seat, where
 * the intended no-op toast never fired. The table's SIZE is what decides
 * this, and it never shrinks: `seatsOf` is `turnOrder`, and an eliminated
 * seat keeps its place in it. The seat is checked for being a live AI too,
 * so a two-seat table with a human in the `ai` chair (a shape nothing ships
 * today) gets the toast rather than a misroute.
 */
export const classicBlockerSeat = (state) => (
  state && seatsOf(state).length === 2 && seatIsAi(state, 'ai') && !isEliminated(state, 'ai') ? 'ai' : null
);

/**
 * CR 509.1a / 101.4b (§6.3, §0.4 R16) — `blockWindowOf`'s DUAL: one seat's
 * declaration recorded, and the aggregate recomputed from it. Returns the
 * two fields to spread onto the state, never the whole state, so the two
 * writers can put their own log line beside it:
 *
 *   · an AI seat, from `handleAiDeclareBlockers` on that seat's view (the
 *     seat is `ai` in there; the transposition carries the key back);
 *   · the HUMAN seat, from the "Confirm Blocks" press — the half of §6.3
 *     that the first cut of 4A left unwritten, which parked `pendingSeat`
 *     on the human's own seat forever and disabled the only button that
 *     advances a pod's combat.
 *
 * `blocksDeclared` is true when EVERY attacked seat is in the map, which at
 * two seats is the single flag the single exit has always written: with
 * `attacked === ['ai']`, `recordBlocksDeclared(state, 'ai')` is exactly
 * `{ blocksDeclared: true, blocksDeclaredBy: { ai: true } }`.
 */
export const recordBlocksDeclared = (state, seat) => {
  const blocksDeclaredBy = { ...(state?.blocksDeclaredBy || {}), [seat]: true };
  const blocksDeclared = attackedSeatsOf(state).every(s => !!blocksDeclaredBy[s]);
  return { blocksDeclared, blocksDeclaredBy };
};

// ─── The mulligan (§5, CR 103.5; §0.4 R11) ─────────────────────────────────

/**
 * The AI seat whose mulligan decision is next: the first AI seat still
 * `deciding`, in turn order from the seat that takes the first turn
 * (`turnOrder[0]` — CR 103.5's declaration order); null when none, or when
 * the phase is over. The human decides at its own pace through the buttons.
 */
export const mulliganSeatOf = (state) => (state?.mulliganPhase
  ? (seatsOf(state).find(seat => seatIsAi(state, seat) && !isEliminated(state, seat) &&
      state[zoneKey(seat, 'MulliganState')] === 'deciding') || null)
  : null);

/**
 * The phase ends when EVERY live seat has kept. Read after the deciding seat
 * wrote its own record — on a view or on the real state alike, since every
 * seat's key is transposed together. At two seats: "the other side has also
 * kept", which is what the two 0.8.0 checks asked.
 */
export const mulliganComplete = (state) =>
  liveSeats(state).every(seat => state?.[zoneKey(seat, 'MulliganState')] === 'kept');

/**
 * Cards bottomed after `count` mulligans: one for each, less the free one a
 * table of three or more gets (CR 103.5c). Until 0.101.0 the two-player game
 * had it too; `freeMulligans` reads which game this is from the state, never
 * from the seats still in it. Never more than the seven cards there are to
 * put back (CR 103.5) — asking for an eighth left Confirm Keep greyed out
 * for good.
 */
export const mulliganBottomCount = (state, count) =>
  Math.min(7, Math.max(0, (count || 0) - freeMulligans(state)));

// ─── The auto-answer (§8.3) ─────────────────────────────────────────────────

/**
 * The order the auto-answer takes the state-carried slots in (the component
 * prompts — always the human chair's — come first, in the answerer itself).
 * `pendingAsEntersChoice` has its own funnel and is not answered here.
 */
export const ANSWER_SLOT_ORDER = Object.freeze([
  'pendingResolutionChoice', 'pendingManaAllocation', 'pendingZoneTarget', 'pendingResolutionCast',
  'pendingKeepSacrifice', 'pendingCardPick', 'pendingLookRequest', 'pendingPlayerChoice',
  'pendingDiscardRequest', 'pendingLandRequests', 'pendingTaxRequests', 'pendingWardRequests'
]);

/**
 * The prompt the auto-answer would take next and the seat it is addressed
 * to: a component prompt (`componentPromptOpen`) is the human chair's —
 * `'player'`; else the first occupied slot in `ANSWER_SLOT_ORDER`, its
 * addressee read from the request (`who` / `side` / `controller` per the
 * slot, `audience` for a walk; `'player'` when it names no seat); null when
 * nothing is open. The effect answers only when that seat is an AI still in
 * the game.
 */
export const openPromptOf = (state, { componentPromptOpen = false } = {}) => {
  if (componentPromptOpen) return { key: 'component', request: null, addressee: 'player' };
  for (const key of ANSWER_SLOT_ORDER) {
    const spec = slotFor(key);
    const value = state?.[key];
    const request = spec?.list ? (Array.isArray(value) && value.length > 0 ? value[0] : null) : (value || null);
    if (request) return { key, request, addressee: addresseeOf(spec, request) };
  }
  return null;
};

/**
 * The slots whose handlers read the REAL table at call time: `handleTaxChoice`
 * and `handleWardChoice` solve the payment on `gameStateRef.current`'s
 * `playerManaPool` / `playerBattlefield` BEFORE their functional update and
 * apply it inside, so the lens — which transposes only the functional
 * update — would mix two frames for any seat but the player's chair: a
 * payment solved on the human's mana, applied to the lensed seat's board.
 * Unreachable in wave 3 (the engine answers an AI payer's tax inline, and a
 * ward request is raised only by the human's own targeting), but the design
 * invites the misroute, so the answerer REFUSES the lens for these slots: the
 * request stays open, noted once, never answered on the wrong frame. Lensing
 * them means solving the payment inside the update — 5A's, with the
 * nameplate surfaces. The invariant: a handler that reads the table outside
 * its functional update may answer only for the player's chair.
 *
 * Wave-4 fix pass (adversarial review of 3A, problem 5) — what a refusal
 * COSTS, stated plainly because the comment above understated it: the slot
 * is in `PENDING_REQUEST_SLOTS`, which `pendingDecisionOf` reads, so while
 * the request stands the priority loop, the phase automation, the blocks
 * window, the pass and the autosave are ALL stopped — and nothing ever
 * clears it, so THE TABLE STOPS, permanently, and every later slot in
 * `ANSWER_SLOT_ORDER` (a discard sitting behind a refused ward) is masked
 * with it. That is the price of never answering on the wrong frame, and it
 * is why this list may not grow: a rung that parks a tax or a ward for a
 * non-human seat must be lens-safe FIRST. Pinned both halves in
 * `__tests__/table-seats.test.js` ("a refused slot stops the table").
 *
 * SECOND fix pass (problem 6) — and the list is not the only way to stop the
 * table; there is a second, one predicate away. `pendingAsEntersChoice` is
 * the one member of `PENDING_REQUEST_SLOTS` with NO entry in
 * `ANSWER_SLOT_ORDER`, so parked for a non-human seat it would stop the loop,
 * the automation, the pass and the autosave exactly as a refused slot does —
 * and without even the `record('seat', …)` note, because `answeringSeatOf`
 * returns null for it. It is safe today for a reason outside this file:
 * mutations.js parks it only under `seatIsHuman(state, seat) &&
 * !overrides.asEntersAnswer`, and the transposition swaps the `seats` map, so
 * no lens can make an AI seat read as human. The invariant is the same one —
 * a rung that parks a slot for a non-human seat needs a way to answer it
 * FIRST — and the gap is pinned as a tripwire in the tests, so a slot added
 * to one list and not the other fails a test rather than stopping a table.
 */
export const LENS_REFUSED_SLOTS = Object.freeze(['pendingTaxRequests', 'pendingWardRequests']);

/**
 * The seat the auto-answer answers for right now: the open prompt's
 * addressee (`openPromptOf`) when it is an AI still in the game — the
 * player's chair on the real table, any other seat through the lens — except
 * that a slot in `LENS_REFUSED_SLOTS` is answered only for the player's chair
 * (`refused` names the seat left waiting, `seat` is null). Null when nothing
 * is open or the addressee is not an AI's to answer.
 */
export const answeringSeatOf = (state, { componentPromptOpen = false } = {}) => {
  const open = state ? openPromptOf(state, { componentPromptOpen }) : null;
  if (!open) return null;
  const seat = open.addressee;
  if (!seatIsAi(state, seat) || isEliminated(state, seat)) return null;
  if (seat !== 'player' && LENS_REFUSED_SLOTS.includes(open.key)) return { seat: null, key: open.key, refused: seat };
  return { seat, key: open.key, refused: null };
};

// ─── The queue's seat tag (§8.3) ────────────────────────────────────────────

/**
 * Every entry of the AI action queue is TAGGED with the seat it plays for
 * (`tagQueue`), so a queue parked on a resolution — a tutor's search, a
 * Brainstorm, a look, a request the funnel answered — resumes for the seat
 * that queued it and never for a default: the tag is what the resume reads
 * (`queueSeatOf`); the component's ref is only the fallback for a queue built
 * before the tag existed. The validator and the executor never see the tag
 * (`untagAction` strips it), so the action vocabulary they read is exactly
 * the model's. Before 3A a resume after a tutor or a Brainstorm ran the rest
 * of the AI-played player's queue — or a pod seat's — on the identity view.
 */
export const QUEUE_SEAT_TAG = 'seat';
export const tagQueue = (actions, seat) =>
  (Array.isArray(actions) ? actions : []).map(a =>
    (a && typeof a === 'object' && a[QUEUE_SEAT_TAG] !== seat ? { ...a, [QUEUE_SEAT_TAG]: seat } : a));
export const untagAction = (entry) => {
  if (!entry || typeof entry !== 'object' || !(QUEUE_SEAT_TAG in entry)) return entry;
  const action = { ...entry };
  delete action[QUEUE_SEAT_TAG];
  return action;
};
/** The seat a parked queue plays for: the first tagged entry's seat, else `fallback`. */
export const queueSeatOf = (queue, fallback = 'ai') =>
  (Array.isArray(queue) ? queue : []).find(a => a && typeof a === 'object' && isSeatId(a[QUEUE_SEAT_TAG]))?.[QUEUE_SEAT_TAG] || fallback;

/**
 * Wave-5 fix pass (adversarial review of 5bb24cc, nit 5) — EVERY seat holding
 * entries in a queue, distinct, in queue order. `queueSeatOf` names the first
 * one, which is the right answer for a RESUME (that is whose turn round the
 * loop it is) and the wrong one for the dev record a reader uses to diagnose a
 * parked queue: at four seats with two foreign remainders the note said "AI2
 * still has 3 parked entries" when ai2 and ai3 held them between them. An
 * untagged entry is attributed to `fallback` (the pre-tag shape), as
 * everywhere else; with no fallback it names no seat.
 */
export const queueSeatsOf = (queue, fallback = null) => {
  const seats = [];
  (Array.isArray(queue) ? queue : []).forEach(entry => {
    const seat = (entry && typeof entry === 'object' && isSeatId(entry[QUEUE_SEAT_TAG])
      ? entry[QUEUE_SEAT_TAG] : fallback);
    if (seat && !seats.includes(seat)) seats.push(seat);
  });
  return seats;
};

/**
 * Wave-4 fix pass (adversarial review of 3A, problem 2) — ONE queue, N seats,
 * and OWNERSHIP as well as identity. The tag told a RESUME whose entries it
 * was reading; it did not stop a second seat's run from destroying them.
 * `executeAiActionList` ended every run with `setAiActionQueue([])` whatever
 * was in it, so: ai2 parks its remainder on a resolution (`shouldPause`,
 * `isAiExecuting` still true) → ai3 answers the same object in its own
 * response window → ai3's list runs to completion → ai2's rest of turn is
 * gone, silently, with no note. Reachable in a pod, where
 * `practice-for-responses` answers every non-active seat's window.
 *
 * So the two halves of a queue: `queueForSeat` is what a run may read (an
 * UNTAGGED entry belongs to whoever is running — the pre-tag shape) and
 * `queueWithoutSeat` is what it may not read.
 */
const tagOf = (entry) => (entry && typeof entry === 'object' && isSeatId(entry[QUEUE_SEAT_TAG]) ? entry[QUEUE_SEAT_TAG] : null);
export const queueForSeat = (queue, seat) =>
  (Array.isArray(queue) ? queue : []).filter(a => (tagOf(a) ?? seat) === seat);
export const queueWithoutSeat = (queue, seat) =>
  (Array.isArray(queue) ? queue : []).filter(a => (tagOf(a) ?? seat) !== seat);

/**
 * SECOND fix pass (adversarial review of the first one, problem 1) — the tag
 * says whose work an entry is; it does not say which RUN is holding it, and
 * the first pass conflated the two. `parkedQueue(queue, seat, rest)` deleted
 * EVERY entry tagged `seat` that was not in `rest`, so a seat that answered a
 * response window while its OWN turn queue sat parked destroyed that queue on
 * the way out: `parkQueueFor(seat)` with nothing left to park means "I am
 * done", and it read as "everything of mine is done". Same seat, two runs,
 * one queue — reachable at TWO seats, and the exact defect class the first
 * pass claimed to close for the cross-seat case only. The chain: the `ai`
 * seat's turn queue parks on a busy stack; the human's chair responds so the
 * top of the stack is not `ai`'s; the loop opens `ai`'s response window (it
 * deliberately never gates on `isAiExecuting`); `runAiResponse` runs a fresh
 * list to completion; the parked turn remainder is gone and the phase
 * automation asks for a redundant FRESH decision — one extra model call.
 *
 * So ownership is by the RUN, not by the tag. `owned` is the list the run was
 * handed (`tagQueue(actionsList, seat)`, held for the run's whole life by
 * `executeAiActionList`); a park removes exactly those entries — BY IDENTITY
 * — and puts `rest` (always a tail of `owned`) back in front, so the seat's
 * own work resumes first and `queueSeatOf` names it. Everything else in the
 * queue, whoever it belongs to and however it got there, is untouched. A
 * response run owns nothing that was parked, so it takes nothing away.
 *
 * Identity is exact in both directions: a resume hands the run the very
 * objects the queue holds (`queueForSeat` after `adoptUntagged`, and
 * `tagQueue` returns an entry unchanged when its tag already matches), and a
 * fresh model list's entries are in no queue at all.
 */
export const parkedQueue = (queue, owned, rest = []) => {
  const mine = new Set(Array.isArray(owned) ? owned : []);
  const kept = (Array.isArray(queue) ? queue : []).filter(entry => !mine.has(entry));
  return [...(Array.isArray(rest) ? rest : []), ...kept];
};

/**
 * SECOND fix pass (adversarial review of the wave-5 fix pass, problem 5) —
 * may a pending wake-up start a run over this queue?
 *
 * Not while the run in flight still owns entries the queue holds. The wave-5
 * pass claimed `executeAiActionList`'s entry-time `cancelQueueResume` made
 * that impossible; it does not. A run awaits `delayFor('action')` between
 * every pair of entries, and any resolution in one of those windows re-arms
 * through `resumeAiQueueIfIdle` — `isAiExecuting` is true, the stack is
 * empty, and the queue is non-empty, because a RESUMED run does not remove
 * the entries it was handed until it parks. That timer would hand the very
 * same objects to a second run: one double execution per race.
 *
 * `run` is `{ gen, owned }` — the table generation the run belongs to and the
 * list it was handed. Three deliberate narrownesses:
 *
 *   · by IDENTITY, the same relation `parkedQueue` removes by, so "the run
 *     owns it" and "the park will take it away" are one fact.
 *   · a RESPONSE run's list is in no queue at all, so this answers false for
 *     it and a resume racing it is not delayed — the two-player beat that
 *     shape produces is untouched.
 *   · a run abandoned by the dev `load` verb belongs to an older generation,
 *     so a token nothing cleared can never gate the next board's queue.
 */
export const runOwnsQueued = (run, queue, gen) => {
  if (!run || run.gen !== gen) return false;
  const live = Array.isArray(queue) ? queue : [];
  return (Array.isArray(run.owned) ? run.owned : []).some(entry => live.includes(entry));
};

/**
 * The queue with every UNTAGGED entry adopted by `seat`. The resume calls it
 * once, before it splits the queue, so that from there on the objects a run is
 * handed are the objects the queue holds. Without it `tagQueue` would COPY an
 * untagged entry, the run would own the copy, the original would never be
 * consumed, and the resume gate would arm itself on the same entry forever.
 * Nothing writes an untagged entry today (every write is `parkedQueue` over a
 * tagged list) — which is exactly why the loop it would cause is closed here
 * rather than discovered later. The same array back when there is nothing to
 * adopt.
 */
export const adoptUntagged = (queue, seat) => {
  const list = Array.isArray(queue) ? queue : [];
  if (list.every(entry => tagOf(entry))) return list;
  return list.map(entry => (tagOf(entry) || !entry || typeof entry !== 'object'
    ? entry
    : { ...entry, [QUEUE_SEAT_TAG]: seat }));
};

/**
 * SECOND fix pass (problem 2) — CR 800.4a for a PARKED queue: EVERY departed
 * seat's entries go, not just the one seat a single tag happens to name. The
 * first pass read `queueSeatOf(queue, …)`, the FIRST tagged entry's seat,
 * while `parkedQueue` deliberately puts the parking seat's own remainder
 * first — so the very shape the fix creates hides a departed seat behind a
 * live one, and with two seats leaving in the same sweep it flushed whichever
 * came first and left the other's entries behind, with `isAiExecuting` true
 * for a queue nothing would ever run (`triggerAiDecision` is gated on that
 * flag; only a resolution's `resumeAiQueueIfIdle` unsticks it, a beat later).
 * `fallback` is the seat an untagged entry is attributed to (the component's
 * ref — the pre-tag shape); with none, an untagged entry is kept. `departed`
 * is the seats whose entries went, in queue order, so the caller notes each.
 * The SAME array back when nothing departed, so a caller can compare it by
 * identity and leave its flags alone.
 */
export const flushDepartedSeats = (queue, state, fallback = null) => {
  const list = Array.isArray(queue) ? queue : [];
  const departed = [];
  const kept = list.filter(entry => {
    const seat = tagOf(entry) || fallback;
    if (!seat || !isEliminated(state, seat)) return true;
    if (!departed.includes(seat)) departed.push(seat);
    return false;
  });
  return departed.length > 0 ? { queue: kept, departed } : { queue: list, departed };
};

/**
 * The seat a queue with no tag of its own is attributed to: `'ai'` whenever
 * that seat is an AI still in the game — every two-seat game, and every pod
 * until the opponent leaves — else the first live AI seat, else `'ai'`. The
 * first fix pass re-pointed the component's ref at the literal `'ai'` after a
 * flush, which can itself name a seat that has left (problem 2's nit).
 */
export const defaultQueueSeat = (state) => {
  if (!state || (seatIsAi(state, 'ai') && !isEliminated(state, 'ai'))) return 'ai';
  return liveSeats(state).find(seat => seatIsAi(state, seat)) || 'ai';
};

// ─── The human's spell stops (§0.4 M11, 4D's per-turn cap) ──────────────────

/**
 * Wave-4 fix pass (adversarial review of 3A, problem 7) — should this stop
 * increment `spellStopsThisTurn`? The counter is "how many times this turn
 * the human stopped on an OPPONENT's SPELL", read by 4D's per-turn cap, and
 * it is counted ONCE PER OBJECT PER TURN. 3A kept the last object's id in a
 * single ref slot, which is once per CONSECUTIVE RUN of the same object:
 * stop on the AI's A, it responds with B, stop on B (the slot is now B), B
 * resolves, A is on top again — and A is counted twice, so 4D's cap would
 * trip a stop early. `seen` is the caller's record; the answer is the next
 * record, so the caller keeps no logic. The turn number clears it, the same
 * wrap that resets the counter (2A).
 *
 * FOURTH fix pass (4D problem 1) — that record is no longer the caller's
 * private ref: it lives in the state as `spellStopIds`, beside the count,
 * because the CAP'S READER needs it too. A count alone cannot tell a re-ask
 * about the window you are already sitting in from a request for a new one,
 * and the table raises the count for the very object it just stopped on, so
 * `shouldStop` was revoking the human's own stop on the next re-render that
 * touched the stop settings or `holdingPriority`. The caller now hands this
 * function `{ turn, ids }` read off the state it is about to update, and
 * writes `seen.ids` back beside the incremented count; `spellStopSpentOn` in
 * engine/stops.js is the single "already spent on this object" test both
 * halves use.
 *
 * 4D's fix passes narrowed "object" to "the window the budget governs", and
 * this is the WRITER half: only a stop the cap could have taken away may
 * spend it. Both halves call `isBudgetedSpellStop` in engine/stops.js — an
 * opponent's SPELL with no SPELL of yours underneath it — because a budget
 * whose reader and writer disagree about what spends it is the defect
 * itself: an opponent's upkeep trigger used to spend the human's only window
 * for the whole turn, and (SECOND fix pass, problem 5) a counter-war over
 * the human's OWN spell used to spend the window an opponent's next threat
 * would have wanted. The one clause the reader keeps to itself is "on
 * another seat's turn", which the turn wrap makes invisible here (2A resets
 * the counter at every turn, so a count raised during the human's own turn
 * is never read).
 */
export const noteSpellStopSeen = (seen, state, side) => {
  const stack = state?.stack || [];
  const top = stack[stack.length - 1];
  if (!isBudgetedSpellStop(state, side)) {
    return { seen, counted: false, instanceId: null };
  }
  const turn = state?.turnNumber ?? null;
  const ids = seen && seen.turn === turn && Array.isArray(seen.ids) ? seen.ids : [];
  // SECOND fix pass (problem 5) — an object with no `instanceId` is not "the
  // same object" as every other one. Keying on `undefined` and testing with
  // `includes` made two different anonymous stack items count as one, so the
  // second was silently not counted and 4D's per-turn cap would UNDER-count.
  // An unidentifiable stop counts and is NOT recorded — it can never be
  // matched again, which is the honest answer. Unreachable while every stack
  // item is minted with an id; this is the shape of the record, not a live
  // case. (`ids` grows with the DISTINCT objects stopped on inside one turn
  // and is cleared by the wrap; at real turn lengths that is single digits,
  // so it is left uncapped — a cap could only lose a match and over-count.)
  const id = top.instanceId ?? null;
  if (spellStopSpentOn(ids, id)) return { seen, counted: false, instanceId: id };
  return { seen: { turn, ids: id === null ? ids : [...ids, id] }, counted: true, instanceId: id };
};
