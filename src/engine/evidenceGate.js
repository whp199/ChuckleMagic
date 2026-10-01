// EDHREC cluster 238 — "You may collect evidence N. If you do, …" on a
// trigger or an activation (Izoni, Center of the Web; Evidence Examiner;
// Surveillance Monitor). The gate is asked as it resolves: a human picks the
// graveyard cards in the threshold picker (choosing none declines), an engine
// seat collects whenever its graveyard can pay, with the fewest cards
// (engine/evidence.js autoEvidence). Collecting exiles the cards, raises the
// "Whenever you collect evidence" event, then does what the ability says.
import { applyMutations } from './mutations';
import { toMutations } from './abilities';
import { zoneKey, seatIsHuman, labelFor } from './seats';
import { registerResumer } from './resumers';
import { evidenceCandidates, autoEvidence, evidencePays, collectEvidenceMutations } from './evidence';

export const EVIDENCE_GATE_KEY = 'evidenceGate';

const sourceOf = item => item.card?.originalCard || item.card;

const finish = (state, item, atom, ids, ctx) => {
  const controller = item.controller, source = sourceOf(item);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  if (!ids.length) return { ...popped, logHistory: [...(popped.logHistory || []),
    `[Evidence] "${source.name}": ${labelFor(controller)} does not collect evidence ${atom.amount}.`] };
  const grave = state[zoneKey(controller, 'Graveyard')] || [];
  const names = ids.map(id => `"${grave.find(c => c.instanceId === id)?.name || id}"`).join(', ');
  const collected = applyMutations({ ...popped, logHistory: [...(popped.logHistory || []),
    `[Evidence] "${source.name}": ${labelFor(controller)} collects evidence ${atom.amount}, exiling ${names}.`] },
  collectEvidenceMutations(controller, ids, atom.amount), controller, { ...ctx, resolvingCard: null });
  const then = toMutations({ effects: atom.then || [] }, { controller, sourceCard: source, state: collected });
  return then.length ? applyMutations(collected, then, controller, { ...ctx, resolvingCard: null }) : collected;
};

registerResumer(EVIDENCE_GATE_KEY, (req, ctx) => ({
  decide: () => null,
  settle: (state, answers) => {
    const p = req.payload, item = (state.stack || []).find(i => i.instanceId === p.itemId);
    if (!item) return state;
    const answer = answers.at(-1)?.answer;
    const ids = [...new Set(Array.isArray(answer) ? answer : [])];
    // None declines; anything else must reach the amount, or it is asked again.
    if (ids.length && !evidencePays(evidenceCandidates(state, item.controller), p.atom.amount, ids)) return { ...state, pendingResolutionChoice: req };
    return finish(state, item, p.atom, ids, ctx);
  }
}));

/** Resolve the gate on the stack. */
export const resolveEvidenceGate = (state, item, atom, ctx = {}) => {
  const controller = item.controller, pool = evidenceCandidates(state, controller);
  const auto = autoEvidence(pool, atom.amount);
  if (!auto) return finish(state, item, atom, [], ctx);
  if (seatIsHuman(state, controller)) {
    return { ...state, pendingResolutionChoice: {
      type: 'resolutionChoice', kind: 'cards', controller, who: controller, audience: controller,
      sourceCardName: sourceOf(item).name, resumeKey: EVIDENCE_GATE_KEY, remainingSeats: [], answers: [],
      cards: pool, min: 0, max: pool.length, threshold: atom.amount, metric: 'manaValue', declinable: true,
      prompt: `Collect evidence ${atom.amount}: exile cards with total mana value ${atom.amount} or more`,
      payload: { itemId: item.instanceId, atom } } };
  }
  return finish(state, item, atom, auto, ctx);
};
