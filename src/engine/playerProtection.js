// 0.8.4 S18 — a PLAYER's protection from everything, and a life total that
// can't change (The One Ring, Teferi's Protection).
//
// CR 702.16h/i: a player with protection from everything can't be targeted
// by anything, all damage that would be dealt to them is prevented, and they
// can't be enchanted (a Curse can't attach). It is NOT a shield against life
// LOSS: a drain, a life payment, an "each opponent loses 2 life" all land as
// printed. The three halves are enforced where each question is asked —
// targeting in resolution.js's player-choice builders and the compiler's
// "target opponent" atoms, damage as a synthetic CR 614.6 preventAll entry
// the replacement layer already applies to combat and CHANGE_LIFE alike,
// enchanting in attachAuraOnResolve.
//
// "Until your next turn" is the untap step of that player's next turn: the
// turn-advance in services/gameEngine.js clears the stamp for the player
// whose turn is beginning, which is also when their phased-out permanents
// return (engine/phasing.js). Stored as
//
//   state.playerProtection = { player?: { everything, lifeLocked, source }, ai?: …, ai2?: … }
//
// keyed by SEAT id, so the transposition swaps it like every other seat-keyed
// map. Four-seat series, wave 1: the side token is read through `asSeat` with
// the bias this module always had — the legacy 'AI' token is the ai seat and
// anything that is not a seat id is the player's — so a third seat's grant
// lands on ITS row and a read for a third seat reads ITS row, never the
// human's. (The applier feeds this module real seat ids from step 1A on.)

import { asSeat, seatsOf, labelFor, isEliminated } from './seats';

export const sideOf = (who) => asSeat(who, 'player');

export const playerProtectionFor = (state, side) => state?.playerProtection?.[sideOf(side)] || null;

export const isPlayerProtected = (state, side) => !!playerProtectionFor(state, side)?.everything;
export const legalPlayerTargets = state => seatsOf(state).filter(side => !isEliminated(state, side) && !isPlayerProtected(state, side));

export const isLifeLocked = (state, side) => !!playerProtectionFor(state, side)?.lifeLocked;

/**
 * Stamp the grant. `everything` and `lifeLock` accumulate: Teferi's
 * Protection grants both at once, The One Ring only the first, and a second
 * grant in the same window widens rather than replaces.
 */
export const stampPlayerProtection = (state, side, { everything = false, lifeLock = false, source = null } = {}) => {
  const key = sideOf(side);
  const prev = playerProtectionFor(state, key) || {};
  return {
    ...state,
    playerProtection: {
      ...(state?.playerProtection || {}),
      [key]: {
        everything: !!prev.everything || everything,
        lifeLocked: !!prev.lifeLocked || lifeLock,
        source: source || prev.source || null,
        until: 'nextTurn'
      }
    }
  };
};

/** The stamp lapses: the player's next turn has begun. Same object when there was nothing to clear. */
export const clearPlayerProtection = (state, side) => {
  const key = sideOf(side);
  if (!state?.playerProtection?.[key]) return state;
  const rest = { ...state.playerProtection };
  delete rest[key];
  return { ...state, playerProtection: rest };
};

export const protectionLogLine = (side, grant) => {
  const who = labelFor(sideOf(side));
  const parts = [];
  if (grant.lifeLocked) parts.push("life total can't change");
  if (grant.everything) parts.push('protection from everything');
  // The human is "they"; every AI seat is "it" — the same two strings as
  // always for the two seats.
  return `[Protection] ${who} has ${parts.join(' and ')} until ${who === 'PLAYER' ? 'their' : 'its'} next turn${grant.source ? ` (${grant.source})` : ''}.`;
};

/**
 * The damage half, phrased for the CR 614.6 replacement layer: one
 * preventAll entry scoped "to you" per protected seat. `collectReplacements`
 * appends these, so combat (Tabletop's damage step passes the collection) and
 * every CHANGE_LIFE tagged isDamage are prevented at the one site that
 * already prevents Losheel's and halves Gisela's, with the layer's own
 * "(all prevented)" note in the log. No `sourceInstanceId`: combat's
 * dead-source filter must never drop it.
 */
export const protectionReplacements = (state) =>
  seatsOf(state).filter(side => isPlayerProtected(state, side)).map(side => ({
    id: `protection:${side}`,
    source: 'Protection from everything',
    side,
    sourceInstanceId: null,
    event: 'damage',
    mode: 'preventAll',
    scope: 'playerOnly'
  }));
