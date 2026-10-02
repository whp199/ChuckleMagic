// EDHREC cluster 257 — tribute: "Tribute 3 (As this creature enters, an
// opponent of your choice may put three +1/+1 counters on it.)" and its
// partner trigger, "When this creature enters, if tribute wasn't paid, …".
//
// One entry choice in two halves, answered through the riot request
// (mutations.js stampEntering, riot.js entryChoiceOf):
//   * the creature's controller chooses the opponent. A human picks from the
//     live opponents; an engine seat names the next live opponent in turn
//     order, so the pick says nothing about anyone's hand;
//   * that opponent pays the tribute or declines. A human is asked; an
//     engine seat pays when the unpaid trigger would cost the table something
//     (damage, a lost permanent, a stolen creature, a free spell, tokens) and
//     the tribute is at most four counters, and declines otherwise.
// The permanent is stamped `tributePaid`, which the trigger's intervening
// "if" reads (abilityTriggers.js). A leaf.

import { opponentsOf, seatIsHuman } from './seats';

const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const TRIBUTE_LINE = /^tribute (\d+)\.?$/i;
const UNPAID_RE = /if tribute wasn['’]t paid,\s*(.+)$/i;
// What an unpaid trigger does that an opponent would rather pay to stop.
const COSTLY_RE = /\b(?:damage|gain control|sacrifices?|destroy|exile|fights?|without paying|create|discards?|loses? \d+ life)\b/i;

/** The printed tribute count, or 0. */
export const printedTribute = card => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = TRIBUTE_LINE.exec(stripReminder(line));
    if (m) return Number(m[1]);
  }
  return 0;
};

/** Is this printed line the tribute keyword (the compiler, the coverage report)? */
export const isTributeLine = line => TRIBUTE_LINE.test(stripReminder(line));

/** The opponent an engine seat names for its tribute: the next live one in turn order. */
export const tributeOpponentOf = (state, controller) => opponentsOf(state || {}, controller)[0] || null;

/** The two answers the paying opponent chooses between. */
export const tributeChoices = count => [`Pay tribute: put ${count} +1/+1 counter${count === 1 ? '' : 's'} on it`, 'Don\'t pay tribute'];

/**
 * Who answers a tribute's entry choice, and from what: a human controller
 * picks the opponent (seat ids); else the opponent its engine seat names, who
 * pays or declines.
 */
export const tributeChoiceOf = (state, card, controller) => {
  const count = printedTribute(card);
  if (!count) return null;
  if (seatIsHuman(state, controller)) {
    const opponents = opponentsOf(state || {}, controller);
    return opponents.length ? { seat: controller, kind: 'opponent', options: opponents, count } : null;
  }
  const opponent = tributeOpponentOf(state, controller);
  return opponent ? { seat: opponent, kind: 'pay', options: tributeChoices(count), count, opponent } : null;
};

/** An engine seat's answer: pay when the unpaid trigger is costly and the tribute small. */
export const tributePays = (card, count = printedTribute(card)) => {
  const unpaid = String(card?.rulesText || '').split('\n').map(line => UNPAID_RE.exec(stripReminder(line))?.[1]).filter(Boolean);
  return count <= 4 && unpaid.some(text => COSTLY_RE.test(text));
};
