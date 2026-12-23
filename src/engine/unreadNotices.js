// What the table says when a card's effect did not happen (0.101).
//
// The default resolution (resolution.js `resolveWithFallback`) pops an item
// nobody could work out and puts the card where it goes. That is right, but
// the only sign of it was a log line that read like success, or one starting
// "[Enactor]". This module adds the plain sentence: to the log every time, and
// to `state.unreadNotices` for the toast.
//
// `ctx.reason` says why the default resolution ran:
//   'noAi'    Practice Mode, where there is no AI to ask;
//   'byHand'  the player chose to work the effect out: no notice, and
//             `state.byHand` opens the by-hand panel instead;
//   nothing   an AI was asked and gave no answer that could be used.
//
// The notices ride the game state so that Undo takes one back with the thing
// it was about, and a saved game remembers what it has already said.
//
// Pure: state in, state out.

import { isUnreadItem, isLostItem } from './unreadEffects';
import { isPermanentCard } from './mutations';

const isEffect = card => !!(card?.isTrigger || card?.isAbility);
const sourceOf = item => item.card.originalCard || item.card;
const printedName = item => sourceOf(item).name || String(item.card.name || '').replace(/ Ability$/, '');

/** The name everyone at the table may see: a face-down card has none. */
export const publicName = (item) => {
  return sourceOf(item).faceDown ? null : printedName(item);
};

/** The lines of text the player has to work out: one ability's, or the whole spell's. */
export const effectText = ({ card }) => String((isEffect(card) && (card.ability?.raw || card.ability?.effectText)) || card.rulesText || '').trim();

const noticeText = (item, reason) => {
  const name = publicName(item);
  const effect = isEffect(item.card);
  if (reason === 'noAi') {
    if (effect) return `The game can't read this effect of ${name ? `"${name}"` : 'a face-down card'} yet, so it was skipped.`;
    return `The game can't read ${name ? `"${name}"` : 'a face-down card'} yet, so it did nothing.`;
  }
  const what = effect ? `an effect of ${name ? `"${name}"` : 'a face-down card'}` : name ? `"${name}"` : 'a face-down card';
  return `The AI couldn't work out ${what}, so it ${effect ? 'was skipped' : 'did nothing'}. Undo puts it back on the stack.`;
};

// A trigger that fires every turn says so once a game; a spell, or an ability
// the AI failed on after its cost was paid, is a loss of its own each time.
const saidOnce = (item, reason) => isEffect(item.card) && (reason === 'noAi' || !!item.card.isTrigger);

/**
 * The state after the default resolution of `item`, with what the player has
 * to be told. `before` is the table with the item still on the stack.
 */
export const noteUnresolved = (before, item, after, ctx = {}) => {
  const { reason = 'aiFailed' } = ctx;
  const { card } = item;
  if (reason === 'byHand') {
    return {
      ...after,
      byHand: { id: item.instanceId, name: publicName(item) || 'Face-down card', text: publicName(item) ? effectText(item) : '' },
      logHistory: [...after.logHistory, `[Manual] PLAYER resolves ${publicName(item) ? `"${card.name}"` : 'a face-down card'} by hand — apply its effects with the board controls.`]
    };
  }
  if (item.countered || (!isEffect(card) && isPermanentCard(card))) return after;
  if (!(reason === 'noAi' ? isUnreadItem : isLostItem)(before, item, ctx)) return after;
  const text = noticeText(item, reason);
  const key = `${reason}|${printedName(item)}|${effectText(item)}`;
  const said = after.unreadNotices || [];
  const told = saidOnce(item, reason) && said.some(notice => notice.key === key);
  // The default resolution has its own line for an ability it can see is unread.
  const logged = /cannot read that ability's effect yet/.test(after.logHistory.at(-1) || '');
  return {
    ...after,
    logHistory: logged ? after.logHistory : [...after.logHistory, text],
    ...(told ? {} : { unreadNotices: [...said, { id: (said.at(-1)?.id || 0) + 1, key, text, turn: after.turnNumber ?? null }] })
  };
};

/** Closes the by-hand panel. A new stack array wakes the loops that waited for it. */
export const finishByHand = state => (state?.byHand ? { ...state, byHand: null, stack: [...(state.stack || [])] } : state);

/** The notices that arrived between two states: nothing after an Undo or a loaded game. */
export const newNotices = (lastSeen, state) => (state?.unreadNotices || []).filter(n => n.id > lastSeen && n.turn === (state.turnNumber ?? null));
