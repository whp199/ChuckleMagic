import { colorHexproofBlocks } from './colorHexproof';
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

import { asSeat, seatsOf, labelFor, isEliminated, zoneKey } from './seats';
import { rememberText } from './rememberedReads';
import { saying } from './fieldTexts';
import { computeStatics } from './statics';
import { protectionBlocksSource } from './targeting';
import { YOU_AND_CREATURES_PROTECTION, chosenCardTypeQuality } from './protectionTypes';

export const sideOf = (who) => asSeat(who, 'player');

export const playerProtectionFor = (state, side) => state?.playerProtection?.[sideOf(side)] || null;

export const isPlayerProtected = (state, side) => !!playerProtectionFor(state, side)?.everything;
// EDHREC cluster 57 — a player's HEXPROOF until end of turn (Dawn's Truce's
// "You and permanents you control gain hexproof"): CR 702.11b, the player
// can't be the target of spells or abilities their OPPONENTS control. Their
// own may still aim at them, and nothing about damage changes. Stored on the
// same seat row as `hexproof: true`; the end-of-turn teardown clears it.
// EDHREC cluster 169 — and the static "You have hexproof." (Crystal
// Barricade, Leyline of Sanctity) or Shalai's "You, planeswalkers you
// control, and other creatures you control have hexproof." on a permanent
// the player controls.
export const PLAYER_HEXPROOF_STATIC_RE = /^(?:you have hexproof|you, planeswalkers you control, and other creatures you control have hexproof)\.?$/i;
const staticPlayerHexproof = (state, side) => (state?.[zoneKey(sideOf(side), 'Battlefield')] || []).some(c => !c.phasedOut &&
  String(c.rulesText || '').split('\n').some(line => PLAYER_HEXPROOF_STATIC_RE.test(line.replace(/\([^)]*\)/g, '').trim())));
export const isPlayerHexproof = (state, side, source = null) => !!playerProtectionFor(state, side)?.hexproof || staticPlayerHexproof(state, side) || !!playerProtectionFor(state, side)?.hexproofColors?.length && colorHexproofBlocks(playerProtectionFor(state, side).hexproofColors, source, computeStatics(state));
/**
 * EDHREC cluster 271 — Serra's Emissary's player half: "You and creatures you
 * control have protection from the chosen card type." While it is on the
 * battlefield with its answer, its controller can't be the target of spells
 * or abilities from sources of that type, can't be enchanted by one, and
 * damage such a source would deal them is prevented (CR 702.16b–e). The
 * creatures' half is statics.js's grant.
 */
const saysProtected = rememberText(text => text.split('\n').some(line => YOU_AND_CREATURES_PROTECTION.test(line.replace(/\([^)]*\)/g, '').trim())));
export const playerProtectionQualities = (state, side) => {
  const holders = saying(state?.[zoneKey(sideOf(side), 'Battlefield')], saysProtected).filter(c => !c.phasedOut);
  if (!holders.length) return [];
  const statics = computeStatics(state);
  return [...new Set(holders.filter(c => !statics.get(c.instanceId)?.losesAbilities).map(chosenCardTypeQuality).filter(Boolean))];
};
// EDHREC cluster 398 — Absolute Virtue: "You have protection from each of
// your opponents." Their spells and abilities can't target the player, their
// Auras can't enchant them, and damage their sources would deal the player
// is prevented (CR 702.16); the player's own may still do all three.
export const OPPONENTS_PROTECTION_STATIC_RE = /^you have protection from each of your opponents\.?$/i;
export const protectedFromOpponents = (state, side) => staticPlayerLine(state, side, OPPONENTS_PROTECTION_STATIC_RE);
// The seat that controls `source`: the stack item or permanent holding it, else its owner.
const controllerOfSource = (state, source) => {
  if (!source) return null;
  const item = (state?.stack || []).find(i => i.card?.instanceId === source.instanceId || i.instanceId === source.instanceId);
  if (item?.controller) return sideOf(item.controller);
  const seat = seatsOf(state || {}).find(s => (state?.[zoneKey(s, 'Battlefield')] || []).some(c => c.instanceId === source.instanceId));
  return seat || (source.controller ? sideOf(source.controller) : source.owner ? sideOf(source.owner) : null);
};
export const isPlayerProtectedFrom = (state, side, source) => {
  if (!source) return false;
  if (protectedFromOpponents(state, side)) {
    const by = controllerOfSource(state, source);
    if (by && by !== sideOf(side)) return true;
  }
  const qualities = playerProtectionQualities(state, side);
  return qualities.length > 0 && protectionBlocksSource(qualities, source, { staticsMap: computeStatics(state) });
};

/**
 * The seats a player-target may name. With `controller`, a hexproof seat is
 * left out for everyone but itself; without one (a caller that does not know
 * who is asking) hexproof does not narrow the list — protection from
 * everything always does.
 */
export const legalPlayerTargets = (state, controller = null, source = null) => seatsOf(state).filter(side => !isEliminated(state, side) && !isPlayerProtected(state, side) && !isPlayerShrouded(state, side) &&
  !isPlayerProtectedFrom(state, side, source) &&
  !(controller && controller !== sideOf(side) && sideOf(controller) !== sideOf(side) && isPlayerHexproof(state, side, source)) &&
  // EDHREC cluster 398 — protection from each of the player's opponents.
  !(controller && sideOf(controller) !== sideOf(side) && protectedFromOpponents(state, side)));

