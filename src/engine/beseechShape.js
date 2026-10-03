// EDHREC cluster 265 — Beseech the Mirror's SHAPE, as a leaf abilities.js
// can import (the rung is engine/beseech.js): "Search your library for a
// card, exile it face down, then shuffle. If this spell was bargained, you
// may cast the exiled card without paying its mana cost if that spell's mana
// value is 4 or less. Put the exiled card into your hand if it wasn't cast
// this way."

export const BESEECH_RE = /^search your library for a card, exile it face down, then shuffle\. if this spell was bargained, you may cast the exiled card without paying its mana cost if that spell['’]s mana value is (\d+) or less\. put the exiled card into your hand if it wasn['’]t cast this way\.?$/i;

/** The compiled spell's one Beseech atom, or null. */
export const soleBeseech = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  return all.length === 1 && all[0].kind === 'beseech' ? all[0] : null;
};
