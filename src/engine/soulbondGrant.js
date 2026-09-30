// EDHREC cluster 223 — soulbond's grants, read as attachment grants (a pure
// leaf: statics.js, the coverage claims and engine/soulbond.js read it).
// "As long as Wingcrafter is paired with another creature, both creatures have
// flying." → "Equipped creature has flying." (the attachment grants' form).
const PAIR_GRANT = /^as long as (.+?) is paired with another creature, (?:each of those creatures|both creatures) (has|have|gets|get|gains|gain) (.+)$/i;
export const pairGrantSentence = (sentence) => {
  const m = PAIR_GRANT.exec(String(sentence || '').replace(/\([^)]*\)/g, '').trim());
  if (!m) return null;
  const verb = { have: 'has', has: 'has', get: 'gets', gets: 'gets', gain: 'gains', gains: 'gains' }[m[2].toLowerCase()];
  return `Equipped creature ${verb} ${m[3]}`;
};
