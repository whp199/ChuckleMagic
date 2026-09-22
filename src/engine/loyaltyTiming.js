// EDHREC cluster 122 — "You may activate loyalty abilities of Teferi on any
// player's turn any time you could cast an instant." (Teferi, Master of
// Time). A leaf with no imports: the compiler reads it to give the walker's
// loyalty abilities instant timing, statics.js to claim the line, and the
// untap step to let such a walker activate once in EVERY turn — its
// once-per-turn mark is cleared at each player's untap step, not only its
// controller's.
export const INSTANT_LOYALTY_LINE = /^you may activate loyalty abilities of [^.]+? on any player(?:'s|’s) turn any time you could cast an instant\.?$/i;

/** Is this sentence the instant-speed loyalty permission? */
export const instantLoyaltyClause = (sentence) => INSTANT_LOYALTY_LINE.test(String(sentence || '').trim());

/** Does this walker print it? */
export const activatesLoyaltyAtInstantSpeed = (card) => String(card?.rulesText || '').split('\n').some(instantLoyaltyClause);
