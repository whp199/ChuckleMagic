// EDHREC cluster 250 — bloodthirst: "Bloodthirst 3 (If an opponent was dealt
// damage this turn, this creature enters with three +1/+1 counters on it.)"
// and "Bloodthirst X (This creature enters with X +1/+1 counters on it, where
// X is the damage dealt to your opponents this turn.)".
//
// An entry replacement, so it applies however the creature enters. The
// turn's damage ledger (`damageToPlayersThisTurn`, combat and noncombat,
// mutations.js CHANGE_LIFE and combatResolve.js) answers both forms, read for
// the entering creature's controller (mutations.js stampEntering). Each
// instance applies separately: Bloodlord of Vaasgoth's "Whenever you cast a
// Vampire creature spell, it gains bloodthirst 3" stamps `grantedBloodthirst`
// on the spell, which its cast entry reads beside a printed one. A leaf.

import { opponentsOf } from './seats';

const LINE = /^bloodthirst (\d+|x)\b/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line "Bloodthirst N" or "Bloodthirst X" (the compiler, the coverage report)? */
export const isBloodthirstLine = line => /^bloodthirst (?:\d+|x)\.?$/i.test(stripReminder(line));

/** Every bloodthirst the card has: its printed lines (N or 'X') and a granted one. */
export const bloodthirstOf = card => [
  ...String(card?.rulesText || '').split('\n').map(line => LINE.exec(stripReminder(line))).filter(Boolean)
    .map(m => /^x$/i.test(m[1]) ? 'X' : Number(m[1])),
  ...(Number(card?.grantedBloodthirst) > 0 ? [Number(card.grantedBloodthirst)] : [])
];

/** The damage dealt to `side`'s opponents this turn. */
export const damageToOpponentsThisTurn = (state, side) => opponentsOf(state || {}, side)
  .reduce((n, seat) => n + Math.max(0, Number(state?.damageToPlayersThisTurn?.[seat]) || 0), 0);

/** The +1/+1 counters bloodthirst gives `card` entering under `side` now. */
export const bloodthirstCounters = (card, state, side) => {
  const all = bloodthirstOf(card);
  if (!all.length || !/\bcreature\b/i.test(String(card?.typeLine || ''))) return 0;
  const dealt = damageToOpponentsThisTurn(state, side);
  return all.reduce((n, size) => n + (size === 'X' ? dealt : dealt > 0 ? size : 0), 0);
};
