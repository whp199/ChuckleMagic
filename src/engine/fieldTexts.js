// What a battlefield says. Nearly every rule of the engine asks each permanent
// whether its printed text has something to do with it, and the answer is no.
// On a board of a thousand tokens that is a thousand questions for a handful of
// different texts, for every rule, after every single change. Here a list of
// permanents is sorted by what they print, once, and a rule asks each different
// text once.
//
// The sorting belongs to the list. It is made anew when a card in it is another
// object or prints something else, also when that was written in place.

const NONE = Object.freeze([]);
const sorted = new WeakMap();

const textOf = (card) => card?.rulesText;
const stillSorted = ({ cards, texts }, list) => {
  if (cards.length !== list.length) return false;
  for (let i = 0; i < cards.length; i++) if (cards[i] !== list[i] || texts[i] !== textOf(list[i])) return false;
  return true;
};
const sortByText = (list) => {
  const cards = [...list], texts = cards.map(textOf), places = new Map();
  for (let i = 0; i < cards.length; i++) {
    const at = places.get(texts[i]);
    if (at) at.push(i); else places.set(texts[i], [i]);
  }
  return { cards, texts, places: [...places].map(([text, at]) => ({ text: String(text || ''), at })) };
};
const placesOf = (list) => {
  let known = sorted.get(list);
  if (!known || !stillSorted(known, list)) sorted.set(list, known = sortByText(list));
  return known.places;
};

/**
 * The cards of `list`, in its order, whose printed text passes `test(text)`.
 * `test` looks at the text and at nothing else.
 */
export const saying = (list, test) => {
  if (!list?.length) return NONE;
  const said = placesOf(list).filter(({ text }) => test(text));
  if (!said.length) return NONE;
  if (said.length === 1) return said[0].at.map(i => list[i]);
  return said.flatMap(({ at }) => at).sort((a, b) => a - b).map(i => list[i]);
};

/** Does a card of `list` print a text that passes `test(text)`? */
export const says = (list, test) => !!list?.length && placesOf(list).some(({ text }) => test(text));
