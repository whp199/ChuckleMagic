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

const SPENDERS = new Set(['CAST_SPELL', 'ACTIVATE_ABILITY', 'CYCLE_CARD', 'SUSPEND_CARD', 'TURN_FACE_UP', 'FORETELL_CARD', 'PLOT_CARD']);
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
      const blocked = added.some(l => /^\[Validator\]/.test(l));
      if (!blocked && s !== before) { spent = true; break; }
    }
  }
  if (spent) return { actions: list, dropped: [] };
  const dropped = list.filter(isManaTap).map(a => (state.aiBattlefield || []).find(c => c.instanceId === a.cardId)?.name || a.cardId);
  return { actions: list.filter(a => !isManaTap(a)), dropped };
};
