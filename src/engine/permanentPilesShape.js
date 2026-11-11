// EDHREC cluster 543 — the readings of two ultimates a rung resolves whole:
// Liliana of the Veil's −6 (engine/permanentPiles.js) and Teferi, Temporal
// Pilgrim's −12 (engine/returnShuffle.js). A leaf: imports nothing.
export const PERMANENT_PILES_RE = /^separate all permanents target player controls into two piles\. that player sacrifices all permanents in the pile of their choice\.?$/i;
export const RETURN_SHUFFLE_RE = /^target opponent chooses a permanent they control and returns it to its owner['’]s hand\. then they shuffle each nonland permanent they control into its owner['’]s library\.?$/i;

/** The ability's one `permanentPiles` atom, or null. */
export const permanentPilesShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'permanentPiles' ? ability.effects[0] : null;

/** The ability's one `returnShuffle` atom, or null. */
export const returnShuffleShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'returnShuffle' ? ability.effects[0] : null;
