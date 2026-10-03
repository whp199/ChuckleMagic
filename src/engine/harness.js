// EDHREC cluster 269 — harness and ∞ (the Infinity Stones): "{6}{B}, {T},
// Exile a creature you control: Harness The Soul Stone. (Once harnessed, its
// ∞ ability is active.)" and "∞ — At the beginning of your upkeep, …".
//
// Harnessing is a designation of THIS object (`harnessed`), shed when it
// leaves the battlefield (CR 400.7). An ∞ ability exists only while its
// permanent is harnessed: the compiler flags it `infinity` (the trigger
// matcher and validateCosts check the flag, as they check max speed), and
// the event catalog's text scans read a card's ∞ lines only once it is
// harnessed. A leaf.

export const INFINITY_PREFIX = /^∞\s*[—–-]\s*/;
export const isInfinityLine = line => INFINITY_PREFIX.test(String(line || '').trim());

/** A card's text as its triggers are scanned: ∞ lines only while harnessed, prefix dropped. */
export const infinityGatedText = (text, card) => !/∞/.test(String(text || '')) ? String(text || '')
  : String(text || '').split('\n').filter(line => !isInfinityLine(line) || !!card?.harnessed)
    .map(line => line.trim().replace(INFINITY_PREFIX, '')).join('\n');
