import { cardColors } from './colors';
// An ability has the colors of its source. Color identity is irrelevant.
export const colorHexproofBlocks = (colors, source, statics = null) => {
  const card = source?.originalCard || source;
  return (colors || []).some(color => cardColors(card, statics).has(color));
};
