// EDHREC cluster 132 — the cast limits a permanent prints, read from one
// printed line (a leaf: statics, the casting timing, the compiler and the
// model's prompt all ask it).
const norm = line => String(line || '').trim().replace(/[‘’]/g, "'").replace(/\.$/, '');

/**
 * "Each player can't cast more than one spell each turn." (Archon of Emeria,
 * Rule of Law, Deafening Silence's noncreature form) and "Each player who has
 * cast a nonartifact spell this turn can't cast additional nonartifact
 * spells." (Ethersworn Canonist). -> { scope: 'spells'|'noncreature'|'nonartifact' } | null
 */
export const castCountLimitOf = line => {
  const s = norm(line);
  const one = /^each player can't cast more than one (noncreature )?spell each turn$/i.exec(s);
  if (one) return { scope: one[1] ? 'noncreature' : 'spells' };
  if (/^each player who has cast a nonartifact spell this turn can't cast additional nonartifact spells$/i.test(s)) return { scope: 'nonartifact' };
  return null;
};

/** "Each opponent can cast spells only any time they could cast a sorcery." (Teferi, Time Raveler) */
export const sorceryOnlyCastOf = line => /^each opponent can cast spells only any time they could cast a sorcery$/i.test(norm(line));

/** "Your opponents can't cast spells with even mana values." (Void Winnower) */
export const evenManaValueCastLockOf = line => /^your opponents can't cast spells with even mana values$/i.test(norm(line));

/** "Your opponents can't block with creatures with even mana values." (Void Winnower) */
export const evenManaValueBlockLockOf = line => /^your opponents can't block with creatures with even mana values$/i.test(norm(line));

export const castLimitClause = line => !!castCountLimitOf(line) || sorceryOnlyCastOf(line) || evenManaValueCastLockOf(line) || evenManaValueBlockLockOf(line);
