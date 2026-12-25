// A trigger whose words the engine cannot read (`unreadTrigger`, set by
// abilityTriggers.js `settleTrigger`), in Practice Mode.
//
// The bus can only guess when such an ability triggers, and with no AI to ask
// nobody can say. Each player is told once for each of their cards
// (unreadNotices.js); after that the guess is not put on the stack again, or
// every attack and every spell would stop the table for an item that does
// nothing. The player's own can still be done by hand, from the card's menu.
// `state.quietTriggers` holds which ones have been said, as `{ seat, card, text }`,
// so Undo and a saved game keep it with the notice. The seat is a field of its
// own, here and in a notice: a seat written into a longer text stays behind
// when AI2 or AI3 acts on its view of the table (mirror.js).
//
// Pure, and a leaf: the bus and the notices both read it.
import { readTriggerPhrase } from './triggerReading';

/** One ability of one card under one seat's control: another seat's copy is told on its own. */
const entryOf = (seat, card, ability) => ({ seat, card: String(card?.name || '').split(' // ')[0], text: ability?.raw || ability?.trigger || '' });

export const isQuietTrigger = (state, seat, card, ability) => {
  if (!ability?.unreadTrigger || !state?.quietTriggers?.length) return false;
  const asked = entryOf(seat, card, ability);
  return state.quietTriggers.some(told => told.seat === seat && told.card === asked.card && told.text === asked.text);
};

/**
 * "When this creature dies", "When you cast this spell": what it waits for is
 * the end or the start of the card itself, so the next time is another card's
 * loss and is told again.
 */
export const happensOnce = (card, ability) => /^when (?:you \w+ )?this \w+\b/i.test(readTriggerPhrase(ability?.trigger, card).text) &&
  /\b(?:dies|leaves the battlefield|is put into|is exiled|is discarded|you (?:cast|cycle|discard|sacrifice|exile))\b/i.test(ability.trigger);

export const quietTrigger = (state, seat, card, ability) => (!ability?.unreadTrigger || happensOnce(card, ability) || isQuietTrigger(state, seat, card, ability) ? state
  : { ...state, quietTriggers: [...(state.quietTriggers || []), entryOf(seat, card, ability)] });

/** Once an AI answers at the table every possible trigger is its to judge. */
export const wakeTriggers = state => {
  if (!state?.quietTriggers?.length) return state;
  const awake = { ...state };
  delete awake.quietTriggers;
  return awake;
};

// ---- What is said of them ----
/**
 * What is said of an ability nobody can tell the moment of. `mine`: the
 * player's own, with the way to do it by hand from where the card is now.
 */
export const untoldTriggerText = (name, mine, zone = 'battlefield') => {
  const about = `The game can't tell when an ability of ${name ? `"${name}"` : 'a face-down card'} triggers`;
  if (!name || !mine) return `${about}, so it does nothing.`;
  if (zone === 'battlefield') return `${about}, so it won't happen by itself. When it should, choose "Do its trigger by hand" in the card's menu.`;
  return `${about}, so it didn't happen by itself. If it should have, choose ${zone ? `"Do its trigger by hand" under the card in your ${zone}` : '"Do it by hand" here'}.`;
};

/** A notice for the toast about `seat`'s card; `byHand` is the effect its button opens for the player to do. */
export const addNotice = (state, seat, key, text, byHand = null) => {
  const said = state.unreadNotices || [];
  return { ...state, unreadNotices: [...said, { id: (said.at(-1)?.id || 0) + 1, seat, key, text, turn: state.turnNumber ?? null, ...(byHand ? { byHand } : {}) }] };
};
export const noticeKey = (name, text, reason = 'noAi') => `${reason}|${name}|${text}`;
/** Has `seat` been told this already? A notice of 0.101.0 names no seat and counts for nobody. */
export const isTold = (state, seat, key) => (state.unreadNotices || []).some(notice => notice.seat === seat && notice.key === key);
