// EDHREC cluster 274 — mana that remembers how it was spent. A mana ability
// whose production carries a rider for the spell it pays for:
//   "If that mana is spent on a creature spell, it gains haste."
//                                       (Hall of the Bandit Lord, Arena of Glory)
//   "If that mana is spent on a Dragon creature spell, it gains haste until
//    end of turn."                                (Carnelian Orb of Dragonkind)
//   "If that mana is spent on an instant or sorcery spell, that spell can't
//    be countered."                               (Boseiju, Who Shelters All)
//   "When that mana is spent to cast a red instant or sorcery spell, copy
//    that spell and you may choose new targets for the copy."
//                                (Pyromancer's Goggles, Primal Wellspring)
//   "When that mana is spent to cast a creature spell that shares a creature
//    type with your commander, scry 1."            (Path of Ancestry)
//   "If this mana is spent to cast a creature spell, that creature enters
//    with an additional +1/+1 counter on it."      (Biophagus)
//
// The rider rides the mana: a floating lot (mutations.js ADD_MANA) or a
// source the payment solver taps (services/rules.js), and the cast that
// spends it reads it (events.js pushSpellToStack). A LEAF: imports nothing.

// A colour is kept as its word ("red"): engine/colors.js cardColors names colours so.
const spellFilter = (color, subtype, types) => ({
  types, ...(color ? { color: color.toLowerCase() } : {}), ...(subtype ? { subtype } : {})
});

