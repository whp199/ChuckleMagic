// src/services/hangoutTaste.js — what each guest likes, and how much (0.96.0).
//
// THE PROBLEM THIS SOLVES. At Brew Night a guest is present the whole evening:
// every card turned over gets a look from every planeswalker at the table,
// every offer gets a tick or a cross from the other two, and none of it may
// cost a model call. So the app itself has to know what Liliana makes of a
// card. The roster does not say: a persona record is how a planeswalker TALKS
// (a prompt, four lines of banter) and nothing about what they would put in a
// deck. Leave that to whichever module needs an opinion and there are three
// Lilianas at the table — one who picks, one who votes and one who pulls a
// face — and they disagree with each other.
//
// So a guest's taste is written down ONCE, here, and one number comes out of
// it. Four choices shape the file:
//
//   * A TASTE IS DATA, A SCORE IS ARITHMETIC. What a guest loves and hates is
//     a short list of patterns with weights; `scoreCard` is one sum of five
//     terms whose sizes are all in `TASTE_WEIGHTS`. Nothing is hidden in a
//     branch, so "why did Chandra pull a face at that" has an answer a test
//     can state — and `tasteReasons` hands the same answer to a caller that
//     wants to say it aloud.
//   * THE DECK'S OWN READERS. A pattern is written in the vocabulary the rest
//     of the room already uses — a role from `roleOf`, a theme from
//     `matchesTheme`, a tribe from `matchesTribe` — so when Jace loves card
//     draw, the cards he loves are the ones the Draw row counts. A phrase is
//     read the way a theme reads one: over the type line and the rules text of
//     every face, the bracketed reminders left out, so a card is not hasty
//     for a keyword that only its reminder text mentions.
//   * OPINION, NOT PERMISSION. A score never lets a card into a deck or keeps
//     one out; `admitCard` does that. A guest may love a card the brief
//     forbids, and the table then says no in its own words. Nor does a score
//     know what a card costs: the budget is a rule, not a taste.
//   * UNKNOWN IS NEUTRAL. A card whose rank nobody knows is neither a staple
//     nor a deep cut. A persona with nothing to read has no colours, no loves
//     and no hates; what is left of its score is what the deck needs, which
//     is the opinion of a guest with none of their own.
//
// THE SEVEN are tables (`TASTE`). A persona the player wrote has no table, so
// `tasteOf` reads one off the record: the colours it lists, the archetype
// words on its style line ("Aggro · burn") and the deckbuilding words in its
// description, minding who is said to HATE what. That reading is a guess from
// prose and is treated as one — a word found in a description weighs less
// than one written on the style line, and the reading is capped, so a long
// character card does not come out loving everything.
//
// THE TWO KNOBS a guest brings from the match: `stubborn` is the roster's
// `grudge` and `deferent` its `politics` (`personaKnobs`), wherever a persona
// sets them. A stubborn guest cares less what the deck is short of; a
// deferent one warms to what the player took and cools on what they passed.
//
// PURE. A card, a taste and a room in; a number out, the same number every
// time. No clock, no randomness, no fetch, no storage, and nothing handed in
// is written to. The one thing kept is a memo of the taste read from each
// custom persona record — records are replaced when they change, never
// edited in place (`normalizePersona`), so the memo cannot go stale.

import { COLOR_ORDER } from './hangoutTypes';
import { isBasicLand, isLand } from './cardCatalogue';
import { matchesTheme, matchesTribe, roleOf, themeByKey } from './cardQuery';
import { DEEP_CUT_RANK, FRESH_RANK, SKELETON, STAPLE_RANK } from './deckRules';
import { personaKnobs } from './opponents';

/**
 * One thing a guest loves or hates. Every key given has to hold of the card:
 * `{ type: 'creature', minPower: 5 }` is a big creature, not any creature.
 *
 * @typedef {object} TastePattern
 * @property {string} label        What it is, in words a line can say ("card draw").
 * @property {number} weight       0..1: how much the guest cares.
 * @property {string} [theme]      A key of THEMES (cardQuery.js).
 * @property {string} [role]       A skeleton role, as `roleOf` files the card.
 * @property {string} [type]       Words of the type line, on any face ('instant', 'legendary creature').
 * @property {string} [tribe]      A creature type, as `matchesTribe` reads it.
 * @property {RegExp} [text]       Over the type line and rules text of every face, reminders left out.
 * @property {RegExp} [except]     A card that ALSO says this is not what the pattern means.
 * @property {number} [maxMv]      A spell (never a land) costing this or less.
 * @property {number} [minMv]      A spell costing this or more.
 * @property {number} [minPower]   Printed power of at least this.
 */

/**
 * What one guest likes.
 *
 * @typedef {object} Taste
 * @property {string[]} colors          Their own colours, in WUBRG order; [] for none.
 * @property {TastePattern[]} loves
 * @property {TastePattern[]} hates
 * @property {number} deepCut           0..1: 0 trusts the cards everyone plays, 1 hunts for the ones nobody does.
 * @property {number} stubborn          0..1: how little the deck's needs move them.
 * @property {number} deferent          0..1: how much the player's takes and passes move them.
 * @property {{theme?: string, tribe?: string, type?: string, text?: string}} lovesAsk
 *   The search that deals this guest's own pack (`buildSearchQuery`); {} when they have no favourite.
 */

// ─── Reading a card ─────────────────────────────────────────────────────────

const REMINDER_TEXT = /\([^()]*\)/g;

