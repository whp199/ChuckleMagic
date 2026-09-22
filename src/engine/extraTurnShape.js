// EDHREC cluster 122 — the extra-turn replacement's wording (Trouble in
// Pairs), a leaf with no imports so statics.js can claim the line without
// reaching the turn machinery that reads it (services/gameEngine.js
// `upcomingTurn`).
export const EXTRA_TURN_SKIP_LINE = /^if an opponent would begin an extra turn, that player skips that turn instead\.?$/i;

/** Is this sentence the "skips that turn instead" replacement? */
export const extraTurnSkipClause = (sentence) => EXTRA_TURN_SKIP_LINE.test(String(sentence || '').trim());

/** Does this permanent print the replacement? */
export const skipsOpponentsExtraTurns = (card) => String(card?.rulesText || '').split('\n').some(extraTurnSkipClause);
