import {activeBorrowedAbilities} from './borrowedAbilities';
import {deathDestination,deathExileCard} from './deathDestination';
// Planeswalkers (0.3.0 R5).
//
// Cheap by design, because the pieces already existed:
//   - loyalty is just another typed counter (0.2.2 Q1's counters map),
//   - loyalty abilities already compile to the R1 IR with a `loyalty:±n` cost,
//     which validateCosts and payNonManaCosts already understand,
//   - death at 0 loyalty is one more state-based action.
//
// This module owns only what is genuinely new: starting loyalty on entry, the
// once-per-turn activation limit, and combat damage redirected to a walker
// instead of its controller.
//
// The sweep reports its departures to the SBA runner. That runner announces
// them through the shared event funnel; creature-only observers apply their
// type restrictions, while permanent departure observers still see walkers.

import { normalizeCounters } from '../services/rules';
import { ownerOf } from './ownership';
import { seatsOf, zoneKey } from './seats';

const typeOf = (card) => String(card?.typeLine || '').toLowerCase();

export const isPlaneswalker = (card) => typeOf(card).includes('planeswalker');

/**
 * Printed starting loyalty. Scryfall supplies `loyalty` as a string; some
 * cards print a variable ("X"), which we treat as 0 and let the effect set.
 */
export const startingLoyalty = (card) => {
  const raw = card?.loyalty;
  if (raw === undefined || raw === null || raw === '') return 0;
  const n = parseInt(String(raw), 10);
  return Number.isNaN(n) ? 0 : n;
};

export const loyaltyOf = (card) => normalizeCounters(card).loyalty || 0;

/**
 * Has this walker's loyalty actually been established? A card whose printed
 * loyalty we never learned (missing Scryfall data, a bare local entry) has no
 * loyalty key at all — and must NOT be swept as though it were at 0. Same
 * principle as the compiler: when we don't know, do nothing.
 *
 * Reads the RAW counters object on purpose: normalizeCounters drops any entry
 * at or below zero, which is exactly the case that has to stay distinguishable
 * from "never had loyalty". Reading through it would make walkers immortal.
 */
export const hasKnownLoyalty = (card) => {
  const raw = card?.counters;
  return !!raw && typeof raw === 'object' && !Array.isArray(raw) && raw.loyalty !== undefined;
};

/**
 * Stamp printed loyalty onto a planeswalker entering the battlefield.
 * Idempotent: a walker that already carries loyalty counters (returning from
 * exile mid-effect, a test fixture) keeps them.
 */
export const withStartingLoyalty = (card) => {
  if (!isPlaneswalker(card)) return card;
  // 0.6.6 L1b — hasKnownLoyalty, not a truthiness check on the counter.
  //
  // `counters.loyalty` of ZERO is falsy, so the old guard re-stamped a walker
  // that is legitimately at zero back to its printed loyalty — making it
  // immortal, which is the exact failure this file's header warns about one
  // function over. Latent until 0.6.4 J2b called this from the scenario loader:
  // a scenario stating `{ "name": "Daretti, Scrap Savant", "counters": { "loyalty": 0 } }`
  // loaded him at 3, so a board written to reproduce a walker dying could not
  // express one. Found by driving 0.6.6 L1, where he sat through the SBA sweep
  // that was supposed to collect him.
  //
  // `hasKnownLoyalty` reads the RAW counters on purpose — normalizeCounters
  // drops entries at or below zero, which is the case that has to stay
  // distinguishable from "never had loyalty".
  if (hasKnownLoyalty(card)) return card;
  const counters = { ...normalizeCounters(card) };
  const start = startingLoyalty(card);
  if (!start) return card;
  // EDHREC cluster 473 — compleated (CR 702.150): two fewer for each
  // Phyrexian symbol its cast paid with life (Vraska, Betrayal's Sting;
  // Nissa, Ascended Animist). The record is the cast's, used up as it enters.
  const paidWithLife = /(?:^|\n)compleated\b/i.test(String(card.rulesText || '')) ? Math.max(0, Number(card.phyrexianLifePaid) || 0) : 0;
  counters.loyalty = Math.max(0, start - 2 * paidWithLife);
  const entered = { ...card, counters };
  delete entered.phyrexianLifePaid;
  return entered;
};

/**
 * A loyalty ability may be activated once per turn, at sorcery speed, and only
 * by the walker's controller. The compiler already marks these
 * `kind: 'loyalty'` with `timing: 'sorcery'`; this adds the per-turn limit.
 */
export const canActivateLoyalty = (card) => {
  if (!isPlaneswalker(card) && !activeBorrowedAbilities(card).some(a => a.kind === 'loyalty')) {
    return { ok: false, reason: `"${card?.name}" is not a planeswalker.` };
  }
  if (card.loyaltyActivatedThisTurn) {
    return { ok: false, reason: `"${card.name}" has already used a loyalty ability this turn.` };
  }
  return { ok: true, reason: null };
};

