// EDHREC cluster 248 — cleave: "Cleave {1}{U}{U} (You may cast
// this spell for its cleave cost. If you do, remove the words in square
// brackets.)" Wash Away is "Counter target spell [that wasn't cast from its
// owner's hand]."
//
// Read as printed, the bracketed words are part of the spell: the compiler's
// text reader drops only the brackets themselves (abilities.js `text`). Cast
// for its cleave cost, the spell is the same card with the bracketed words
// removed: `cleaveCard` swaps that text in, keeping the printed text to
// restore, the prototype shape. The cast paths swap the card in before its
// targets are read, so a cleaved Fierce Retribution may target any creature;
// anywhere but the stack it is the printed card again (restoreCleave, in the
// face restores). A leaf.

const CLEAVE_LINE = /^cleave\s*[—–-]?\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a cleave line (the compiler, the coverage report)? */
export const isCleaveLine = line => CLEAVE_LINE.test(stripReminder(line));

/** The printed cleave cost, or null. */
export const cleaveCostOf = card => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = CLEAVE_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};

/** Does the text carry a cleave line (whose brackets are print, not words)? */
export const hasCleaveText = rulesText => /^cleave\b/im.test(String(rulesText || ''));

/** The words as printed, without the brackets. */
export const uncleavedText = rulesText => String(rulesText || '').replace(/[[\]]/g, '');

/** The words left once the bracketed ones are removed. */
export const cleavedText = rulesText => String(rulesText || '').split('\n')
  .map(line => line.replace(/\s*\[[^\]]*\]/g, '').replace(/\s+([.,;:])/g, '$1').replace(/ {2,}/g, ' ').replace(/,\./g, '.').trim())
  .filter(Boolean).join('\n');

/** The card as a cleaved spell: the bracketed words gone, the printed text kept to restore. */
export const cleaveCard = card => {
  if (!card || card.cleaved === true || !cleaveCostOf(card)) return card;
  return { ...card, cleaved: true, cleaveOriginal: card.rulesText, rulesText: cleavedText(card.rulesText) };
};

/** The printed card again. */
export const restoreCleave = card => {
  if (!card?.cleaveOriginal) {
    if (card?.cleaved !== false) return card;
    const plain = { ...card };
    delete plain.cleaved;
    return plain;
  }
  const restored = { ...card, rulesText: card.cleaveOriginal };
  delete restored.cleaved; delete restored.cleaveOriginal;
  return restored;
};
