// Seats — who sits where, and which seats an AI plays (0.8.0 S2).
//
// The engine has two sides, `player` and `ai`, and until now the first was
// always a human and the second always the opponent AI. A seat record says
// which KIND of agent occupies a side, so the human's side can be played by an
// AI (an AI-vs-AI game: the automated playtester, and the owner's "test a deck
// without playing it" mode). Every decision surface that asks "is this the
// human?" should ask `seatIsHuman` rather than `side === 'player'`.
//
// Pure data. The defaults reproduce every game played before seats existed:
// a state with no `seats` field is a human at `player` and an AI at `ai`.

export const DEFAULT_SEATS = Object.freeze({
  player: Object.freeze({ kind: 'human', personaId: null }),
  ai: Object.freeze({ kind: 'ai', personaId: null })
});

export const seatOf = (state, side) => state?.seats?.[side] || DEFAULT_SEATS[side] || DEFAULT_SEATS.player;

/** Is this side played by an AI (the opponent always is; the player's may be)? */
export const seatIsAi = (state, side) => seatOf(state, side).kind === 'ai';

/** Is this side played by the human at the keyboard? */
export const seatIsHuman = (state, side) => !seatIsAi(state, side);

/** The persona id an AI seat plays as (null for a human seat). */
export const seatPersonaId = (state, side) => {
  const seat = seatOf(state, side);
  if (seat.kind !== 'ai') return null;
  return seat.personaId || (side === 'ai' ? (state?.opponentId || null) : null);
};

/** Is nobody human at this table — an AI-vs-AI game? */
export const isAiVersusAi = (state) => seatIsAi(state, 'player') && seatIsAi(state, 'ai');
