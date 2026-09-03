// Public-information visibility statics (N3). Pure predicates so the reveal
// rules are unit-testable outside the React tree.

import { seatsOf, zoneKey } from './seats';

// "You play with your hand revealed" / "plays with his or her hand revealed"
export const HAND_REVEAL_SELF = /play(s)? with (his or her|their|your) hands? revealed/i;

// "Opponents play with their hands revealed" (Telepathy)
export const HAND_REVEAL_OPPONENTS = /opponents? play(s)? with (his or her|their) hands? revealed/i;

// The AI's hand is visible to the player when any of the player's permanents
// forces opponents' hands revealed, or a single AI-held card is flagged
// `revealed` (future single-card reveals).
export const isAiHandRevealed = ({ playerBattlefield = [], aiHand = [] }) =>
  aiHand.some(c => c.revealed) ||
  playerBattlefield.some(c => HAND_REVEAL_OPPONENTS.test(c.rulesText || ''));

// The player's hand is visible to the AI when an AI permanent forces
// opponents' hands revealed, or either side carries a self-reveal static
// (e.g. "You play with your hand revealed").
export const isPlayerHandRevealed = ({ playerBattlefield = [], aiBattlefield = [] }) =>
  aiBattlefield.some(c =>
    HAND_REVEAL_OPPONENTS.test(c.rulesText || '') || HAND_REVEAL_SELF.test(c.rulesText || '')) ||
  playerBattlefield.some(c => HAND_REVEAL_SELF.test(c.rulesText || ''));

/**
 * The N-seat form (the four-seat series, step 1C): is `owner`'s hand visible
 * to `viewer`? A seat always sees its own hand. Otherwise the hand is
 * revealed — to everyone, which is what "revealed" means — when a card in it
 * is flagged `revealed`, when the owner's own battlefield says it plays with
 * its hand revealed, or when ANY other seat's permanent makes opponents play
 * with their hands revealed (Telepathy on ai3 reveals the three other hands,
 * never ai3's own). The two predicates above keep their signatures and their
 * answers; this one reads the flat state by seat.
 */
export const isHandRevealed = (state, viewer, owner) => {
  if (!state || !owner) return false;
  if (viewer === owner) return true;
  const field = (seat) => state[zoneKey(seat, 'Battlefield')] || [];
  // HAND_REVEAL_SELF also matches Telepathy's "play with their hands revealed"
  // (the two-seat predicates lean on that), so the owner's own permanent
  // reveals the owner's hand only when it is NOT an opponents-reveal.
  const revealsOwn = (c) => HAND_REVEAL_SELF.test(c?.rulesText || '') && !HAND_REVEAL_OPPONENTS.test(c?.rulesText || '');
  if ((state[zoneKey(owner, 'Hand')] || []).some(c => c?.revealed)) return true;
  if (field(owner).some(revealsOwn)) return true;
  return seatsOf(state).some(seat =>
    seat !== owner && field(seat).some(c => HAND_REVEAL_OPPONENTS.test(c?.rulesText || '')));
};
