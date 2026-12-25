// The one place that decides whether a trigger phrase ("Whenever a Goblin you
// control attacks while you control a creature with power 4 or greater") is
// fully understood. A phrase is read word by word into clauses: an event, its
// subject with every adjective and qualifier, what the event happened to, and
// each condition after it. Every piece the grammar takes is one that
// engine/triggerChecks.js enforces against the event; whatever words are left
// over make the trigger UNREAD, and an unread trigger is never carried out as
// if its condition were true (CR 603.1, 603.4). The check is positive: it lists
// what is known, never what is suspicious, so a wording nobody has seen yet is
// refused as well. A leaf: it reads text only.
import catalog from './creatureTypes.json';
import { selfNamesOf } from './cardNames';

const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fifteen: 15, twenty: 20 };
const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10 };
const NUM = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|twenty|\\d+)';
const ORD = '(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)';
const num = w => NUMBERS[w] ?? Number(w);

// ---- Words that name a kind of object ----
const CARD_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'instant', 'kindred', 'land', 'planeswalker', 'sorcery'];
const OTHER_SUBTYPES = ('attraction blood clue contraption equipment food fortification gold incubator infinity junk lander map powerstone spacecraft stone treasure vehicle ' +
  'aura background cartouche case class curse plan role room rune saga shard shrine ' +
  'plains island swamp mountain forest cave cloud desert gate lair locus mine planet power-plant sphere tower town ' +
  'book bobblehead communicator android ferengi betazoid trill bajoran cardassian romulan tribble el-aurian talaxian ocampa ' +
  "urza's adventure arcane chorus lesson omen trap siege " +
  'ajani aminatou angrath arlinn calix comet dack ellywick elminster estrid guff jared minsc nixilis quintorius sivitri szat vronos ashiok basri bolas chandra dakkon daretti davriel dihada domri dovin elspeth freyalise garruk gideon grist huatli jace jaya jeska kaito karn kasmina kaya kiora koth liliana lolth lukka mordenkainen nahiri narset nissa niko oko ral rowan saheeli samut sarkhan serra sorin tamiyo tasha teferi teyo tezzeret tibalt tyvar ugin urza venser vivien vraska will windgrace wrenn xenagos yanggu yanling zariel').split(' ');
const plurals = t => /s$/.test(t) ? [t, `${t}es`] : /mouse$/.test(t) ? ['mice', 'mouses'] : /ox$/.test(t) ? ['oxen', 'oxes'] :
  [`${t}s`, ...(/(?:x|ch|sh|z)$/.test(t) ? [`${t}es`] : []), ...(/fe?$/.test(t) ? [t.replace(/fe?$/, 'ves')] : []), ...(/[^aeiou]y$/.test(t) ? [t.replace(/y$/, 'ies')] : []), ...(/us$/.test(t) ? [t.replace(/us$/, 'i')] : [])];
const SUBTYPE = new Map();
for (const t of [...catalog.types.map(t => t.toLowerCase()), ...OTHER_SUBTYPES]) { SUBTYPE.set(t, t); }
for (const t of [...SUBTYPE.keys()]) for (const p of plurals(t)) if (!SUBTYPE.has(p)) SUBTYPE.set(p, t);
/** Is this a printed subtype the grammar has a word for? */
export const knownSubtype = w => SUBTYPE.has(String(w).toLowerCase());
const TYPE = new Map(CARD_TYPES.flatMap(t => [[t, t], [t === 'sorcery' ? 'sorceries' : `${t}s`, t]]));
const COLORS = ['white', 'blue', 'black', 'red', 'green'];

// A keyword an object may be asked to have. Each is one the engine can look up.
const KEYWORD = '(?:doctor\'s companion|first strike|double strike|deathtouch|defender|flying|haste|hexproof|indestructible|infect|lifelink|menace|reach|shadow|skulk|toxic|trample|vigilance|flash|flanking|fear|intimidate|horsemanship|prowess|undying|persist|wither|decayed|changeling|flashback|cascade|convoke|delve|affinity|storm|bestow|disturb)';

/** One word that says something about an object, as the test that enforces it, or null. */
const wordTest = w => {
  if (/^permanents?$/.test(w)) return { t: 'permanent', noun: true };
  if (/^(?:spells?|cards?|sources?)$/.test(w)) return { t: 'any', noun: true, said: w.replace(/s$/, '') };
  if (/^tokens?$/.test(w)) return { t: 'token', noun: true };
  if (w === 'nontoken') return { t: 'token', not: true, spread: true };
  if (/^commanders?$/.test(w)) return { t: 'commander', noun: true };
  if (/^outlaws?$/.test(w)) return { t: 'outlaw', noun: true };
  if (TYPE.has(w)) return { t: 'type', v: TYPE.get(w), noun: true };
  if (SUBTYPE.has(w)) return { t: 'sub', v: SUBTYPE.get(w), noun: true };
  const non = /^non-?(.+)$/.exec(w)?.[1];
  if (non) {
    if (non === 'outlaw') return { t: 'outlaw', not: true };
    if (['legendary', 'basic', 'snow'].includes(non)) return { t: 'super', v: non, not: true };
    if (TYPE.has(non)) return { t: 'type', v: TYPE.get(non), not: true };
    if (COLORS.includes(non)) return { t: 'color', v: non, not: true };
    if (SUBTYPE.has(non)) return { t: 'sub', v: SUBTYPE.get(non), not: true };
    return null;
  }
  if (['legendary', 'basic', 'snow'].includes(w)) return { t: 'super', v: w };
  if (COLORS.includes(w)) return { t: 'color', v: w, hue: true };
  if (['colorless', 'multicolored', 'monocolored'].includes(w)) return { t: 'color', v: w, hue: true };
  if (['historic', 'modified', 'enchanted', 'equipped', 'face-down', 'goaded', 'suspected', 'saddled', 'attacking', 'blocking', 'tapped', 'untapped', 'renowned', 'double-faced', 'kicked'].includes(w)) return { t: w, ...(/^(?:un)?tapped$|ing$/.test(w) ? { spread: true } : {}) };
  return null;
};

// ---- Reading left to right ----
class Cursor {
  constructor(text) { this.rest = text; this.text = text; this.all = text.length; }
  said(from, to) { return this.text.slice(from, to).trim(); }
  /** How far into the phrase the reading is. */
  get at() { return this.all - this.rest.length; }
  eat(re) {
    const m = re.exec(this.rest);
    if (!m || m.index !== 0) return null;
    this.rest = this.rest.slice(m[0].length).replace(/^ +/, '');
    return m;
  }
  /** What `read` finds behind `re`, further on; nothing is taken. */
  ahead(re, read) { const held = this.rest, got = this.eat(re) && read(this); this.rest = held; return got || null; }
  /** Take what `read` takes, or put everything back. */
  attempt(read) { const held = this.rest, got = read(); if (got == null || got === false) { this.rest = held; return null; } return got; }
  get done() { return this.rest === ''; }
}
const WORD = /^[a-z][a-z'-]*(?![a-z'])/;
const word = c => c.attempt(() => {
  // "Time Lord" is the one creature type of two words.
  if (c.eat(/^time lords?\b/)) return { t: 'sub', v: 'time lord', noun: true };
  // "an attacking or blocking creature", "a white or blue instant": two words for one place.
  const pair = c.eat(/^(attacking|white|blue|black|red|green) or (blocking|white|blue|black|red|green)(?= [a-z])/);
  if (pair) { const of = [wordTest(pair[1]), wordTest(pair[2])]; return of[0].hue === of[1].hue ? { t: 'anyOf', of, hue: true } : null; }
  if (/^(?:attacking|blocking) ~|^enchanted player\b/.test(c.rest)) return null;
  const m = c.eat(WORD);
  return m && wordTest(m[0]);
});

/**
 * "[adjectives] noun [, noun, or noun]" as alternatives, each a list of tests
 * that must all hold. Null when the words cannot be read with one meaning.
 */
