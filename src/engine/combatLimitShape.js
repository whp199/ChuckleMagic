// EDHREC cluster 132 — the attack and block limits a permanent prints, read
// from one printed line (a leaf: statics, the declarations, the practice
// seat, the compiler and the model's prompt ask it).
const norm = line => String(line || '').trim().replace(/[‘’]/g, "'").replace(/\.$/, '');
const COUNT = { one: 1, two: 2, three: 3, four: 4 };

// A card's own name as its text says it: the full name, or the part before
// the comma (the same rule as abilities.js namesCard, kept here as a leaf).
const namesSelf = (phrase, card) => {
  const p = String(phrase || '').trim().toLowerCase();
  const name = String(card?.name || '').split(' // ')[0].toLowerCase();
  return !!name && (p === name || p === name.split(',')[0].trim() || /^this (?:creature|planeswalker|permanent)$/.test(p));
};

/**
 * "No more than one creature can attack each combat." (Silent Arbiter) ->
 * { max, scope: 'all' }; "…can attack you each combat." (Crawlspace) ->
 * scope 'you'; "…can attack The Eternal Wanderer each combat." -> scope
 * 'self'; "As long as Mirri is tapped, …" -> whileSelfTapped.
 */
export const attackLimitOf = (line, card) => {
  const m = /^(?:as long as (.+?) is tapped, )?no more than (one|two|three|four) creatures? can attack (?:(you) |(.+?) )?each combat$/i.exec(norm(line));
  if (!m) return null;
  if (m[1] && !namesSelf(m[1], card)) return null;
  if (m[4] && !namesSelf(m[4], card)) return null;
  return { max: COUNT[m[2].toLowerCase()], scope: m[3] ? 'you' : m[4] ? 'self' : 'all', ...(m[1] ? { whileSelfTapped: true } : {}) };
};

/** "No more than one creature can block each combat." (Silent Arbiter) -> { max } */
export const blockLimitOf = line => {
  const m = /^no more than (one|two|three|four) creatures? can block each combat$/i.exec(norm(line));
  return m ? { max: COUNT[m[1].toLowerCase()] } : null;
};

/**
 * "Creatures without flying can't attack." (Moat), "Creatures without flying
 * or islandwalk can't attack." (Stormtide Leviathan) -> { kind: 'without',
 * keywords }; "Creatures with flying can't attack you or planeswalkers you
 * control." (Sandwurm Convergence) -> { kind: 'with', keywords }.
 */
export const keywordAttackRestrictionOf = line => {
  const s = norm(line);
  // EDHREC cluster 502 — Ensnaring Bridge: "Creatures with power greater than
  // the number of cards in your hand can't attack." (its controller's hand).
  if (/^creatures with power greater than the number of cards in your hand can't attack$/i.test(s)) return { kind: 'powerOverHand' };
  const without = /^creatures without ([a-z ]+?) can't attack$/i.exec(s);
  if (without) return { kind: 'without', keywords: without[1].toLowerCase().split(/\s+or\s+/).map(k => k.trim()).filter(Boolean) };
  const withKw = /^creatures with ([a-z ]+?) can't attack you or planeswalkers you control$/i.exec(s);
  if (withKw) return { kind: 'with', keywords: withKw[1].toLowerCase().split(/\s+or\s+/).map(k => k.trim()).filter(Boolean) };
  // EDHREC cluster 391 — a creature type ("Inklings can't attack you …",
  // Combat Calligrapher), a name ("Creatures named Lightning Rager …", Rite of
  // the Raging Storm) and the creatures its controller's Auras enchant
  // (Eriette of the Charmed Apple).
  const named = /^creatures named (.+?) can't attack you or planeswalkers you control$/i.exec(s);
  if (named) return { kind: 'named', name: named[1].trim() };
  if (/^each creature that's enchanted by an aura you control can't attack you or planeswalkers you control$/i.test(s)) return { kind: 'enchantedByYourAura' };
  const typed = /^([A-Z][a-z]+) can't attack you or planeswalkers you control$/.exec(s);
  if (typed && typed[1] !== 'Creatures') return { kind: 'subtype', subtype: typed[1].replace(/ves$/, 'f').replace(/ies$/, 'y').replace(/s$/, '') };
  return null;
};

/** "Each opponent can't block with more than one creature this combat." (Mirri's attack trigger) */
export const blockLimitThisCombatOf = line => {
  const m = /^each opponent can't block with more than (one|two|three) creatures? this combat$/i.exec(norm(line));
  return m ? { max: COUNT[m[1].toLowerCase()] } : null;
};

/** "This creature can't be blocked except by three or more creatures." (Pathrazer of Ulamog, Troll of Khazad-dûm) -> N */
export const minBlockersOf = line => {
  const m = /^this creature can't be blocked except by (two|three|four) or more creatures$/i.exec(norm(line));
  return m ? COUNT[m[1].toLowerCase()] : null;
};

/** "This creature can block only creatures with flying." (Brazen Borrower) */
export const blocksOnlyFlyingOf = line => /^this creature can block only creatures with flying$/i.test(norm(line));

/**
 * EDHREC cluster 535 — "This creature must be blocked if able." (The Foretold
 * Soldier; "Maarika, Brutal Gladiator must be …", "Raphael must be …" by
 * name) -> {}; "As long as Frodo Baggins is your Ring-bearer, it must be
 * blocked if able." -> { when: 'ringBearer' }; "As long as Enkira is
 * equipped, it must be blocked if able." -> { when: 'equipped' }. A
 * requirement on the defending player (CR 509.1c), read by
 * blockRequirements.js.
 */
export const mustBeBlockedOf = (line, card) => {
  const s = norm(String(line || '').replace(/\([^)]*\)/g, ''));
  const when = /^as long as (.+?) is (your ring-bearer|equipped), it must be blocked if able$/i.exec(s);
  if (when) return namesSelf(when[1], card) ? { when: /ring/i.test(when[2]) ? 'ringBearer' : 'equipped' } : null;
  const plain = /^(.+?) must be blocked if able$/i.exec(s);
  return plain && (namesSelf(plain[1], card) || /^this (?:creature|token)$/i.test(plain[1].trim())) ? {} : null;
};

/**
 * EDHREC cluster 535 — "This creature can't attack or block alone." (Loyal
 * Pegasus, Mogg Flunkies) -> { attack, block }; "… can't attack alone."
 * (Bonded Construct), "… can't block alone." (Craven Hulk). Checked against
 * the whole declaration (CR 506.5): engine/attackers.js and
 * engine/blockRequirements.js.
 */
export const aloneRestrictionOf = line => {
  const m = /^this (?:creature|token) can't (attack or block|attack|block) alone$/i.exec(norm(String(line || '').replace(/\([^)]*\)/g, '')));
  return m ? { attack: !/^block$/i.test(m[1]), block: !/^attack$/i.test(m[1]) } : null;
};
export const aloneRestrictionsOf = card => String(card?.rulesText || '').split('\n').map(aloneRestrictionOf).filter(Boolean);

export const combatLimitClause = (line, card) => !!attackLimitOf(line, card) || !!blockLimitOf(line) || !!keywordAttackRestrictionOf(line) ||
  !!minBlockersOf(line) || blocksOnlyFlyingOf(line) || !!mustBeBlockedOf(line, card) || !!aloneRestrictionOf(line);
