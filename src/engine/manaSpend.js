// What mana with "Spend this mana only …" may pay for (CR 106.6), when the
// sentence names more than a card type: "to cast a Vampire spell" (Voldaren
// Estate), "to cast an Ally spell or activate an ability of an Ally source"
// (Jasmine Dragon Tea Shop), "on costs that contain {X}" (Elementalist's
// Palette). The text becomes a list of uses, any one of which will do:
//   { spell: what }    a spell that is all of `what`,
//   { ability: what }  an activated ability, its source (or permanent) `what`,
//   { cost: 'X'|'C' }  a cost with that symbol in it,
//   { other: text }    something no payment names yet (turning a permanent face
//                      up, unlocking a door): never satisfied, and `manaSpendRead`
//                      tells the coverage report so.
// A word nobody knows leaves the whole sentence unread (null).
import { CREATURE_TYPES, creatureTypeNames } from './creatureTypeEffects';
import { cardColors } from './colors';
import { creatureSpellTypeLine } from './continuousTypes';
import { effectiveTypeLine } from './replacements';

const CARD_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'kindred', 'land', 'planeswalker', 'sorcery'];
const SUPERTYPES = ['basic', 'legendary', 'snow'];
const OTHER_SUBTYPES = ['aura', 'background', 'class', 'equipment', 'lesson', 'omen', 'room', 'saga', 'shrine', 'vehicle'];
const OUTLAWS = ['assassin', 'mercenary', 'pirate', 'rogue', 'warlock'];
// Read when first asked: the catalog may load after this module.
let creatureWords = null;
const isCreatureWord = word => (creatureWords ||= new Set(CREATURE_TYPES.map(t => t.toLowerCase()))).has(word);

const COLORS_IN_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5 };
const LIST = /\s*,\s*(?:(?:and\/or|and|or)\s+)?|\s+(?:and\/or|and|or)\s+/i;
const CLAUSE = /(?:\s*,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+)(?=(?:to\s+)?(?:cast|activate|turn|unlock|foretell|pay|gain)\b)/i;

const singular = word => [word, word.replace(/ves$/, 'f'), word.replace(/ies$/, 'y'), word.replace(/s$/, '')];
const typeWord = word => {
  if (word === 'outlaw' || word === 'outlaws') return 'outlaw';
  return singular(word).find(w => CARD_TYPES.includes(w) || SUPERTYPES.includes(w) || OTHER_SUBTYPES.includes(w) || isCreatureWord(w)) || null;
};
/** "colorless Eldrazi", "noncreature", "Chandra planeswalker" — or null. */
export const kindOf = phrase => {
  const out = {};
  const words = phrase.toLowerCase().replace(/\btime lord(s?)\b/g, 'time_lord').split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const word = words[i].replace('_', ' ');
    if (/^colou?rless$/.test(word)) out.colorless = true;
    else if (/^multicolou?red$/.test(word)) out.colorsAtLeast = 2;
    else if (word.startsWith('non') && typeWord(word.slice(3))) out.not = [...(out.not || []), typeWord(word.slice(3))];
    else if (typeWord(word)) out.types = [...(out.types || []), typeWord(word)];
    else if (words[i + 1] === 'planeswalker') out.types = [...(out.types || []), word];
    else return null;
  }
  return out;
};