const nounList = c => {
  const items = [[]], joins = [], own = [false];
  let item = word(c);
  if (!item) return null;
  items[0].push(item);
  for (;;) {
    if ((item = word(c))) { items.at(-1).push(item); continue; }
    const next = c.attempt(() => {
      const join = c.eat(/^,? ?(?:and\/or|or) ?(another |an? )?|^, /);
      if (!join) return null;
      const first = word(c);
      return first && { join: /or/.test(join[0]) ? 'or' : ',', det: join[1]?.trim() || null, first };
    });
    if (!next) break;
    joins.push(next.join); items.push([next.first]); own.push(next.det);
  }
  // Commas alone pile up adjectives: "a noncreature, nonland card".
  if (joins.length && !joins.includes('or')) return joins.every(j => j === ',') && items.slice(0, -1).flat().every(t => !t.noun) ? { alts: [items.flat()] } : null;
  if (joins.length && (joins.at(-1) !== 'or' || joins.slice(0, -1).includes('or'))) return null;
  // "an Adventure instant or sorcery": either of them is an Adventure.
  items[0] = items[0].map((t, i, all) => t.t === 'sub' && ['adventure', 'arcane', 'lesson', 'omen'].includes(t.v) && all[i + 1]?.t === 'type' ? { ...t, noun: false, spread: true } : t);
  const last = items.at(-1);
  const alts = items.map((tests, i) => {
    // "a white or black creature": the noun at the end is each colour's.
    if (i < items.length - 1 && !tests.some(t => t.noun)) return last.at(-1).noun && last.length <= 2 ? [...tests, last.at(-1)] : null;
    // "a nontoken artifact or creature": the adjective in front is everyone's.
    if (i > 0 && !own[i] && items[0].some(t => t.noun)) {
      const lead = items[0].filter(t => !t.noun);
      // "A noncreature artifact or noncreature enchantment": each has its own.
      if (lead.length && lead.every(t => tests.some(own => JSON.stringify(own) === JSON.stringify(t)))) return tests;
      // "An enchanted creature or enchantment creature": each says its own noun.
      if (lead.length && tests.length > 1 && JSON.stringify(tests.at(-1)) === JSON.stringify(items[0].at(-1))) return tests;
      if (lead.some(t => !t.spread && !t.hue)) return null;
      return [...tests, ...lead.filter(t => t.spread)];
    }
    return tests;
  });
  if (alts.includes(null) || !alts.every(a => a.some(t => t.noun))) return null;
  return { alts, others: own.map(d => d === 'another') };
};

