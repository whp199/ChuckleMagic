// Deck D — the life-gain PROHIBITION statics: "Your opponents can't gain
// life." (Archfiend of Despair; Erebos, God of the Dead), "Players can't gain
// life." (Everlasting Torment, Forsaken Wastes, Leyline of Punishment) and
// "You can't gain life."
//
// A prohibition, not a replacement (CR 119.7 is the closest rule: an effect
// that says a player can't gain life means each life gain for that player
// simply does not happen). It reaches EVERY gain — a "you gain N life" atom,
// lifelink from combat and from non-combat damage alike (CR 702.15b) — and
// touches nothing else: life LOSS, damage, and life PAYMENTS all land as
// printed. Life LOST this turn still counts, which is why Archfiend's two
// abilities compose: the drain reads the tracker, the tracker never sees a
// gain that did not happen.
//
// A pure sentence reader with no imports, so statics.js (the coverage claim)
// and lifeGain.js (the board reader) can both ask it without a cycle.
/**
 * Deck D — the life-gain DOUBLERS: "If you would gain life while you have 5 or
 * less life, you gain twice that much life instead." (Phial of Galadriel) and
 * the unconditional "If you would gain life, you gain twice that much life
 * instead." (Alhammarret's Archive, Rhox Faithmender, Boon Reflection). A CR
 * 614 replacement on the gaining player's own event; each source applies
 * once (614.5), so two of them are four times. Returns `{ maxLife }` (null
 * when unconditional) or null.
 */
export const lifeGainDoublerOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  const gated = s.match(/^if you would gain life while you have (\d+) or less life, you gain twice that much life instead$/i);
  if (gated) return { maxLife: Number(gated[1]) };
  if (/^if you would gain life, you gain twice that much life instead$/i.test(s)) return { maxLife: null };
  // EDHREC cluster 160 — "that much life plus 1" (Cleric Class, Angel of
  // Vitality): an ADDITIVE gain replacement, applied before the doublers.
  const plus = s.match(/^if you would gain life, you gain that much life plus (\d+|one|two) instead$/i);
  if (plus) return { maxLife: null, plus: ({ one: 1, two: 2 })[plus[1].toLowerCase()] ?? Number(plus[1]) };
  return null;
};

/**
 * EDHREC — the life-LOSS doubler: "If an opponent would lose life during
 * your turn, they lose twice that much life instead." (Bloodletter of
 * Aclazotz). A CR 614 replacement on the losing player's event — damage's
 * life loss and a plain loss alike (CR 120.3 / 119.3: damage causes loss of
 * life), never a life payment's arithmetic here, since the engine's payments
 * are costs. Returns `{ audience: 'opponents', duringOwnTurn: true }` or null.
 */
export const lifeLossDoublerOf = (sentence) => {
  // The printed line carries "(Damage causes loss of life.)" after the sentence.
  const s = String(sentence || '').replace(/\s*\([^)]*\)/g, '').trim().replace(/\.$/, '');
  if (/^if an opponent would lose life during your turn, they lose twice that much life instead$/i.test(s)) return { audience: 'opponents', duringOwnTurn: true };
  return null;
};

export const lifeGainProhibitionOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (/^your opponents can'?t gain life$/i.test(s)) return { audience: 'opponents' };
  if (/^(?:players|all players|each player) can'?t gain life$/i.test(s)) return { audience: 'all' };
  // EDHREC cluster 160 — Sulfuric Vortex's replacement ("gains no life
  // instead") has the prohibition's whole effect: no gain happens.
  if (/^if a player would gain life, that player gains no life instead$/i.test(s)) return { audience: 'all' };
  if (/^you can'?t gain life$/i.test(s)) return { audience: 'you' };
  // EDHREC cluster 389 — an Aura on a player (Grievous Wound): that player.
  if (/^enchanted player can'?t gain life$/i.test(s)) return { audience: 'enchanted' };
  return null;
};
