// Faceoff 2026-09-14 — mana taps that pay for nothing.
//
// The second four-model game: Qwen tapped two Forests and cast a three-mana
// Dungrove Elder; the cast was refused ("Not enough mana") and the two taps
// stood, so the seat had floated two mana into nothing and could not respond
// for the rest of the round. Glimmer lost Command Tower the same way in a
// response window (a sorcery cast at a stack, refused; the tap stayed).
//
// The executor applies a list one action at a time, so it cannot know that a
// tap's reason is about to be refused. This dry-runs the list on a copy of
// the seat's view first, through the same validator and applier the real run
// uses, and DROPS the mana taps when nothing they were tapped for went
// through: a tap whose only purpose was refused is a no-op that costs the
// seat its instant-speed options, and dropping it is not choosing for the
// model — every spell it named is still refused exactly as it was.
//
// A list with no mana tap, or one spender that succeeded, is returned as it
// came, the same array.
//
// Play report 2026-10-27 — the dry run plays the list's land drop too. The
// models write PLAY_LAND X, TAP_CARD X, CAST_SPELL — the shape the TAP_CARD
// refusal itself teaches — and a dry run that skipped the land refused the
// tap of it, found the cast one source short and dropped EVERY tap, the
// seat's chosen Sol Ring and Island included. Five lists in one game,
// five spells cast all the same (the real run plays the land and autopays),
// but the solver picked the sources — a Swamp tapped beside an exact Sol
// Ring + Forest, {C} floated into nothing — and each seat's next prompt said
// its plan had done nothing, naming the new land by its raw instance id.

import { validateAiAction } from '../services/aiValidation';
import { applyAiAction } from './aiExecutor';

const SPENDERS = new Set(['CAST_SPELL', 'ACTIVATE_ABILITY', 'CYCLE_CARD', 'SUSPEND_CARD', 'TURN_FACE_UP', 'FORETELL_CARD', 'PLOT_CARD', 'UNLOCK_DOOR']);
const isManaTap = (a) => a?.type === 'TAP_CARD' && !!a.addMana;
const floating = (state) => Object.values(state?.aiManaPool || {}).reduce((n, v) => n + (Number.isFinite(v) ? v : 0), 0);

/**
 * `state` is the acting seat's VIEW (it acts as `ai`); `actions` the model's
 * list in its vocabulary. Returns `{ actions, dropped }` — `dropped` the names
 * of the tapped permanents the pruned taps would have tapped, empty when the
 * list is returned untouched.
 */
export const pruneUnspentTaps = (state, actions, ctx = {}) => {
  const list = Array.isArray(actions) ? actions : [];
  if (!list.some(isManaTap)) return { actions: list, dropped: [] };
  let s = state;
  let spent = false;
  for (const action of list) {
    if (!action || action.type === 'PASS_PHASE') break;
    if (action.type !== 'TAP_CARD' && action.type !== 'PLAY_LAND' && !SPENDERS.has(action.type)) continue;
    let v;
    try { v = validateAiAction(s, action); } catch { v = { ok: false }; }
    if (!v.ok) continue;
    const before = s;
    let r;
    try { r = applyAiAction(s, v.action, ctx); } catch { continue; }
    s = r?.state || s;
    // Play report 2026-10-27 — the copy takes the land the way the real run
    // does. A land play that fails (a second land, the applier's [Rule
    // Violation Blocked]) leaves the copy as it was. A land whose entry stops
    // the run to announce a target is a step this cannot see past: the list
    // is judged as before, without the land. An entry or landfall trigger —
    // a Temple's scry, a karoo's bounce, Grazing Gladehart — keeps the land
    // and sets the trigger aside: the real queue parks on a non-empty stack
    // and goes on once it resolves (Tabletop's `parkQueueFor`), and left on
    // the copy it would refuse the sorcery-speed cast after it. Never the
    // list returned untouched for a land play: a Temple played beside a cast
    // it cannot pay for this turn still drops its taps (the 2026-09-14
    // waste). The one case still judged short is a cast paid with a landfall
    // trigger's own mana (Lotus Cobra): set aside with the trigger, it drops
    // the taps and the run autopays, as it did before land plays were run.
    // The same holds for anything a set-aside trigger would have made — a
    // Treasure, an Amulet of Vigor untap.
    if (action.type === 'PLAY_LAND') {
      if ((r?.notes || []).length > 0 || s.pendingZoneTarget || s.pendingManaAllocation) { s = before; continue; }
      if ((s.stack || []).length > (before.stack || []).length) s = { ...s, stack: before.stack || [] };
      continue;
    }
    // A tap can trigger too (Manabarbs' damage), and the real queue parks on
    // that stack exactly as it does on a landfall trigger: set it aside, or
    // the copy refuses the sorcery-speed cast after it and drops every tap.
    if (action.type === 'TAP_CARD') {
      if ((s.stack || []).length > (before.stack || []).length) s = { ...s, stack: before.stack || [] };
      continue;
    }
    if (SPENDERS.has(action.type)) {
      const added = (s.logHistory || []).slice((before.logHistory || []).length);
      // 0.51.0 — fix pass 2: a refusal comes back as the result's `notes`
      // now (aiExecutor.js `PRIVATE_REFUSAL_RE`), no longer as a log line.
      const blocked = (r?.notes || []).length > 0 || added.some(l => /^\[Validator\]/.test(l));
      // A spender that spent none of the floated mana is not what the taps
      // were for: a land played in the list and cracked for free (Evolving
      // Wilds, a fetch) would otherwise vouch for a cast after it that cannot
      // be paid, and keep taps that float into nothing.
      if (!blocked && s !== before && floating(s) < floating(before)) { spent = true; break; }
    }
  }
  if (spent) return { actions: list, dropped: [] };
  // Play report 2026-10-27 — named from the board the seat came with, the
  // copy's board after its land drop (a land played from a graveyard, exile
  // or the library top; a modal land by the face that entered) and then the
  // hand: the battlefield alone printed the land played in the list as its
  // raw instance id.
  const named = [...(state.aiBattlefield || []), ...(s.aiBattlefield || []), ...(state.aiHand || [])];
  const dropped = list.filter(isManaTap).map(a => named.find(c => c.instanceId === a.cardId)?.name || a.cardId);
  return { actions: list.filter(a => !isManaTap(a)), dropped };
};

