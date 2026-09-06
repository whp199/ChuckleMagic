import { modalChoiceRange, modalTargetSpecs, soleModalClause } from './abilities';
import { zoneTargetLegal } from './zoneTargets';
import { computeStatics } from './statics';
import { findPermanent } from './seats';
import { canTarget } from './targeting';

export const modalTargetLegal = (state, spec, source, controller, id) => {
  if (['graveyard','players','damageTargets'].includes(spec?.zone) || (spec?.zone === 'stack' && spec.counterFilter))
    return zoneTargetLegal(state, spec, controller, id);
  const found = findPermanent(state, id), statics = computeStatics(state);
  return !!found && (!spec.ownSideOnly || found.seat === controller) &&
    (!spec.opponentOnly || found.seat !== controller) &&
    spec.legal(found.card, statics, state) && canTarget(source, controller, found.card, found.seat, statics);
};

// Each mode has its own occurrence of “target” (CR 115.3). An object may
// therefore be selected by multiple modes if it meets each one's criteria.
export const modalSelectionLegal = (state, card, controller, modes, ids) => {
  const modal = soleModalClause(card);
  if (!modal || !Array.isArray(modes) || !Array.isArray(ids)) return false;
  const { min, max } = modalChoiceRange(modal, state, controller);
  if (modes.length < min || modes.length > max || new Set(modes).size !== modes.length ||
      modes.some(i => !Number.isInteger(i) || i < 0 || i >= modal.modes.length)) return false;
  const specs = modalTargetSpecs(card), targeted = modes.filter(i => specs[i]);
  return targeted.length === ids.length && targeted.every((mode, i) => modalTargetLegal(state, specs[mode], card, controller, ids[i]));
};