const QUALIFIERS = [
  [/^of the chosen type$/i, () => ({ chosenType: true })],
  [/^with mana value (\d+)([+-])$/i, m => ({ manaValue: { [m[2] === '+' ? 'min' : 'max']: Number(m[1]) } })],
  [/^with \{X\} in (?:its|their) mana costs?$/i, () => ({ xInCost: true })],
  [/^that['’]s one\+ colou?rs without \{X\} in its mana cost$/i, () => ({ colorsAtLeast: 1, xInCost: false })],
  [/^with exactly (one|two|three|four|five) colou?rs?$/i, m => ({ colorsExactly: COLORS_IN_WORDS[m[1].toLowerCase()] })],
  [/^with no abilities$/i, () => ({ noAbilities: true })],
  [/^with (devoid)$/i, m => ({ keyword: m[1].toLowerCase() })],
  [/^that has (freerunning)$/i, m => ({ keyword: m[1].toLowerCase() })],
  [/^with (flashback) from a graveyard$/i, m => ({ keyword: m[1].toLowerCase(), from: ['graveyard'] })],
  [/^from (?:exile)$/i, () => ({ from: ['exile'] })],
  [/^from your graveyard$/i, () => ({ from: ['graveyard'] })],
  [/^from anywhere other than your hand$/i, () => ({ notFrom: 'hand' })],
  [/^you don['’]t own$/i, () => ({ notOwned: true })],
];
const spellOf = item => {
  const m = item.trim().match(/^(?:an? )?(.*?)\s*(\bspells?\b)?\s*((?:with|from|that|of the chosen|you don['’]t)\b.*)?$/i);
  if (!m || (!m[1] && !m[2])) return null;
  if (/^kicked$/i.test(m[1]) && !m[3]) return { kicked: true };
  const kind = kindOf(m[1]);
  if (!kind) return null;
  if (!m[3]) return kind;
  const found = QUALIFIERS.map(([re, make]) => [m[3].match(re), make]).find(([hit]) => hit);
  return found ? { ...kind, ...found[1](found[0]) } : null;
};
const abilityOf = item => {
  const m = item.trim().match(/^(?:an? )?(.*?)\s*\b(sources?|permanents?)?\s*(of the chosen type)?$/i);
  const kind = m && kindOf(m[1]);
  return kind && (m[1] || m[2]) ? { ...kind, ...(m[3] ? { chosenType: true } : {}), ...(/^source/i.test(m[2] || '') ? {} : { permanent: true }) } : null;
};

const allOrNull = list => list.length && list.every(Boolean) ? list : null;
const clauseUses = clause => {
  const text = clause.trim().replace(/^to\s+/i, '');
  let m = text.match(/^cast (.+)$/i);
  if (m) return allOrNull(m[1].replace(/\bmana value (\d+) or (greater|less)\b/gi, (_, n, way) => `mana value ${n}${way.toLowerCase() === 'greater' ? '+' : '-'}`)
    .replace(/\bone or more colou?rs\b/i, 'one+ colors').split(LIST).map(item => { const spell = spellOf(item); return spell && { spell }; }));
  if (/^activate (?:an ability|abilities)$/i.test(text)) return [{ ability: {} }];
  m = text.match(/^activate (?:an )?(equip|power-up) abilit(?:y|ies)$/i);
  if (m) return [{ ability: { named: m[1].toLowerCase() } }];
  if (/^gain a class level$/i.test(text)) return [{ ability: { types: ['class'], permanent: true, named: 'level' } }];
  m = text.match(/^activate (?:an ability|abilities) of (.+)$/i);
  if (m) return allOrNull(m[1].split(LIST).map(item => { const ability = abilityOf(item); return ability && { ability }; }));
  m = text.match(/^pay a cost that contains \{(X|C)\}$/i);
  if (m) return [{ cost: m[1].toUpperCase() }];
  return /^(?:turn|unlock|foretell|pay)\b/i.test(text) ? [{ other: text }] : null;
};
/** The uses after "Spend this mana only", or null when a part of it is not known. */
export const manaSpendUses = phrase => {
  const text = String(phrase || '').trim().replace(/,\s*and that spell can['’]t be countered$/i, '');
  const costs = text.match(/^on costs that contain \{(X|C)\}$/i);
  if (costs) return [{ cost: costs[1].toUpperCase() }];
  const clauses = text.split(CLAUSE).map(clauseUses);
  return allOrNull(clauses) && clauses.flat();
};
/** Every use named is one a payment can recognise. */
export const manaSpendRead = restriction => !restriction || (!restriction.unreadable && !(restriction.uses || []).some(use => use.other));

const isType = (word, line, creatureTypes) => word === 'outlaw' ? OUTLAWS.some(w => isType(w, line, creatureTypes))
  : new RegExp(`(?:^|[^a-z-])${word}(?![a-z-])`, 'i').test(line) || creatureTypes().includes(word);
const hasLine = (card, keyword) => new RegExp(`(?:^|\\n|, )${keyword}\\b`, 'i').test(card.rulesText || '') || (card.keywords || []).some(k => String(k).toLowerCase() === keyword);
export const kindHolds = (what, card, line, source, ctx) => {
  // A changeling is every creature type (CR 702.73a).
  const creatureTypes = () => creatureTypeNames(card, ctx.staticsMap).map(t => t.toLowerCase());
  const is = word => isType(word, line, creatureTypes);
  const colors = cardColors(card, ctx.staticsMap).size;
  return (what.types || []).every(is) && !(what.not || []).some(is) &&
    (!what.colorless || colors === 0) && (!what.colorsAtLeast || colors >= what.colorsAtLeast) && (!what.colorsExactly || colors === what.colorsExactly) &&
    (!what.chosenType || (!!source?.chosenType && is(String(source.chosenType).toLowerCase())));
};
const spellHolds = (what, spell, source, ctx) => {
  const xs = (String(spell.manaCost || '').match(/\{X\}/gi) || []).length;
  const value = (Number(spell.cmc) || 0) + xs * (Number(ctx.xValue) || 0);
  return kindHolds(what, spell, creatureSpellTypeLine(spell, ctx), source, ctx) &&
    (what.xInCost === undefined || what.xInCost === xs > 0) &&
    (!what.manaValue || (value >= (what.manaValue.min ?? 0) && value <= (what.manaValue.max ?? Infinity))) &&
    (!what.keyword || hasLine(spell, what.keyword)) && (!what.noAbilities || !String(spell.rulesText || '').trim()) &&
    (!what.kicked || !!spell.isKicked || Number(spell.timesKicked) > 0) &&
    (!what.from || what.from.includes(ctx.castFrom)) && (!what.notFrom || (!!ctx.castFrom && ctx.castFrom !== what.notFrom)) &&
    (!what.notOwned || (!!ctx.payer && !!spell.owner && spell.owner !== ctx.payer));
};
const NAMED_ABILITY = { equip: /^equip\b/i, 'power-up': /^power-up\b/i, level: /^(?:\{[^}]+\})+: level \d/i };
const abilityHolds = (what, source, ctx) => {
  const card = ctx.abilitySource;
  if (!card || (what.permanent && !(ctx.battlefield || []).some(c => !c.phasedOut && c.instanceId === card.instanceId))) return false;
  if (what.named && !NAMED_ABILITY[what.named].test(String(ctx.ability?.raw || '').trim())) return false;
  return kindHolds(what, card, effectiveTypeLine(card, ctx.staticsMap), source, ctx);
};
/** May the mana pay for this spell, or for the ability `ctx.abilitySource` activates? */
export const manaSpendAllows = (uses, spell, source, ctx = {}) => uses.some(use =>
  use.cost ? !!(use.cost === 'X' ? ctx.costHasX : ctx.costHasC)
    : use.spell ? !!spell && spellHolds(use.spell, spell, source, ctx)
      : use.ability ? !spell && abilityHolds(use.ability, source, ctx) : false);
/** Could it also pay an activation cost on the way to a spell it may not pay for? */
export const spendsOnAbilities = restriction => !!restriction && (!!restriction.abilitiesAllowed || (restriction.uses || []).some(use => use.ability));
