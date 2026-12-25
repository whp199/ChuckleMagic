// A long run of the same trigger. With six hundred permanents that each say
// "whenever a land you control enters, create a token", one land puts six
// hundred triggers on the stack, and the table used to give each of them its
// own round of passes: a quarter of an hour in which nobody had anything new
// to answer.
//
// The round before the first of them is an ordinary one: every seat is asked,
// or shown thinking, as always. Then the run resolves one trigger after the
// other by the very code that resolves a single one, in slices, so that the
// window stays usable between them. The moment one of them does more than add
// to what its own controller has (another player's life or cards, something
// that left, a new object on the stack, a question), the run ends there and
// every player has priority again before the next one (CR 117.3b, 117.4).
//
// Nothing here looks at what only one player may know: not at a hand, nor at
// whether somebody could answer.

import { hasQuestion } from '../engine/recovery';
import { activeForPriority } from '../engine/priorityCore';
import { resolveScriptedItem } from '../engine/resolution';
import { LONG_RUN, isSameTrigger, neitherAimsNorChooses } from '../engine/sameTrigger';
import { seatIsAi, zoneKey } from '../engine/seats';
import { chairUpdate } from './tableSeats';

/** The longest a slice may take before the window is drawn and listens again, in ms. */
export const RUN_SLICE_MS = 400;

/** How many of the objects on top of the stack are one run of the same trigger that neither aims nor chooses; 0 for fewer than `atLeast`. */
export const runOnTop = (state, atLeast = LONG_RUN) => {
  const stack = state?.stack || [], top = stack[stack.length - 1];
  if (stack.length < atLeast || !neitherAimsNorChooses(top)) return 0;
  let n = 1;
  while (n < stack.length && isSameTrigger(top, stack[stack.length - 1 - n])) n++;
  return n >= atLeast ? n : 0;
};

/**
 * The stack as it is drawn: a run is one tile, that of its topmost trigger,
 * with the number of them. What something else on the stack points at
 * (`pointedAt`, instance ids) keeps a tile of its own.
 */
export const drawnStack = (stack = [], pointedAt = new Set()) => {
  const tiles = [];
  for (let i = 0; i < stack.length;) {
    let end = i + 1;
    const plain = item => neitherAimsNorChooses(item) && !pointedAt.has(item.instanceId);
    if (plain(stack[i])) while (end < stack.length && plain(stack[end]) && isSameTrigger(stack[i], stack[end])) end++;
    if (end - i >= LONG_RUN) tiles.push({ item: stack[end - 1], index: end - 1, times: end - i });
    else for (let at = i; at < end; at++) tiles.push({ item: stack[at], index: at, times: 1 });
    i = end;
  }
  return tiles;
};

// What a trigger of a run may touch: its own place on the stack, the log, who
// has priority, and the tallies of what its controller got from it.
const TALLIES = new Set(['stack', 'logHistory', 'priorityPlayer', 'passedInSuccession', 'holdingPriority', 'entryOrdinal', 'entriesThisTurn', 'tokensCreatedThisTurn', 'lifeGainedThisTurn']);
const sameEntries = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
};
const isRestOf = (rest, stack) => rest.length === stack.length - 1 && rest.every((item, i) => item === stack[i] || item.instanceId === stack[i].instanceId);
const onlyAdded = (before, after, seat) => {
  if (hasQuestion(after) || !isRestOf(after.stack || [], before.stack)) return false;
  const field = zoneKey(seat, 'Battlefield'), life = zoneKey(seat, 'Life');
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const was = before[key], is = after[key];
    if (was === is || TALLIES.has(key)) continue;
    if (key === field && is.length >= was.length && was.every((card, i) => card.instanceId === is[i].instanceId)) continue;
    if (key === life && is >= was) continue;
    if (!sameEntries(was, is)) return false;
  }
  return true;
};

// The log of a run: what each of them wrote is there once, with the number.
// A life total is written as it stands after the last.
const TIMES = / \((\d+) times\)$/;
const wordsOf = (line) => String(line).replace(TIMES, '').replace(/ \(New: -?\d+ HP\)/, '');
const timesOf = (line) => Number(TIMES.exec(line)?.[1] || 1);
const sameLines = (a, b) => a.length === b.length && a.every((line, i) => typeof line === 'string' && typeof b[i] === 'string' && wordsOf(line) === wordsOf(b[i]));
const counted = (lines, times) => (times > 1 ? lines.map(line => `${String(line).replace(TIMES, '')} (${times} times)`) : lines);

