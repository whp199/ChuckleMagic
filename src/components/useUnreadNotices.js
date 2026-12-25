import { useEffect, useRef } from 'react';
import { newNotices } from '../engine/unreadNotices';
import { humanSeat } from '../engine/seats';
import { toast } from './Toast';

/**
 * 0.101 — the effect the player is working out by hand, which the whole table
 * waits for: `state.byHand`, or null when nobody is there to press Done (a
 * table of AI players, or a player who has left the game) or the game is over.
 */
export const byHandTask = (state) => (state?.byHand && !state.gameOver && humanSeat(state) ? state.byHand : null);

/**
 * 0.101 — a toast for each effect that did not happen, as its notice arrives
 * on the game state (engine/unreadNotices.js). A game opened from a save, and
 * one rolled back by Undo, start from what they already said. A notice of the
 * player's own trigger has a button that does it by hand (`onByHand`): the card
 * may be gone, and its menu with it.
 */
export const useUnreadNotices = (gameState, onByHand = null) => {
  const seen = useRef(null);
  const last = gameState ? (gameState.unreadNotices || []).at(-1)?.id || 0 : null; // null until there is a game to start from
  useEffect(() => {
    if (!gameState) return;
    if (seen.current !== null) newNotices(seen.current, gameState).forEach(notice => (notice.byHand && onByHand
      ? toast(notice.text, 'warn', { action: { label: 'Do it by hand', run: () => onByHand(notice.byHand) } }) : toast(notice.text, 'warn')));
    seen.current = last;
  }, [last]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new notice says anything
};