const COMPARE = { greater: 'min', less: 'max' };
/** What may follow the noun: whose it is, what it has, how big it is. */
const qualifiers = c => {
  const tests = [];
  let m;
  for (;;) {
    if (c.eat(/^(?:you control|under your control)\b/)) tests.push({ t: 'control', v: 'you' });
    else if (c.eat(/^(?:an opponent controls|your opponents control|you don't control)\b/)) tests.push({ t: 'control', v: 'other' });
    else if (c.eat(/^you own but don't control\b/)) tests.push({ t: 'own', v: 'you' }, { t: 'control', v: 'other' });
    else if (c.eat(/^enchanted player controls\b/)) tests.push({ t: 'control', v: 'enchantedPlayer' });
    else if (c.eat(/^you own or control\b/)) tests.push({ t: 'anyOf', of: [{ t: 'own', v: 'you' }, { t: 'control', v: 'you' }] });
    else if (c.eat(/^you own\b/)) tests.push({ t: 'own', v: 'you' });
    else if (c.eat(/^(?:an opponent owns|you don't own|owned by another player)\b/)) tests.push({ t: 'own', v: 'other' });
    else if (c.eat(/^they don't own\b/)) tests.push({ t: 'own', v: 'notController' });
    else if (c.eat(/^they control\b/)) tests.push({ t: 'control', v: 'actor' });
    else if (c.eat(/^other than ~/)) tests.push({ t: 'other' });
    else if ((m = c.eat(/^with (power|toughness|mana value) (\d+) or (greater|less)\b/))) tests.push({ t: 'number', stat: m[1], [COMPARE[m[3]]]: Number(m[2]) });
    else if ((m = c.eat(/^with (power|toughness|mana value) (\d+)\b(?! or|, )/))) tests.push({ t: 'number', stat: m[1], min: Number(m[2]), max: Number(m[2]) });
    else if ((m = c.eat(/^with base power and toughness (\d+)\/(\d+)/))) tests.push({ t: 'base', power: Number(m[1]), toughness: Number(m[2]) });
    else if (c.eat(/^with toughness greater than its power\b/)) tests.push({ t: 'compare', v: 'toughnessOverPower' });
    else if (c.eat(/^with power equal to its toughness\b/)) tests.push({ t: 'compare', v: 'powerIsToughness' });
    else if (c.eat(/^(?:each )?with power greater than its base power\b/)) tests.push({ t: 'compare', v: 'powerOverBase' });
    else if ((m = c.eat(/^with (power|toughness|mana value) (\d+(?:, \d+)*),? or (\d+)\b/))) tests.push({ t: 'number', stat: m[1], among: [...m[2].split(', '), m[3]].map(Number) });
    else if ((m = c.eat(/^with power, toughness, or mana value (\d+)\b(?! or)/))) tests.push({ t: 'anyOf', of: ['power', 'toughness', 'mana value'].map(stat => ({ t: 'number', stat, min: Number(m[1]), max: Number(m[1]) })) });
    else if (c.eat(/^with mana value greater than the number of experience counters you have\b/)) tests.push({ t: 'manaValueOverExperience' });
    else if ((m = c.eat(/^with power or toughness (\d+) or (greater|less)\b/))) tests.push({ t: 'anyOf', of: ['power', 'toughness'].map(stat => ({ t: 'number', stat, [COMPARE[m[2]]]: Number(m[1]) })) });
    else if ((m = c.eat(/^with an (odd|even) mana value\b/))) tests.push({ t: 'parity', v: m[1] });
    else if ((m = c.eat(/^with mana value less than ~'s power\b/))) tests.push({ t: 'manaValueBelowSelfPower' });
    else if (c.eat(/^with \{x\} in its mana cost(?= |$)/)) tests.push({ t: 'costSymbol', v: 'X' });
    else if ((m = c.eat(/^with one or more (white|blue|black|red|green) mana symbols in its mana cost\b/))) tests.push({ t: 'costSymbol', v: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[1]] });
    else if (c.eat(/^(?:that has|with) an adventure\b/)) tests.push({ t: 'adventure' });
    else if (c.eat(/^named ~/)) tests.push({ t: 'named' });
    else if (c.eat(/^that has been dealt damage this turn\b/)) tests.push({ t: 'dealtDamage' });
    else if (/^with an? [a-z ]+ attached to it\b/.test(c.rest) && (m = c.attempt(() => { c.eat(/^with/); const o = objectPhrase(c); return o && c.eat(/^attached to it\b/) && o; }))) tests.push({ t: 'attachment', alts: m.alts });
    else if (c.eat(/^with the chosen name\b/)) tests.push({ t: 'chosenName' });
    else if ((m = c.eat(/^(?:that has|with) the same name as a card in (your|their) graveyard\b/))) tests.push({ t: 'nameInGraveyard', v: m[1] === 'your' ? 'you' : 'actor' });
    else if (c.eat(/^with one or more targets\b/)) tests.push({ t: 'targets' });
    else if ((m = c.eat(new RegExp(`^that targets (only )?`)))) { const what = targetPhrase(c); if (!what) return tests; tests.push({ t: 'targets', ...what, ...(m[1] || what.only ? { only: true } : {}) }); }
    else if (c.eat(/^that's enchanted or equipped\b/)) tests.push({ t: 'anyOf', of: [{ t: 'enchanted' }, { t: 'equipped' }] });
    else if (c.eat(/^that (?:is|are) enchanted by an aura you control\b/)) tests.push({ t: 'enchantedByYou' });
    else if (c.eat(/^that entered (?:the battlefield )?this turn\b/)) tests.push({ t: 'enteredThisTurn' });
    else if (c.eat(/^blocking ~/)) tests.push({ t: 'blockingSelf' });
    else if (c.eat(/^with (?:mana value, power, or toughness equal to the chosen number)\b/)) tests.push({ t: 'chosenNumber', stats: ['mana value', 'power', 'toughness'] });
    else if (c.eat(/^with mana value equal to the chosen number\b/)) tests.push({ t: 'chosenNumber', stats: ['mana value'] });
    else if ((m = c.eat(/^with mana value equal to the number of ([a-z+/0-9-]+) counters on ~/))) tests.push({ t: 'manaValueIsCounters', v: m[1] });
    else if ((m = c.eat(/^with (?!no )(?:(?:an?|one or more) )?(?:([a-z]+|[+-]\d\/[+-]\d) )?counters? on (?:it|them)\b/))) tests.push({ t: 'counter', v: m[1] || null, min: 1 });
    else if ((m = c.eat(new RegExp(`^with (${KEYWORD}) or (${KEYWORD})\\b`)))) tests.push({ t: 'anyOf', of: [m[1], m[2]].map(v => ({ t: 'keyword', v })) });
    else if ((m = c.eat(new RegExp(`^(?:with(out)?|that has) (${KEYWORD})\\b`)))) tests.push({ t: 'keyword', v: m[2], ...(m[1] ? { not: true } : {}) });
    else if (c.eat(/^of the chosen type\b/)) tests.push({ t: 'chosenType' });
    else if (c.eat(/^of the chosen color\b/)) tests.push({ t: 'chosenColor' });
    else if (c.eat(/^that shares a creature type with ~/)) tests.push({ t: 'sharesType' });
    else if (c.eat(/^dealt damage by ~ this turn\b/)) tests.push({ t: 'dealtDamageBy', v: 'self' });
    else if (c.eat(/^dealt damage by (?:enchanted|equipped) creature this turn\b/)) tests.push({ t: 'dealtDamageBy', v: 'host' });
    else return tests;
  }
};

/** What a spell "that targets …" names: this permanent, a player, or objects. */
const targetPhrase = c => c.attempt(() => {
  if (c.eat(/^~/)) return { self: true };
  const player = c.eat(/^(?:(you) or|(an opponent) or)(?= )/), single = c.eat(/^a single(?= )/);
  if (single) c.rest = `a ${c.rest}`;
  const o = objectPhrase(c);
  return o && { alts: o.alts, ...(player ? { player: player[1] ? 'you' : 'opponent' } : {}), ...(single ? { only: true } : {}) };
});

// "Artifact, enchantment, or creature with flying": what only a creature has is
// said of the creature at the end of the list, not of the others.
const isType = (alt, creature) => alt.some(t => t.t === 'type' && !t.not && (t.v === 'creature') === creature);
const saidOf = (alt, alts, tests) => alt !== alts.at(-1) && isType(alts.at(-1), true) && isType(alt, false) && !isType(alt, true)
  ? tests.filter(t => t.t !== 'keyword' && !['power', 'toughness'].includes(t.stat)) : tests;

/** An object phrase: "another nontoken creature you control", "one or more Goblins", "~ or another Zombie". */
const objectPhrase = c => c.attempt(() => {
  const det = c.eat(new RegExp(`^(?:(another|an?|each)|(${NUM}) or more( other)?|(any number of))(?= )`));
  const list = nounList(c);
  if (!list) return null;
  const tests = qualifiers(c);
  return { alts: list.alts.map((a, i) => [...a, ...saidOf(a, list.alts, tests), ...(det?.[1] === 'another' || det?.[3] || list.others?.[i] ? [{ t: 'other' }] : [])]),
    ...(det?.[2] ? { min: num(det[2]) } : {}), bare: !det };
});

const HOST = /^(?:enchanted|equipped|fortified) (?:creature|permanent|artifact|land|planeswalker|enchantment|battle|vehicle|equipment)(?= )/;
const PLAYERS = [
  [/^you(?= )/, 'you'], [/^(?:an opponent|each opponent)(?= )/, 'opponent'], [/^(?:a player|any player)(?= )/, 'any'], [/^another player(?= )/, 'opponent'],
  [/^enchanted player(?= )/, 'enchanted'], [/^the chosen player(?= )/, 'chosen'], [/^you're(?= )/, 'you']
];

/** Who or what the clause is about. */
const subjectPhrase = c => {
  if (/^it (?:attacks|deals|becomes|dies|enters|leaves|blocks)\b/.test(c.rest) && c.eat(/^it(?= )/)) return { self: true };
  if (c.eat(/^your commander(?= )/)) return { alts: [[{ t: 'commander' }, { t: 'own', v: 'you' }]] };
  for (const [re, who] of PLAYERS) if (c.eat(re)) return { player: who };
  // "Enchanted Forest", with no article, is the one this Aura is on.
  const named = c.attempt(() => { const on = c.eat(/^(?:enchanted|equipped)(?= )/), kind = on && !HOST.test(`${on[0]} ${c.rest}`) && nounList(c); return kind && { host: true, is: kind.alts }; });
  if (named) return named;
  // "This creature and at least one other creature token attack": one declaration.
  const withOthers = c.attempt(() => { const m = c.eat(new RegExp(`^~ and at least (${NUM}) other (?=\\S)`)), list = m && nounList(c); return list && { alts: list.alts, min: num(m[1]) }; });
  if (withOthers) return { withOthers };
  const self = c.eat(/^~(?= )/), host = !self && c.eat(HOST);
  // "Anje and/or one or more other Vampires you control enter".
  const batch = self && c.attempt(() => { if (!c.eat(/^and\/or(?= one or more other )/)) return null; const o = objectPhrase(c); return o?.min === 1 && o; });
  if (batch) return { self: true, alts: batch.alts, min: 1 };
  if (self || host) {
    const or = c.attempt(() => c.eat(/^or(?= (?:another|equipped|enchanted|an?) )/) && (c.eat(HOST) ? { host: true } : objectPhrase(c)));
    return { ...(self ? { self: true } : { host: true }), ...(or?.host ? { host: true } : or ? { alts: or.alts } : {}) };
  }
  // "An attacking creature you control or a blocking creature an opponent controls".
  // Without an article it is somebody's name, which the card would have said.
  const one = objectPhrase(c);
  if (one?.bare) return null;
  const or = one && c.attempt(() => c.eat(/^or(?= (?:another|an?) )/) && objectPhrase(c));
  return or ? { alts: [...one.alts, ...or.alts] } : one;
};

// ---- What may follow the event: when, how often, and while what holds ----
const TURNS = [
  [/^(?:during|on) your turn\b/, 'you'], [/^(?:during|on) (?:an|each) opponent's turn\b/, 'other'], [/^during (?:another player's|a turn other than your) turn\b/, 'other'],
  [/^if it's not your turn\b|^while it's not your turn\b/, 'other'], [/^while it's your turn\b/, 'you'], [/^during their turn\b/, 'actor'], [/^during (?:each player's|any) turn\b/, 'any']
];
const SELF_STATE = 'attacking|blocking|tapped|untapped|saddled|enchanted|equipped|monstrous|renowned';
const whileTail = c => {
  if (!c.eat(/^while\b/)) return null;
  let m;
  if (c.eat(/^saddled\b/)) return { c: 'selfIs', v: 'saddled' };
  if ((m = c.eat(new RegExp(`^~ is (${SELF_STATE})\\b`)))) return { c: 'selfIs', v: m[1] };
  if ((m = c.eat(new RegExp(`^~ has (${NUM}|a|an) or more ([a-z]+|[+-]\\d/[+-]\\d) counters on it\\b`)))) return { c: 'selfCounters', v: m[2], min: num(m[1]) };
  if ((m = c.eat(/^~ has an? ([a-z]+|[+-]\d\/[+-]\d) counter on it\b/))) return { c: 'selfCounters', v: m[1], min: 1 };
  if ((m = c.eat(new RegExp(`^there are (${NUM}) or more card types among cards in your graveyard\\b`)))) return { c: 'graveyardTypes', min: num(m[1]) };
  if ((m = c.eat(new RegExp(`^there are (${NUM}) or more cards in your graveyard\\b`)))) return { c: 'graveyardCards', min: num(m[1]) };
  if ((m = c.eat(new RegExp(`^you have (${NUM}|no) (?:or (more|fewer) )?cards? in (?:your )?hand\\b`)))) {
    const n = m[1] === 'no' ? 0 : num(m[1]);
    return { c: 'hand', ...(m[2] === 'more' ? { min: n } : m[2] === 'fewer' ? { max: n } : { min: n, max: n }) };
  }
  if ((m = c.eat(new RegExp(`^you have (${NUM}) or (more|less) life\\b`)))) return { c: 'life', ...(m[2] === 'more' ? { min: num(m[1]) } : { max: num(m[1]) }) };
  if (c.eat(/^you control no\b/) || c.eat(/^you don't control\b/)) { const o = objectPhrase(c); return o && { c: 'controls', alts: o.alts, max: 0 }; }
  if ((m = c.eat(new RegExp(`^you control (${NUM}) or more creatures with different powers\\b`)))) return { c: 'differentPowers', min: num(m[1]) };
  if (c.eat(/^defending player controls more lands than you\b/)) return { c: 'defenderMoreLands' };
  if (c.eat(/^you're the defending player\b/)) return { c: 'youDefend' };
  if (c.eat(/^a permanent left the battlefield under your control this turn\b/)) return { c: 'permanentLeft' };
  if (c.eat(/^you control\b/)) {
    const both = [];
    do { const o = objectPhrase(c); if (!o) return null; both.push({ alts: o.alts, min: o.min ?? 1 }); } while (c.eat(/^and(?= (?:an?|another) )/));
    return both.length === 1 ? { c: 'controls', ...both[0] } : { c: 'all', of: both.map(b => ({ c: 'controls', ...b })) };
  }
  if (c.eat(/^an opponent controls\b/)) { const o = objectPhrase(c); return o && { c: 'controls', who: 'opponent', alts: o.alts, min: o.min ?? 1 }; }
  if (c.eat(/^you have the most life or are tied for most life\b/)) return { c: 'mostLife' };
  if (c.eat(/^you're the monarch\b/)) return { c: 'monarch' };
  if (c.eat(/^~ is in your graveyard\b/)) return { c: 'selfInGraveyard' };
  if (c.eat(/^~ is on the battlefield\b/)) return { c: 'selfOnBattlefield' };
  if ((m = c.eat(/^its (power|toughness) is (\d+) or (greater|less)\b/))) return { c: 'subjectNumber', test: { t: 'number', stat: m[1], [COMPARE[m[3]]]: Number(m[2]) } };
  if ((m = c.eat(/^creatures you control have total (power|toughness) (\d+) or greater\b/))) return { c: 'totalStat', stat: m[1], min: Number(m[2]) };
  return null;
};
// "For the first time each turn" needs something that counts: a ledger of the
// turn, or, for an event of this permanent itself, its own once-a-turn latch.
const COUNTED = ['lifeGained', 'lifeLost', 'cardsDiscarded'];
const firstTimeOf = (subject, verbs) => subject.self && !subject.alts && !subject.host ? verbs.every(v => v.events.includes('attack')) ? { c: 'firstTime' } : { c: 'firstTime', latch: true } :
  verbs.every(v => v.events.length === 1 && COUNTED.includes(v.events[0]) && !v.conds.some(d => d.c === 'discarded' && d.alts.some(a => a.some(t => t.t !== 'any')))) ? { c: 'firstTime' } : null;
const tail = (c, subject, verbs) => {
  for (const [re, v] of TURNS) if (c.eat(re)) return { c: 'turn', v };
  if (c.eat(/^during combat\b/)) return { c: 'combat' };
  if (c.eat(/^alone\b/)) return { c: 'alone' };
  if (c.eat(/^during your main phase\b/)) return { c: 'mainPhase' };
  const first = /^for the first time\b/.test(c.rest) && firstTimeOf(subject, verbs);
  if (first && c.eat(/^for the first time (?:each|in a) turn\b/)) return first;
  const own = first && c.eat(/^for the first time during each of (their|your) turns\b/);
  if (own) return { c: 'all', of: [first, { c: 'turn', v: own[1] === 'your' ? 'you' : 'actor' }] };
  return c.attempt(() => whileTail(c));
};

// ---- What happens ----
// Each entry reads one verb phrase after its subject and answers the engine
// events that report it, with the conditions the event must meet.
const ev = (events, ...conds) => ({ events, conds: conds.filter(Boolean) });
const ENTRY = ['etb', 'landfall', 'enteredBatch', 'tokenEnters'];
const FROM = [
  [/^from your graveyard\b/, { zone: 'graveyard', own: true }], [/^from (?:a|any) graveyard\b/, { zone: 'graveyard' }], [/^from an opponent's graveyard\b/, { zone: 'graveyard', own: false }],
  [/^from exile\b/, { zone: 'exile' }], [/^from your hand\b/, { zone: 'hand', own: true }], [/^from their hand\b/, { zone: 'hand' }], [/^from your library\b/, { zone: 'library', own: true }],
  [/^from anywhere other than (?:your|their) hand\b/, { not: 'hand' }]
];
const fromZone = c => { for (const [re, v] of FROM) if (c.eat(re)) return { c: 'from', ...v }; return null; };
/** Whom an attack or its damage goes to. */
const recipient = c => {
  const other = c.eat(/^one of your opponents or a planeswalker (?:they control|an opponent controls)\b/) ? ['opponent', 'planeswalker'] : c.eat(/^an opponent or battle\b/) ? ['opponent', 'battle'] : null;
  if (other) return { c: 'anyOf', of: [{ c: 'target', v: 'opponent' }, { c: 'targetObject', alts: [[{ t: 'type', v: other[1] }, ...(other[1] === 'planeswalker' ? [{ t: 'control', v: 'other' }] : [])]] }] };
  if (c.eat(/^a creature or opponent\b/)) return { c: 'anyOf', of: [{ c: 'target', v: 'opponent' }, { c: 'targetObject', alts: [[{ t: 'type', v: 'creature' }]] }] };
  if (c.eat(/^you or a permanent you control\b/)) return { c: 'anyOf', of: [{ c: 'target', v: 'you' }, { c: 'targetObject', alts: [[{ t: 'permanent' }, { t: 'control', v: 'you' }]] }] };
  // Once for all the damage dealt together, whoever it is dealt to.
  if (c.eat(/^one or more permanents and\/or players\b/)) return { c: 'firstOfSource' };
  if (c.eat(/^you or a planeswalker you control\b/)) return { c: 'target', v: 'yours' };
  if (c.eat(/^you\b/)) return { c: 'target', v: 'you' };
  if (c.eat(/^(?:an opponent|(?:one|one or more) of your opponents|your opponents|another player|defending player)\b(?! or (?:an? )?(?:planeswalker|battle|permanent))/)) return { c: 'target', v: 'opponent' };
  if (c.eat(/^the player with the most life or tied for most life\b/)) return { c: 'target', v: 'mostLife' };
  if (c.eat(/^enchanted player\b/)) return { c: 'target', v: 'enchanted' };
  if (c.eat(/^the monarch\b/)) return { c: 'target', v: 'monarch' };
  if (c.eat(/^a player who controls more lands than you\b/)) return { c: 'target', v: 'moreLands' };
  if (c.eat(/^a player or planeswalker\b/)) return { c: 'target', v: 'playerOrPlaneswalker' };
  if (c.eat(/^a player or battle\b/)) return { c: 'target', v: 'playerOrBattle' };
  if (c.eat(/^(?:a|one or more) players?\b(?! or (?:an? )?(?:planeswalker|battle|permanent))/)) return { c: 'target', v: 'player' };
  if (c.eat(/^~/)) return { c: 'target', v: 'self' };
  const o = objectPhrase(c);
  return o && { c: 'targetObject', alts: o.alts };
};

const OBJECT_VERBS = [
  c => { if (!c.eat(/^enters?\b/)) return null; c.eat(/^the battlefield\b/);
    const m = c.eat(/^(tapped|untapped)\b/), f = fromZone(c), u = c.eat(/^under (your|an opponent's) control\b/), g = f || fromZone(c), n = c.eat(/^without being played\b/);
    return ev(ENTRY, n && { c: 'notPlayed' }, m && { c: 'subjectIs', v: m[1] }, u && { c: 'side', v: u[1] === 'your' ? 'you' : 'other' }, g); },
  c => { if (!c.eat(/^attacks?\b/)) return null; const to = c.eat(/^and\b/) ? null : recipient(c); if (to ? !c.eat(/^and\b/) : !/^(?:isn't|aren't)/.test(c.rest)) return null;
    return c.eat(/^(?:isn't|aren't) blocked\b/) && ev(['attackUnblocked'], to); },
  c => { if (!c.eat(/^attacks?\b/)) return null;
    const to = c.attempt(() => /^(?:you\b(?!')|an opponent|one of|your opp|a player|a planeswalker|a battle|enchanted player|the (?:player|monarch))\b/.test(c.rest) ? recipient(c) : null);
    return ev(['attack'], to); },
  c => { if (!c.eat(/^blocks?\b(?! or becomes)/)) return null;
    if (c.eat(/^~/)) return ev(['block'], { c: 'blocksSelf' });
    const o = c.attempt(() => /^(?:an?|one or more|another) /.test(c.rest) ? objectPhrase(c) : null);
    return ev(['block'], o && { c: 'blocked', alts: o.alts }); },
  c => c.eat(/^(?:is|are) blocked\b/) && ev(['becomesBlocked']),
  // "Blocked by a creature" is once for each creature on the other side, and
  // "that creature" is that one; "by one or more" is once for them all.
  c => { const both = c.eat(/^blocks or becomes blocked\b/); if (!both && !c.eat(/^becomes? blocked\b/)) return null;
    if (!c.eat(/^by\b/)) return ev(both ? ['block', 'becomesBlocked'] : ['becomesBlocked']);
    const o = c.eat(/^~/) ? { self: true } : objectPhrase(c); if (!o) return null;
    if (o.self) return ev(both ? ['block', 'blocksThat'] : ['block'], { c: 'metSelf' });
    return o.min ? { ...ev(both ? ['block', 'becomesBlocked'] : ['becomesBlocked'], { c: 'metMany', alts: o.alts }), all: both } : { ...ev(both ? ['block', 'blocksThat'] : ['block'], { c: 'met', alts: o.alts }), pair: true }; },
  // "A permanent is put into a graveyard": it was on the battlefield.
  c => { const m = c.eat(/^(?:is|are) put into (a|your|an opponent's) graveyard\b(?! from)/); return m && ev(['dies'], m[1] !== 'a' && { c: 'owner', v: m[1] === 'your' ? 'you' : 'other' }); },
  c => (c.eat(/^dies?\b/) || c.eat(/^(?:is|are) put into a graveyard from the battlefield\b/)) && ev(['dies', 'leftBatch']),
  c => { const m = c.eat(/^(?:is|are) put into (your|an opponent's) graveyard from the battlefield\b/); return m && ev(['dies'], { c: 'owner', v: m[1] === 'your' ? 'you' : 'other' }); },
  c => (c.eat(/^leaves? the battlefield without dying\b/)) && ev(['leavesBattlefield', 'leftBatch'], { c: 'notDead' }),
  c => c.eat(/^leaves? the battlefield\b/) && ev(['leavesBattlefield', 'leftBatch']),
  c => (c.eat(/^(?:is|are) put into exile\b(?: from the battlefield\b)?/) || c.eat(/^(?:is|are) exiled from the battlefield\b/)) && ev(['leavesBattlefield'], { c: 'departedTo', v: 'exile' }),
  c => { const m = c.eat(/^deals? (?:(\d+) or more )?(?:(combat|noncombat) )?damage\b/); if (!m) return null;
    const kind = m[1] || m[2] ? { c: 'damage', ...(m[2] ? { combat: m[2] === 'combat' } : {}), ...(m[1] ? { min: Number(m[1]) } : {}) } : null;
    if (!c.eat(/^to\b/)) return ev(['damageDealt'], kind);
    if (c.eat(/^a creature equal to that creature's toughness\b/)) return ev(['damageDealt'], kind, { c: 'targetObject', alts: [[{ t: 'type', v: 'creature' }]] }, { c: 'damageIsToughness' });
    const to = recipient(c); return to && ev(['damageDealt', 'combatDamageToPlayer', 'combatDamageBatch', 'combatDamageBatchAll', ...(m[2] === 'combat' && !m[1] && to.v === 'you' ? ['combatDamagedYou'] : [])], kind, to); },
  c => { const m = c.eat(/^(?:is|are) dealt (?:(combat|noncombat) )?damage\b/); return m && ev(['damageReceived'], m[1] && { c: 'damage', combat: m[1] === 'combat' }); },
  c => { const m = c.eat(/^becomes? untapped\b/); return m && ev(['untapped']); },
  c => { const m = c.eat(/^becomes? tapped\b/); return m && ev(['becameTapped']); },
  c => { if (!c.eat(/^becomes the target of\b/)) return null;
    let what = c.eat(/^a spell or ability\b/) ? null : c.eat(/^a spell\b(?! or)/) ? { c: 'targetedBySpell' } : false;
    if (what === false) { const o = c.attempt(() => { const held = c.rest, list = c.eat(/^an? /) && nounList(c); return list && / spell ?$/.test(held.slice(0, held.length - c.rest.length)) ? list : null; }); if (!o) return null; what = { c: 'targetedBySpell', alts: o.alts }; }
    const whose = c.eat(/^you control\b/) ? 'you' : c.eat(/^an opponent controls\b/) ? 'other' : null;
    return ev(['becameTarget'], what, whose && { c: 'sourceSide', v: whose }); },
  c => c.eat(/^is turned face up\b/) && ev(['turnedFaceUp']),
  c => c.eat(/^transforms into ~/) && ev(['transformed']),
  c => c.eat(/^becomes level \d+\b/) && ev(['classLevel']),
  c => c.eat(/^becomes monstrous\b/) && ev(['becameMonstrous']),
  c => c.eat(/^exploits a creature\b/) && ev(['exploited'])
];

const notFirst = c => c.eat(/^other than (?:your|the) first (?:(?:instant|sorcery|creature|noncreature) )?spell (?:each turn|that turn|(?:that player casts|they cast) each turn)\b/);
const SPELL_THEN = /^((?:an?|another) (?:(?!\bor\b)[^,])*?spell) or (?=(?:an?|another) )/;
const spellPhrase = c => {
  const cut = SPELL_THEN.exec(c.rest);
  if (cut) return c.attempt(() => { const one = new Cursor(cut[1]), o = objectPhrase(one); if (!o || !one.done) return null; c.rest = c.rest.slice(cut[1].length + 1);
    // "A noncreature spell or a Dragon spell": both halves are the same cast.
    const more = c.attempt(() => c.eat(/^or\b/) && spellPhrase(c));
    return { c: 'spell', alts: [...o.alts, ...(more?.alts || [])] }; });
  // "a spell", "an Aura, Equipment, or Vehicle spell", "a creature spell with power 5 or greater";
  // in "a black spell or a Swamp you control enters" the spell ends before "or".
  const o = objectPhrase(c);
  if (o?.alts.at(-1).some(t => t.said === 'spell')) return { c: 'spell', alts: o.alts };
  return null;
};
const ORDINAL_CAST = new RegExp(`^(?:your|their) (${ORD}) (?=(?:[a-z, -]+ )?spell\\b)`);
const COUNTER = '(?:([a-z]+|[+-]\\d\\/[+-]\\d) )?counters?';
/** What counters went on: "this creature", "another creature you control". */
const placedOn = (c, kind) => { if (c.eat(/^~/)) return ev(['countersPlaced'], { c: 'placed', v: kind || null }, { c: 'objectSelf' });
  const o = objectPhrase(c); return o && !o.min && !o.bare && ev(['countersPlaced'], { c: 'placed', v: kind || null }, { c: 'object', alts: o.alts }); };
const PLAYER_VERBS = [
  c => { const m = c.eat(new RegExp(`^puts? (?:an?|one or more) ${COUNTER} on (?=\\S)`)); return m && placedOn(c, m[1]); },
  c => { const m = c.eat(/^(scry or surveil|scry|scries|surveils?)\b/); return m && ev(['lookedTop'], { c: 'looked', v: m[1] === 'scry or surveil' ? ['scry', 'surveil'] : [/^surveil/.test(m[1]) ? 'surveil' : 'scry'] }); },
  c => c.eat(/^proliferates?\b/) && ev(['proliferated']),
  c => c.eat(/^commits? a crime\b/) && ev(['crimeCommitted']),
  c => c.eat(/^wins? a coin flip\b/) && ev(['coinFlipWon']),
  // An activation is told only when it isn't a mana ability's (events.js emitActivatedAbility).
  c => { const m = c.eat(/^activates? (?:an|a (loyalty)) ability of (?=\S)/); if (!m) return null;
    const host = c.eat(/^(?:enchanted|equipped) (?:creature|permanent|artifact|land|planeswalker)\b/), self = !host && c.eat(/^~/), o = host || self ? null : objectPhrase(c);
    if (!host && !self && (!o || o.min || o.bare)) return null;
    c.eat(/^that isn't a mana ability\b/);
    return ev(['abilityActivated'], { c: 'onBattlefield' }, m[1] && { c: 'loyaltyAbility' }, host ? { c: 'objectHost' } : self ? { c: 'objectSelf' } : { c: 'object', alts: o.alts }); },
  c => { if (!c.eat(/^casts?\b/)) return null;
    if (c.eat(/^~/)) return ev(['cast'], { c: 'castSelf' });
    const nth = c.eat(ORDINAL_CAST);
    const s = spellPhrase(c); if (!s) return null;
    const from = fromZone(c);
    let when = null;
    if (nth) { const each = c.eat(/^(?:each|in a|this) turn\b/); if (!each && !/^during\b/.test(c.rest)) return null; when = { c: 'nthSpell', n: ORDINALS[nth[1]], alts: s.alts }; }
    const own = /^during your turn other\b/.test(c.rest) && c.eat(/^during your turn\b/) ? { c: 'turn', v: 'you' } : null;
    const later = /^other than/.test(c.rest) ? notFirst(c) : null;
    return ev(['cast'], s, from, when, own, later && { c: 'nthSpell', after: 1, alts: s.alts }); },
  // "…play a land or cast a spell from anywhere other than your hand" (Shadow
  // of the Goblin): the place is said of the land as well.
  c => { const m = c.eat(/^plays? an? (?:(legendary) )?land\b/); if (!m) return null;
    const own = fromZone(c), later = own ? null : c.ahead(/^or casts? a spell (?=from )/, () => { const at = c.at, from = fromZone(c); return from && { from, words: c.said(at, c.at) }; });
    return { ...ev(['landPlayed'], own || later?.from, m[1] && { c: 'subjectIs', v: 'legendary' }), ...(later ? { and: later.words } : {}) }; },
  c => c.eat(/^plays? a card from exile\b/) && ev(['playFromExile']),
  c => { const m = c.eat(/^casts? or cop(?:y|ies)\b/), s = m && spellPhrase(c); return s && { ...ev(['cast', 'spellCopied'], s), hears: ['cast', 'spellCopied'] }; },
  c => { const s = c.eat(/^cop(?:y|ies)\b/) && spellPhrase(c); return s && ev(['spellCopied'], s); },
  c => { const s = c.eat(/^mills?\b/) && objectPhrase(c); return s && s.min === 1 && ev(['milled'], { c: 'milled', alts: s.alts }); },
  c => c.eat(/^cycles? ~/) && ev(['cycle'], { c: 'objectSelf' }),
  c => c.eat(/^fully unlocks? a room\b/) && ev(['roomUnlocked']),
  c => c.eat(/^rolls? one or more dice\b/) && ev(['diceRolled']),
  c => c.eat(/^completes? a dungeon\b/) && ev(['completedDungeon']),
  c => c.eat(/^discards? ~/) && ev(['discard'], { c: 'objectSelf' }),
  // Once for all that is dealt to a player together (CR 120.3a's batch).
  c => { const m = c.eat(/^(?:is |are )?dealt (?:(combat|noncombat) )?damage\b/); return m && ev(['damageDealt'], { c: 'damagedPlayer' }, m[1] && { c: 'damage', combat: m[1] === 'combat' }); },
  c => c.eat(/^draws? a card\b/) && ev(['draw']),
  c => { const m = c.eat(new RegExp(`^draws? (?:your|their) (${ORD}) card (?:each|in a) turn\\b`)); return m && ev(['draw'], { c: 'nthDraw', n: ORDINALS[m[1]] }); },
  // "One or more" cards or permanents are one trigger for all that went together (CR 603.2c).
  c => { if (!c.eat(/^discards?\b/)) return null; const o = objectPhrase(c); return o && (o.min ? ev(['cardsDiscarded'], { c: 'discarded', alts: o.alts, min: o.min }) : ev(['discard'], { c: 'object', alts: o.alts })); },
  c => c.eat(/^gains? life\b/) && ev(['lifeGained']),
  c => c.eat(/^loses? life\b/) && ev(['lifeLost']),
  c => { if (!c.eat(/^attacks?\b/)) return null; const to = c.attempt(() => /^(?:you|an opponent|a player)\b/.test(c.rest) ? recipient(c) : null);
    if (to && (to.c !== 'target' || ['playerOrPlaneswalker', 'playerOrBattle', 'yours'].includes(to.v))) return null;
    const many = c.attempt(() => { if (!c.eat(/^with\b/)) return null; const o = objectPhrase(c); return o?.min && o; });
    return ev(to ? ['playerAttack', 'attackDeclared'] : ['attackDeclared', 'playerAttack'], to && { c: 'attackedPlayer', v: to.v }, many && { c: 'attackers', alts: many.alts, min: many.min }); },
  c => { if (!c.eat(/^sacrifices? ~ or (?=another )/)) return null; const o = objectPhrase(c); return o && ev(['sacrificed'], { c: 'anyOf', of: [{ c: 'objectSelf' }, { c: 'object', alts: o.alts }] }); },
  c => { if (!c.eat(/^sacrifices?\b/)) return null; if (c.eat(/^(?:~|it$)/)) return ev(['sacrificed'], { c: 'objectSelf' }); const o = objectPhrase(c); return o && (o.min ? ev(['leftBatch'], { c: 'sacrificed', alts: o.alts, min: o.min }) : ev(['sacrificed'], { c: 'object', alts: o.alts })); },
  c => c.eat(/^cycles? or discards? another card\b/) && ev(['discard'], { c: 'object', alts: [[{ t: 'other' }]] }),
  c => c.eat(/^cycles? or discards? a card\b/) && ev(['discard']),
  c => { const m = c.eat(new RegExp(`^(?:draws?) (?:your|their) (${ORD}) card (?=during )`)); return m && ev(['draw'], { c: 'nthDraw', n: ORDINALS[m[1]] }); }
];

// ---- Steps ----
const STEP_EVENTS = { upkeep: 'upkeep', 'draw step': 'drawStep', 'end step': 'endStep', 'first main phase': 'firstMain', 'precombat main phase': 'firstMain', 'second main phase': 'secondMain', 'postcombat main phase': 'secondMain', combat: 'beginCombat' };
const STEP = Object.keys(STEP_EVENTS).join('|');
const OWNERS = [[/^the chosen player's(?= )/, 'chosen'], [/^the monarch's(?= )/, 'monarch'], [/^(?:each of )?enchanted player's(?= )/, 'enchanted'], [/^your\b/, 'you'], [/^each of your\b/, 'you'], [/^(?:each player's|each|the)(?= )(?! (?:opponent|other|of|player))/, 'any'], [/^(?:each opponent's|each of your opponents'|each other player's)(?= )/, 'other']];
const stepClause = c => {
  if (!c.eat(/^at the beginning of\b/)) return null;
  const owner = OWNERS.find(([re]) => c.eat(re))?.[1] || null;
  const firstOnly = owner === 'enchanted' && c.eat(/^first(?= upkeep each turn)/), m = c.eat(new RegExp(`^(${STEP})s?\\b`));
  if (!m || (!owner && m[1] !== 'combat')) return null;
  if (firstOnly && c.eat(/^each turn\b/)) return { subject: { step: owner }, verbs: [ev(['upkeep'], { c: 'firstUpkeep' })], conds: [] };
  if (c.eat(/^of (?:enchanted|equipped) (?:creature|artifact|land|enchantment|permanent)'s controller\b/)) return { subject: { step: 'hostController' }, verbs: [ev([STEP_EVENTS[m[1]]])], conds: [] };
  const turn = c.eat(/^on your turn\b/) ? 'you' : c.eat(/^on each opponent's turn\b/) ? 'other' : c.eat(/^on each (?:player's )?turn\b/) ? 'any' : c.eat(/^on enchanted player's turn\b/) ? 'enchanted' : null;
  return { subject: { step: turn && owner !== 'you' ? turn : owner || 'any' }, verbs: [ev([STEP_EVENTS[m[1]]])], conds: [] };
};

// "A spell you control" is on the stack: it deals damage, it does not attack.
const offTable = subject => !!subject.alts?.flat().some(t => t.said);
/** One clause: a subject, the verb phrases it shares, and the conditions after them. */
const clause = (c, first = false) => c.attempt(() => {
  if (!first) c.eat(/^when(?:ever)?\b/); else if (/^at\b/.test(c.rest)) return stepClause(c); else if (!c.eat(/^when(?:ever)?\b/)) return null;
  if (/^at the beginning\b/.test(c.rest)) return stepClause(c);
  const from = c.at, put = c.attempt(() => { const m = c.eat(new RegExp(`^(?:an?|one or more) ${COUNTER} (?:is|are) put on (?=\\S)`)); return m && placedOn(c, m[1]); });
  const subject = put ? { player: 'any' } : subjectPhrase(c);
  if (!subject) return null;
  if (subject.withOthers) { const got = c.eat(/^attack\b/); return got && { subject: { player: 'you' }, verbs: [{ ...ev(['attackDeclared'], { c: 'attackersWithSelf', ...subject.withOthers }), words: got[0], span: [from, c.at] }], conds: [], who: [from, from], after: [c.at, c.at] }; }
  if (put) { const conds = [], after = c.at, on = put.conds.some(d => d.c === 'objectSelf') ? { self: true } : subject;
    for (let more; (more = tail(c, on, [put]));) conds.push(more);
    return { subject, verbs: [{ ...put, words: c.said(from, after), span: [from, after] }], conds, who: [from, from], after: [after, c.at] }; }
  const who = [from, c.at], table = subject.player ? PLAYER_VERBS : OBJECT_VERBS;
  const verb = () => { for (const read of table) { const held = c.rest, at = c.at, got = c.attempt(() => read(c) || null); if (got) return offTable(subject) && !got.events.includes('damageDealt') ? null : { ...got, words: held.slice(0, held.length - c.rest.length).trim(), span: [at, c.at] }; } return null; };
  const verbs = [];
  let got = verb();
  if (!got) return { subject, verbs: [], conds: [], stuck: true };
  verbs.push(got);
  while ((got = c.attempt(() => c.eat(/^,? ?or\b|^, /) && verb()))) verbs.push(got);
  const conds = [], after = c.at;
  let more;
  while ((more = tail(c, subject, verbs))) conds.push(more);
  return { subject, verbs, conds, who, after: [after, c.at] };
});

const SELF_NOUN = /\bthis (?:creature|artifact|enchantment|land|permanent|planeswalker|battle|siege|aura|equipment|vehicle|saga|class|case|room|token|card|spell|spacecraft|planet|mount|fortification|contraption|attraction)\b/gi;
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The phrase with the card's own names and "this creature" said one way. */
const plain = (trigger, card) => {
  // An ability word ("Landfall — Whenever …") says nothing (CR 207.2c).
  let text = String(trigger || '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().replace(/\.$/, '').replace(/^(?!max speed|\d)[A-Z][A-Za-z' -]* — (?=when(?:ever)? |at the )/i, '');
  // A copy that kept its own name still means itself by the copied one (CR 201.5b).
  const copied = card?.cloneOf && card.cloneOf !== card.name ? selfNamesOf({ ...card, name: card.cloneOf }) : [];
  const names = [...selfNamesOf(card), ...copied, ...(card?.cardFaces || []).flatMap(face => [face?.name, String(face?.name || '').split(',')[0]])].filter(Boolean);
  for (const name of [...new Set(names)].sort((a, b) => b.length - a.length))
    text = text.replace(new RegExp(`(?<![\\w'-])${escapeRe(name)}(?![\\w-])`, 'g'), 'this creature');
  return text;
};

/**
 * The single events of a phrase that names several ("this creature attacks or
 * blocks"), each said as a trigger of its own; null when it names one.
 */
const partsOf = (clauses, cased) => {
  if (clauses.length === 1 && clauses[0].verbs.length === 1) return null;
  const say = span => cased.slice(...span).trim(), opener = /^when(?:ever)?\b/i.exec(cased)?.[0] || 'Whenever';
  return clauses.flatMap(({ who, verbs, after, span }) => who ? verbs.map(v => [opener, say(who), say(v.span), v.and, say(after)].filter(Boolean).join(' ')) : [say(span).replace(/^a/, 'A')])
    .map(part => part.replaceAll('~', 'this creature'));
};

/**
 * The condition of an intervening "if" ("if you control eight or more lands"),
 * read by the same words as a "while"; null when a word of it is unknown.
 * `ofSelf`: "it" is this permanent, for a trigger that names nothing else.
 */
export const readIfCondition = (words, card = null, ofSelf = false) => {
  const said = plain(String(words || '').replace(/^if /i, 'while '), card).replace(SELF_NOUN, '~').toLowerCase();
  const c = new Cursor(ofSelf ? said.replace(/^while it(?:'s| is) /, 'while ~ is ') : said), got = whileTail(c);
  return got && c.done && got.c !== 'subjectNumber' ? got : null;
};

const read = new Map();
/**
 * A trigger phrase as clauses, and the words nothing could read (`unread`, ''
 * when all of it is understood).
 */
export const readTriggerPhrase = (trigger, card = null) => {
  const text = plain(trigger, card), known = read.get(text);
  if (known) return known;
  const cased = text.replace(SELF_NOUN, '~'), said = cased.toLowerCase();
  const c = new Cursor(said), clauses = [];
  let from = 0, one = clause(c, true);
  while (one) {
    clauses.push({ ...one, span: [from, c.at] });
    if (one.stuck || c.done) break;
    // "…, or whenever …", "… and whenever …", "a land enters or a Goblin attacks".
    if (!c.eat(/^,? ?(?:and|or)(?= (?:when(?:ever)?|at the beginning)\b)/) && !c.eat(/^,? ?or(?= )/)) break;
    from = c.at;
    one = clause(c);
  }
  const unread = clauses.length && c.done && !clauses.at(-1).stuck ? '' : c.rest || said;
  const parts = unread ? null : partsOf(clauses, cased), sole = unread || parts ? null : clauses[0].verbs[0];
  // `hears`: the event a single phrase answers to, for the matcher rows that
  // never met its wording. "One or more …" is one trigger however many there
  // are (CR 603.2c), so it needs the event that names them all together.
  const many = sole && !!clauses[0].subject.min, together = many && ['attack', 'enteredBatch', 'leftBatch', 'becameTapped'].find(e => sole.events.includes(e));
  // The combat damage of one attacking player's creatures, told without naming them.
  const atYou = many && sole.events.includes('combatDamagedYou') && clauses[0].subject.min === 1 &&
    clauses[0].subject.alts?.every(a => a.every(t => t.t === 'type' && t.v === 'creature' || t.t === 'control' && t.v === 'other'));
  const result = { text, clauses, unread, parts, many, hears: !sole ? null : atYou ? ['combatDamagedYou'] : many ? together && [...new Set([sole.events[0], together])] : sole.hears || ((sole.pair || sole.all) && sole.events) || sole.events.slice(0, 1) };
  if (read.size > 20000) read.clear();
  read.set(text, result);
  return result;
};

/** Is the card itself a subject of this phrase, with this event for its verb? */
export const namesItself = (trigger, card, event) => readTriggerPhrase(trigger, card).clauses.some(c => c.subject.self && c.verbs.some(v => v.events.includes(event)));

/** The words after "Enchant" as alternatives of tests ("basic land", "Forest or Plains"), or null when one is unknown. */
export const readObjectWords = words => {
  const c = new Cursor(String(words || '').toLowerCase()), object = objectPhrase(c);
  return object && c.done ? object.alts : null;
};

// What a target may be asked to be that no trigger asks of its subject.
const TARGET_WORDS = [
  [/^(\d+)\/(\d+)(?= )/, m => ({ t: 'size', power: Number(m[1]), toughness: Number(m[2]) })],
  [/^non(attacking|blocking)(?:, |(?= ))/, m => ({ t: m[1], not: true })],
  [/^blocked(?= )/, () => ({ t: 'blocked' })]
];
const TARGET_TAILS = [
  [/^that(?:'s| is| are) one or more colors\b/, () => ({ t: 'color', v: 'colorless', not: true })],
  [/^that(?:'s| is| are) (attacking|blocking|tapped|untapped|enchanted|equipped)\b(?! you| or)/, m => ({ t: m[1] })],
  [/^that(?:'s| is| are) attacking or blocking\b/, () => ({ t: 'anyOf', of: [{ t: 'attacking' }, { t: 'blocking' }] })],
  [/^that(?:'s| is| are) (white|blue|black|red|green)(?: or (white|blue|black|red|green))?\b/, m => ({ t: 'anyOf', of: m.slice(1).filter(Boolean).map(v => ({ t: 'color', v })) })],
  [/^that isn't enchanted\b/, () => ({ t: 'enchanted', not: true })],
  [/^that was dealt damage this turn\b/, () => ({ t: 'dealtDamage' })],
  [/^with no counters on (?:it|them)\b/, () => ({ t: 'counter', v: null, min: 1, not: true })],
  [/^that has an? ([a-z]+|[+-]\d\/[+-]\d) counter on it\b/, m => ({ t: 'counter', v: m[1], min: 1 })],
  [/^that (?:doesn't|don't) have an? ([a-z]+|[+-]\d\/[+-]\d) counter on (?:it|them)\b/, m => ({ t: 'counter', v: m[1], min: 1, not: true })],
  [/^other than ~/, () => ({ t: 'other' })],
  // "Target permanent not named Clever Conjurer": the name is the last thing said about it.
  [/^with the same name as ~/, () => ({ t: 'named' })],
  [/^not named ([a-z][a-z' -]*)$/, m => ({ t: 'named', v: m[1], not: true })],
  [/^with total power and toughness (\d+) or (greater|less)\b/, m => ({ t: 'total', [COMPARE[m[2]]]: Number(m[1]) })],
  [/^with (power|toughness|mana value) (?:less than or equal to|no greater than|x or less, where x is) the number of (?=\S)/, (m, c) => { const of = objectPhrase(c); return of && !/^(?:counters?|in|on|that|with|whose|among)\b/.test(c.rest) && { t: 'atMostCount', stat: m[1], alts: of.alts }; }],
  // The X the spell or ability is paid with; one the text explains later is not read.
  [/^with (power|toughness|mana value) x( or (?:greater|less))?\b(?! plus)(?![^.]*\bwhere x\b)/, m => ({ t: 'numberX', stat: m[1], or: (m[2] || '').slice(4) || null })],
  [/^with (power|toughness) (less|greater) than( or equal to)? ~'s power\b/, m => ({ t: 'besideSelfPower', stat: m[1], v: m[2], ...(m[3] ? { or: true } : {}) })],
  [/^with (power|toughness) less than or equal to the number of ([a-z+/0-9-]+) counters on ~/, m => ({ t: 'withinCounters', stat: m[1], v: m[2] })],
  [/^with (power|toughness) (less|greater) than or equal to your life total\b/, m => ({ t: 'besideLife', stat: m[1], v: m[2] })],
  [/^with the (greatest|least) power among creatures on the battlefield\b/, m => ({ t: 'extremePower', v: m[1] })],
  [/^that dealt damage (to you )?this turn\b/, m => ({ t: 'damageDealer', ...(m[1] ? { v: 'you' } : {}) })],
  [/^whose controller controls (?=an? )/, (m, c) => { const has = objectPhrase(c); return has && { t: 'controllerHas', alts: has.alts }; }],
  [/^with ([a-z]+walk)\b/, m => ({ t: 'keyword', v: m[1] })],
  [/^whose power and toughness aren't equal\b/, () => ({ t: 'compare', v: 'powerIsToughness', not: true })],
  [/^that has an activated ability with \{t\} in its cost\b/, () => ({ t: 'tapAbility' })],
  [/^attached to (?=an? )/, (m, c) => { const on = objectPhrase(c); return on && { t: 'host', alts: on.alts }; }],
  [/^that(?:'s| is) an? (?=(?:artifact|creature|enchantment|land|planeswalker)\b)/, (m, c) => { const is = nounList(c); return is && { t: 'is', alts: is.alts }; }]
];
const targetAlts = c => {
  const front = [], back = [];
  // "Another target creature", "up to one other target creature", "two target lands".
  c.eat(new RegExp(`^(?:up to )?(?:${NUM}|x|any number of)(?= )`));
  const other = !!c.eat(/^(?:another|other)(?= )/);
  c.eat(new RegExp(`^(?:up to )?(?:${NUM}|x)(?= )`));
  c.eat(/^target(?= )/);
  while (TARGET_WORDS.some(([re, build]) => { const m = c.eat(re); return m && front.push(build(m)); }));
  const list = c.done ? null : nounList(c);
  if (!list) return null;
  for (;;) {
    const more = qualifiers(c);
    back.push(...more);
    const tailed = TARGET_TAILS.some(([re, build]) => c.attempt(() => { const m = c.eat(re), test = m && build(m, c); return test && back.push(test); }));
    if (!tailed && !more.length) break;
  }
  return list.alts.map(a => [...front, ...a, ...saidOf(a, list.alts, back), ...(other ? [{ t: 'other' }] : [])]);
};
const targets = new Map();
/**
 * What a printed target must be ("another target tapped creature you control",
 * "target Goblin or Orc", "nonlegendary artifact with mana value 3 or less"),
 * as alternatives of the tests triggerChecks.js enforces; null when a word of
 * it is unknown, so nothing it asks for is passed over in silence (CR 115.1,
 * 601.2c).
 */
export const readTargetPhrase = (words, card = null) => {
  const text = plain(words, card).replace(SELF_NOUN, '~').toLowerCase().trim();
  if (targets.has(text)) return targets.get(text);
  const c = new Cursor(text), alts = targetAlts(c), result = alts && c.done ? { alts } : null;
  if (targets.size > 20000) targets.clear();
  targets.set(text, result);
  return result;
};
/**
 * Every target a text prints, in its order, each as its words, its tests and
 * the words that come after it. `alts` is null for a target that is no
 * permanent, or that the words above do not describe; `whole` is false while
 * the words after it still say something about the target.
 */
const TARGET_GOES_ON = /^(?:~|(?:with|without|that|it's|other|of|named|in|whose|or|attached|blocked|blocking|defending|you|controlled)\b)/;
export const printedTargets = (words, card = null) => {
  const text = plain(words, card).replace(SELF_NOUN, '~').replace(/\([^)]*\)/g, '').replace(/"[^"]*"/g, '""');
  const out = [], re = /(?:\b(?:up to )?(?:one|two|three|four|five|six|x|any number of) (?:other )?|\banother |\bother )?\btargets?\b(?= )/gi;
  for (let m; (m = re.exec(text));) {
    const c = new Cursor(text.slice(m.index).toLowerCase()), alts = targetAlts(c);
    out.push({ at: m.index, words: alts ? text.slice(m.index, m.index + c.at).trim() : m[0], alts, whole: !!alts && !TARGET_GOES_ON.test(c.rest),
      card: /\b(?:cards?|spells?)\b/i.test(alts ? text.slice(m.index, m.index + c.at) : ''), rest: alts ? c.rest : text.slice(m.index + m[0].length).trim() });
  }
  return out;
};