/** `log`, and after it `lines`, whose first `block` lines are one entry: added to the entry before it when that says the same. */
export const joinRunLog = (log, lines, block) => {
  const last = log.slice(-block), first = lines.slice(0, block);
  if (!block || last.length < block || !sameLines(last, first)) return [...log, ...lines];
  return [...log.slice(0, -block), ...counted(first, timesOf(last[0]) + timesOf(first[0])), ...lines.slice(block)];
};

/**
 * The run of `length` on top of the stack of `state`, resolved from the top as
 * long as `goesOn()` says so and nothing but its controller's own things changes.
 * `resolve(state, item)` resolves one, or gives null for one it cannot.
 *
 * Returns the state after it, how many were resolved (0: the first one has to
 * go the ordinary way), whether the rest may follow without a new round of
 * passes, and the number of lines in the first entry of the new log.
 */
export const resolveRun = (state, length, { resolve, goesOn = () => true }) => {
  const entries = [];
  let now = state, resolved = 0, rest = true;
  while (rest && resolved < length && (resolved === 0 || goesOn())) {
    const item = now.stack[now.stack.length - 1];
    const next = { ...now, logHistory: [], priorityPlayer: activeForPriority(now), passedInSuccession: 0, holdingPriority: false };
    let after = null;
    // One that fails, or asks something, is left on the stack for the ordinary way, which knows how to say so.
    try { after = resolve(next, item); } catch { /* see above */ }
    if (!after) { rest = false; break; }
    const lines = after.logHistory || [], last = entries[entries.length - 1];
    if (last && sameLines(last.lines, lines)) { last.lines = lines; last.times++; } else entries.push({ lines, times: 1 });
    rest = onlyAdded(next, after, item.controller);
    now = after; resolved++;
  }
  if (!resolved) return { state, resolved, goesOn: false, block: 0 };
  return { state: { ...now, logHistory: [...(state.logHistory || []), ...entries.flatMap(({ lines, times }) => counted(lines, times))] },
    resolved, goesOn: rest && resolved < length, block: entries[0].lines.length };
};

// What the pass that let the run begin writes, and a resolution sets anew or adds to.
const PASS_FIELDS = new Set(['priorityPlayer', 'passedInSuccession', 'holdingPriority', 'logHistory']);

/** Whether two states of the table differ in nothing but who has passed: a slice worked out on one is right for the other. */
export const sameButPasses = (a, b) => a === b || Object.keys({ ...a, ...b }).every(k => a[k] === b[k] || PASS_FIELDS.has(k));

/**
 * `slice` as the table's next state, after `state`, which differs in nothing but
 * passes from the one it was worked out on. "Hold" pressed meanwhile stands.
 */
export const afterSlice = (state, slice) => ({ ...slice.state, holdingPriority: !!state.holdingPriority,
  logHistory: joinRunLog(state.logHistory || [], slice.lines, slice.block) });

/**
 * The next slice of the run on top of the table's stack, the way the table
 * resolves a single object: one of a computer seat's on that seat's own view.
 * `begun`: the slice before this one left the rest of its run here. `last` is
 * the table's stack as it was when the last of the slice was still on it,
 * `lines` what the slice adds to the log.
 */
export const resolveRunSlice = (state, { tokensData, begun = false, sliceMs = RUN_SLICE_MS, clock = () => performance.now() } = {}) => {
  const length = runOnTop(state, begun ? 1 : LONG_RUN);
  if (!length) return { state, resolved: 0, goesOn: false };
  const seat = state.stack[state.stack.length - 1].controller, onView = seat !== 'ai' && seatIsAi(state, seat), end = clock() + sliceMs;
  const resolve = (s, item) => {
    const result = resolveScriptedItem(s, item, { tokensData, skipTargeting: onView });
    return result.handled && !result.requests && result.state ? result.state : null;
  };
  let slice = null;
  const next = chairUpdate(state, onView ? seat : 'ai', 'ai', view => (slice = resolveRun(view, length, { resolve, goesOn: () => clock() < end })).state);
  if (!slice.resolved) return { state, resolved: 0, goesOn: false };
  const done = { resolved: slice.resolved, goesOn: slice.goesOn, block: slice.block, state: next,
    lines: next.logHistory.slice((state.logHistory || []).length), last: state.stack.slice(0, state.stack.length + 1 - slice.resolved) };
  return { ...done, state: afterSlice(state, done) };
};
