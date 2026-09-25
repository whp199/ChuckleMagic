/**
 * 0.8.4 S16 — the distinct CARD TYPES (CR 205.2a) among a list of type lines.
 *
 * A LEAF, imports nothing. It lived in engine/mutations.js since 0.7.20 ZB
 * (Kefka's "a card for each card type among cards discarded this way") and
 * moved here the day an activation gate needed the same count: Shifting
 * Woodland's delirium ("Activate only if there are four or more card types
 * among cards in your graveyard") is checked by engine/abilityCosts.js, which
 * every activation surface already asks, and abilityCosts must not pull the
 * whole applier in to count four words. mutations.js re-exports it, so its
 * existing importers are untouched.
 *
 * Supertypes ("Legendary") and subtypes (everything after the dash) do not
 * count; "Kindred" is the 2024 name for "Tribal" and both are one type. A
 * Legendary Artifact Creature and a Swamp are three types.
 */
const CARD_TYPE_WORDS = ['artifact', 'battle', 'creature', 'enchantment', 'instant',
  'kindred', 'land', 'planeswalker', 'sorcery', 'tribal'];

export const distinctCardTypes = (typeLines = []) => {
  const found = new Set();
  typeLines.forEach(line => {
    const left = String(line || '').split(/\s[—–-]\s|—/)[0].toLowerCase();
    left.split(/\s+/).forEach(w => {
      const t = w === 'tribal' ? 'kindred' : w;
      if (CARD_TYPE_WORDS.includes(t)) found.add(t);
    });
  });
  return [...found];
};

/**
 * EDHREC cluster 148 (review) — the type lines a card has outside the stack.
 * A split card's are both halves' (CR 709.4: Commit // Memory in a graveyard
 * is an instant AND a sorcery for delirium), though the import keeps its front
 * half's line in `typeLine`; an adventurer, a transforming or a modal card
 * has one face's there already (CR 715.4, 712.8).
 */
export const cardTypeLinesOf = (card) => /^(?:split|aftermath)$/i.test(card?.layout || '') && card.cardFaces?.length > 1
  ? card.cardFaces.map(face => face.typeLine || '')
  : [card?.typeLine || ''];
