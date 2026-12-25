// The colours a card IS, as lowercase words — a leaf module with no engine
// imports, so statics.js (which targeting.js imports) can read colours for
// anthem subjects ("Colorless creatures you control", "Creatures you control
// of the chosen color") without a cycle. targeting.js re-exports `cardColors`
// unchanged, so every existing caller keeps its import.
export const COLOR_WORDS = ['white', 'blue', 'black', 'red', 'green'];
export const COLOR_LETTERS = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/** The set of colors a card is (lowercase words). */
export const cardColors = (card, statics) => {
  const colors = ownColors(card, statics);
  // "… is a blue Wall in addition to its other colors and types" (Deep Freeze).
  (typeof statics?.get === 'function' && statics.get(card?.instanceId)?.addedColors || []).forEach(word => colors.add(word));
  // "… in addition to its other colors" (Rise from the Grave).
  (card?.permanentAddedColors || []).forEach(l => { if (COLOR_LETTERS[l]) colors.add(COLOR_LETTERS[l]); });
  return colors;
};
const ownColors = (card, statics) => {
  const colors = new Set();
  const override=typeof statics?.get==='function' ? statics.get(card?.instanceId)?.colorOverride : null;
  if(Array.isArray(override))return new Set(override);
  if (Array.isArray(card?.tempColors)) {
    card.tempColors.forEach(l=>{const word=COLOR_LETTERS[l];if(word)colors.add(word);});
    return colors;
  }
  // 0.8.5 S19 — a colour-SETTING effect (CR 613 layer 5: "becomes a green Elk
  // creature", Oko's +1) writes `setColors`, an array of colour letters, and
  // that is the whole answer: the mana cost still on the card is no longer
  // what its colour is. Written by engine/vanilla.js and by nothing else.
  if (Array.isArray(card?.setColors)) {
    card.setColors.forEach(l => { const w = COLOR_LETTERS[String(l).toUpperCase()]; if (w) colors.add(w); });
    return colors;
  }
  // Printed colors and token color definitions are copiable characteristics.
  // A token's empty mana cost does not make a black Horror colorless.
  if (Array.isArray(card?.colors)) {
    card.colors.forEach(l => { const w = COLOR_LETTERS[String(l).toUpperCase()]; if (w) colors.add(w); });
    return colors;
  }
  const declared = String(card?.color || '').toLowerCase();
  COLOR_WORDS.forEach(w => { if (new RegExp(`\\b${w}\\b`).test(declared)) colors.add(w); });
  const cost = card?.manaCost || '';
  const pips = cost.match(/\{[^}]+\}/g) || [];
  pips.forEach(p => {
    const inner = p.slice(1, -1).toUpperCase();
    if (COLOR_LETTERS[inner]) colors.add(COLOR_LETTERS[inner]);
  });
  const tl = (card?.typeLine || '').toLowerCase();
  COLOR_WORDS.forEach(w => { if (tl.includes(w)) colors.add(w); });
  return colors;
};
