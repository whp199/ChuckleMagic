import { modalChoiceRange, modalTargetSpecs, soleModalClause, modeSlotSpec, modalBudgetLegal } from './abilities';
import { zoneTargetLegal } from './zoneTargets';
import { computeStatics } from './statics';
import { findPermanent, liveSeats, zoneKey } from './seats';
import { canTarget } from './targeting';

export const modalTargetLegal = (state, spec, source, controller, id) => {
  // EDHREC cluster 135 — "any target" is checked against the spell itself
  // (protection from red keeps Prismari Command's damage off a creature).
  if (['graveyard','players','damageTargets','spellOrPermanent'].includes(spec?.zone) || (spec?.zone === 'stack' && spec.counterFilter))
    return zoneTargetLegal(state, spec?.zone === 'damageTargets' ? { ...spec, sourceCard: spec.sourceCard || source } : spec, controller, id);
  const found = findPermanent(state, id), statics = computeStatics(state);
  return !!found && !found.card.phasedOut && (!spec.ownSideOnly || found.seat === controller) &&
    (!spec.opponentOnly || found.seat !== controller) &&
    spec.legal(found.card, statics, state, controller, source) && canTarget(source, controller, found.card, found.seat, statics);
};

// Each mode has its own occurrence of “target” (CR 115.3). An object may
// therefore be selected by multiple modes if it meets each one's criteria.
export const modalTargetRecords = (card, modes, ids, records = null) => {
  if (records !== null) return Array.isArray(records) ? records : null;
  if (!Array.isArray(modes) || !Array.isArray(ids)) return null;
  const specs = modalTargetSpecs(card) || [], targeted = modes.filter(i => specs[i]);
  const many = i => specs[i].max === 'X'||specs[i].max>1||specs[i].min===0;
  const variable = targeted.filter(many);
  if (variable.length > 1) return null; // Explicit records disambiguate multiple variable modes.
  const result = []; let offset = 0;
  for (const mode of targeted) {
    const count = many(mode) ? ids.length - targeted.length + 1 : 1;
    if (count < 0) return null;
    for (let i = 0; i < count; i++) result.push({mode, targetId:ids[offset++]});
  }
  return offset === ids.length ? result : null;
};

export const stampModalTargets = (state, records) => records.map(record => {
  const found = findPermanent(state, record.targetId);
  return found ? {...record, targetEnteredAt:found.card.enteredAt ?? null} : record;
});

export const modalRecordLegal = (state, spec, source, controller, record) =>
  !!spec && modalTargetLegal(state, spec, source, controller, record.targetId) &&
  (!Object.prototype.hasOwnProperty.call(record, 'targetEnteredAt') ||
    (findPermanent(state, record.targetId)?.card.enteredAt ?? null) === record.targetEnteredAt) &&
  // EDHREC cluster 514 — a graveyard card is the object it was only while it
  // stays in that graveyard (CR 400.7): the visit stamped as it was cast.
  (!Object.prototype.hasOwnProperty.call(record, 'targetGraveyardObjectId') ||
    liveSeats(state).some(side => (state[zoneKey(side, 'Graveyard')] || []).some(c => c.instanceId === record.targetId && c.graveyardObjectId === record.targetGraveyardObjectId)));

export const modalSelectionLegal = (state, card, controller, modes, ids, options = {}) => {
  const modal = soleModalClause(card);
  if (!modal || !Array.isArray(modes) || !Array.isArray(ids)) return false;
  const { min, max } = modalChoiceRange(modal, state, controller);
  if (modes.length < min || modes.length > max || new Set(modes).size !== modes.length ||
      modes.some(i => !Number.isInteger(i) || i < 0 || i >= modal.modes.length)) return false;
  // EDHREC cluster 530 — a budget of modes (the Seasons' five {P}) is never overspent.
  if (!modalBudgetLegal(modal, modes)) return false;
  const specs = modalTargetSpecs(card), targeted = modes.filter(i => specs[i]);
  const records = modalTargetRecords(card, modes, ids, options.modeTargets ?? null);
  if (!records || records.length !== ids.length || records.some((r, i) => !r || typeof r.targetId !== 'string' ||
      !targeted.includes(r.mode) || r.targetId !== ids[i])) return false;
  const x = options.xValue ?? card.xValue ?? 0;
  if (specs.some(spec => spec?.max === 'X') && (!Number.isInteger(x) || x < 0)) return false;
  return targeted.every(mode => {
    const spec = specs[mode], chosen = records.filter(r => r.mode === mode);
    // EDHREC cluster 277 — and exactly X ("Destroy X target …").
    const max = spec.max === 'X' ? x : spec.max ?? 1, min = spec.min === 'X' ? x : spec.min ?? 1;
    return Number.isInteger(max) && max >= 0 && chosen.length >= min && chosen.length <= max &&
      new Set(chosen.map(r => r.targetId)).size === chosen.length &&
      chosen.every((r, k) => modalRecordLegal(state, modeSlotSpec(spec, k), card, controller, r));
  });
};

// EDHREC cluster 509 — the cast-time click queue: one place per target, so a
// slotted mode (a fight) is asked once per slot, in printed order, and the
// spec at a place is that slot's.
export const modalTargetQueue = (specs, modes) => modes.flatMap(i => specs[i]?.slots ? specs[i].slots.map(() => i) : specs[i] ? [i] : []);
export const modalQueueSpec = (specs, queue, at) => modeSlotSpec(specs[queue[at]], queue.slice(0, at).filter(i => i === queue[at]).length);