// Rules text as cardQuery reads it: the bracketed reminders gone, each line
// left clean. Dash's reminder says "it gains haste"; the card does not.
const withoutReminders = (text) => String(text || '')
  .replace(REMINDER_TEXT, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();

// Every face, front first. A CatCard keeps the front face at the top level and
// the back face beside it, so "both faces" has to be asked for.
const facesOf = (card) => {
  const faces = Array.isArray(card.cardFaces) ? card.cardFaces : [];
  if (faces.length > 1) {
    return faces.map((face, index) => ({
      typeLine: face?.typeLine || (index === 0 ? card.typeLine || '' : ''),
      text: withoutReminders(face?.rulesText)
    }));
  }
  const front = { typeLine: card.typeLine || '', text: withoutReminders(card.rulesText) };
  return card.backRulesText ? [front, { typeLine: '', text: withoutReminders(card.backRulesText) }] : [front];
};

// One card as the patterns look at it. A score asks the same three questions
// of a card a dozen times over, so each is answered once and kept for the call.
const viewOf = (card) => {
  let faces = null;
  let reading = null;
  let role = null;
  const view = {
    card,
    faces: () => (faces ??= facesOf(card)),
    // The type lines, a new line, then the rules text: what a theme's `test` is run over.
    reading: () => (reading ??= `${view.faces().map(face => face.typeLine).filter(Boolean).join(' // ')}\n${view.faces().map(face => face.text).filter(Boolean).join('\n')}`),
    role: () => (role ??= roleOf(card))
  };
  return view;
};

const typeWordsOf = (line) => String(line || '').toLowerCase().split(/[^a-z'-]+/).filter(Boolean);

// Whole words of one face's type line: 'instant' is not found in "Instantaneous".
const hasTypes = (view, type) => {
  const wanted = typeWordsOf(type);
  return wanted.length > 0 && view.faces().some((face) => {
    const held = new Set(typeWordsOf(face.typeLine));
    return wanted.every(word => held.has(word));
  });
};

// The keys that say WHAT a pattern is looking for. `except` only narrows one,
// and a pattern with none of these describes nothing — it must not match
// every card ever printed.
const PATTERN_KEYS = Object.freeze(['theme', 'role', 'type', 'tribe', 'text', 'maxMv', 'minMv', 'minPower']);

const says = (pattern, key) => pattern[key] !== undefined && pattern[key] !== null && pattern[key] !== '';

const fits = (view, pattern) => {
  if (!pattern || typeof pattern !== 'object' || !PATTERN_KEYS.some(key => says(pattern, key))) return false;
  const { card } = view;
  // Cheapest first: a number, a type line, and only then a reading of the text.
  if (says(pattern, 'maxMv') || says(pattern, 'minMv')) {
    // A land costs nothing, and "cheap spells" is not a love of lands.
    const mv = Number(card.cmc);
    if (isLand(card) || !Number.isFinite(mv)) return false;
    if (says(pattern, 'maxMv') && !(mv <= pattern.maxMv)) return false;
    if (says(pattern, 'minMv') && !(mv >= pattern.minMv)) return false;
  }
  // "*" and "1+*" are not numbers, and a card with no power is not a big one.
  if (says(pattern, 'minPower') && !(card.power !== null && card.power !== undefined && Number(card.power) >= pattern.minPower)) return false;
  if (says(pattern, 'type') && !hasTypes(view, pattern.type)) return false;
  if (says(pattern, 'role') && view.role() !== pattern.role) return false;
  if (says(pattern, 'theme') && !matchesTheme(card, pattern.theme)) return false;
  if (says(pattern, 'tribe') && !matchesTribe(card, pattern.tribe)) return false;
  // A phrase that is not a RegExp cannot be looked for, and so is not found.
  if (pattern.text instanceof RegExp ? !pattern.text.test(view.reading()) : says(pattern, 'text')) return false;
  if (pattern.except instanceof RegExp && pattern.except.test(view.reading())) return false;
  return true;
};

// ─── The patterns ───────────────────────────────────────────────────────────

/** "A, B or C" in front of the noun a phrase is waiting for: up to `n` such words. */
const words = (n) => `(?:[\\w'-]+,? (?:or |and )?){0,${n}}`;

// No `g` on any of these: a shared RegExp that remembers where it stopped
// answers every second card wrongly.

// "Counter target noncreature spell", "counter that spell unless…", "counter
// up to one target spell" — never the counters a creature wears, which are
// put ON a target.
const COUNTERSPELL = new RegExp(`\\bcounter (?:up to \\w+ )?(?:target|that) ${words(5)}(?:spell|ability)\\b`, 'i');

// The words of the combat step: attacking, blocking, and the keywords that
// only matter there.
const COMBAT = /\b(?:attacks?|attacking|attacked|blocks?|blocking|blocked|combat damage|trample|menace|first strike|double strike|fights?)\b/i;

// Life that was taken from somebody is a drain, and a drain is not what a
// guest who scorns lifegain is scorning: Blood Artist gains a life a turn
// and belongs in every deck Liliana ever built.
const DRAIN = /\b(?:loses?|lost) (?:[\w-]+ ){0,3}life\b/i;

// A number of damage, to anything. "Deals combat damage to a player" is a
// trigger waiting for an attack, not fire.
const DAMAGE = /\bdeals? (?:\d+|X|that much|twice that much) damage\b|\bdeals? damage equal to\b/i;

const HASTE = /\bhaste\b/i;

// The whole word: flashback is a graveyard's business.
const FLASH = /\bflash\b/i;

// Taking a turn away a card at a time: bounce, permanents that stay tapped,
// spells that have to wait their turn, turns that are skipped or taken twice.
const TEMPO = new RegExp([
  `\\breturn (?:up to \\w+ )?(?:another )?target ${words(5)}to (?:its|their) owner's hand\\b`,
  "\\b(?:doesn't|don't) untap\\b",
  '\\bextra turn\\b',
  '\\bskips? (?:their|your|his or her) next\\b',
  '\\bphases? out\\b',
  '\\bonly any time they could cast a sorcery\\b',
  '\\bas though (?:it|they) had flash\\b'
].join('|'), 'i');

// "Destroy target land", "destroy all lands" — not the land at the end of
// Boseiju's list of three things it may answer.
const RAZES_LANDS = /\bdestroys? (?:all|each|target|up to \w+ target) (?:[\w-]+ ){0,2}lands?\b/i;

const WRECKS_ARTIFACTS = new RegExp(`\\bdestroys? (?:all|each|target|up to \\w+ target) ${words(3)}artifacts?\\b`, 'i');

// A team-wide bonus, standing or for a turn.
const ANTHEM = /\b(?:creatures?|tokens) you control (?:[\w' ]+ )?gets? \+(?:\d+|X)\/\+(?:\d+|X)/i;

// Feeding one creature to another card. "Sacrifice this creature" is a
// soldier doing its duty and "each opponent sacrifices" is somebody else's
// loss; neither is this.
const SACRIFICES_ITS_OWN = new RegExp(`\\bsacrifice (?:a|an|another|one|two|three|X|any number of|that many) ${words(3)}(?:creatures?|tokens?|permanents?)\\b`, 'i');

// A game that ends without anybody having been attacked.
const UNEARNED = /\byou win the game\b|\bloses? the game\b|\binfect\b|\bpoison counters?\b|\beach opponent loses\b/i;

// What a theme is called in a sentence that begins "Loves …". The rest keep
// their own label, lower-cased.
const THEME_SAID_AS = Object.freeze({
  graveyard: 'the graveyard',
  spellslinger: 'spellslinging',
  stompy: 'cards that count power',
  clones: 'copies',
  legends: 'legends',
  toughness: 'cards that count toughness'
});

const themeKind = (key, more = {}) => {
  const theme = themeByKey(key);
  return { label: THEME_SAID_AS[theme.key] || theme.label.toLowerCase(), theme: theme.key, ask: { theme: theme.key }, ...more };
};

// Every kind of thing a taste can be about, written once and used twice: by
// the seven's tables and by the reader of a custom persona. `ask` is the
// search that brings more of it back, where one phrase or one type does that
// faithfully; a kind without one cannot be what a guest's own pack is dealt from.
const KINDS = Object.freeze({
  // What a card is for.
  draw: { label: 'card draw', role: 'draw', ask: { text: 'draw a card' } },
  ramp: { label: 'ramp', role: 'ramp', ask: { text: 'search your library for a basic land' } },
  removal: { label: 'removal', role: 'removal', ask: { text: 'destroy target' } },
  wipes: { label: 'board wipes', role: 'wipe', ask: { text: 'destroy all' } },
  wins: { label: 'ways to win', role: 'win' },
  // What a deck is about.
  graveyard: themeKind('graveyard'),
  reanimation: themeKind('reanimation'),
  sacrifice: themeKind('sacrifice'),
  tokens: themeKind('tokens'),
  counters: themeKind('counters'),
  artifacts: themeKind('artifacts'),
  enchantments: themeKind('enchantments'),
  auras: themeKind('auras'),
  lifegain: themeKind('lifegain'),
  spellslinger: themeKind('spellslinger'),
  landfall: themeKind('landfall'),
  blink: themeKind('blink'),
  equipment: themeKind('equipment'),
  burn: themeKind('burn'),
  mill: themeKind('mill'),
  wheels: themeKind('wheels'),
  treasure: themeKind('treasure'),
  stompy: themeKind('stompy'),
  flying: themeKind('flying'),
  deathtouch: themeKind('deathtouch'),
  proliferate: themeKind('proliferate'),
  theft: themeKind('theft'),
  copies: themeKind('clones'),
  grouphug: themeKind('grouphug'),
  chaos: themeKind('chaos'),
  snow: themeKind('snow'),
  legends: themeKind('legends'),
  toughness: themeKind('toughness'),
  vehicles: themeKind('vehicles'),
  planeswalkers: themeKind('planeswalkers'),
  // The cards themselves.
  instants: { label: 'instants', type: 'instant', ask: { type: 'instant' } },
  lands: { label: 'lands', type: 'land', ask: { type: 'land' } },
  bigCreatures: { label: 'big creatures', type: 'creature', minPower: 5 },
  cheapSpells: { label: 'cheap spells', maxMv: 2 },
  slowSpells: { label: 'spells that cost seven or more', minMv: 7 },
  // What a card says.
  counterspells: { label: 'counterspells', text: COUNTERSPELL, ask: { text: 'counter target spell' } },
  combat: { label: 'combat', text: COMBAT },
  damage: { label: 'anything that deals damage', text: DAMAGE },
  haste: { label: 'haste', text: HASTE, ask: { text: 'haste' } },
  flash: { label: 'flash', text: FLASH, ask: { text: 'flash' } },
  tempo: { label: 'tempo', text: TEMPO },
  anthems: { label: 'anthems', text: ANTHEM, ask: { text: 'creatures you control get' } },
  landDestruction: { label: 'land destruction', text: RAZES_LANDS },
  artifactRemoval: { label: 'artifact removal', text: WRECKS_ARTIFACTS },
  // Narrower than their names: what one of the seven means by the word.
  lifeForItsOwnSake: themeKind('lifegain', { except: DRAIN }),
  ownSacrifice: { label: 'cards that spend their own creatures', text: SACRIFICES_ITS_OWN },
  fairWins: { label: 'wins earned in combat', role: 'win', except: UNEARNED },
  unearnedWins: { label: 'wins nobody can block', role: 'win', text: UNEARNED }
});

const tribeKind = (singular, plural) => ({
  label: plural.replace(/^[a-z]/, letter => letter.toUpperCase()),
  tribe: singular,
  ask: { tribe: singular }
});

// A pattern as a taste carries it: the kind, less the search that deals more
// of it (that is `lovesAsk`'s business), with its weight.
const patternOf = (kind, weight) => {
  const pattern = { ...kind, weight };
  delete pattern.ask;
  return Object.freeze(pattern);
};

const like = (kind, weight) => patternOf(KINDS[kind], weight);

const unit = (value, fallback) => {
  const n = typeof value === 'number' ? value : NaN;
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
};

const colorsOf = (colors) => {
  const held = new Set((typeof colors === 'string' ? [...colors] : Array.isArray(colors) ? colors : []).map(color => String(color).toUpperCase()));
  return COLOR_ORDER.filter(color => held.has(color));
};

const tasteFrom = ({ colors, loves = [], hates = [], deepCut, stubborn, deferent, lovesAsk = {} }) => Object.freeze({
  colors: Object.freeze(colorsOf(colors)),
  loves: Object.freeze([...loves]),
  hates: Object.freeze([...hates]),
  deepCut: unit(deepCut, 0.5),
  stubborn: unit(stubborn, 0.5),
  deferent: unit(deferent, 0.5),
  lovesAsk: Object.freeze({ ...lovesAsk })
});

// ─── The seven ──────────────────────────────────────────────────────────────

/**
 * What each built-in planeswalker likes, by persona id. `colors` are the
 * roster's; `stubborn` and `deferent` are the roster's `grudge` and `politics`
 * where it sets them (Jace, Chandra) and this table's own where it does not.
 * A weight is how much they care, 0..1: three loves at .7 do not make a card
 * loved three times over (see `scoreCard`), and a hate from a half up is one
 * they will say aloud (`tasteLine`).
 */
export const TASTE = Object.freeze({
  // Information over tempo, answers held up, and no interest at all in the
  // combat step.
  jace: tasteFrom({
    colors: ['U'],
    loves: [like('draw', 0.7), like('counterspells', 0.7), like('instants', 0.4)],
    hates: [like('combat', 0.3)],
    deepCut: 0.3,
    stubborn: 0.2,
    deferent: 0.8,
    lovesAsk: { type: 'instant' }
  }),
  // Creatures are disposable and the graveyard is a second hand. Life gained
  // for its own sake bores her; life taken from somebody else does not.
  liliana: tasteFrom({
    colors: ['B'],
    loves: [like('reanimation', 0.7), like('sacrifice', 0.7), like('graveyard', 0.5)],
    hates: [like('lifeForItsOwnSake', 0.6)],
    deepCut: 0.4,
    stubborn: 0.7,
    deferent: 0.3,
    lovesAsk: { theme: 'graveyard' }
  }),
  // Fire, now. A counterspell is somebody saying no, and she will not have
  // it in the deck whoever asks.
  chandra: tasteFrom({
    colors: ['R'],
    loves: [like('burn', 0.7), like('haste', 0.6), like('damage', 0.4), like('cheapSpells', 0.2)],
    hates: [like('counterspells', 0.9), like('slowSpells', 0.2)],
    deepCut: 0.6,
    stubborn: 0.9,
    deferent: 0.1,
    lovesAsk: { theme: 'burn' }
  }),
  // The land first, then what the land can pay for. The one thing she will
  // not forgive is a card that destroys it.
  nissa: tasteFrom({
    colors: ['G'],
    loves: [like('ramp', 0.7), like('landfall', 0.7), like('lands', 0.5), like('bigCreatures', 0.5)],
    hates: [like('landDestruction', 0.7)],
    deepCut: 0.4,
    stubborn: 0.5,
    deferent: 0.6,
    lovesAsk: { theme: 'landfall' }
  }),
  // Everything at the moment of his choosing, and nothing left to chance.
  teferi: tasteFrom({
    colors: ['W', 'U'],
    loves: [like('flash', 0.6), like('wipes', 0.6), like('removal', 0.6), like('tempo', 0.5)],
    hates: [like('chaos', 0.5)],
    deepCut: 0.2,
    stubborn: 0.4,
    deferent: 0.7,
    lovesAsk: { text: 'flash' }
  }),
  // The workshop: artifacts, a second one of anything good, and above all the
  // card nobody else at the table has heard of.
  saheeli: tasteFrom({
    colors: ['U', 'R'],
    loves: [like('copies', 0.7), like('artifacts', 0.6), like('tokens', 0.4)],
    hates: [like('artifactRemoval', 0.5)],
    deepCut: 0.9,
    stubborn: 0.4,
    deferent: 0.6,
    lovesAsk: { theme: 'artifacts' }
  }),
  // An army, the banner over it, and a win that was fought for. She does not
  // spend her own soldiers, and she does not win on a technicality.
  elspeth: tasteFrom({
    colors: ['W'],
    loves: [like('tokens', 0.7), like('anthems', 0.6), patternOf(tribeKind('soldier', 'soldiers'), 0.5), like('fairWins', 0.5)],
    hates: [like('ownSacrifice', 0.7), like('unearnedWins', 0.5)],
    deepCut: 0.3,
    stubborn: 0.6,
    deferent: 0.5,
    lovesAsk: { theme: 'tokens' }
  })
});

/** The taste of a guest there is nothing to read about: no colours, no loves, no hates, every knob in the middle. */
export const NEUTRAL_TASTE = tasteFrom({ colors: [] });

// ─── Reading a persona the player wrote ─────────────────────────────────────

// What a trait weighs by where it was found. A style line is a list of
// archetypes somebody wrote on purpose, and weighs what a table's signature
// love does; a description is prose that happened to use the word. Where one
// word stands for several kinds ("control" is removal, and wipes, and
// counterspells) the first is what the word means and the rest are what
// tends to come with it, at a share of the weight.
const SAID_IN_STYLE = 0.7;
const SAID_IN_PROSE = 0.5;
const COMES_WITH_IT = 0.7;

// Past these a reading stops: a character card runs to four thousand
// characters, and a guest who loves fifteen things loves nothing in particular.
const LOVES_MAX = 6;
const HATES_MAX = 4;

// A word, standing alone. Not `\b`: "+1/+1" begins and ends where `\b` sees
// no boundary.
const standing = (alternatives) => new RegExp(`(?<![a-z0-9])(?:${alternatives})(?![a-z0-9])`, 'g');

// One row: the kinds a word stands for, the words trusted wherever they are
// read, and the words trusted only on a style line. "Control" on a style line
// is an archetype; in a description it is anything from self-control to mind
// control, and "an aura of menace" is not a love of Auras.
const say = (kinds, prose, styleOnly = '') => ({
  kinds: kinds.map(kind => KINDS[kind]),
  said: prose ? standing(prose) : null,
  styled: styleOnly ? standing(styleOnly) : null
});

const TRAITS = Object.freeze([
  say(['reanimation'], 'reanimat(?:e|es|or|ors|ion)|raises? the dead|resurrect(?:s|ion)?'),
  say(['graveyard'], "graveyards?|necromanc(?:y|ers?)|undead|undeath|corpses?|lich(?:es)?|the dead"),
  say(['sacrifice'], 'sacrific(?:e|es|ial)|aristocrats'),
  say(['tokens'], 'tokens|go(?:es)?[- ]wide|swarms?|hordes?|armies|legions?', 'token|army'),
  say(['counters'], '\\+1/\\+1|plus[- ]one counters'),
  say(['artifacts'], 'artifacts?|artificers?|inventors?|tinker(?:s|er|ers|ing)?|machines?|machinery|clockwork|automatons?|gadgets?|engineers?|contraptions?'),
  say(['enchantments'], 'enchantments?|enchantress(?:es)?'),
  say(['auras'], '', 'auras?'),
  say(['lifegain'], 'lifegain|life[- ]gain|healers?|healing'),
  say(['spellslinger'], 'spellslingers?|spell[- ]slinging|spellcasters?|spellcraft|instants and sorceries|wizards?|wizardry|sorcer(?:y|ers?|ess|esses)|archmages?|mages?'),
  say(['landfall'], 'landfall|lands matter'),
  say(['blink'], 'flicker(?:s|ing)?', 'blink'),
  say(['equipment'], 'equipment|swords?|blades?|weapons?|weaponsmiths?|blacksmiths?|armou?r(?:y|ers?)?|voltron'),
  say(['burn', 'damage'], 'burn|direct damage|pyromanc(?:y|ers?)|fire|fires|flames?|inferno|fireballs?|lightning'),
  say(['mill'], 'milling', 'mill'),
  say(['wheels'], 'discard', 'wheels?|madness'),
  say(['treasure'], 'treasures?|plunder|loot|hoards?'),
  say(['bigCreatures', 'stompy'], 'stompy|big creatures|huge creatures|behemoths?|trample|fatties'),
  say(['flying'], 'fl(?:y|i)ers|flying creatures'),
  say(['deathtouch'], 'poison(?:s|er|ers|ous)?|venom(?:ous)?|toxic|infect|deathtouch|plagues?'),
  say(['proliferate'], 'proliferat(?:e|es|ion)'),
  say(['theft'], 'thie(?:f|ves)|steals?|stealing|theft|burglars?|larceny'),
  say(['copies'], 'clones?|cop(?:y|ies)|mimics?|doppelgangers?|shapeshifters?|duplicates?'),
  say(['grouphug'], 'group[- ]?hug'),
  say(['chaos'], 'chaos|chaotic|coin flips?|gambl(?:e|es|er|ers|ing)|dice|tricksters?'),
  say(['snow'], 'snow|frost|frozen|glaciers?|winter'),
  say(['legends'], 'legends matter', 'historic|legendary'),
  say(['toughness'], 'toughness matters', 'defenders?|walls?'),
  say(['vehicles'], 'vehicles?|airships?|pilots?'),
  say(['planeswalkers'], 'superfriends|planeswalkers matter'),
  say(['ramp'], 'ramp(?:s|ing)?|mana rocks?|mana dorks?|big mana'),
  say(['lands'], '', 'lands?'),
  say(['draw'], 'card draw|card advantage|draws? cards|drawing cards|scholars?|librarians?|loremasters?|knowledge'),
  say(['removal'], 'removal|kill spells?|assassins?|executioners?'),
  say(['wipes'], 'board ?wipes?|wraths?|mass removal|cataclysms?|apocalypse', 'wipes?'),
  say(['counterspells'], 'counterspells?|counter[- ]?magic', 'permission'),
  say(['removal', 'wipes', 'counterspells'], '', 'control'),
  say(['haste', 'cheapSpells'], 'aggro|aggressive(?:ly)?|berserkers?|reckless'),
  say(['haste'], 'haste|hasty|impatient|impulsive'),
  say(['flash', 'tempo'], 'ambush(?:es)?|instant speed', 'flash|tempo'),
  say(['wins'], 'combos?'),
  say(['anthems'], 'anthems?|banners?'),
  say(['landDestruction'], 'land destruction|armageddon'),
  say(['instants'], '', 'instants?')
]);

// The creature types a character is likely to be, command or collect, as
// "singular" and the plural (and other) forms it is written in.
const TRIBE_WORDS = Object.freeze([
  ['angel', 'angels', 'angels?'], ['cat', 'cats', 'cats?'], ['cleric', 'clerics', 'clerics?'], ['demon', 'demons', 'demons?'],
  ['devil', 'devils', 'devils?'], ['dinosaur', 'dinosaurs', 'dinosaurs?'], ['dragon', 'dragons', 'dragons?'],
  ['druid', 'druids', 'druids?'], ['dwarf', 'dwarves', 'dwarf|dwarfs|dwarves|dwarven'], ['eldrazi', 'eldrazi', 'eldrazi'],
  ['elf', 'elves', 'elf|elves|elven|elvish'], ['faerie', 'faeries', 'faeries?|fairy|fairies|fae'], ['goblin', 'goblins', 'goblins?'],
  ['golem', 'golems', 'golems?'], ['hydra', 'hydras', 'hydras?'], ['knight', 'knights', 'knights?'],
  ['merfolk', 'merfolk', 'merfolk|mermaids?|mermen'], ['ninja', 'ninjas', 'ninjas?'], ['pirate', 'pirates', 'pirates?'],
  ['phyrexian', 'phyrexians', 'phyrexians?'], ['rat', 'rats', 'rats?'], ['rogue', 'rogues', 'rogues?'],
  ['samurai', 'samurai', 'samurai'], ['shaman', 'shamans', 'shamans?'], ['skeleton', 'skeletons', 'skeletons?'],
  ['sliver', 'slivers', 'slivers?'], ['snake', 'snakes', 'snakes?|serpents?'], ['soldier', 'soldiers', 'soldiers?'],
  ['sphinx', 'sphinxes', 'sphinx|sphinxes'], ['spider', 'spiders', 'spiders?'], ['squirrel', 'squirrels', 'squirrels?'],
  ['treefolk', 'treefolk', 'treefolk'], ['vampire', 'vampires', 'vampires?|vampiric'], ['warrior', 'warriors', 'warriors?'],
  ['werewolf', 'werewolves', 'werewolf|werewolves'], ['wolf', 'wolves', 'wolf|wolves'], ['zombie', 'zombies', 'zombies?']
]);

const TRIBE_TRAITS = Object.freeze(TRIBE_WORDS.map(([singular, plural, forms]) => ({
  kinds: [tribeKind(singular, plural)],
  said: standing(forms),
  styled: null,
  tribe: true
})));

const ALL_TRAITS = Object.freeze([...TRAITS, ...TRIBE_TRAITS]);

// Who is said to feel what. The LAST of these before a word, inside its own
// sentence, decides the word: "hates counterspells and board wipes, but loves
// dragons" is two hates and a love.
const DISLIKES = standing([
  'hates?', 'hated', 'despises?', 'loathes?', 'detests?', 'dislikes?', 'scorns?', 'disdains?', 'distrusts?',
  'shuns?', 'avoids?', 'forbids?', 'refuses?', 'cannot stand', "can't stand", 'looks? down on',
  'no patience for', 'no time for', 'no love for', 'no use for', 'contempt for', 'bored by', 'tired of', 'sick of',
  "(?:never|won't|will not|doesn't|does not|would never) (?:plays?|runs?|uses?|touch(?:es)?|casts?|trusts?)"
].join('|'));
const LIKES = standing([
  'loves?', 'loved', 'likes?', 'adores?', 'favou?rs?', 'prefers?', 'enjoys?', 'delights? in', 'relish(?:es)?',
  'plays?', 'runs?', 'builds?', 'collects?', 'commands?', 'wields?', 'masters?',
  // A turn in the sentence ends whatever dislike came before it.
  'but', 'yet', 'though', 'however', 'instead'
].join('|'));

// On a style line there is no verb to read: "No counterspells" is the whole remark.
const STYLE_NO = /^(?:no|not|never|anti)(?![a-z])[- ]*/;

// A dragon slayer does not collect dragons.
const SLAYER = /^[- ]?(?:hunters?|slayers?|killers?|bane)(?![a-z])/;

const SENTENCE_END = /[.!?;\n]/;

// Lower case, accents folded, one kind of apostrophe: what the word lists are written in.
const fold = (text) => String(text || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'")
  .toLowerCase();

const lastEnd = (pattern, text) => {
  let end = -1;
  for (const match of text.matchAll(pattern)) end = match.index + match[0].length;
  return end;
};

// "Never plays" ends where "plays" ends, so a tie goes to the dislike.
const dislikedIn = (clause) => {
  const no = lastEnd(DISLIKES, clause);
  return no >= 0 && no >= lastEnd(LIKES, clause);
};

const sentenceUpTo = (text, at) => {
  let from = at;
  while (from > 0 && !SENTENCE_END.test(text[from - 1])) from -= 1;
  return text.slice(from, at);
};

// Every trait a text names, in the order it names them.
const mentionsIn = (text, { styled }) => {
  const found = [];
  ALL_TRAITS.forEach((trait, row) => {
    for (const pattern of [trait.said, styled ? trait.styled : null]) {
      if (!pattern) continue;
      for (const match of text.matchAll(pattern)) {
        const end = match.index + match[0].length;
        const disliked = dislikedIn(sentenceUpTo(text, match.index)) || (styled && STYLE_NO.test(text));
        const hunted = trait.tribe === true && SLAYER.test(text.slice(end));
        found.push({ kinds: trait.kinds, at: match.index, row, liked: disliked === hunted });
      }
    }
  });
  return found.sort((a, b) => a.at - b.at || a.row - b.row);
};

// "Reanimator · sacrifice", "Aggro, burn", "Tokens & anthems", "Ramp/landfall":
// one phrase a remark. The stroke in "+1/+1" is not a separator.
const stylePhrases = (style) => fold(style).split(/[·•|,;&\n]+|(?<![0-9])\/(?!\+?[0-9])/).map(phrase => phrase.trim()).filter(Boolean);

// A guild, a shard or a wedge is a colour pair or trio by another name.
const COLOUR_NAMES = Object.freeze({
  azorius: 'WU', dimir: 'UB', rakdos: 'BR', gruul: 'RG', selesnya: 'GW',
  orzhov: 'WB', izzet: 'UR', golgari: 'BG', boros: 'RW', simic: 'GU',
  esper: 'WUB', grixis: 'UBR', jund: 'BRG', naya: 'RGW', bant: 'GWU',
  abzan: 'WBG', jeskai: 'URW', sultai: 'BGU', mardu: 'RWB', temur: 'GUR'
});
const COLOUR_WORDS = Object.freeze({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' });
const ONE_COLOUR = Object.keys(COLOUR_WORDS).join('|');
const A_COLOUR_WORD = new RegExp(ONE_COLOUR, 'g');

// A colour only counts where it is plainly Magic's: "mono-red", "black-green
// deck", "blue mana", "Golgari". Black hair and green eyes are not an identity.
const COLOUR_CLAIMS = Object.freeze([
  standing(Object.keys(COLOUR_NAMES).join('|')),
  standing(`mono[- ]?(?:${ONE_COLOUR})`),
  standing(`(?:${ONE_COLOUR})(?:(?:[-/]| and )(?:${ONE_COLOUR}))?[- ](?:mana|mages?|magic|decks?|spells|cards|planeswalkers?)`),
  standing('five[- ]colou?r|wubrg')
]);

// What one claim comes to: every colour for "five-colour", a guild's colours
// for its name, and otherwise the colour words the claim is made of.
const coloursOfClaim = (said) => {
  if (/five|wubrg/.test(said)) return [...COLOR_ORDER];
  if (Object.hasOwn(COLOUR_NAMES, said)) return [...COLOUR_NAMES[said]];
  return (said.match(A_COLOUR_WORD) || []).map(word => COLOUR_WORDS[word]);
};

const coloursNamedIn = (text) => {
  const held = new Set();
  COLOUR_CLAIMS.forEach((claim) => {
    for (const match of text.matchAll(claim)) coloursOfClaim(match[0]).forEach(color => held.add(color));
  });
  return COLOR_ORDER.filter(color => held.has(color));
};

// Words for a guest who goes looking, and for one who plays what works.
const SEEKS_THE_ODD = standing('obscure|forgotten|eccentric|oddit(?:y|ies)|curios?|curiosities|strange|weird|unusual|experimental|janky?|hidden gems?|underplayed|nobody (?:else )?plays');
const TRUSTS_THE_PROVEN = standing('staples?|proven|tried and true|efficient|efficiency|optimal|competitive|cedh|pragmatic|classics?|orthodox|by the book');
const LEANING = 0.3;

const isSet = (value) => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value));

// `stubborn` is the roster's `grudge` and `deferent` its `politics`, wherever
// the record sets them; elsewhere the taste keeps its own.
const knobsOf = (persona, base) => {
  const knobs = personaKnobs(persona);
  return {
    stubborn: isSet(persona?.grudge) ? knobs.grudge : base.stubborn,
    deferent: isSet(persona?.politics) ? knobs.politics : base.deferent
  };
};

const askOf = (kind) => (kind.ask ? { ...kind.ask } : null);

const readTaste = (persona) => {
  const style = stylePhrases(persona.style);
  // A record with no description still says who it is in its prompt — which
  // is all a built-in added to the roster without a table here would have.
  const prose = fold(persona.description || persona.prompt || '');

  const held = new Map();   // label → { kind, weight, liked }, in the order first named
  const note = (kinds, weight, liked) => kinds.forEach((kind, index) => {
    // The first mention stands: the style line is read first, and it was written on purpose.
    if (held.has(kind.label)) return;
    held.set(kind.label, { kind, liked, weight: index === 0 ? weight : Math.round(weight * COMES_WITH_IT * 100) / 100 });
  });
  style.forEach((phrase) => {
    const named = mentionsIn(phrase, { styled: true });
    named.forEach(mention => note(mention.kinds, SAID_IN_STYLE, mention.liked));
    if (named.length > 0) return;
    // Not a word from the lists above, but perhaps a theme by one of its
    // names ("Superfriends", "Group hug") — the whole phrase, or each side of
    // an "and", never a word picked out of it: "Slice of Life" is a genre,
    // not lifegain.
    const liked = !STYLE_NO.test(phrase);
    const bare = phrase.replace(STYLE_NO, '');
    const themes = [bare, ...bare.split(' and ')].map(themeByKey).filter(Boolean);
    themes.forEach(theme => note([themeKind(theme.key)], SAID_IN_STYLE, liked));
  });
  mentionsIn(prose, { styled: false }).forEach(mention => note(mention.kinds, SAID_IN_PROSE, mention.liked));

  const all = [...held.values()];
  // Heaviest first; the sort is stable, so within a weight the order named stands.
  const side = (liked, max) => all.filter(entry => entry.liked === liked).sort((a, b) => b.weight - a.weight).slice(0, max);
  const loved = side(true, LOVES_MAX);
  const hated = side(false, HATES_MAX);

  // The colours the record lists are a fact; colours named in its prose are a reading.
  const given = colorsOf(persona.colors);
  const everything = `${style.join('\n')}\n${prose}`;
  const colors = given.length > 0 ? given : coloursNamedIn(everything);
  const odd = lastEnd(SEEKS_THE_ODD, everything) >= 0;
  const proven = lastEnd(TRUSTS_THE_PROVEN, everything) >= 0;
  const knobs = knobsOf(persona, NEUTRAL_TASTE);

  // Nothing to read is THE neutral taste, not a copy of it: a caller can ask
  // whether a guest has any opinions of their own with one comparison.
  const silent = loved.length === 0 && hated.length === 0 && colors.length === 0 && odd === proven &&
    knobs.stubborn === NEUTRAL_TASTE.stubborn && knobs.deferent === NEUTRAL_TASTE.deferent;
  if (silent) return NEUTRAL_TASTE;

  return tasteFrom({
    colors,
    loves: loved.map(entry => patternOf(entry.kind, entry.weight)),
    hates: hated.map(entry => patternOf(entry.kind, entry.weight)),
    deepCut: 0.5 + (odd ? LEANING : 0) - (proven ? LEANING : 0),
    ...knobs,
    // Their own pack is dealt from the first thing they love that one search can find.
    lovesAsk: loved.map(entry => askOf(entry.kind)).find(Boolean) || {}
  });
};

const READ = new WeakMap();

/**
 * A persona's taste: the table for one of the seven; for a persona the player
 * wrote, a reading of its `colors`, the archetype words of its `style` and the
 * deckbuilding words of its description. Neutral and colourless when there is
 * nothing to read. Takes the record (or a built-in's id) and never throws.
 */
export const tasteOf = (persona) => {
  const record = typeof persona === 'string' ? { id: persona } : persona;
  if (!record || typeof record !== 'object') return NEUTRAL_TASTE;
  if (record.custom !== true && typeof record.id === 'string' && Object.hasOwn(TASTE, record.id)) {
    const table = TASTE[record.id];
    const knobs = knobsOf(record, table);
    return knobs.stubborn === table.stubborn && knobs.deferent === table.deferent ? table : Object.freeze({ ...table, ...knobs });
  }
  if (!READ.has(record)) READ.set(record, readTaste(record));
  return READ.get(record);
};

// ─── The score ──────────────────────────────────────────────────────────────

/**
 * The size of each term of a score. They add up to more than 1 on purpose —
 * a card can be everything a guest wants at once — and the sum is clamped.
 */
export const TASTE_WEIGHTS = Object.freeze({
  /** What they love, less what they hate. */
  fondness: 0.65,
  /** A card wholly in their own colours… */
  colour: 0.1,
  /** …and how much of that a card wholly outside them loses. Less than it gains: a guest at somebody else's table is cool, not sulking. */
  offColour: 0.5,
  /** A card for the row the deck is furthest short of. */
  need: 0.25,
  /** The share of that a wholly stubborn guest ignores. */
  needIgnored: 0.6,
  /** A land is the dullest thing a deck needs, and the room hands the basics out itself. */
  landNeed: 0.5,
  /** How far a row filled past its target counts against the next card for it. */
  overfull: 0.5,
  /** A staple or a deep cut, for a guest who leans all the way one way. */
  depth: 0.2,
  /** A card the player took or passed, to a guest who does not defer at all… */
  steer: 0.15,
  /** …and how much more to one who defers completely. */
  steerDeferent: 0.35,
  /** A card more played than the "weirder" the player asked for, as a share of a pass. */
  plain: 0.5
});

/** The lines a score crosses: at or past `love` a guest loves the card, at or past `want` wants it, at or past `meh` shrugs; below that, no. */
export const FEELING_AT = Object.freeze({ love: 0.55, want: 0.15, meh: -0.25 });

// The skeleton's targets, by role. `deckRules.js` owns the skeleton and adapts
// it to the deck in hand; a taste only needs to know which rows are far from
// full, and reads the same numbers before that adapting — its own, not a copy
// of them, so the two cannot drift apart. The three lines drawn through a
// card's EDHREC rank (staple, fresh, deep cut) are read from there too.
const ROW_TARGETS = SKELETON;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// A score is an opinion, not a measurement: three decimals, so it is the same
// number on every engine however that engine rounds a logarithm.
const rounded = (value) => {
  const r = Math.round(value * 1000) / 1000;
  return r === 0 ? 0 : r;
};

const weightOf = (pattern) => unit(pattern?.weight, 0);

// Loves do not add, they compound: a card that is two things a guest loves is
// loved more than either, and never more than completely.
const pull = (view, patterns) => 1 - patterns.reduce((left, pattern) => (fits(view, pattern) ? left * (1 - weightOf(pattern)) : left), 1);

const listOf = (value) => (Array.isArray(value) ? value : []);

// 1 for a card wholly in the guest's colours, a penalty for one wholly outside
// them, 0 for a colourless card and for a guest with no colours of their own.
// Colour IDENTITY, because that is what a land or a Talisman has.
const colourAffinity = (card, colors) => {
  const identity = listOf(card.colorIdentity).length > 0 ? card.colorIdentity : listOf(card.colors);
  if (colors.length === 0 || identity.length === 0) return 0;
  const share = identity.filter(color => colors.includes(color)).length / identity.length;
  return share - TASTE_WEIGHTS.offColour * (1 - share);
};

// −1 for a staple, 0 on the line where "fresh" begins, 1 for a deep cut, and a
// straight line between them on a logarithmic scale — rank 600 is nearer to
// 1,000 than to 300 in every way that matters.
const depthOf = (card) => {
  const rank = card.edhrecRank;
  if (!Number.isFinite(rank)) {
    // No rank. Where the record says the rank was looked for (`known.rank`)
    // and the card is legal, nobody plays it: as deep as a cut gets. A banned
    // card has no rank because nobody MAY play it, and a card read back from
    // the match cache never had one to lose; neither says anything.
    return card.known?.rank === true && card.legalCommander === 'legal' ? 1 : 0;
  }
  if (rank <= STAPLE_RANK) return -1;
  if (rank >= DEEP_CUT_RANK) return 1;
  return rank <= FRESH_RANK
    ? Math.log(rank / FRESH_RANK) / Math.log(FRESH_RANK / STAPLE_RANK)
    : Math.log(rank / FRESH_RANK) / Math.log(DEEP_CUT_RANK / FRESH_RANK);
};

const qtyOf = (entry) => (Number.isFinite(entry?.qty) && entry.qty > 0 ? entry.qty : 1);

// How far a row is from its target, as a share of the target: 1 when it is
// empty, 0 when it is full, and a little below 0 once it is past full.
const shortfall = (have, want) => (have < want
  ? (want - have) / want
  : -TASTE_WEIGHTS.overfull * Math.min(1, (have - want) / want));

// The brief's theme and tribe rules that carry a goal, each as a test of one
// card. A rule that names no theme or no creature type is a meter nothing
// moves: `matchesTheme` and `matchesTribe` answer false for a name that names
// nothing.
const meters = (room) => listOf(room?.brief?.constraints).flatMap((rule) => {
  const goal = Number(rule?.params?.goal);
  if (!(goal > 0)) return [];
  if (rule.kind === 'theme') return [{ goal, counts: (card) => matchesTheme(card, rule.params.key) }];
  if (rule.kind === 'tribe') return [{ goal, counts: (card) => matchesTribe(card, rule.params.type) }];
  return [];
});

// How much the deck wants a card like this one: the row its role is filed
// under, or a theme meter it would move — whichever is further from full.
const deckNeed = (view, room) => {
  const deck = room?.deck;
  if (!deck || typeof deck !== 'object') return 0;
  const entries = listOf(deck.entries);
  const needs = [];
  const role = view.role();
  if (Object.hasOwn(ROW_TARGETS, role)) {
    // The room's own filing: a card the player moved to another row counts
    // where they put it.
    const have = entries.reduce((sum, entry) => (entry?.role === role ? sum + qtyOf(entry) : sum), 0);
    needs.push(shortfall(have, ROW_TARGETS[role]) * (role === 'land' ? TASTE_WEIGHTS.landNeed : 1));
  }
  const rules = meters(room).filter(meter => meter.counts(view.card));
  if (rules.length > 0) {
    const cards = room.cards && typeof room.cards === 'object' ? room.cards : {};
    // A meter counts the whole deck, its commander and Background included.
    const held = [
      ...[deck.commanderId, deck.backgroundId].map(id => ({ card: cards[id], qty: 1 })),
      ...entries.map(entry => ({ card: cards[entry?.cardId], qty: qtyOf(entry) }))
    ].filter(slot => slot.card);
    rules.forEach((meter) => {
      const have = held.reduce((sum, slot) => (meter.counts(slot.card) ? sum + slot.qty : sum), 0);
      needs.push(shortfall(have, meter.goal));
    });
  }
  return needs.length > 0 ? Math.max(...needs) : 0;
};

// What the player has said about this card, or about cards like it: 1 for
// one they took, −1 for one they passed (both is neither), and something off
// for a card more played than the "weirder" they asked for.
const steerOf = (card, room) => {
  const steer = room?.steer;
  if (!steer || typeof steer !== 'object') return 0;
  const named = (list) => (typeof card.oracleId === 'string' && card.oracleId !== '' && listOf(list).includes(card.oracleId) ? 1 : 0);
  const floor = Number(steer.rankFloor);
  const plain = floor > 0 && Number.isFinite(card.edhrecRank) && card.edhrecRank <= floor ? TASTE_WEIGHTS.plain : 0;
  return clamp(named(steer.likes) - named(steer.dislikes) - plain, -1, 1);
};

/**
 * What a guest makes of a card, −1..1: the patterns they love and hate, a
 * card in their own colours, how much the deck needs the card's role, their
 * lean toward staples or deep cuts against the card's rank, and what the
 * player has taken and passed. `taste` is a Taste (`tasteOf(persona)`), not a
 * persona. `room` may be left out: the score is then taste alone. A basic
 * land is 0 to everybody — the room hands those out.
 */
export const scoreCard = (card, taste, room) => {
  if (!card || typeof card !== 'object' || isBasicLand(card)) return 0;
  const view = viewOf(card);
  const loves = listOf(taste?.loves);
  const hates = listOf(taste?.hates);
  const stubborn = unit(taste?.stubborn, 0.5);
  const deferent = unit(taste?.deferent, 0.5);
  const lean = 2 * unit(taste?.deepCut, 0.5) - 1;
  const total =
    TASTE_WEIGHTS.fondness * (pull(view, loves) - pull(view, hates)) +
    TASTE_WEIGHTS.colour * colourAffinity(card, colorsOf(taste?.colors)) +
    TASTE_WEIGHTS.need * (1 - TASTE_WEIGHTS.needIgnored * stubborn) * deckNeed(view, room) +
    TASTE_WEIGHTS.depth * lean * depthOf(card) +
    (TASTE_WEIGHTS.steer + TASTE_WEIGHTS.steerDeferent * deferent) * steerOf(card, room);
  return rounded(clamp(total, -1, 1));
};

/**
 * Which of a guest's loves and hates a card answers to, as their labels,
 * strongest first — the "why" behind a score, in words a line can say.
 */
export const tasteReasons = (card, taste) => {
  if (!card || typeof card !== 'object') return { loves: [], hates: [] };
  const view = viewOf(card);
  const named = (patterns) => listOf(patterns)
    .filter(pattern => fits(view, pattern))
    .sort((a, b) => weightOf(b) - weightOf(a))
    .map(pattern => String(pattern.label || ''))
    .filter(Boolean);
  return { loves: named(taste?.loves), hates: named(taste?.hates) };
};

/** A score as a feeling: 'love' from .55, 'want' from .15, 'meh' from −.25, else 'nope'. A score that is no number is a shrug. */
export const feelingFor = (score) => {
  if (typeof score !== 'number' || Number.isNaN(score)) return 'meh';
  if (score >= FEELING_AT.love) return 'love';
  if (score >= FEELING_AT.want) return 'want';
  return score >= FEELING_AT.meh ? 'meh' : 'nope';
};

/**
 * How a guest is taking everything in view, from their scores for it:
 *
 *                      refusals are few      as many refusals as wants
 *   something loved        keen                  amused
 *   something wanted       keen                  wary
 *   nothing wanted         idle, or wary         sour (half the view or more)
 *
 * 'idle' when there is nothing in view, or nothing in it moved them.
 */
export const moodFor = (scores) => {
  const felt = (Array.isArray(scores) ? scores : [scores])
    .filter(score => typeof score === 'number' && !Number.isNaN(score))
    .map(feelingFor);
  if (felt.length === 0) return 'idle';
  const count = (feeling) => felt.filter(one => one === feeling).length;
  const loves = count('love');
  const wants = loves + count('want');
  const nopes = count('nope');
  if (wants > 0) {
    const outweighed = nopes >= wants;
    if (loves > 0) return outweighed ? 'amused' : 'keen';
    return outweighed ? 'wary' : 'keen';
  }
  if (nopes === 0) return 'idle';
  return nopes * 2 >= felt.length ? 'sour' : 'wary';
};

/** How far apart two guests are on one card: |scoreCard(a) − scoreCard(b)|, 0..2. */
export const tasteGap = (card, a, b, room) => rounded(Math.abs(scoreCard(card, a, room) - scoreCard(card, b, room)));

// ─── Saying it ──────────────────────────────────────────────────────────────

const COLOUR_SAID = Object.freeze({ W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' });

const listed = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

const sentence = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;

// At or past this a guest hates a thing; below it they are only cool on it.
const HATES_AT = 0.5;
const SAID_MAX = 4;

/**
 * A taste in a line of plain words — "Blue. Loves card draw, counterspells and
 * instants. Cool on combat. Trusts the cards everyone plays. …" — for a prompt
 * or a tooltip. Says only what the taste holds.
 */
export const tasteLine = (taste) => {
  const colors = colorsOf(taste?.colors);
  const labels = (patterns) => [...listOf(patterns)].sort((a, b) => weightOf(b) - weightOf(a)).map(pattern => String(pattern?.label || '')).filter(Boolean);
  const loves = labels(taste?.loves).slice(0, SAID_MAX);
  const hates = listOf(taste?.hates);
  const hated = labels(hates.filter(pattern => weightOf(pattern) >= HATES_AT)).slice(0, SAID_MAX);
  const cooled = labels(hates.filter(pattern => weightOf(pattern) < HATES_AT)).slice(0, SAID_MAX);
  const deepCut = unit(taste?.deepCut, 0.5);
  const stubborn = unit(taste?.stubborn, 0.5);
  const deferent = unit(taste?.deferent, 0.5);
  const parts = [
    colors.length > 0 ? listed(colors.map(color => COLOUR_SAID[color])) : '',
    loves.length > 0 ? `loves ${listed(loves)}` : '',
    hated.length > 0 ? `hates ${listed(hated)}` : '',
    cooled.length > 0 ? `cool on ${listed(cooled)}` : '',
    deepCut >= 0.7 ? 'hunts for the cards nobody plays' : deepCut <= 0.3 ? 'trusts the cards everyone plays' : '',
    stubborn >= 0.7 ? 'defends a pick hard' : stubborn <= 0.3 ? 'lets a pick go easily' : '',
    deferent >= 0.7 ? "follows the player's lead" : deferent <= 0.3 ? 'argues with the player' : ''
  ].filter(Boolean);
  return parts.length > 0 ? parts.map(sentence).join(' ') : 'No strong likes or dislikes.';
};
