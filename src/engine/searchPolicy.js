// EDHREC cluster 107 — the pick a seat the engine answers for makes from the
// legal cards of a search. ONE policy, read by the search rung's inline AI
// search (resolution.js) and by the SEARCH_LIBRARY_POLICY applier
// (mutations.js), so a seat that searches as a pre-atom of a human's request
// ("each player searches", Field of Ruin) picks exactly what it would have
// picked inline.
//
// Deterministic and stated plainly: "up to N" (or any number) picks per
// pick, lands prefer a name not already on the field, anything else takes
// the biggest mana value first; a pick that would break the filter's
// cross-card rule (distinct names, a shared land type) is skipped. Not
// clever; never illegal.
//
// A LEAF beside seats.js: imports the seat vocabulary and the selection
// legality rule only.
import { zoneKey } from './seats';
import { searchSelectionLegal } from './abilities';

const isLand = (c) => String(c?.typeLine || '').toLowerCase().includes('land');

/**
 * @param state   the board (the seat's battlefield is read for land names)
 * @param seat    the searching seat
 * @param legal   the cards the filter admits, in library order
 * @param spec    `{ amount, filter }` — `amount` is a number, or 'any'
 * @returns the picks, in the order they were taken
 */
export const policySearchPicks = (state, seat, legal, spec) => {
  const wantN = spec?.amount === 'any' ? legal.length : Math.max(1, Number(spec?.amount) || 1);
  const pool = [...legal];
  const picks = [];
  while (picks.length < wantN && pool.length > 0) {
    const eligible = pool.filter(c => searchSelectionLegal([...picks, c], spec?.filter));
    if (!eligible.length) break;
    let pick;
    if (eligible.every(isLand)) {
      const onField = new Set([
        ...(state?.[zoneKey(seat, 'Battlefield')] || []).filter(isLand).map(c => c.name),
        ...picks.map(c => c.name)
      ]);
      pick = eligible.find(c => !onField.has(c.name)) || eligible[0];
    } else {
      pick = [...eligible].sort((a, b) => (b.cmc || 0) - (a.cmc || 0))[0];
    }
    picks.push(pick);
    pool.splice(pool.indexOf(pick), 1);
  }
  return picks;
};

/** The SEARCH_LIBRARY_POLICY mutation for one seat: the applier performs the search by policy. */
export const policySearchMutation = (seat, spec, sourceName) => ({
  type: 'SEARCH_LIBRARY_POLICY', controller: seat, filter: spec.filter, destination: spec.destination,
  tapped: !!spec.tapped, amount: spec.amount || 1, reveal: !!spec.reveal, sourceName: sourceName || null,
  // EDHREC cluster 319 — a "may search", which an opponent's Opposition Agent declines.
  ...(spec.optional ? { optional: true } : {}),
  ...(spec.landDestination ? { landDestination: spec.landDestination, landTapped: !!spec.landTapped } : {})
});

// EDHREC cluster 314 — "Put it onto the battlefield tapped if it's a land
// card. Otherwise, put it into your hand." (Archdruid's Charm): a land find
// goes to the search's land destination, anything else to its destination.
// EDHREC cluster 529 — "If it's an artifact card, you may put it onto the
// battlefield. Otherwise, put that card into your hand." (Treasure Chest's
// 20): a find of the named type goes where `typeDestination` says.
export const searchPlacementOf = (spec, card) => spec?.landDestination && isLand(card)
  ? { destination: spec.landDestination, tapped: !!spec.landTapped }
  : spec?.typeDestination && new RegExp(`\\b${spec.typeDestination.type}\\b`, 'i').test(card?.typeLine || '')
    ? { destination: spec.typeDestination.destination, tapped: false }
    : { destination: spec?.destination, tapped: !!spec?.tapped };

/** A human's picks, assigned to the slot they were found for, with a land find moved to the slot's land destination. */
export const routeLandFinds = (assignments, slotConfig) => {
  const slot = (slotConfig || []).find(s => s.landTo);
  const lands = slot ? (assignments?.[slot.id] || []).filter(isLand) : [];
  if (!lands.length) return assignments;
  return { ...assignments, [slot.id]: assignments[slot.id].filter(c => !isLand(c)), [slot.landTo]: [...(assignments[slot.landTo] || []), ...lands] };
};
