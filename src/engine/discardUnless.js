// EDHREC cluster 278 — "discard N cards unless you discard a <type> card"
// (Thirst for Knowledge, Thirst for Discovery, Tezzeret, Betrayer of Flesh,
// Compulsive Research, Bandit's Talent): the discarder chooses N cards, or one
// card of the type instead. A LEAF: the type test and the legal answers.

/** Does `card` (in a hand: its printed type line) meet `unless`? */
export const meetsDiscardUnless = (unless, card) => {
  const line = String(card?.typeLine || '').toLowerCase();
  const type = String(unless?.type || '');
  if (type === 'nonland') return !/\bland\b/.test(line);
  if (type === 'basic land') return /\bbasic\b/.test(line) && /\bland\b/.test(line);
  return !!type && new RegExp(`\\b${type}\\b`).test(line);
};

/** "an artifact card", for the prompt and the log. */
export const discardUnlessLabel = unless => `${/^[aeiou]/i.test(unless?.type || '') ? 'an' : 'a'} ${unless?.type || ''} card`;

/** Is `picked` (cards from `hand`) a legal answer: N cards (all, when fewer), or one card of the type? */
export const discardUnlessAnswerOk = (unless, hand, picked, count) => {
  const n = Math.min(count, hand.length);
  if (picked.length === n) return true;
  return !!unless && picked.length === 1 && meetsDiscardUnless(unless, picked[0]);
};
