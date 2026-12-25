// Card-name choices use printed card data, not a free-text declaration. This
// leaf is shared by entry choices, the lookup UI, and named-card restrictions.
export const normalizeCardName = name => String(name || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();

// How a legendary card's own text shortens its name without a comma or a "the"
// to cut at: its first word ("When Elanor enters", of "Elanor Gardner"), or a
// title with the last name ("Captain Archer", of "Captain Jonathan Archer").
// Only a form the text really says something ABOUT counts, so a first word that
// is a type or a keyword ("Sliver creatures you control", "Flash") is no name.
const spokenNamesOf = (short, card) => {
  const words = short.split(/\s+/), text = String(card?.rulesText || '').replace(/[‘’]/g, "'");
  if (words.length < 2 || !text.includes(words[0]) || /^(?:the|an?)$/i.test(words[0])) return [];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const about = name => new RegExp(`(?<![\\w'-])${esc(name)}(?: (?:or another|enters|entered|attacks|blocks|dies|deals|becomes|leaves|can't|is|isn't|has|gets)\\b|'s (?:power|toughness|base)\\b)|\\b(?:on|than|with) ${esc(name)}[.,'’ ](?!${esc(words[1])})`).test(text);
  const rest = words.length > 2 ? [`${words[0]} ${words.at(-1)}`, `${words[0]} ${words[1]}`] : [];
  return [...rest, words[0]].filter(name => name !== short && text.includes(name) && about(name));
};

/**
 * EDHREC cluster 138 — the names a card's own text calls it by: its front
 * face ("Beanstalk Giant" of "Beanstalk Giant // Fertile Footsteps"), the part
 * before a comma ("Jarad" of "Jarad, Golgari Lich Lord"), and a legendary
 * card's first name ("Samwise" of "Samwise the Stouthearted"). One rule for
 * the compiler's `namesCard` and the statics' self subjects.
 */
export const selfNamesOf = (card) => {
  const front = String(card?.name || '').split(' // ')[0].replace(/[‘’]/g, "'").trim();
  if (!front) return [];
  const short = front.split(',')[0].trim();
  const first = /legendary/i.test(card?.typeLine || '') ? short.split(/\s+(?:the|of)\s+/i)[0].trim() : null;
  // EDHREC cluster 546 — and the first name the two faces of a legendary
  // double-faced card share ("Henrika" of "Henrika Domnathi // Henrika,
  // Infernal Seer": "Transform Henrika.").
  const other = first ? String(card?.cardFaces?.[1]?.name || '').replace(/[‘’]/g, "'").split(',')[0].trim() : '';
  const shared = other && other.length < front.length && front.toLowerCase().startsWith(`${other.toLowerCase()} `) ? other : null;
  return [...new Set([front, short, first, shared, ...(first ? spokenNamesOf(short, card) : [])].filter(Boolean))];
};

/** Eligible individual printed names; a combined Scryfall name is not a choice. */
export const cardNameChoicesForCard = (card, {nonland = false} = {}) => {
  if (!card || card.isToken || card.faceDown || card.isFaceDown) return [];
  const faces = Array.isArray(card.cardFaces) && card.cardFaces.length
    ? card.cardFaces : [{name:String(card.name || '').split(' // ')[0],
      typeLine:card.vanillaOf?.typeLine??(card.temporaryCopy?card.typeLine:(card.originalTypeLine??card.typeLine))}];
  const names = faces.filter(face => face?.name && face.typeLine && !/\btoken\b/i.test(face.typeLine)
    && /\b(?:artifact|battle|creature|enchantment|instant|kindred|land|planeswalker|sorcery|tribal)\b/i.test(face.typeLine)
    && (!nonland || !/\bland\b/i.test(face.typeLine))).map(face => face.name.trim());
  return [...new Map(names.map(name => [normalizeCardName(name),name])).values()];
};

/** Current names: split cards have both; this engine's DFC object is its front. */
export const cardHasName = (card, chosenName) => {
  if (!card || !normalizeCardName(chosenName) || card.faceDown || card.isFaceDown) return false;
  const names = card.layout === 'split'
    ? String(card.name || '').split(' // ') : [String(card.name || '').split(' // ')[0]];
  return names.some(name => normalizeCardName(name) === normalizeCardName(chosenName));
};


export const validCardNameAnswer = (request,answer) => !!normalizeCardName(answer?.name) &&
 [...(request.names || []),...cardNameChoicesForCard(answer.card,{nonland:!!request.nonland})]
   .some(name=>normalizeCardName(name)===normalizeCardName(answer.name));
