// EDHREC cluster 143 — activated abilities granted in quotation marks. The
// ability belongs to the permanent that has it: compiled as that permanent
// (abilities.js `compileAbilities(card, statics)`), paid and activated by its
// controller, and gone the moment the grant is.
//
//   attached: "Equipped creature has "{3}, {Q}: This creature gets +2/+2 until
//             end of turn."" (Umbral Mantle); Thornbite Staff's "{2}, {T}:
//             This creature deals 1 damage to any target" beside a trigger.
//   class:    "Lands you control have "{T}: Create a Treasure token.""
//             (Bootleggers' Stash); "Other Zombies have "{B}: Regenerate this
//             permanent."" (Zombie Master — every other Zombie, any seat; an
//             irregular plural too, "Other Elves have …").
//
// Only a quote shaped cost: effect whose cost is symbols ({B}, {T}, {Q}, {2})
// is read here, and never a mana ability (those ride `manaGrants`, which the
// mana solver reads). The legacy tap-to-damage reader keeps its exact shape
// (attachedDamageAbility.js); this reader skips it so nothing is granted twice.
import { attachedDamageAbility } from './attachedDamageAbility';
import { rememberText } from './rememberedReads';

// EDHREC cluster 223 — a run of symbols too ("{1}{U}: …", Deadeye Navigator), not only a comma list.
const COST = String.raw`\{[^}]+\}(?:,?\s*\{[^}]+\})*`;
const ACTIVATED_QUOTE = new RegExp(String.raw`^(${COST}): (?!add\b)(.+)$`, 'i');
const clean = line => String(line || '').replace(/[“”]/g, '"').replace(/\([^)]*\)/g, '').trim();
const quotesOf = text => [...text.matchAll(/"([^"]+)"/g)].map(m => m[1].trim().replace(/\.?$/, '.'));

/** The activated quotes an Aura or Equipment line gives its creature. */
export const attachedActivatedGrantsOf = (line) => {
  const text = clean(line);
  // EDHREC cluster 379 — or its land (Squirrel Nest: "Enchanted land has …").
  if (!/^(?:equipped|enchanted) (?:creature|land) (?:gets [+-]\d+\/[+-]\d+ and )?has "/i.test(text) || attachedDamageAbility(text)) return [];
  return quotesOf(text).filter(q => ACTIVATED_QUOTE.test(q));
};

/** The kind of permanent an attached grant's host must be: "creature" or "land". */
export const attachedGrantHostKind = (line) => /^(?:equipped|enchanted) land\b/i.test(clean(line)) ? 'land' : 'creature';

/**
 * A class grant: { subject, type?, quote } — "lands you control", "creatures
 * you control", or "other <Type>s" (every other permanent of that creature
 * type, whoever controls it).
 */
/**
 * EDHREC cluster 546 — an anthem that also grants a quoted activated ability
 * (Homura's Essence: Creatures you control get +2/+2 and have flying and
 * "{R}: This creature gets +1/+0 until end of turn."), as the two lines it
 * says: the anthem with its keywords, and the class grant. Null for any
 * other line.
 */
export const anthemWithQuoteOf = (line) => {
  const m = clean(line).match(/^([Cc]reatures you control) (get [+-]\d+\/[+-]\d+ and have [a-z ,]+?) and ("[^"]+")\.?$/);
  return m && ACTIVATED_QUOTE.test(m[3].slice(1, -1).trim()) ? { anthem: `${m[1]} ${m[2]}.`, grant: `${m[1]} have ${m[3]}` } : null;
};

export const classActivatedGrantOf = rememberText((line) => {
  const text = anthemWithQuoteOf(line)?.grant || clean(line);
  const m = text.match(/^([Ll]ands you control|[Cc]reatures you control|[Oo]ther ([A-Z][\w-]+)) have "([^"]+)"\.?$/);
  // EDHREC cluster 335 — "All Slivers have …" (Gemhide Sliver: every player's)
  // and "Sliver creatures you control have …" (Manaweft Sliver), the source too.
  // EDHREC cluster 379 — and a bare plural, "Squirrels you control have …"
  // (The Odd Acorn Gang): that type's creatures its controller controls.
  // "White creatures you control have …" (Resplendent Mentor): those of the color.
  const colored = !m && text.match(/^(White|Blue|Black|Red|Green) creatures you control have "([^"]+)"\.?$/);
  if (colored) return ACTIVATED_QUOTE.test(colored[2].trim())
    ? { subject: 'creatures you control', color: colored[1].toLowerCase(), quote: colored[2].trim().replace(/\.?$/, '.') } : null;
  const typed = !m && text.match(/^(?:[Aa]ll ([A-Z][\w-]+)s|([A-Z][\w-]+) creatures you control|(?!(?:Artifacts|Enchantments|Planeswalkers|Permanents|Tokens|Spells|Battles)\b)([A-Z][\w-]+) you control) have "([^"]+)"\.?$/);
  if (typed && ACTIVATED_QUOTE.test(typed[4].trim()))
    return { subject: typed[1] ? 'allType' : 'ownType', type: typed[1] || typed[2] || typed[3], quote: typed[4].trim().replace(/\.?$/, '.') };
  if (!m || !ACTIVATED_QUOTE.test(m[3].trim())) return null;
  return { subject: m[2] ? 'otherType' : m[1].toLowerCase(), ...(m[2] ? { type: m[2] } : {}), quote: m[3].trim().replace(/\.?$/, '.') };
});