// ─── 0.51.0 — fix pass 2: refusals are private ──────────────────────────────
//
// A refused action is the acting seat's business alone (aiExecutor.js
// `PRIVATE_REFUSAL_RE`): the table keeps the line for the debug capture and
// the seat's own next prompt, never for the public log. These are the lines,
// in the seat's VIEW vocabulary (it is `AI`; the table relabels them for the
// capture), and the dry run that lets a RESPONSE which would come to nothing
// read exactly as a pass.

/** The private line a validator refusal is kept as. */
export const refusalNote = (reason) => `[Validator] Rejected AI action: ${reason}`;
/** …and the one a list's dropped mana taps are (`pruneUnspentTaps`). */
export const droppedTapsNote = (dropped) => `[Validator] Dropped ${dropped.length} mana tap(s) by AI (${dropped.join(', ')}): nothing in the plan could be paid for.`;

/**
 * Did `r` — `applyAiAction(state, …)`'s result — only REFUSE the action? A
 * refusal note, no public line written and nothing put on the stack. Such an
 * action is skipped without the action beat (Tabletop's `runNext`), so a
 * refused list takes no longer than a pass.
 */
export const refusedOnly = (state, r) => !!r && (r.notes || []).length > 0 &&
  (r.state?.logHistory || []).length === (state?.logHistory || []).length &&
  (r.state?.stack || []).length === (state?.stack || []).length;

/**
 * Would this RESPONSE list do anything? Dry-run on the seat's view through
 * the real run's own steps — the tap pruning, the validator, the applier —
 * until one action other than a mana tap goes through (`acts: true`, the run
 * goes ahead as before). A list that comes to nothing — every action
 * refused, or only taps that pay for nothing — is `acts: false` with the
 * refusal `notes` the run would have produced: the table then answers it as
 * the pass it is (the asked window's own pass line, no "responds!", no
 * executing beat), and the notes go to the seat alone. A step the dry run
 * cannot read proves nothing: `acts: true`, and the run decides.
 */
export const responseDryRun = (state, actions, ctx = {}) => {
  const list = (Array.isArray(actions) ? actions : []).filter(Boolean);
  let pruned;
  try { pruned = pruneUnspentTaps(state, list, ctx); } catch { return { acts: list.length > 0, notes: [] }; }
  const notes = pruned.dropped.length > 0 ? [droppedTapsNote(pruned.dropped)] : [];
  let s = state;
  for (const action of pruned.actions) {
    if (!action || action.type === 'PASS_PHASE') continue;
    let v;
    try { v = validateAiAction(s, action); } catch { return { acts: true, notes: [] }; }
    if (!v.ok) { notes.push(refusalNote(v.reason)); continue; }
    let r;
    try { r = applyAiAction(s, v.action, ctx); } catch { return { acts: true, notes: [] }; }
    if (refusedOnly(s, r)) { notes.push(...r.notes); continue; }
    if (v.action.type === 'TAP_CARD') { s = r?.state || s; continue; }
    return { acts: true, notes: [] };
  }
  return { acts: false, notes };
};
