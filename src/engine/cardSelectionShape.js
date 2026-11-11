// EDHREC cluster 66 — the card-selection spells' shapes. A LEAF (imports
// nothing), read by abilities.js (the spell-effects gate, the target spec),
// by the rungs in engine/cardSelectionResolution.js and resolution.js, and by
// the coverage report — one answer each, so none of them can drift.
//
// Both take the COMPILED spell abilities (the array `compiledSpellEffects`
// returns), because Gitaxian Probe prints its two sentences on two lines and
// so compiles as two abilities of one effect each.

/**
 * "Put any number of cards from your hand on the bottom of your library,
 * then draw that many cards plus one." (Valakut Awakening) — the spell's
 * ONE ability with that ONE effect, or null.
 */
// EDHREC cluster 534 — and Into the Night's "It becomes night. Discard any
// number of cards, then draw that many cards plus one.": the same one effect
// behind "it becomes night" (`first`, applied before the choice is asked).
export const soleHandBottomDraw = (abilities) => {
  if (!Array.isArray(abilities) || abilities.length !== 1) return null;
  const effects = abilities[0]?.effects || [];
  if (effects.length === 2 && effects[0].kind === 'becomeDayNight' && effects[1].kind === 'handBottomDraw' && effects[1].discard) return { ...effects[1], first: effects[0] };
  return effects.length === 1 && effects[0].kind === 'handBottomDraw' ? effects[0] : null;
};

/**
 * "Look at target player's hand." followed by nothing but plain draws
 * (Gitaxian Probe's "Draw a card.") — `{ draw }`, the cards drawn after the
 * look, or null. Narrow on purpose: a look that leads to a PICK from that
 * hand is Oildeep Gearhulk's shape (`soleHandPeekPick`), a trigger's.
 */
export const lookHandSpellShape = (abilities) => {
  if (!Array.isArray(abilities) || abilities.length === 0) return null;
  const effects = abilities.flatMap(a => a?.effects || []);
  if (effects.length === 0 || effects[0].kind !== 'lookTargetHand') return null;
  const rest = effects.slice(1);
  if (!rest.every(e => e.kind === 'draw' && Number.isFinite(e.amount) && !e.optional && (e.who === 'you' || !e.who))) return null;
  return { draw: rest.reduce((n, e) => n + e.amount, 0) };
};
