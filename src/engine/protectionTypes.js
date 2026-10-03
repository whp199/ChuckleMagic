// EDHREC cluster 271 — protection from a card type (CR 702.16a): "protection
// from creatures" (Spirit Mantle, Unquestioned Authority), "from instants and
// from sorceries" (Sword of Wealth and Power), "from planeswalkers"
// (Greensleeves, Maro-Sorcerer), and Serra's Emissary's "protection from the
// chosen card type". A quality reads "card type:<type>" beside the colours,
// "everything" and "creature type:<type>" that targeting.js's
// protectionBlocksSource already answers; the source's type line decides.
//
// A LEAF: imports nothing, so statics.js and targeting.js can both read it.

export const CARD_TYPE_QUALITY = 'card type:';

const PLURALS = {
  artifacts: 'artifact', creatures: 'creature', enchantments: 'enchantment', instants: 'instant',
  lands: 'land', planeswalkers: 'planeswalker', sorceries: 'sorcery', battles: 'battle'
};

/** Every word a protection phrase in `text` names, lower-cased: "protection
 * from planeswalkers and from Wizards" → ['planeswalkers', 'wizards']. */
export const protectionWordsIn = text => [...String(text || '').matchAll(/\bprotection from ([a-z]+(?:(?:,|,? and)? from [a-z]+)*)/gi)]
  .flatMap(m => m[1].toLowerCase().split(/(?:,|,? and)? from /).map(word => word.trim()));

/** The card-type qualities a protection phrase in `text` names. */
export const cardTypeProtectionsIn = text =>
  [...new Set(protectionWordsIn(text).filter(word => PLURALS[word]).map(word => CARD_TYPE_QUALITY + PLURALS[word]))];

/** "protection from the chosen card type", read with the source's answer. */
export const CHOSEN_CARD_TYPE_PROTECTION = /\bprotection from the chosen card type\b/i;
export const chosenCardTypeQuality = source => source?.chosenType
  ? CARD_TYPE_QUALITY + String(source.chosenType).toLowerCase() : null;

/** "You and creatures you control have protection from the chosen card type." */
export const YOU_AND_CREATURES_PROTECTION = /^you and creatures you control have protection from the chosen card type\.?$/i;

/** How a quality reads in a log line. */
export const qualityLabel = quality => String(quality || '')
  .replace(/^creature type:/, '').replace(new RegExp(`^${CARD_TYPE_QUALITY}(.+)$`), (_, t) => t === 'sorcery' ? 'sorceries' : `${t}s`);
