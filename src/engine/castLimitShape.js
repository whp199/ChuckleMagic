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
  // EDHREC cluster 487 — and "non-Phyrexian" (Phyrexian Censor).
  const one = /^each player can't cast more than one (noncreature |non-phyrexian )?spell each turn$/i.exec(s);
  if (one) return { scope: !one[1] ? 'spells' : /phyrexian/i.test(one[1]) ? 'nonPhyrexian' : 'noncreature' };
  if (/^each player who has cast a nonartifact spell this turn can't cast additional nonartifact spells$/i.test(s)) return { scope: 'nonartifact' };
  return null;
};

/** EDHREC cluster 487 — a Phyrexian spell: the subtype on its type line (Phyrexian Censor's count). */
export const isPhyrexianSpell = card => /\bPhyrexian\b/.test(String(card?.typeLine || '').split(/\s+[—-]\s+/)[1] || '');

/** "Each opponent can cast spells only any time they could cast a sorcery." (Teferi, Time Raveler) */
export const sorceryOnlyCastOf = line => /^each opponent can cast spells only any time they could cast a sorcery$/i.test(norm(line));

/** "Your opponents can't cast spells with even mana values." (Void Winnower) */
export const evenManaValueCastLockOf = line => /^your opponents can't cast spells with even mana values$/i.test(norm(line));

/** "Your opponents can't block with creatures with even mana values." (Void Winnower) */
export const evenManaValueBlockLockOf = line => /^your opponents can't block with creatures with even mana values$/i.test(norm(line));

/**
 * EDHREC cluster 522 — "Each opponent can't cast noncreature spells with mana
 * value greater than the number of lands that player controls." (Lavinia,
 * Azorius Renegade)
 */
export const landCountCastLockOf = line => /^each opponent can't cast noncreature spells with mana value greater than the number of lands that player controls$/i.test(norm(line));

export const castLimitClause = line => !!castCountLimitOf(line) || sorceryOnlyCastOf(line) || evenManaValueCastLockOf(line) || evenManaValueBlockLockOf(line) || landCountCastLockOf(line);
