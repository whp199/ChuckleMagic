// Identity fields — the fields that say WHICH object a card is, not WHAT it
// is (0.8.5).
//
// Two permanents that are equal in every field but these are the same game
// object written twice: nothing a player can ask distinguishes them. Two
// places need that exact notion and must never disagree about it:
//
//   - the legend rule's "indistinguishable" (src/engine/sba.js) — duplicates
//     that differ only here are not a choice, and the newest is kept without
//     asking;
//   - the table's identical-permanent stacking (src/services/stackPermanents.js)
//     — duplicates that differ only here are one slot with an "×N" badge.
//
// `instanceId` names the object. `enteredAt` is the entry ordinal the entry
// funnel stamps on every arrival (the legend rule reads it for "the newest"):
// it says WHEN the object came, never what it is, and two tokens of one mint
// always differ in it. The 0.8.5 gate found the second reader had not been
// told: every stack on the table split the moment the ordinal existed.
//
// Import-free on purpose — both readers are leaves of different trees.
export const IDENTITY_FIELDS = Object.freeze(['instanceId', 'enteredAt']);

/** `card` with its identity fields removed — the "what it is" part. */
export const withoutIdentity = (card) => {
  const rest = { ...card };
  IDENTITY_FIELDS.forEach(k => { delete rest[k]; });
  return rest;
};
