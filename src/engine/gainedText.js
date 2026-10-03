// EDHREC cluster 273 — "This creature gains "<ability>"" with no duration
// (Summon: Primal Odin's Zantetsuken): the permanent has the quoted ability
// for as long as it remains this object. It is kept on the permanent's text,
// where every reader already looks (the compiler, the event catalog's
// scans), and the printed text is remembered and restored as the object
// leaves the battlefield or a new one enters (CR 400.7).
//
// A LEAF: imports nothing.

export const gainText = (card, quoted) => card ? {
  ...card,
  gainedTextOf: card.gainedTextOf ?? String(card.rulesText || ''),
  rulesText: [String(card.rulesText || '').trim(), String(quoted || '').trim()].filter(Boolean).join('\n')
} : card;

export const restoreGainedText = card => {
  if (!card || card.gainedTextOf === undefined) return card;
  const clean = { ...card, rulesText: card.gainedTextOf };
  delete clean.gainedTextOf;
  return clean;
};
