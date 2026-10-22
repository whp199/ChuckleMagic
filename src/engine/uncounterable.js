// EDHREC — is this spell on the stack shielded from being countered? Three
// answers, read at the moment a counter would apply (CR 702.100 is not the
// rule; CR 608.2b's "can't be countered" is a characteristic and a static):
//   1. the spell's own printed property ("This spell can't be countered");
//   2. a one-shot stamp — Mistrise Village's "The next spell you cast this
//      turn can't be countered", written on the item as it is cast;
//   3. a static its controller controls ("Creature spells you control can't
//      be countered"), matched against the spell's type line and skipped for
//      a source that has lost its abilities or is phased out.
// The counter still resolves; the applier logs the shield and moves on.
import { zoneKey, seatsOf } from './seats';
import { computeStatics, staticClauses, hasLostAllAbilities } from './statics';
import { uncounterableSpellsOf, printedCantBeCountered, uncounterableTypesMatch } from './uncounterableShape';
import { spellManaValue } from './delayedMana';
import { cardColors } from './colors';

export const spellCantBeCountered = (state, item) => {
  if (!item || !state) return null;
  const card = item.card || {};
  const isSpell = !item.isTrigger && !item.isAbility && !card.isTrigger && !card.isAbility;
  // EDHREC cluster 389 — "Spells and abilities can't be countered." (Spider-Punk)
  // shields an ability on the stack too.
  if (!isSpell) {
    let statics = null;
    for (const side of seatsOf(state)) for (const source of state[zoneKey(side, 'Battlefield')] || []) {
      if (!source || source.phasedOut || !staticClauses(source).map(uncounterableSpellsOf).find(g => g?.abilities)) continue;
      if (statics === null) statics = computeStatics(state);
      if (!hasLostAllAbilities(statics, source)) return { source: source.name, reason: 'static' };
    }
    return null;
  }
  if (item.cantBeCountered) return { source: item.cantBeCounteredBy || null, reason: 'stamp' };
  // EDHREC cluster 174 — the turn's shield (Domri, Veil of Summer).
  const turnShield = (state.uncounterableThisTurn?.[item.controller] || []).find(g => uncounterableTypesMatch(g.types, card.typeLine, cardColors(card)));
  if (turnShield) return { source: turnShield.source, reason: 'turn' };
  if (printedCantBeCountered(card)) return { source: null, reason: 'printed' };
  const seat = item.controller;
  if (!seat) return null;
  let statics = null;
  // EDHREC cluster 133 — a grant for everyone (Lier) is read on every seat's
  // battlefield; "spells you control" only on the caster's own.
  for (const side of seatsOf(state)) for (const source of state[zoneKey(side, 'Battlefield')] || []) {
    if (!source || source.phasedOut) continue;
    const grant = staticClauses(source).map(uncounterableSpellsOf).find(Boolean);
    if (!grant || (side !== seat && !grant.everyone) || !uncounterableTypesMatch(grant.types, card.typeLine, cardColors(card))) continue;
    // EDHREC cluster 500 — Thryx: only a spell of that mana value or greater.
    if (grant.mvMin != null && spellManaValue(card) < grant.mvMin) continue;
    if (statics === null) statics = computeStatics(state);
    if (hasLostAllAbilities(statics, source)) continue;
    return { source: source.name, reason: 'static' };
  }
  return null;
};

/** The seats holding Mistrise Village's one-shot right now. */
export const nextSpellUncounterableFor = (state, seat) => !!state?.nextSpellUncounterable?.[seat];