/** The rider one sentence after a mana ability's "Add …", or null. */
export const spentRiderOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  let m = s.match(/^If (?:that|this) mana is spent (?:on|to cast) an? (?:([A-Z][a-z]+) )?creature spell, (?:it|that creature) gains haste(?: until end of turn)?$/);
  if (m) return { kind: 'haste', filter: spellFilter(null, m[1] || null, ['creature']) };
  m = s.match(/^If (?:that|this) mana is spent (?:on|to cast) an instant or sorcery spell, that spell can['’]t be countered$/i);
  if (m) return { kind: 'uncounterable', filter: spellFilter(null, null, ['instant', 'sorcery']) };
  m = s.match(/^When (?:that|this) mana is spent to cast an? (?:(white|blue|black|red|green) )?instant or sorcery spell, copy that spell and you may choose new targets for the copy$/i);
  if (m) return { kind: 'copy', filter: spellFilter(m[1] || null, null, ['instant', 'sorcery']) };
  m = s.match(/^When (?:that|this) mana is spent to cast a creature spell that shares a creature type with your commander, scry (\d+)$/i);
  if (m) return { kind: 'scry', amount: Number(m[1]), filter: { types: ['creature'], sharesCommanderType: true } };
  m = s.match(/^If (?:that|this) mana is spent to cast a creature spell, that creature enters with an additional \+1\/\+1 counter on it$/i);
  if (m) return { kind: 'entryCounter', filter: spellFilter(null, null, ['creature']) };
  // The same sentence about another spell or with another payoff: "When you
  // spend this mana to cast your commander, scry X, …" (Study Hall), "… a
  // spell with mana value 6 or greater, draw a card" (Gilanra), "If that mana
  // is spent on a multicolored creature spell, …" (Guildmages' Forum).
  m = s.match(/^(?:If|When) (?:(?:that|this) mana is spent (?:on|to cast)|you spend (?:that|this) mana to cast) (your commander|an? [^,]+?), (.+)$/i);
  const filter = m && spentSpellFilter(m[1]), payoff = filter && spentPayoff(m[2]);
  return payoff ? { ...payoff, filter } : null;
};
const spentSpellFilter = (phrase) => {
  if (/^your commander$/i.test(phrase)) return { types: ANY_SPELL, commander: true };
  const big = phrase.match(/^an? spell with mana value (\d+) or greater$/i);
  if (big) return { types: ANY_SPELL, minManaValue: Number(big[1]) };
  const m = phrase.match(/^an? (?:(multicolored) |non-([A-Z][a-z]+) |([A-Z][a-z]+) )?creature spell$/);
  return m && { types: ['creature'], ...(m[1] ? { multicolored: true } : {}), ...(m[2] ? { notSubtype: m[2] } : {}), ...(m[3] ? { subtype: m[3] } : {}) };
};
const CASTS = "the number of times it['\u2019]s been cast from the command zone this game";
const spentPayoff = (text) => {
  if (/^(?:it|that creature) enters with an additional \+1\/\+1 counter on it$/i.test(text)) return { kind: 'entryCounter' };
  if (new RegExp(`^it enters with a number of additional \\+1/\\+1 counters on it equal to ${CASTS}$`, 'i').test(text)) return { kind: 'entryCounter', amount: 'commanderCasts' };
  if (new RegExp(`^scry X, where X is ${CASTS}$`, 'i').test(text)) return { kind: 'scry', amount: 'commanderCasts' };
  if (/^draw a card$/i.test(text)) return { kind: 'draw', amount: 1 };
  const m = text.match(/^(?:scry (\d+)|you gain (\d+) life)$/i);
  return m && { kind: m[1] ? 'scry' : 'life', amount: Number(m[1] || m[2]) };
};

/** "Add …. <rider>" — the production sentence and its rider, or null. */
export const splitSpentRider = (text) => {
  // Reminder text is never rules text (Path of Ancestry's scry reminder).
  // (A reader that trimmed the line's final ")" leaves the reminder unclosed.)
  const m = String(text || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*\([^)]*$/, '').trim().match(/^(.+?\.)\s+((?:If|When) (?:(?:that|this) mana is spent|you spend (?:that|this) mana) .+?)\.?$/i);
  const rider = m && spentRiderOf(m[2]);
  return rider ? { production: m[1], rider } : null;
};

// "Spend this mana only to cast <spells>, and that spell can't be countered"
// (Cavern of Souls, Delighted Halfling): the restriction narrows where the
// mana may go, so the rider takes whichever spell it pays for.
const ANY_SPELL = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'battle', 'kindred'];
export const restrictedUncounterableRider = (text) =>
  /\bspend this mana only to cast [^.]+?, and that spell can['’]t be countered\b/i.test(String(text || ''))
    ? { kind: 'uncounterable', filter: { types: ANY_SPELL } } : null;

// EDHREC cluster 541 — "Whenever you cast a permanent spell using mana
// produced by Tecutlan, …" (Tecutlan, the Searing Rift; Barracks of the
// Thousand): every mana the permanent produces remembers the permanent, and
// the cast that spends it carries the record (`castManaRiders`) for that
// permanent's own cast trigger to read (abilityTriggers.js triggerMatches).
// Nothing happens as the spell is cast; the trigger is the permanent's.
const PRODUCED_BY = /(?:^|\n)whenever you cast an? [^,\n]*?spell using mana produced by [^,\n]+,/i;
/** The rider on all of `card`'s mana when it prints such a trigger, or null. */
export const producedManaRider = (card) =>
  card?.instanceId && PRODUCED_BY.test(String(card.rulesText || '')) ? { kind: 'producedBy', sourceId: card.instanceId, filter: { types: ANY_SPELL } } : null;
/** The rider a mana ability of `source` puts on its mana: the line's own, else the permanent's. */
export const manaAbilityRider = (ability, source) => ability?.effects?.find(e => e.spentRider)?.spentRider || producedManaRider(source);
/** Did the cast `spell` spend mana `source` produced? */
export const spentManaProducedBy = (spell, source) =>
  !!source?.instanceId && (spell?.castManaRiders || []).some(r => r.kind === 'producedBy' && r.sourceId === source.instanceId);

/**
 * Does `rider` apply to the cast `spell`? `typeLine`, `colors` and
 * `creatureTypes` are the spell's; `commanderTypes` the caster's
 * commanders' creature types (Path of Ancestry), when the caller knows them.
 */
export const spentRiderApplies = (rider, { typeLine = '', colors = [], creatureTypes = [], commanderTypes = [], manaValue = 0, isCommander = false } = {}) => {
  const f = rider?.filter;
  if (!f) return false;
  const line = String(typeLine).toLowerCase();
  if (!f.types.some(t => new RegExp(`\\b${t}\\b`).test(line))) return false;
  if (f.color && !colors.includes(f.color)) return false;
  if ((f.commander && !isCommander) || (f.multicolored && colors.length < 2) || (f.minManaValue && !(manaValue >= f.minManaValue))) return false;
  if (f.notSubtype && creatureTypes.some(t => t.toLowerCase() === f.notSubtype.toLowerCase())) return false;
  if (f.subtype && !creatureTypes.some(t => t.toLowerCase() === f.subtype.toLowerCase())) return false;
  if (f.sharesCommanderType && !creatureTypes.some(t => commanderTypes.some(c => c.toLowerCase() === t.toLowerCase()))) return false;
  return true;
};
