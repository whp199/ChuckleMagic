// EDHREC cluster 214 — buyback (CR 702.27): "You may pay an additional
// [cost] as you cast this spell. If the buyback cost was paid, put this spell
// into its owner's hand instead of into that player's graveyard as it
// resolves." The cast adds the cost (like kicker) and stamps `castBuyback` on
// the spell; the resolution disposals put it into its owner's hand; a
// countered or fizzled spell, a copy, or one exiled by flashback is not
// returned. restoreCastFace strips the stamp. A leaf module.

// "Buyback {3}". A non-mana buyback cost ("Buyback—Sacrifice a land") is not read.
const BUYBACK_LINE = /^buyback\s*(?:[—–-]\s*)?((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

export const buybackLine = line => BUYBACK_LINE.test(stripReminder(line));

/** The printed buyback cost (a cost string), or null. */
export const buybackCostOf = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = BUYBACK_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '').toUpperCase();
  }
  return null;
};

/** Does this resolving spell go back to its owner's hand? */
export const returnsByBuyback = (card, { fizzled = false } = {}) => !!card?.castBuyback && !card.isCopy && !fizzled;