/** Mark a walker as having used its ability; cleared at untap. */
export const markLoyaltyActivated = (card) => ({ ...card, loyaltyActivatedThisTurn: true });

/** EDHREC cluster 284 — the seat's loyalty activations this turn (The Chain Veil), cleared as a turn begins. */
export const recordLoyaltyActivation = (state, seat) =>
  ({ ...state, loyaltyActivationsThisTurn: { ...(state.loyaltyActivationsThisTurn || {}), [seat]: (Number(state.loyaltyActivationsThisTurn?.[seat]) || 0) + 1 } });

/** Untap-step reset for every walker on a side's battlefield. */
export const clearLoyaltyActivations = (battlefield) =>
  (battlefield || []).map(c => c.loyaltyActivatedThisTurn ? { ...c, loyaltyActivatedThisTurn: false } : c);

/**
 * Planeswalkers a seat controls — the legal attack targets for every OTHER
 * seat's attackers. A caller with several opponents asks once per opponent's
 * battlefield (the attack modal's rows, `chooseOpponent`'s walker budget);
 * the walker's controller is the seat the attack is aimed at (wave-3 3E).
 */
export const planeswalkersOn = (battlefield) => (battlefield || []).filter(isPlaneswalker);

/**
 * Apply combat (or any) damage to a planeswalker as loyalty removal.
 * Returns the updated card; loyalty floors at 0 and the SBA sweeps it.
 */
export const damagePlaneswalker = (card, amount) => {
  if (!isPlaneswalker(card) || amount <= 0) return card;
  // 0.6.4 J2b — ESTABLISH loyalty before subtracting from it.
  //
  // `normalizeCounters(card).loyalty || 0` reads a walker whose loyalty was
  // never established as being AT ZERO, so one damage took it to 0 and the SBA
  // swept it. Measured on the natural path: Shivan Hellkite's {1}{R} killed a
  // 3-loyalty Daretti outright, logging «loses 1 loyalty (0 remaining)».
  //
  // That is the same shape 0.6.3 H7 shipped and H7a fixed — one damage
  // annihilating a planeswalker — arriving through a different door, and it is
  // exactly the distinction `hasKnownLoyalty` exists to make. This file's
  // own header warns that reading THROUGH that distinction makes walkers
  // immortal; read it the other way and they are mortal to a single point.
  //
  // The fix belongs here rather than at the call site because the combat path
  // (`applyWalkerDamage` in Tabletop) calls straight into this function too and
  // had the identical hole.
  // hasKnownLoyalty, not a truthiness check on the counter: a walker
  // legitimately AT zero must not be re-stamped back to its printed value.
  const established = hasKnownLoyalty(card) ? card : withStartingLoyalty(card);
  const counters = { ...normalizeCounters(established) };
  counters.loyalty = Math.max(0, (counters.loyalty || 0) - amount);
  return { ...established, counters };
};

/**
 * State-based action: a planeswalker at 0 loyalty is put into its owner's
 * graveyard. Returns { state, changed }; the caller loops to a fixed point.
 * Every seat's battlefield is swept (four-seat series, step 1D).
 */
export const sweepDeadPlaneswalkers = (state) => {
  let updated = state;
  let changed = false;
  const departures=[];

  seatsOf(state).forEach(side => {
    const fieldKey = zoneKey(side, 'Battlefield');
    const field = updated[fieldKey] || [];
    const dead = field.filter(c =>
      !c.phasedOut && isPlaneswalker(c) && hasKnownLoyalty(c) && loyaltyOf(c) <= 0);
    if (dead.length === 0) return;

    changed = true;
    const deadIds = new Set(dead.map(c => c.instanceId));
    updated = {
      ...updated,
      [fieldKey]: field.filter(c => !deadIds.has(c.instanceId)),
      logHistory: [
        ...updated.logHistory,
        ...dead.map(c => `[SBA] "${c.name}" has no loyalty counters and is put into the graveyard.`)
      ]
    };
    // 0.3.2 T2 / CR 400.3: each walker goes to ITS OWNER's graveyard, so a
    // stolen walker burned to 0 returns to the deck it came from.
    dead.filter(c => !c.isToken).forEach(c => {
      const graveKey = zoneKey(ownerOf(c, side), deathDestination(state,c,side));
      updated = { ...updated, [graveKey]: [...(updated[graveKey] || []), deathDestination(state,c,side)==='Exile'?deathExileCard(state,c,side):c] };
    });
    departures.push(...dead.map(card=>({card,side,destination:deathDestination(state,card,side)})));
  });

  return { state: updated, changed, departures };
};
