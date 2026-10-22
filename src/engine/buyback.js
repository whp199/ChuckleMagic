// EDHREC cluster 214 — buyback (CR 702.27): "You may pay an additional
// [cost] as you cast this spell. If the buyback cost was paid, put this spell
// into its owner's hand instead of into that player's graveyard as it
// resolves." The cast adds the cost (like kicker) and stamps `castBuyback` on
// the spell; the resolution disposals put it into its owner's hand; a
// countered or fizzled spell, a copy, or one exiled by flashback is not
// returned. restoreCastFace strips the stamp. A leaf module.

// "Buyback {3}". Of the non-mana buyback costs only "Sacrifice a land" is read (below).
const BUYBACK_LINE = /^buyback\s*(?:[—–-]\s*)?((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

export const buybackLine = line => BUYBACK_LINE.test(stripReminder(line));

// EDHREC cluster 520 — "Buyback—Sacrifice a land." (Constant Mists, Reaping
// the Rewards, Pegasus Stampede): the non-mana form, compiled to an
// additional-cost choice like bargain's (abilities.js) — sacrifice a land or
// don't — rather than a mana cost here; the cast that took the sacrifice
// branch stamps `castBuyback` (bargain.js castLandBuyback), so the disposals
// below return it alike. Three Islands, two discards or life are not read.
const LAND_BUYBACK_LINE = /^buyback\s*[—–-]\s*sacrifice a land\.?$/i;
export const landBuybackLine = line => LAND_BUYBACK_LINE.test(stripReminder(line));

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
