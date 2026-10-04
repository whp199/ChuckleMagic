// EDHREC cluster 228 — "If that creature would die this turn, exile it
// instead." (Lava Coil, Scorching Dragonfire, Bleed Dry), "If a creature
// dealt damage this way would die this turn, exile it instead." (Anger of the
// Gods, Demonfire, Chandra, Awakened Inferno's −X) and "If a creature [an
// opponent controls] would die this turn, exile it instead." (Malicious
// Malfunction, Malicious Eclipse).
//
// The sentence compiles to a `dieExile` atom with a scope, and toMutations
// closes the ability's mutation list with `applyDieExile`:
// - 'target': MARK_EXILE_IF_DIES on the ability's targets, AHEAD of the
//   damage or -X/-X that may kill them;
// - 'damaged': every DAMAGE_CREATURE the ability deals is flagged
//   `exileIfDies`, and the applier marks each permanent it damages. A rider
//   printed as its own paragraph (Torch the Tower's "If a permanent dealt
//   damage by Torch the Tower would die this turn, …") has no damage of its
//   own and leaves DIE_EXILE_DAMAGED, which the spell rung reads to flag the
//   spell's other damage (flagSpellDamage);
// - 'all' / 'opponents': DIE_EXILE_THIS_TURN, a turn-scoped state effect.
// The mark `exileIfDies` wears off in cleanup and with any zone change (the
// shared until-end-of-turn list); deathReplacementOf (graveyardReplacementCore)
// reads the mark and the state effect, so every death site exiles instead.
// A leaf over seats and phases.

import { opponentsOf } from './seats';
import { turnOrdinal } from './phases';

const THAT = /^if that (?:creature|permanent|creature or planeswalker) would die this turn, exile it instead\.?$/i;
const DAMAGED = /^if a (?:creature|permanent) dealt damage (?:this way|by [^,]+?) would die this turn, exile it instead\.?$/i;
const ALL = /^if a creature would die this turn, exile it instead\.?$/i;
const OPPONENTS = /^if a creature an opponent controls would die this turn, exile it instead\.?$/i;

/** The scope a die-exile sentence names, or null. */
export const dieExileScopeOf = (sentence) => {
  const t = String(sentence || '').trim();
  return THAT.test(t) ? 'target' : DAMAGED.test(t) ? 'damaged' : ALL.test(t) ? 'all' : OPPONENTS.test(t) ? 'opponents' : null;
};

/** Close an ability's mutation list with its die-exile riders (in place). */
export const applyDieExile = (out, effects, { targetIds = [], controller, sourceCard = null } = {}) => {
  for (const atom of effects.filter(e => e?.kind === 'dieExile')) {
    if (atom.scope === 'target') {
      if (targetIds.length) out.unshift({ type: 'MARK_EXILE_IF_DIES', cardIds: [...targetIds], sourceName: sourceCard?.name || null });
    } else if (atom.scope === 'damaged') {
      let flagged = false;
      out.forEach((m, i) => { if (m?.type === 'DAMAGE_CREATURE') { out[i] = { ...m, exileIfDies: true }; flagged = true; } });
      if (!flagged) out.push({ type: 'DIE_EXILE_DAMAGED', sourceId: sourceCard?.instanceId ?? null });
    } else {
      out.push({ type: 'DIE_EXILE_THIS_TURN', controller, scope: atom.scope, sourceName: sourceCard?.name || null });
    }
  }
  return out;
};

/** The spell rung's half of a separate "dealt damage by ~" paragraph: flag the spell's own damage. */
export const flagSpellDamage = (mutations, sourceId) => {
  if (!mutations.some(m => m?.type === 'DIE_EXILE_DAMAGED')) return mutations;
  return mutations.map(m => m?.type === 'DAMAGE_CREATURE' && (m.sourceCard?.instanceId ?? sourceId) === sourceId ? { ...m, exileIfDies: true } : m);
};

/** The turn-scoped "if a creature would die this turn" effects still in force. */
export const liveDieExileEffects = (state) => {
  const turn = turnOrdinal(state);
  return (state?.dieExileEffects || []).filter(e => e.turn === turn);
};

/** Whether a permanent dying under `controller` now is exiled instead. */
export const diesIntoExile = (state, card, controller, isCreature) => {
  if (!card || card.phasedOut) return false;
  if (card.exileIfDies) return true;
  // EDHREC cluster 326 — a finality counter (Yuna, Hope of Spira's returns):
  // any permanent with one that would die is exiled instead.
  if (card.counters && typeof card.counters === 'object' && Number(card.counters.finality) > 0) return true;
  if (!isCreature) return false;
  return liveDieExileEffects(state).some(e => e.scope === 'all' || (e.scope === 'opponents' && opponentsOf(state, e.controller).includes(controller)));
};
