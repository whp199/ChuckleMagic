// Card-name choices use printed card data, not a free-text declaration. This
// leaf is shared by entry choices, the lookup UI, and named-card restrictions.
export const normalizeCardName = name => String(name || '').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();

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
