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
//   state.playerProtection = { player?: { everything, lifeLocked, source }, ai?: … }
//
// keyed by side, so the seat mirror swaps it like every other side-keyed map.

const SIDES = ['player', 'ai'];

export const sideOf = (who) => (String(who || '').toLowerCase() === 'ai' ? 'ai' : 'player');

export const playerProtectionFor = (state, side) => state?.playerProtection?.[sideOf(side)] || null;

export const isPlayerProtected = (state, side) => !!playerProtectionFor(state, side)?.everything;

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
  const who = sideOf(side) === 'ai' ? 'AI' : 'PLAYER';
  const parts = [];
  if (grant.lifeLocked) parts.push("life total can't change");
  if (grant.everything) parts.push('protection from everything');
  return `[Protection] ${who} has ${parts.join(' and ')} until ${who === 'AI' ? 'its' : 'their'} next turn${grant.source ? ` (${grant.source})` : ''}.`;
};

/**
 * The damage half, phrased for the CR 614.6 replacement layer: one
 * preventAll entry scoped "to you" per protected side. `collectReplacements`
 * appends these, so combat (Tabletop's damage step passes the collection) and
 * every CHANGE_LIFE tagged isDamage are prevented at the one site that
 * already prevents Losheel's and halves Gisela's, with the layer's own
 * "(all prevented)" note in the log. No `sourceInstanceId`: combat's
 * dead-source filter must never drop it.
 */
export const protectionReplacements = (state) =>
  SIDES.filter(side => isPlayerProtected(state, side)).map(side => ({
    id: `protection:${side}`,
    source: 'Protection from everything',
    side,
    sourceInstanceId: null,
    event: 'damage',
    mode: 'preventAll',
    scope: 'toYou'
  }));
