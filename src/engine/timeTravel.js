// EDHREC cluster 563 — time travel (CR 701.54):
// "For each suspended card you own and each permanent you control with a time
// counter on it, you may put a time counter on it or remove a time counter from
// it." (The Tenth Doctor, Time Beetle, Wibbly-wobbly Timey-wimey, Rotating
// Fireplace, All of History All at Once, The Parting of the Ways, etc.).
//
// Sequential "time travel N times" emits N TIME_TRAVEL mutations; each step
// asks the human one object at a time through ModalChoiceModal (`options`: Add
// a time counter / Remove a time counter / Do nothing) and applies all chosen
// additions/removals for that step together, parking any remaining time
// travels and trailing effects in `continuations` so the next step reads the
// updated exile and battlefield (CR 701.54a / CR 702.62b).

import { zoneKey, seatIsHuman, labelFor } from './seats';
import { normalizeCounters } from '../services/rules';
import { suspended, hasSuspend } from './suspend';

export const TIME_TRAVEL_LABELS = Object.freeze([
  'Add a time counter',
  'Remove a time counter',
  'Do nothing'
]);

/**
 * Every eligible time-travel target controlled/owned by `controller`:
 * suspended cards in `controller`'s exile (in exile order), followed by
 * phased-in permanents `controller` controls with at least one time counter.
 */
export const timeTravelCandidates = (state, controller) => {
  if (!state || !controller) return [];
  const exiled = (state[zoneKey(controller, 'Exile')] || []).filter(c => suspended(c));
  const field = (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut && (normalizeCounters(c).time || 0) > 0);
  return [...exiled, ...field];
};

/**
 * Practice AI choice for one object:
 * - suspended cards in exile: -1 (cast sooner)
 * - impending / "no time counters" permanents: -1
 * - vanishing / counter-scaling permanents (Rotating Fireplace, Millennium Calendar): +1
 */
export const aiTimeTravelChoice = (card, isSuspended) => {
  if (isSuspended) return -1;
  const text = String(card?.rulesText || '');
  if (/\bimpending\b/i.test(text) || /\bno time counters\b/i.test(text)) return -1;
  if (/\bvanishing\b/i.test(text) || /equal to the number of time counters|for each time counter|\d+(?:,\d+)? or more time counters/i.test(text)) return 1;
  return 1;
};

/** Compute all AI decisions for one time travel step. */
export const aiTimeTravelDecisions = (state, controller) => {
  const exiledIds = new Set((state[zoneKey(controller, 'Exile')] || []).filter(c => suspended(c)).map(c => c.instanceId));
  return timeTravelCandidates(state, controller).map(c => ({
    cardId: c.instanceId,
    delta: aiTimeTravelChoice(c, exiledIds.has(c.instanceId))
  }));
};

/** Convert `{ cardId, delta }` decisions into counter mutations + log lines. */
export const timeTravelDecisionPlan = (state, controller, decisions, sourceName = null) => {
  const candidates = timeTravelCandidates(state, controller);
  const byId = new Map(candidates.map(c => [c.instanceId, c]));
  const mutations = [];
  const notes = [];
  for (const d of decisions || []) {
    const card = byId.get(d.cardId);
    if (!card || !d.delta) continue;
    if (d.delta > 0) {
      mutations.push({ type: 'ADD_COUNTER', cardId: card.instanceId, counterType: 'time', amount: 1 });
      notes.push(`+1 time counter on "${card.name}"`);
    } else if (d.delta < 0) {
      mutations.push({ type: 'REMOVE_COUNTER', cardId: card.instanceId, counterType: 'time', amount: 1 });
      notes.push(`-1 time counter from "${card.name}"`);
    }
  }
  const prefix = sourceName ? `"${sourceName}": ` : '';
  const summary = notes.length
    ? `[Time Travel] ${prefix}${labelFor(controller)} adjusts time counters (${notes.join(', ')}).`
    : `[Time Travel] ${prefix}${labelFor(controller)} leaves all time counters unchanged.`;
  return { mutations, summary };
};

/**
 * Build (or rebuild for save/reload validation) the human time-travel question
 * for the first id in `payload.remainingIds`. Returns null when invalid.
 */
export const expectedTimeTravelRequest = (state, payload) => {
  if (!state || !payload || !seatIsHuman(state, payload.controller)) return null;
  const candidates = timeTravelCandidates(state, payload.controller);
  const candidateIds = payload.candidateIds;
  if (!Array.isArray(candidateIds) || candidateIds.length !== candidates.length ||
      !candidates.every((c, i) => c.instanceId === candidateIds[i])) return null;
  const remainingIds = payload.remainingIds;
  if (!Array.isArray(remainingIds) || !remainingIds.length ||
      !remainingIds.every(id => candidateIds.includes(id))) return null;
  const decisions = payload.decisions;
  if (!Array.isArray(decisions) || decisions.length + remainingIds.length !== candidateIds.length) return null;
  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i];
    if (!d || d.cardId !== candidateIds[i] || ![1, 0, -1].includes(d.delta)) return null;
  }
  for (let i = 0; i < remainingIds.length; i++) {
    if (remainingIds[i] !== candidateIds[decisions.length + i]) return null;
  }
  const currentId = remainingIds[0];
  const current = candidates.find(c => c.instanceId === currentId);
  if (!current) return null;
  const inExile = (state[zoneKey(payload.controller, 'Exile')] || []).some(c => c.instanceId === currentId);
  const count = normalizeCounters(current).time || 0;
  const where = inExile ? 'in exile (suspended)' : 'on the battlefield';
  return {
    type: 'resolutionChoice',
    kind: 'options',
    controller: payload.controller,
    who: payload.controller,
    audience: payload.controller,
    sourceCardName: payload.sourceName,
    choiceLabel: 'time travel choice',
    choiceNote: `Time travel (${decisions.length + 1} of ${candidateIds.length}): "${current.name}" ${where} has ${count} time counter${count === 1 ? '' : 's'}.`,
    labels: [...TIME_TRAVEL_LABELS],
    min: 1,
    max: 1,
    resumeKey: 'timeTravel',
    remainingSeats: [],
    answers: [],
    payload: {
      controller: payload.controller,
      index: payload.index,
      stage: `${payload.index}:${decisions.length}`,
      sourceName: payload.sourceName,
      candidateIds: [...candidateIds],
      remainingIds: [...remainingIds],
      decisions: decisions.map(d => ({ cardId: d.cardId, delta: d.delta })),
      continuations: payload.continuations || [],
      previousStack: payload.previousStack || []
    }
  };
};

/** Stamp suspend + time counters onto an exiled card (Allons-y!, The Parting of the Ways). */
export const makeSuspendedExileCard = (card, timeCount, makeId) => {
  const count = Math.max(0, Number(timeCount) || 0);
  const counters = { ...normalizeCounters(card) };
  if (count > 0) counters.time = (counters.time || 0) + count;
  return {
    ...card,
    counters,
    ...(hasSuspend(card) ? {} : { gainedSuspend: true }),
    ...(count > 0 ? { suspendId: card.suspendId || makeId('suspend') } : {})
  };
};
