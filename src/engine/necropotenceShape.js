export const skipDrawStepClause = text => /^skip your draw step\.?$/i.test(String(text || '').trim());
export const necropotenceExileClause = text => /^exile the top card of your library face down\. put that card into your hand at the beginning of your next end step\.?$/i.test(String(text || '').trim());
