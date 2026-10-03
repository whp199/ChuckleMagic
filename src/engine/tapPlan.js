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

import { validateAiAction } from '../services/aiValidation';
import { applyAiAction } from './aiExecutor';

const SPENDERS = new Set(['CAST_SPELL', 'ACTIVATE_ABILITY', 'CYCLE_CARD', 'SUSPEND_CARD', 'TURN_FACE_UP', 'FORETELL_CARD', 'PLOT_CARD', 'UNLOCK_DOOR']);
const isManaTap = (a) => a?.type === 'TAP_CARD' && !!a.addMana;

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
    if (action.type !== 'TAP_CARD' && !SPENDERS.has(action.type)) continue;
    let v;
    try { v = validateAiAction(s, action); } catch { v = { ok: false }; }
    if (!v.ok) continue;
    const before = s;
    let r;
    try { r = applyAiAction(s, v.action, ctx); } catch { continue; }
    s = r?.state || s;
    if (SPENDERS.has(action.type)) {
      const added = (s.logHistory || []).slice((before.logHistory || []).length);
      // 0.51.0 — fix pass 2: a refusal comes back as the result's `notes`
      // now (aiExecutor.js `PRIVATE_REFUSAL_RE`), no longer as a log line.
      const blocked = (r?.notes || []).length > 0 || added.some(l => /^\[Validator\]/.test(l));
      if (!blocked && s !== before) { spent = true; break; }
    }
  }
  if (spent) return { actions: list, dropped: [] };
  const dropped = list.filter(isManaTap).map(a => (state.aiBattlefield || []).find(c => c.instanceId === a.cardId)?.name || a.cardId);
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
