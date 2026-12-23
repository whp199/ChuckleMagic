// What a set of blocks is worth to the seat that declares it.
//
// Every number the built-in block choice weighs is in this file, so it can be
// read and argued with in one place. blockPlanner.js turns each fight into a
// row of sums (the layout is `SUM` below), blockSearch.js adds the rows up,
// and `planScore` says how good the total is.
//
// Two rules shape it:
//   - staying alive comes before everything. A plan that loses the game scores
//     below every plan that does not, by how far it falls short, whatever it
//     kills or saves on the way;
//   - only public facts go in: the board, life, poison and commander damage.
//     Nothing here may read a hand or a library, because a block that depends
//     on a hidden card tells the table about that card.
import { getStats, hasKeywordWithStatics } from '../services/rules';

/**
 * One fight as a row of numbers. Lower is better in every column, so a gain
 * is written as a negative number: that is what lets the search take the
 * smallest entry of each column as the best a fight could possibly do.
 * After FIXED come one column per attacking commander (its damage) and then
 * one per attacked planeswalker or battle.
 */
export const SUM = Object.freeze({
  FIRST: 0,          // life lost in the first-strike step
  REGULAR: 1,        // life lost in the regular step
  FIRST_GAIN: 2,     // minus the life our lifelinkers gain in each step
  REGULAR_GAIN: 3,
  POISON: 4,
  LOST: 5,           // worth of our creatures that die
  KILLED: 6,         // minus the worth of theirs that die
  HOSTILE_POWER: 7,  // what is left of the attack to come again next turn
  HOSTILE_COUNT: 8,
  BODIES_LOST: 9,
  RISK: 10,          // what committing several creatures to one fight risks
  FIXED: 11
});

const KEYWORD_WORTH = Object.freeze({
  flying: 0.5, deathtouch: 0.7, 'double strike': 0.8, 'first strike': 0.3, lifelink: 0.5,
  trample: 0.3, menace: 0.3, vigilance: 0.2, hexproof: 0.3, indestructible: 1, infect: 0.7
});

// A line that does something, as opposed to a list of keywords.
const hasOwnAbility = (card) => String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n')
  .some(line => /[:.]/.test(line));

/**
 * What a creature is worth keeping: its body, its cost, and what it can do. A
 * token has no cost to count, so of two equal bodies the token is given up
 * first. Never below 1: even a 0/1 can block again next turn.
 */
export const creatureWorth = (card, staticsMap = null) => {
  const { power, toughness } = getStats(card, staticsMap?.get?.(card.instanceId));
  const p = Math.max(0, power), t = Math.max(0, toughness);
  let worth = 0.5 * p + 0.3 * t + 0.02 * p * t;
  if (!card.isToken) worth += 0.35 * Math.max(0, Number(card.cmc) || 0);
  for (const [keyword, extra] of Object.entries(KEYWORD_WORTH))
    if (hasKeywordWithStatics(card, keyword, staticsMap)) worth += extra;
  if (hasOwnAbility(card)) worth += 0.75;
  if (card.isCommander) worth += 2.5;
  return Math.max(1, worth);
};

// What one life point is worth at each height: next to nothing while the seat
// is healthy, so it takes nine damage at 25 life sooner than throw away a
// token, and more than a small creature on the last few.
const pointWorth = (life) => life <= 5 ? 1.6 : life <= 10 ? 0.6 : life <= 15 ? 0.3 : life <= 20 ? 0.1 : 0.04;
const LIFE_TABLE = (() => {
  const out = [0];
  for (let life = 1; life <= 100; life++) out.push(out[life - 1] + pointWorth(life));
  return out;
})();
/** The worth of a life total. Below zero it keeps falling, for a seat that cannot lose. */
export const lifeWorth = (life) => life <= 0 ? 3 * life
  : life <= 100 ? LIFE_TABLE[Math.floor(life)] : LIFE_TABLE[100] + (life - 100) * 0.04;

const poisonCost = (poison) => 0.4 * poison + 0.8 * Math.max(0, poison - 5);
const commanderCost = (damage) => 0.04 * damage + 0.25 * Math.max(0, damage - 12);

// A gang block costs a little for each creature it ties up, and a kill that
// only just adds up is counted short: one pump spell undoes it.
export const GANG_RISK = 0.15;
export const TIGHT_KILL = 0.85;
// The next attack: what it costs to be left where the same attackers would
// finish the job. One fixed step, so it can tip a close choice and no more.
const NEXT_ATTACK_LETHAL = 2;

/** Any plan scoring below this loses the game. */
export const LOSING = -50000;
const SHORT = 100000;

/**
 * The score of a whole set of blocks, from its summed row.
 *
 * stakes: {
 *   life, poison, commanders: [damage already taken from each], cannotLose,
 *   settle(life, damage, gain) -> the life total after one damage step,
 *   attacked: [{ left, worth, perPoint }]   // planeswalkers and battles
 *   bodies                                  // our creatures able to block
 * }
 */
export const planScore = (row, stakes) => {
  const afterFirst = stakes.settle(stakes.life, row[SUM.FIRST], -row[SUM.FIRST_GAIN]);
  const after = stakes.settle(afterFirst, row[SUM.REGULAR], -row[SUM.REGULAR_GAIN]);
  const poison = stakes.poison + row[SUM.POISON];
  let short = 0, value = lifeWorth(after) - poisonCost(poison);
  // State-based actions run after each damage step (CR 510.4), so life gained
  // in the regular step is too late for a seat the first one killed.
  if (!stakes.cannotLose) short += Math.max(0, 1 - Math.min(afterFirst, after)) + 2 * Math.max(0, poison - 9);
  let column = SUM.FIXED;
  for (const taken of stakes.commanders) {
    const damage = taken + row[column++];
    if (!stakes.cannotLose) short += Math.max(0, damage - 20);
    value -= commanderCost(damage);
  }
  for (const target of stakes.attacked) {
    const damage = row[column++];
    value -= target.left > 0 && damage >= target.left ? target.worth : Math.min(target.worth, damage * target.perPoint);
  }
  // Of two equal exchanges the one that gives up less is better.
  value -= row[SUM.LOST] * 1.01 + row[SUM.KILLED] + row[SUM.RISK];
  const hostile = row[SUM.HOSTILE_COUNT], bodies = stakes.bodies - row[SUM.BODIES_LOST];
  if (hostile > bodies && row[SUM.HOSTILE_POWER] * (1 - bodies / hostile) >= after) value -= NEXT_ATTACK_LETHAL;
  return value - SHORT * short;
};