// EDHREC cluster 542 — loyalty abilities granted to a class: Planeswalkers you
// control have "[0]: Proliferate" and "[−12]: Take an extra turn after this
// one." (Ichormoon Gauntlet). Each quote comes back as the loyalty line a
// planeswalker prints ("0: Proliferate."), so it compiles as that
// planeswalker's own loyalty ability — one activation a turn among all of
// its loyalty abilities, at sorcery speed (CR 606.3). Null unless every quote
// is a loyalty ability.
const LOYALTY_QUOTE = /^\[([+−–-]?(?:\d+|X))\]: (.+)$/;
export const classLoyaltyGrantsOf = (line) => {
  const text = clean(line);
  const m = text.match(/^planeswalkers you control have ("[^"]+"(?:(?:,| and|, and) "[^"]+")*)\.?$/i);
  if (!m) return null;
  const quotes = [...m[1].matchAll(/"([^"]+)"/g)].map(q => q[1].trim().match(LOYALTY_QUOTE));
  if (!quotes.length || quotes.some(q => !q)) return null;
  return quotes.map(q => `${q[1]}: ${q[2].replace(/\.?$/, '.')}`);
};

// A plural creature type's singular candidates, as the statics' subject
// reader tries them: "Zombies" → zombie, "Elves" → elf, "Allies" → ally,
// "Merfolk" → merfolk.
const singulars = (word) => {
  const w = String(word || '').toLowerCase();
  return [w, ...(w.endsWith('ves') ? [`${w.slice(0, -3)}f`] : []), ...(w.endsWith('ies') ? [`${w.slice(0, -3)}y`] : []),
    ...(w.endsWith('s') ? [w.slice(0, -1)] : [])];
};

/** The ids of the permanents a class grant reaches, for the stamp. */
export const classGrantReaches = (grant, source, sourceSide, target, targetSide, typeLine, creatureTypes) => {
  if (!target || target.phasedOut || target.instanceId === source.instanceId && grant.subject === 'otherType') return false;
  if (grant.subject === 'lands you control') return targetSide === sourceSide && /\bland\b/i.test(typeLine);
  if (grant.subject === 'creatures you control') return targetSide === sourceSide && /\bcreature\b/i.test(typeLine);
  if (grant.subject === 'otherType') return target.instanceId !== source.instanceId &&
    creatureTypes.some(t => singulars(grant.type).includes(t.toLowerCase()));
  if (grant.subject === 'allType') return creatureTypes.some(t => singulars(grant.type).includes(t.toLowerCase()));
  if (grant.subject === 'ownType') return targetSide === sourceSide && /\bcreature\b/i.test(typeLine) &&
    creatureTypes.some(t => singulars(grant.type).includes(t.toLowerCase()));
  return false;
};