// EDHREC cluster 389 — the statics on a permanent the player controls: "You
// have shroud." (Solitary Confinement) — no spell or ability targets them,
// their own included (CR 702.18a) — and "Your life total can't change."
// (Platinum Emperion). A permanent that has lost its abilities enforces
// neither.
export const PLAYER_SHROUD_STATIC_RE = /^you have shroud\.?$/i;
export const LIFE_LOCK_STATIC_RE = /^your life total can'?t change\.?$/i;
const saysLine = re => rememberText(text => text.split('\n').some(line => re.test(line.replace(/\([^)]*\)/g, '').trim())));
const lineReaders = new Map();
const staticPlayerLine = (state, side, re) => {
  if (!lineReaders.has(re)) lineReaders.set(re, saysLine(re));
  const holders = saying(state?.[zoneKey(sideOf(side), 'Battlefield')], lineReaders.get(re)).filter(c => !c.phasedOut);
  if (!holders.length) return false;
  const statics = computeStatics(state);
  return holders.some(c => !statics.get(c.instanceId)?.losesAbilities);
};
export const isPlayerShrouded = (state, side) => staticPlayerLine(state, side, PLAYER_SHROUD_STATIC_RE);

export const isLifeLocked = (state, side) => !!playerProtectionFor(state, side)?.lifeLocked || staticPlayerLine(state, side, LIFE_LOCK_STATIC_RE);

/**
 * Stamp the grant. `everything` and `lifeLock` accumulate: Teferi's
 * Protection grants both at once, The One Ring only the first, and a second
 * grant in the same window widens rather than replaces.
 */
export const stampPlayerProtection = (state, side, { everything = false, lifeLock = false, hexproof = false, hexproofColors = [], until = null, source = null } = {}) => {
  const key = sideOf(side);
  const prev = playerProtectionFor(state, key) || {};
  // EDHREC cluster 65 — a life lock for the TURN (Flare of Fortitude) lapses
  // at the cleanup step; a next-turn grant already on the row keeps its clock.
  const wanted = until || (everything || lifeLock ? 'nextTurn' : 'endOfTurn');
  return {
    ...state,
    playerProtection: {
      ...(state?.playerProtection || {}),
      [key]: {
        everything: !!prev.everything || everything,
        lifeLocked: !!prev.lifeLocked || lifeLock,
        ...(prev.hexproof || hexproof ? { hexproof: true } : {}),
        ...(prev.hexproofColors?.length || hexproofColors.length ? { hexproofColors: [...new Set([...(prev.hexproofColors || []), ...hexproofColors])] } : {}),
        source: source || prev.source || null,
        // `until` is the next-turn halves' clock; hexproof alone has no
        // next-turn half to wait for and lapses at the cleanup step.
        until: prev.until === 'nextTurn' || wanted === 'nextTurn' ? 'nextTurn' : 'endOfTurn'
      }
    }
  };
};

/** The end-of-turn teardown: every seat's hexproof lapses, and a row whose whole clock was the turn (Flare of Fortitude's life lock) goes with it; a next-turn row keeps its other halves. */
export const clearPlayerHexproof = (state) => {
  const rows = state?.playerProtection;
  if (!rows || !Object.values(rows).some(row => row?.hexproof || row?.hexproofColors?.length || row?.until === 'endOfTurn')) return state;
  const next = {};
  for (const [key, row] of Object.entries(rows)) {
    if (row?.until === 'endOfTurn') continue;
    if (!row?.hexproof && !row?.hexproofColors?.length) { next[key] = row; continue; }
    if (row.everything || row.lifeLocked) { const rest = { ...row }; delete rest.hexproof; delete rest.hexproofColors; next[key] = rest; }
  }
  return { ...state, playerProtection: next };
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
  if (grant.hexproofColors?.length) parts.push(`hexproof from ${grant.hexproofColors.join(' and ')}`);
  if (grant.lifeLocked) parts.push("life total can't change");
  if (grant.everything) parts.push('protection from everything');
  if (grant.hexproof && !grant.everything && !grant.lifeLocked) return `[Protection] ${who} has hexproof until end of turn${grant.source ? ` (${grant.source})` : ''}.`;
  if (grant.hexproof) parts.push('hexproof');
  // EDHREC cluster 65 — the turn-long life lock says so.
  if (grant.until === 'endOfTurn') return `[Protection] ${who}'s ${parts.join(' and ')} until end of turn${grant.source ? ` (${grant.source})` : ''}.`;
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
export const protectionReplacements = (state) => [
  ...seatsOf(state).filter(side => isPlayerProtected(state, side)).map(side => ({
    id: `protection:${side}`,
    source: 'Protection from everything',
    side,
    sourceInstanceId: null,
    event: 'damage',
    mode: 'preventAll',
    scope: 'playerOnly'
  })),
  // EDHREC cluster 398 — protection from each of the player's opponents:
  // damage from a source an opponent controls (replacements.js's `fromOpponents` scope).
  ...seatsOf(state).filter(side => protectedFromOpponents(state, side)).map(side => ({
    id: `protectionOpponents:${side}`, source: 'Protection from each opponent', side, sourceInstanceId: null,
    event: 'damage', mode: 'preventAll', scope: 'fromOpponents' })),
  // EDHREC cluster 271 — protection from a card type: damage from a source
  // of that type only (replacements.js's `protectedPlayer` scope).
  ...seatsOf(state).flatMap(side => {
    const protection = playerProtectionQualities(state, side);
    return protection.length ? [{ id: `protectionTypes:${side}`, source: 'Protection', side, sourceInstanceId: null,
      event: 'damage', mode: 'preventAll', scope: 'protectedPlayer', protection }] : [];
  })];
