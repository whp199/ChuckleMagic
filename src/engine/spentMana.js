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
  return null;
};

/** "Add …. <rider>" — the production sentence and its rider, or null. */
export const splitSpentRider = (text) => {
  // Reminder text is never rules text (Path of Ancestry's scry reminder).
  // (A reader that trimmed the line's final ")" leaves the reminder unclosed.)
  const m = String(text || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*\([^)]*$/, '').trim().match(/^(.+?\.)\s+((?:If|When) (?:that|this) mana is spent .+?)\.?$/i);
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
export const spentRiderApplies = (rider, { typeLine = '', colors = [], creatureTypes = [], commanderTypes = [] } = {}) => {
  const f = rider?.filter;
  if (!f) return false;
  const line = String(typeLine).toLowerCase();
  if (!f.types.some(t => new RegExp(`\\b${t}\\b`).test(line))) return false;
  if (f.color && !colors.includes(f.color)) return false;
  if (f.subtype && !creatureTypes.some(t => t.toLowerCase() === f.subtype.toLowerCase())) return false;
  if (f.sharesCommanderType && !creatureTypes.some(t => commanderTypes.some(c => c.toLowerCase() === t.toLowerCase()))) return false;
  return true;
};
