// EDHREC cluster 549 — "Target opponent puts a creature card of their choice
// from their graveyard onto the battlefield under your control." (Visions of
// Dread) and Tasha, Unholy Archmage's −2, which adds "That creature gains ward
// {2}." The reading of the sentence group, resolved by engine/graveyardGift.js.
// A leaf: imports nothing.
const GRAVEYARD_GIFT_RE = /^target opponent puts a creature card of their choice from their graveyard onto the battlefield under your control\.(?:\s+that creature gains ward \{(\d+)\}\.?)?$/i;

/** The atom for the whole effect text, or null. */
export const graveyardGiftAtomOf = (wholeText) => {
  const m = String(wholeText || '').trim().replace(/\.?$/, '.').match(GRAVEYARD_GIFT_RE);
  return m ? { kind: 'graveyardGift', target: 'target opponent', ...(m[1] ? { ward: Number(m[1]) } : {}), raw: m[0] } : null;
};

/** The ability's (or the spell's one ability's) sole `graveyardGift` atom, or null. */
export const graveyardGiftShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'graveyardGift' ? ability.effects[0] : null;
export const soleGraveyardGift = abilities => abilities?.length === 1 ? graveyardGiftShape(abilities[0]) : null;
