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

// EDHREC cluster 543 — how many loyalty abilities a walker may activate in a
// turn (CR 606.3: one). "You may activate the loyalty abilities of
// planeswalkers you control twice each turn rather than only once." (Oath of
// Teferi) makes it two for its controller's walkers — two Oaths still two —
// and The Chain Veil's "For each planeswalker you control, you may activate
// one of its loyalty abilities once this turn as though none of its loyalty
// abilities have been activated this turn." gives each walker its controller
// has as it resolves one more, once for each time it resolves
// (`state.loyaltyVeilGrants`, by the walker's id and the object it is,
// cleared as a turn begins). planeswalkers.js counts them.
export const TWICE_LOYALTY_LINE = /^you may activate the loyalty abilities of planeswalkers you control twice each turn rather than only once\.?$/i;
export const twiceLoyaltyClause = (sentence) => TWICE_LOYALTY_LINE.test(String(sentence || '').trim());
export const VEIL_LOYALTY_LINE = /^for each planeswalker you control, you may activate one of its loyalty abilities once this turn as though none of its loyalty abilities have been activated this turn\.?$/i;
export const veilLoyaltyClause = (sentence) => VEIL_LOYALTY_LINE.test(String(sentence || '').trim());
