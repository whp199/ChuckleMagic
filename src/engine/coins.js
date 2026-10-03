// EDHREC cluster 287 — coin flips (CR 705): the ONE place a flip is made.
//
// A flip is won or lost by the player who flips it (CR 705.2: that player
// calls it, and wins when the call matches — a 50/50 the engine does not ask
// for). Every flip site calls `performFlips`, which sits in front of the one
// source of randomness (services/gameEngine's flipCoin) the way engine/dice.js
// sits in front of rollDice:
//
//   * Krark's Thumb ("If you would flip a coin, instead flip two coins and
//     ignore one") is its replacement layer: each Thumb doubles the coins of
//     a flip, and the flipper keeps a won coin when there is one;
//   * the results are logged BEFORE anything resolves off them — a result the
//     player cannot check is indistinguishable from cheating when an AI
//     opponent benefits from it.
//
// The result is `lastCoinFlip` on the state, which "If you win the flip" /
// "If you lose the flip" read (abilities.js evaluateCondition) and "for each
// flip you won" counts (mutations.js), and every won flip is a `coinFlipWon`
// event ("Whenever you win a coin flip", "Whenever a player wins a coin
// flip"). A coin that only "comes up heads" (Ral Zarek) is counted the same
// way but is nobody's win, so it fires nothing. A leaf.

import { flipCoin } from '../services/gameEngine';
import { zoneKey, asSeat, labelFor } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';

const THUMB = /if you would flip a coin, instead flip two coins and ignore one/i;

/** Does this card carry Krark's Thumb's replacement? Asked by coverage-report too. */
export const ownsCoinModifier = card => THUMB.test(String(card?.rulesText || ''));

/** How many Thumbs the flipper's battlefield has. */
export const thumbsFor = (state, controller) => {
  const key = zoneKey(asSeat(controller, 'player'), 'Battlefield');
  const statics = computeStatics(state || {});
  return ((state || {})[key] || []).filter(card => !card.phasedOut && !hasLostAllAbilities(statics, card) && ownsCoinModifier(card)).length;
};

// "Flip a coin until you lose a flip" ends; a run this long is a bug, not luck.
const UNTIL_LOSE_CAP = 64;

/**
 * Flip `count` coins, or until one is lost, for `controller`, through every
 * Thumb (two Thumbs replace each of the two coins again: four). Returns
 * { flips: [{ coins, won }], wins, losses, won } — `coins` what was physically
 * flipped for each flip, `won` the result kept; `won` overall is true when
 * every flip was won (the one flip, for "flip a coin").
 */
export const performFlips = (state, controller, { count = 1, untilLose = false } = {}) => {
  const per = 2 ** Math.min(thumbsFor(state, controller), 4);
  const one = () => { const coins = Array.from({ length: per }, () => !!flipCoin()); return { coins, won: coins.some(Boolean) }; };
  const flips = [];
  if (untilLose) {
    for (let i = 0; i < UNTIL_LOSE_CAP; i += 1) { const f = one(); flips.push(f); if (!f.won) break; }
  } else {
    for (let i = 0; i < Math.max(0, parseInt(count, 10) || 0); i += 1) flips.push(one());
  }
  const wins = flips.filter(f => f.won).length;
  return { flips, wins, losses: flips.length - wins, won: flips.length > 0 && wins === flips.length };
};

/** The log line for one flip site, before whatever it decides. */
export const flipLogLine = (result, { controller, label, untilLose = false, heads = false }) => {
  const who = labelFor(controller || 'player');
  const word = won => heads ? (won ? 'heads' : 'tails') : (won ? 'won' : 'lost');
  const shown = result.flips.map(f => f.coins.length > 1
    ? `${word(f.won)} (Krark's Thumb: ${f.coins.map(word).join(', ')}, one kept)` : word(f.won));
  if (!result.flips.length) return `[Coin] ${who} flips no coins for "${label}".`;
  if (untilLose) return `[Coin] ${who} flips coins for "${label}" until losing one: ${shown.join(', ')} — ${result.wins} won.`;
  if (result.flips.length === 1) return `[Coin] ${who} flips a coin for "${label}": ${shown[0]}.`;
  return `[Coin] ${who} flips ${result.flips.length} coins for "${label}": ${shown.join(', ')} — ${result.wins} ${heads ? 'heads' : 'won'}.`;
};
