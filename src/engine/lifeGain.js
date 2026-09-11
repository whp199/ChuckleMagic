// Deck D — who can't gain life right now, read off the board. The sentence
// shapes live in lifeGainShape.js; this module answers the STATE question the
// three life-gain writers ask before they add: the CHANGE_LIFE applier and the
// lifelink hit writer in mutations.js, and the combat ledger in
// services/combatResolve.js (which writes life totals directly). Every writer
// asks here rather than re-reading sentences, so a new printing of the
// prohibition is served everywhere in one place.
//
// A permanent that has lost all abilities (a transform Aura on it) or is
// phased out has no static to enforce; a departed seat's permanents are gone
// with it (CR 800.4a), so nothing here reads eliminated flags.
import { seatsOf, zoneKey } from './seats';
import { computeStatics, staticClauses, hasLostAllAbilities } from './statics';
import { lifeGainProhibitionOf } from './lifeGainShape';

const appliesTo = (prohibition, controller, side) =>
  prohibition.audience === 'all' ||
  (prohibition.audience === 'opponents' && controller !== side) ||
  (prohibition.audience === 'you' && controller === side);

/** The permanents forbidding `side` from gaining life: `[{ name, controller }]`, empty when none. */
export const lifeGainBlockers = (state, side) => {
  if (!state || typeof state !== 'object' || !side) return [];
  const out = [];
  let statics = null;
  for (const seat of seatsOf(state)) {
    for (const card of state[zoneKey(seat, 'Battlefield')] || []) {
      if (!card || card.phasedOut) continue;
      const clauses = staticClauses(card);
      if (clauses.length === 0) continue;
      const prohibition = clauses.map(lifeGainProhibitionOf).find(Boolean);
      if (!prohibition || !appliesTo(prohibition, seat, side)) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, card)) continue;
      out.push({ name: card.name, controller: seat });
    }
  }
  return out;
};

export const cantGainLife = (state, side) => lifeGainBlockers(state, side).length > 0;
