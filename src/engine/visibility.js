// Public-information visibility statics (N3). Pure predicates so the reveal
// rules are unit-testable outside the React tree.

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
