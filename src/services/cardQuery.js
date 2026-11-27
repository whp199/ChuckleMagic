// src/services/cardQuery.js — what a card is for, what a deck is about, and
// the one way a wish becomes a card search (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night talks about cards in three ways at
// once. The deck's skeleton asks what a card is FOR: ramp, draw, removal, a
// wipe, a way to win. The brief asks what the deck is ABOUT: a theme, a
// tribe. And the table has to FETCH cards that answer either question from
// Scryfall, whose search syntax is strong enough that one stray `or` undoes
// a colour identity. Let those three vocabularies be written in three places
// and they drift, and the drift shows at the table: a guest says "here is
// your ramp" and the card lands in the Other row; a theme search deals a
// card its own theme meter will not count.
//
// So all three are written here, and four choices shape them:
//
//   * ONE LIST, TWO READERS. A theme is written down ONCE, as the phrases its
//     cards say and the types they carry. Its Scryfall `text` and its local
//     `test` are both generated from that one list, so every card a theme's
//     plain-text search brings back is a card its meter counts. (A tag is
//     somebody's judgement and can bring back a card the phrases do not
//     describe. That card can still be played; it does not move the meter.)
//     A role is the same idea from the other side: `roleOf` reads a card's
//     own words, and `ROLE_QUERIES` is the search that finds more cards for
//     that slot. A land that ramps is filed with the lands, so every role
//     search but the land one leaves lands out — a ramp slot that could not
//     move the ramp row would be a small lie.
//   * REMINDER TEXT IS NOT RULES TEXT. Scryfall's `o:` does not read the
//     words in brackets, and neither does anything here. Read them and every
//     card that makes a Treasure "adds mana" (the token's reminder says so),
//     every cycling card "draws" and every Food-maker "gains life": Deadly
//     Dispute, which draws two cards, would be filed as ramp.
//   * NOBODY WRITES SEARCH SYNTAX BUT `buildSearchQuery`. What a model or the
//     player typed reaches a query only as the fields of an ask, and the one
//     free-text field goes through `sanitizeQueryText` into a single quoted
//     `o:"…"`. It cannot close the quote, so it cannot drop `legal:commander`,
//     widen the identity or lift a price cap: those are the caller's
//     `clauses`, and they are written before anything the ask says.
//     (0.97.0: under Rule 0 a search may look past the legal list. Which
//     POOL a query reads — the legal list, every card, or only what the
//     format keeps out — is an OPTION of the builder that the caller sets
//     from the room's own switch. It is not a field of the ask, so nothing a
//     model or a player typed can choose it.)
//   * TAGS DRIFT. `otag:` reads Scryfall's community Tagger data, which says
//     of itself that a slug is not a permanent identifier. A tag gives a far
//     better list than any phrase can (nobody prints the word "removal" on a
//     card), so tags are asked first — and every one keeps a plain-text
//     fallback, asked for with `{ fallback: true }`.
//
// THE TAG CHECK, 2026-11-27. Ten requests to Scryfall's search, more than a
// second apart. An unknown slug matches NOTHING and raises no warning
// (`otag:ramp or otag:<nonsense>` answered with ramp's cards and
// `warnings: null`), so a slug that drifts shows up as an empty list — the
// signal the caller already answers with `{ fallback: true }`. Because of
// that, each slug below was asked for together with the exact name of one
// card that should carry it, and each brought that card back:
//   ramp (2,229 Commander-legal cards) · draw · removal · board-wipe ·
//   win-condition · self-mill · recursion · reanimate · sacrifice-outlet ·
//   synergy-sacrifice · death-trigger · repeatable-token-generator ·
//   synergy-token · token-doubler · counters-matter · synergy-artifact ·
//   synergy-enchantment · lifegain · synergy-lifegain · synergy-instant ·
//   synergy-noncreature · landfall · synergy-land · lands-matter · blink ·
//   flicker · synergy-equipment · synergy-aura · burn · pinger · mill ·
//   wheel · discard · synergy-discard · power-matters · theft · clone ·
//   copy · group-hug · synergy-snow · synergy-legendary · synergy-historic ·
//   toughness-matters · synergy-vehicle · synergy-planeswalker.
// Slugs that brought nothing back and are NOT used: card-draw, wincon,
// finisher, synergy-graveyard, graveyard-matters, reanimation, aristocrats,
// artifacts-matter, legends-matter, token-generator, synergy-counters,
// spellslinger, synergy-spell, synergy-power, synergy-toughness, steal,
// gain-control, chaos, synergy-proliferate, poison.
//
// The last four requests were about syntax, not tags. A word-boundary regex
// is accepted on both `t:` and `o:` inside a bracketed `or` (the Rat search
// brought back 110 cards, every one a Rat or a card that names them, none
// that only says "rather"), and so are the two regex phrases the themes use.
// And `t:` reads EVERY face of a card: Fell the Profane, an instant with a
// land on its back, is `t:land` — and so is Legion's Landing, an enchantment
// that may one day turn into a land, until `-is:transform` leaves it out.
//
// PURE. Cards and plain values in, strings and booleans out. No fetch, no
// storage, no clock, no randomness. A function here never throws on a card
// with a field missing: it answers 'other', false or ''.

import { COLOR_ORDER } from './hangoutTypes';
import { isLand } from './cardCatalogue';

// ─── Reading a card ─────────────────────────────────────────────────────────

const REMINDER_TEXT = /\([^()]*\)/g;

/**
 * Rules text the way Scryfall's `o:` reads it: the bracketed reminders gone,
 * and each line left clean — "Changeling (This card is every creature type.)"
 * has to end up as the one word, alone on its line.
 */
const withoutReminders = (text) => String(text || '')
  .replace(REMINDER_TEXT, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();

/**
 * Every face of a card, front first, as `{ typeLine, text }`. A CatCard keeps
 * the front face's text and type line at the top level and the back face's
 * beside them (scryfall.js, 0.7.12), so "both faces" has to be asked for —
 * a reader that takes `rulesText` alone never sees an Adventure's spell.
 */
const facesOf = (card) => {
  const faces = Array.isArray(card?.cardFaces) ? card.cardFaces : [];
  if (faces.length > 1) {
    return faces.map((face, index) => ({
      typeLine: face?.typeLine || (index === 0 ? card.typeLine || '' : ''),
      text: withoutReminders(face?.rulesText)
    }));
  }
  const front = { typeLine: card?.typeLine || '', text: withoutReminders(card?.rulesText) };
  return card?.backRulesText ? [front, { typeLine: '', text: withoutReminders(card.backRulesText) }] : [front];
};

/** What a theme's `test` is run over: the type lines, then the rules text, of every face. */
const readable = (card) => {
  const faces = facesOf(card);
  return `${faces.map(face => face.typeLine).filter(Boolean).join(' // ')}\n${faces.map(face => face.text).filter(Boolean).join('\n')}`;
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// ─── Roles ──────────────────────────────────────────────────────────────────

/**
 * The search that finds cards for one slot of the skeleton: `tag` is asked
 * first, `text` when the tag brings nothing back. The land row has no tag to
 * drift — a type line is a fact — so its two halves are the same words. It
 * leaves transforming cards out because `t:land` is true of an enchantment
 * that only BECOMES a land (Growing Rites of Itlimoc), which nobody plays as
 * one; the few lands that transform into something else go with them.
 */
export const ROLE_QUERIES = Object.freeze({
  ramp: Object.freeze({
    tag: 'otag:ramp -t:land',
    text: '(o:"{T}: add" or o:"mana of any" or o:"additional land" or (o:"land card" o:"onto the battlefield")) -t:land'
  }),
  draw: Object.freeze({
    tag: 'otag:draw -t:land',
    text: '(o:"draw a card" or o:"draw two cards" or o:"draw three cards" or o:"draw x cards" or o:"draw cards equal" or o:"draw that many cards") -t:land'
  }),
  removal: Object.freeze({
    tag: 'otag:removal -t:land',
    text: '(o:"destroy target" or o:"exile target creature" or o:"exile target permanent" or o:"exile target nonland" or o:"exile target artifact" or o:"exile target enchantment" or o:"counter target spell") -t:land'
  }),
  wipe: Object.freeze({
    tag: 'otag:board-wipe -t:land',
    text: '(o:"destroy all" or o:"destroy each" or o:"exile all creatures" or o:"exile all nonland" or o:"all creatures get -" or o:"damage to each creature" or o:"sacrifices all creatures") -t:land'
  }),
  win: Object.freeze({
    tag: 'otag:win-condition -t:land',
    text: '(o:"you win the game" or o:"loses the game" or o:"each opponent loses x life" or o:"creatures you control get +x/+x") -t:land'
  }),
  land: Object.freeze({ tag: 't:land -is:transform', text: 't:land -is:transform' })
});

// A sticker sheet or an Attraction is Commander-legal and is not a card a
// deck's skeleton has a row for; without this a sheet whose third sticker
// reads "{T}: Add {C}{C}" is filed as ramp.
const DECK_CARD = /\b(?:Artifact|Battle|Creature|Enchantment|Instant|Kindred|Land|Planeswalker|Sorcery|Tribal)\b/;

// The layouts whose other half is played from the hand like the first. A
// transforming card's back face is not something the player casts: Legion's
// Landing is filed as the enchantment it is, not as the land it may one day
// become.
const BOTH_HALVES_PLAYED = new Set(['adventure', 'split', 'modal_dfc']);

/** "A, B or C" in front of the noun a pattern is waiting for: up to `n` such words. */
const words = (n) => `(?:[\\w'-]+,? (?:or |and )?){0,${n}}`;

// Says so in as many words — and names who. "You can't lose the game" and
// "your opponents can't win the game" (Platinum Angel) are about nobody
// winning, and "you lose the game" is a Pact's bill: none of them is a win.
const WINS_THE_GAME = /\b(?:you win the game|(?:opponents?|players?|that player|they) loses? the game)\b/i;

// "Each player exiles all creature cards from their graveyard" is not a wipe;
// "…then sacrifices all creatures they control" (Living Death) is. Nor is a
// card clearing away its own side: "exile each creature you control" is a
// blink, "destroy all tokens created with" a card tidying up after itself.
const SWEPT = new RegExp(`\\b(?:destroy|exile)s? (?:all|each) (?!${words(3)}cards?\\b)([^.]*?\\b(?:creatures?|permanents?|artifacts?|enchantments?|planeswalkers?)\\b[^.]*)`, 'gi');
const SWEPT_ITS_OWN = /\byou (?:control|own)\b|\btokens? created with\b/i;

const WIPES = [
  /\bdeals? (?:\d+|X|that much) damage to each (?:other )?(?:creature|nonland permanent|attacking creature)/i,
  /\b(?:all|each)(?: other)? creatures? gets? -(?:\d+|X)\/-(?:\d+|X)/i,
  /\bcreatures (?:your opponents|an opponent|each opponent|target player|target opponent|that player) controls? get -(?:\d+|X)\/-(?:\d+|X)/i,
  /\bsacrifices? all (?:creatures|permanents|nonland permanents|artifacts|enchantments)/i,
  /\beach (?:player|opponent) sacrifices (?:four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen) /i,
  new RegExp(`\\b(?:return|put) (?:all|each) ${words(2)}(?:creatures?|permanents?)\\b[^.]*\\b(?:to (?:their|its) owners?'s? hands?|(?:on the (?:top|bottom) of|into) (?:their|its) owners?'s? librar(?:y|ies))`, 'i'),
  /\bput a -1\/-1 counter on each (?:other )?creature\b/i
];

// Overload turns "target" into "each": Cyclonic Rift and Vandalblast are the
// wipes their decks run them as, not the spot removal their first line reads.
// (An overloaded counterspell is still a counterspell: the table is untouched.)
const OVERLOAD = /\boverload\b/i;

const AIMED = /\b(?:destroy|exile)s? (?:up to \w+ |X |two |three |any number of )?(?:another |other )?target ([^.]*)/gi;
const BOUNCED = /\breturn (?:up to \w+ )?(?:another )?target ([^.]*?) to (?:its|their) owner's hand/gi;
// What "destroy target …" was aimed at decides it. A card in a graveyard is
// graveyard hate, a land is land destruction, and your own creature exiled
// and brought straight back is a blink — none of them answers a threat
// across the table.
const NOT_A_THREAT = new RegExp(`^${words(4)}(?:cards?|graveyards?)\\b|^(?:nonbasic |basic |snow )?lands?\\b(?! or\\b)`, 'i');
const YOUR_OWN = /\byou (?:control|own)\b/i;

// A counterspell answers a threat on the stack instead of on the table; it
// is filed with the removal because that is the slot it takes in a deck.
const COUNTERS_A_SPELL = new RegExp(`\\bcounter target ${words(5)}(?:spell|ability)\\b`, 'i');

const OTHER_REMOVAL = [
  new RegExp(`\\btarget ${words(3)}creature (?:[\\w' ]+ )?gets -(?:\\d+|X)\\/-(?:\\d+|X)`, 'i'),
  // One digit only: "deals 50 damage to any target" (Aetherflux Reservoir) is
  // how a game ends, and is read further down as a way to win.
  new RegExp(`\\bdeals? (?:\\d|X|that much) damage to (?:any target|(?:up to \\w+ )?(?:another )?target ${words(2)}(?:creature|planeswalker|permanent|battle))`, 'i'),
  /\bfights? (?:up to \w+ )?(?:another )?target\b/i,
  /\bdeals damage equal to (?:its|their|this creature's|that creature's) power to (?:up to \w+ )?(?:another )?target\b/i,
  // "That player sacrifices" is deliberately absent: Torment of Hailfire
  // offers it as a way out, which is not the same as making it happen.
  /\b(?:each|target) (?:opponent|player|other player) sacrifices (?:a|an|one|two) /i,
  /\bowner of target (?:[\w-]+ )?(?:permanent|creature|artifact|enchantment) shuffles it into\b/i,
  // An Aura that leaves the creature on the table and takes everything it
  // could do (Darksteel Mutation, Imprisoned in the Moon).
  /\benchanted (?:creature|permanent)\b[^.]*\bloses all (?:other )?(?:abilities|card types)\b/i,
  new RegExp(`\\bput target (?!${words(3)}cards?\\b|lands?\\b)[^.]*?(?:on (?:the )?(?:top|bottom) of|into) its owner's library`, 'i')
];

const aimedAtAThreat = (text, pattern) => {
  for (const match of text.matchAll(pattern)) {
    const what = match[1] || '';
    if (!NOT_A_THREAT.test(what) && !YOUR_OWN.test(what)) return true;
  }
  return false;
};

const removesFromTheTable = (text) => aimedAtAThreat(text, AIMED) || aimedAtAThreat(text, BOUNCED) || OTHER_REMOVAL.some(pattern => pattern.test(text));

const isRemoval = (text) => removesFromTheTable(text) || COUNTERS_A_SPELL.test(text);

const sweeps = (text) => {
  for (const match of text.matchAll(SWEPT)) if (!SWEPT_ITS_OWN.test(match[1])) return true;
  return false;
};

const isWipe = (text) => sweeps(text) || WIPES.some(pattern => pattern.test(text)) || (OVERLOAD.test(text) && removesFromTheTable(text));

const LAND_WORD = '(?:lands?|Forests?|Plains|Islands?|Swamps?|Mountains?|Wastes)';

const RAMP = [
  /\badds? (?:\{|an additional |(?:one|two|three|four|five|six|X|that much|an amount of) mana\b)/i,
  new RegExp(`\\bsearch(?:es)? (?:your|their) library for [^.]*?\\b${LAND_WORD}\\b[^.]*?\\bonto the battlefield\\b`, 'i'),
  /\bput (?:up to \w+ |a |an |that |those |all |any number of )?(?:basic )?land cards?\b[^.]*\bonto the battlefield\b/i,
  /\breturn (?:all|up to \w+|target|a|an|\w+) (?:basic )?land cards?\b[^.]*\bto the battlefield\b/i,
  /\bplay (?:an|one|two|three|\w+) additional lands?\b/i,
  // "Green spells you cast cost {1} less" is ramp; "This spell costs {1} less"
  // is a card paying for itself, and the singular keeps it out.
  /\bspells\b[^.]*?\bcost (?:\{[^}]+\})+ less\b/i,
  new RegExp(`\\buntap (?:up to \\w+ )?target ${LAND_WORD}\\b`, 'i')
];

// A Treasure is mana, but a card that makes one on the side is not there for
// it: this is asked only after the card has had its chance to be card draw
// (Deadly Dispute). "If you would create a … Treasure" changes what a token
// is, it does not make one.
const MAKES_TREASURE = /(?<!would )\bcreates?\b[^.]*\bTreasure tokens?\b/i;

const DRAWS = /\bdraws? (?:(?:a|an|one|two|three|four|five|six|seven|eight|ten|X|that many) (?:additional )?cards?\b|cards equal to\b|up to (?:one|two|three|X) (?:additional )?cards?\b)/gi;
// "Whenever you draw a card, …" is something that happens BECAUSE of a draw.
// The words between the last comma (or full stop, or colon) and the draw say
// which it is.
const DRAW_IS_THE_CONDITION = /\b(?:whenever|when|if|unless|except|after|each time|until|as long as|would)\b[^,.:\n]*$/i;
// Somebody else's card: a Howling Mine is a gift, not card advantage.
const SOMEONE_ELSE = /\b(?:each player|each opponent|each other player|that player|target opponent|an opponent|its controller|their controller|that creature's controller|its owner)(?: may)? $/i;

const drawsCards = (text) => {
  for (const match of text.matchAll(DRAWS)) {
    const before = text.slice(0, match.index);
    if (!DRAW_IS_THE_CONDITION.test(before) && !SOMEONE_ELSE.test(before)) return true;
  }
  return false;
};

const OTHER_DRAW = [
  /\binvestigates?\b/i,
  /\bfrom among (?:them|those cards)\b[^.]*\binto your hand\b/i,
  // Necropotence never says "draw": the card goes to the hand a sentence later.
  /\btop (?:\w+ )?cards? of your library\b[^.]*\.?[^.]*\bput (?:it|that card|them|\w+ of (?:them|those cards)) into your hand\b/i,
  /\b(?:play|cast)\b[^.]*\bfrom the top of your library\b/i
];

const FINISHERS = [
  /\beach opponent loses (?:X|\d{2,}) life\b/i,
  /\beach opponent loses life equal to\b/i,
  /\bX times\.\s*Each opponent loses \d+ life\b/i,
  /\bdeals? (?:[2-9]\d|\d{3,}) damage to (?:any target|each opponent|each player|target player|target opponent)\b/i,
  /\bdouble the power\b[^.]*\beach creature you control\b/i,
  /\bcreatures you control\b[^.]*\bgain\b[^.]*\binfect\b/i
];

// A standing +2/+2 is an anthem and a deck plays it for value. The same
// bonus for one turn is how the game ends (Overwhelming Stampede), and so is
// a standing one from +5/+5 up (Beastmaster Ascension).
const MASS_PUMP = /\bcreatures you control\b[^.]*\bgets? \+(X|\d+)\/\+(X|\d+)/i;

const overruns = (text) => text.split(/(?<=\.)\s+|\n/).some(sentence => {
  const pump = sentence.match(MASS_PUMP);
  if (!pump) return false;
  // The smaller half: +2/+0 across the board is a combat trick.
  const size = Math.min(...pump.slice(1, 3).map(half => (/x/i.test(half) ? Infinity : Number(half))));
  return size >= 5 || (size >= 2 && /\buntil end of turn\b/i.test(sentence));
});

// The ORDER is the judgement. A card that does two jobs is filed under the
// scarcer one: a deck wants three wipes and ten ramp spells, so Culling
// Ritual is a wipe that happens to make mana. Removal comes before ramp so
// that Assassin's Trophy is not filed by the land it gives away, and mana
// before cards so that a Mind Stone is the rock it is cast as.
const textRole = (text) => {
  if (!text) return 'other';
  if (WINS_THE_GAME.test(text)) return 'win';
  if (isWipe(text)) return 'wipe';
  if (isRemoval(text)) return 'removal';
  if (RAMP.some(pattern => pattern.test(text))) return 'ramp';
  if (drawsCards(text) || OTHER_DRAW.some(pattern => pattern.test(text))) return 'draw';
  if (MAKES_TREASURE.test(text)) return 'ramp';
  if (FINISHERS.some(pattern => pattern.test(text)) || overruns(text)) return 'win';
  return 'other';
};

/**
 * The slot of the skeleton a card is filed under, read from its own words:
 * 'land' for a land, then 'win' | 'wipe' | 'removal' | 'ramp' | 'draw', else
 * 'other'. Never 'theme' — whether a card is on theme depends on the brief,
 * which `matchesTheme` and `matchesTribe` answer.
 */
export const roleOf = (card) => {
  if (!card || !DECK_CARD.test(card.typeLine || '')) return 'other';
  const faces = facesOf(card);
  const played = BOTH_HALVES_PLAYED.has(card.layout) ? faces : faces.slice(0, 1);
  // A card with a land on a face the player can play is a land, kill spell
  // on the other face or not (Fell the Profane). It is how Scryfall's
  // `t:land` reads the card: the land search deals it and every other role
  // search leaves it out, so this is the only filing that agrees with both.
  if (played.some(isLand)) return 'land';
  return textRole(played.map(face => face.text).filter(Boolean).join('\n'));
};

// ─── Themes ─────────────────────────────────────────────────────────────────

// One row per theme. `says` are the phrases its cards print, matched the way
// Scryfall's `o:` matches them — anywhere in the rules text, a word being a
// substring, so 'equip' is also "equipped" and "Equipment". `types` are words
// of the type line. A phrase may be a RegExp where a number or a creature's
// name varies, kept to what Scryfall and JavaScript read the same way:
// literals, `[…]` and `+`, never a group.
//
// The phrases are narrower than the theme's name on purpose. `o:artifact`
// is every Naturalize ever printed and `o:planeswalker` is half the removal
// in the game; what an artifact deck wants is an artifact (the type) or a
// card that says "artifacts you control".
//
// `tag` is the curated list asked first. Where a theme IS a type, its tag
// keeps the type beside the Tagger slug: an equipment deck wants its
// Equipment as well as the cards that care about it, and if the slug ever
// drifts the type still answers. `tag: null` means the phrases are already
// exact (every card that proliferates says "proliferate") and no slug
// brought anything better back.
const THEME_ROWS = [
  { key: 'graveyard', label: 'Graveyard', aliases: ['graveyards', 'yard', 'self-mill', 'recursion'],
    tag: '(otag:self-mill or otag:recursion or otag:reanimate)',
    says: ['graveyard', 'mill', 'flashback', 'unearth', 'dredge', 'delve', 'surveil', 'escape'] },
  { key: 'sacrifice', label: 'Sacrifice', aliases: ['aristocrats', 'sac', 'sacrifices'],
    tag: '(otag:sacrifice-outlet or otag:synergy-sacrifice or otag:death-trigger)',
    says: ['sacrifice a creature', 'sacrifice another', 'sacrifice an artifact or creature', 'sacrifices a creature',
      'sacrifice a token', 'whenever you sacrifice', 'sacrificed creature', 'creature you control dies',
      'artifact you control dies', 'another creature dies', 'creatures die', 'whenever a creature dies'] },
  // "Create … creature token", not "creature token": Beast Within hands its
  // victim one ("its controller creates"), and that is not a tokens card.
  { key: 'tokens', label: 'Tokens', aliases: ['token', 'go wide'],
    tag: '(otag:repeatable-token-generator or otag:synergy-token or otag:token-doubler)',
    says: [/create [^.]+creature token/, 'a token', 'one or more tokens', 'tokens you control', 'token you control', 'each token'] },
  { key: 'counters', label: '+1/+1 counters', aliases: ['+1/+1 counters', '+1/+1', 'plus one counters', 'plus counters', 'counter'],
    tag: 'otag:counters-matter',
    says: ['+1/+1 counter', 'one or more counters', 'had counters on it', 'modular', 'graft', 'evolve', 'adapt',
      'bolster', 'support', 'outlast', 'fabricate', 'undying', 'proliferate'] },
  { key: 'artifacts', label: 'Artifacts', aliases: ['artifact', 'artifacts matter'],
    tag: 'otag:synergy-artifact',
    types: ['artifact'],
    says: ['artifacts you control', 'artifact you control', 'artifact or creature you control', 'artifact spell', 'artifact card',
      'artifact enters', 'artifact creature token', 'artifact token', 'treasure token', 'clue token', 'food token',
      'metalcraft', 'affinity', 'improvise'] },
  { key: 'enchantments', label: 'Enchantments', aliases: ['enchantment', 'enchantress', 'enchantments matter'],
    tag: 'otag:synergy-enchantment',
    types: ['enchantment'],
    says: ['enchantments you control', 'enchantment you control', 'enchantment spell', 'enchantment card', 'enchantment enters', 'constellation'] },
  // "Its controller gains life" is what Swords to Plowshares costs, so the
  // phrases are the ones where the life is yours.
  { key: 'lifegain', label: 'Lifegain', aliases: ['life gain', 'life', 'lifelink'],
    tag: '(otag:lifegain or otag:synergy-lifegain)',
    says: ['gain life', 'gained life', 'lifelink', /you gain [0-9x]+ life/, 'you gain that much life'] },
  { key: 'spellslinger', label: 'Spellslinger', aliases: ['spells', 'spells matter', 'instants and sorceries', 'instants'],
    tag: '(otag:synergy-instant or otag:synergy-noncreature)',
    says: ['instant or sorcery spell', 'instant and sorcery spells', 'instants and sorceries', 'cast a noncreature spell', 'magecraft', 'prowess'] },
  { key: 'landfall', label: 'Landfall', aliases: ['lands', 'lands matter', 'land'],
    tag: '(otag:landfall or otag:synergy-land or otag:lands-matter)',
    says: ['landfall', 'land you control enters', 'additional land', 'lands from your graveyard', 'land cards from your graveyard',
      'for each land you control', 'number of lands you control'] },
  { key: 'blink', label: 'Blink', aliases: ['flicker', 'blinks', 'enters the battlefield', 'etb'],
    tag: '(otag:blink or otag:flicker)',
    says: ['then return it to the battlefield', 'then return that card to the battlefield', 'then return them to the battlefield',
      'return that card to the battlefield under its owner', 'return those cards to the battlefield under their owner',
      'enters or leaves the battlefield', 'entering causes a triggered ability'] },
  { key: 'equipment', label: 'Equipment', aliases: ['equipments', 'equip', 'equipment matters'],
    tag: '(t:equipment or otag:synergy-equipment)',
    types: ['equipment'], says: ['equip'] },
  { key: 'auras', label: 'Auras', aliases: ['aura', 'auras matter'],
    tag: '(t:aura or otag:synergy-aura)',
    types: ['aura'], says: ['aura', 'enchanted creature', 'bestow'] },
  { key: 'burn', label: 'Burn', aliases: ['direct damage', 'pingers', 'ping'],
    tag: '(otag:burn or otag:pinger)',
    says: ['damage to any target', 'damage to each opponent', 'damage to each player', 'damage to target player',
      'damage to target opponent', 'damage to that player'] },
  { key: 'mill', label: 'Mill', aliases: ['milling', 'mills'],
    tag: 'otag:mill',
    says: ['mill'] },
  { key: 'wheels', label: 'Wheels and discard', aliases: ['wheel', 'discard', 'wheels/discard', 'wheels and discard'],
    tag: '(otag:wheel or otag:discard or otag:synergy-discard)',
    says: ['discard a card', 'discards a card', 'discards that card', 'discard two cards', 'discards two cards',
      'discard your hand', 'discard their hand', 'discards their hand', 'each player discards', 'whenever you discard',
      'draw seven cards', 'draws seven cards', 'madness'] },
  { key: 'treasure', label: 'Treasure', aliases: ['treasures'],
    tag: null,
    says: ['treasure'] },
  { key: 'reanimation', label: 'Reanimation', aliases: ['reanimate', 'reanimator'],
    tag: 'otag:reanimate',
    says: ['from your graveyard to the battlefield', 'from your graveyard onto the battlefield',
      'from a graveyard to the battlefield', 'from a graveyard onto the battlefield', 'graveyards onto the battlefield',
      'enchant creature card in a graveyard', 'unearth', 'embalm', 'eternalize', 'encore'] },
  { key: 'stompy', label: 'Stompy', aliases: ['power', 'power matters', 'big creatures', 'stomp'],
    tag: 'otag:power-matters',
    says: ['power 3 or greater', 'power 4 or greater', 'power 5 or greater', 'greatest power', 'total power',
      "sacrificed creature's power", 'damage equal to its power', 'ferocious', 'formidable'] },
  { key: 'flying', label: 'Flying', aliases: ['flyers', 'fliers', 'flying matters'],
    tag: null,
    says: ['flying'] },
  { key: 'deathtouch', label: 'Deathtouch and poison', aliases: ['poison', 'infect', 'toxic', 'deathtouch/poison', 'deathtouch and poison'],
    tag: null,
    says: ['deathtouch', 'poison counter', 'infect', 'toxic'] },
  { key: 'proliferate', label: 'Proliferate', aliases: ['proliferating'],
    tag: null,
    says: ['proliferate'] },
  { key: 'theft', label: 'Theft', aliases: ['steal', 'stealing', 'gain control'],
    tag: 'otag:theft',
    says: ['gain control of', 'you control enchanted', 'exchange control', "you don't own"] },
  { key: 'clones', label: 'Clones and copies', aliases: ['clone', 'copy', 'copies', 'clones/copies', 'clones and copies'],
    tag: '(otag:clone or otag:copy)',
    says: ['copy of', 'copies of', 'copy target', 'copy that', 'copy it', 'becomes a copy'] },
  { key: 'grouphug', label: 'Group hug', aliases: ['group hug', 'hug'],
    tag: 'otag:group-hug',
    says: ['each player draws', 'each other player draws', 'each opponent draws', 'draws an additional card', 'each player may',
      'each player creates', 'each player searches'] },
  { key: 'chaos', label: 'Chaos', aliases: ['coin flips', 'coin flip', 'dice', 'random'],
    tag: null,
    says: ['flip a coin', 'at random', 'roll a d', 'rolls a d', 'roll a six-sided', 'roll two'] },
  { key: 'snow', label: 'Snow', aliases: ['snow matters'],
    tag: '(t:snow or otag:synergy-snow)',
    types: ['snow'], says: ['snow'] },
  { key: 'legends', label: 'Legends matter', aliases: ['legendary', 'legends matter', 'historic', 'legend'],
    tag: '(otag:synergy-legendary or otag:synergy-historic)',
    types: ['legendary'], says: ['legendary', 'historic'] },
  { key: 'toughness', label: 'Toughness matters', aliases: ['toughness matters', 'defenders', 'defender', 'walls'],
    tag: 'otag:toughness-matters',
    says: ['toughness rather than', 'greatest toughness', 'total toughness', 'damage equal to its toughness',
      'toughness greater than its power', 'defender'] },
  { key: 'vehicles', label: 'Vehicles', aliases: ['vehicle', 'crew'],
    tag: '(t:vehicle or otag:synergy-vehicle)',
    types: ['vehicle'], says: ['vehicle', 'crew'] },
  // Not "planeswalkers you control" either: that is every Propaganda that
  // also taxes an attack on one.
  { key: 'planeswalkers', label: 'Planeswalkers', aliases: ['planeswalker', 'superfriends', 'walkers'],
    tag: '(t:planeswalker or otag:synergy-planeswalker)',
    types: ['planeswalker'], says: ['loyalty', 'planeswalker you control', 'planeswalker card', 'each planeswalker'] }
];

const oracleTerm = (say) => {
  if (say instanceof RegExp) return `o:/${say.source}/`;
  return /^[a-z]+$/.test(say) ? `o:${say}` : `o:"${say}"`;
};

const phraseSource = (say) => (say instanceof RegExp ? say.source : escapeRegExp(say));

// A theme's `test` is run over "type line, new line, rules text". A type word
// is looked for on the first line only — `t:planeswalker` must not be
// satisfied by "destroy target creature or planeswalker" — and a phrase
// anywhere, so the same RegExp still answers honestly for a caller that
// hands it rules text alone.
const themeTest = (types, says) => new RegExp(
  [...(types.length ? [`^[^\\n]*(?:${types.map(escapeRegExp).join('|')})`] : []), ...says.map(phraseSource)].join('|'),
  // No `g`: a shared RegExp that remembers where it stopped answers every
  // second card wrongly.
  'i'
);

const themeOf = ({ key, label, aliases, tag, types = [], says }) => Object.freeze({
  key,
  label,
  aliases: Object.freeze([...aliases]),
  tag,
  text: `(${[...types.map(type => `t:${type}`), ...says.map(oracleTerm)].join(' or ')})`,
  test: themeTest(types, says)
});

/**
 * What a deck can be about. `tag` is the curated search asked first (null
 * where the phrases are already exact), `text` the plain search every theme
 * keeps, `test` the same phrases as a RegExp over a card's type line and
 * rules text. `aliases` are the other words a player or a guest may use.
 */
export const THEMES = Object.freeze(THEME_ROWS.map(themeOf));

// "Group hug", "group-hug", "groupHug" and "GROUPHUG" are one key.
const themeSlug = (key) => (typeof key === 'string' ? key.toLowerCase().replace(/[^a-z0-9]+/g, '') : '');

const THEME_INDEX = new Map();
// Aliases first, labels next, keys last: where two themes could claim a word,
// the theme whose own KEY it is keeps it.
for (const theme of THEMES) for (const alias of theme.aliases) THEME_INDEX.set(themeSlug(alias), theme);
for (const theme of THEMES) THEME_INDEX.set(themeSlug(theme.label), theme);
for (const theme of THEMES) THEME_INDEX.set(themeSlug(theme.key), theme);

/** The theme a key names — its key, its label or one of its aliases, however it is cased or spaced — or null. */
export const themeByKey = (key) => THEME_INDEX.get(themeSlug(key)) || null;

/** Whether a card is on a theme: the theme's `test` over the type line and rules text of both faces, reminders left out. */
export const matchesTheme = (card, key) => {
  const theme = themeByKey(key);
  return Boolean(theme && card) && theme.test.test(readable(card));
};

// ─── Tribes ─────────────────────────────────────────────────────────────────

const SINGULAR_OF = Object.freeze({
  elves: 'elf', wolves: 'wolf', werewolves: 'werewolf', dwarves: 'dwarf', mice: 'mouse', oxen: 'ox',
  fungi: 'fungus', pegasi: 'pegasus', octopi: 'octopus', cyclopes: 'cyclops',
  // -ie words, which the "-ies is a -y" rule below would otherwise turn into "zomby".
  zombies: 'zombie', faeries: 'faerie'
});

const PLURAL_OF = Object.freeze({
  elf: 'elves', wolf: 'wolves', werewolf: 'werewolves', dwarf: 'dwarves', mouse: 'mice', ox: 'oxen', fungus: 'fungi', pegasus: 'pegasi'
});

// Creature types that end in an s as printed.
const ENDS_IN_S = /^(?:cyclops|astartes|custodes|thalakos|aurochs)$|(?:ss|us|is)$/;

const singular = (word) => {
  if (Object.hasOwn(SINGULAR_OF, word)) return SINGULAR_OF[word];
  if (ENDS_IN_S.test(word) || word.length < 4) return word;
  if (/[^aeiou]ies$/.test(word)) return `${word.slice(0, -3)}y`;
  if (/(?:x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  return word.endsWith('s') ? word.slice(0, -1) : word;
};

const plural = (word) => {
  const last = word.split(' ').pop();
  const head = word.slice(0, word.length - last.length);
  if (Object.hasOwn(PLURAL_OF, last)) return head + PLURAL_OF[last];
  if (/[^aeiou]y$/.test(last)) return `${head}${last.slice(0, -1)}ies`;
  return /(?:s|x|ch|sh)$/.test(last) ? `${word}es` : `${word}s`;
};

// Card types and supertypes are not tribes. A guest who answers "tribe:
// creatures" has not named one, and taking the word at face value would count
// every card whose text begins "Creatures you control…".
const NOT_A_TRIBE = new Set([
  'artifact', 'battle', 'creature', 'enchantment', 'instant', 'kindred', 'land', 'planeswalker', 'sorcery', 'tribal',
  'basic', 'legendary', 'snow', 'world', 'card', 'permanent', 'spell', 'token', 'tribe', 'typal', 'deck'
]);

const TRIBE_WORD_MAX = 30;

/**
 * A creature type as one lower-case singular word, whatever the player or a
 * guest called it: 'Goblins' → 'goblin', 'ELVES' → 'elf', 'Time Lords' →
 * 'time lord', 'Legendary Zombies' → 'zombie'. '' when no tribe is named.
 */
export const tribeWord = (type) => {
  if (typeof type !== 'string') return '';
  const parts = type.toLowerCase().replace(/\u2019/g, "'").replace(/[^a-z' -]+/g, ' ')
    .split(/\s+/).map(part => part.replace(/^['-]+|['-]+$/g, '')).filter(Boolean);
  if (parts.length) parts.push(singular(parts.pop()));
  const word = parts.filter(part => !NOT_A_TRIBE.has(part)).slice(0, 3).join(' ');
  // The longest creature type printed is fifteen letters. Twice that is not
  // a type, it is a paragraph.
  return word.length <= TRIBE_WORD_MAX ? word : '';
};

const capitalised = (word) => word.replace(/(^|[ -])([a-z])/g, (_all, gap, letter) => gap + letter.toUpperCase());

// A changeling is every creature type whatever its type line says. The
// keyword has to stand as a line of its own: "a Shapeshifter creature token
// with changeling" makes one, it is not one.
const CHANGELING = /(?:^|\n)changeling(?:\n|$)|\bis every creature type\b/i;

/**
 * Whether a card belongs with a tribe: the creature type among its subtypes,
 * or named in its rules text ("Elves you control"), on either face. A
 * changeling belongs with all of them.
 */
export const matchesTribe = (card, type) => {
  const word = tribeWord(type);
  if (!card || !word) return false;
  const faces = facesOf(card);
  if (faces.some(face => CHANGELING.test(face.text))) return true;
  const typed = new RegExp(`\\b${escapeRegExp(word)}\\b`, 'i');
  // On a creature or not: "Kindred Enchantment — Faerie" is a Faerie card.
  if (faces.some(face => typed.test(face.typeLine))) return true;
  // A whole word, so that "rather" is not a Rat and "itself" not an Elf —
  // and a capitalised one, as rules text writes every creature type, so that
  // a Dragon that comes back with "egg counters" is not an Egg.
  const named = new RegExp(`\\b(?:${[word, plural(word)].map(capitalised).map(escapeRegExp).join('|')})\\b`);
  return faces.some(face => named.test(face.text));
};

// Scryfall matches a word as a SUBSTRING: `o:rat` is every card that says
// "rather", `o:elf` every "itself", and `t:orc` has the letters of "Sorcery"
// to find. A tribe therefore asks with word boundaries, which Scryfall's
// regex accepts on the type line and the rules text alike. One form per term
// and no groups: the query's own brackets stay the only brackets in it.
const tribeClause = (word) => {
  const one = escapeRegExp(word);
  const many = escapeRegExp(plural(word));
  return `(t:/\\b${one}\\b/ or o:/\\b${one}\\b/ or o:/\\b${many}\\b/)`;
};

// ─── The query builder ──────────────────────────────────────────────────────

/**
 * A colour identity as a Scryfall clause: ['B','G'] → 'id<=bg', [] → 'id<=c'.
 * '' for anything that is not a list of colours — an identity nobody knows
 * yet is no clause at all, where `id<=c` would be the confident wrong answer
 * that switches every coloured card off.
 */
export const identityClause = (colors) => {
  const given = typeof colors === 'string' ? [...colors] : Array.isArray(colors) ? colors : null;
  if (!given) return '';
  const held = new Set(given.map(color => String(color).toUpperCase()));
  return `id<=${COLOR_ORDER.filter(color => held.has(color)).join('').toLowerCase() || 'c'}`;
};

const QUERY_TEXT_MAX = 40;

// A brace belongs to a whole symbol ("{T}", "{2/W}"). Half of one is not a
// thing rules text says, and not a thing to hand a search parser.
const HALF_A_SYMBOL = /\{(?![a-z0-9/]{1,5}\})|(?<!\{[a-z0-9/]{1,5})\}/gi;

/**
 * A guest's or the player's words made safe to stand inside `o:"…"`: no
 * quotation marks, no colons, comparisons or brackets, nothing but letters,
 * digits and the few marks rules text itself uses (`+1/+1`, `can't`, `{T}`),
 * lower-cased, at most 40 characters and cut at a word. '' when nothing is left.
 */
export const sanitizeQueryText = (text) => {
  if (typeof text !== 'string') return '';
  const clean = text
    // Compatibility forms are unfolded FIRST, so the strip below sees what
    // they are made of: a full-width quotation mark is a quotation mark, and
    // the one character "⑴" is a bracket, a digit and a bracket.
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[^\p{L}\p{N}'+\-/,{} ]+/gu, ' ')
    // An apostrophe belongs inside a word ("can't", "opponent's"). Anywhere
    // else it was somebody's quotation mark.
    .replace(/(?<![\p{L}\p{N}])'+|'+(?![\p{L}\p{N}])/gu, ' ')
    .replace(HALF_A_SYMBOL, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!/[\p{L}\p{N}]/u.test(clean)) return '';
  if (clean.length <= QUERY_TEXT_MAX) return clean;
  // One character past the limit: a space there means the limit fell exactly
  // between two words.
  const head = clean.slice(0, QUERY_TEXT_MAX + 1);
  const gap = head.lastIndexOf(' ');
  // With no space to cut at, the cut can land inside a symbol or just after
  // an apostrophe; neither is left dangling.
  return (gap > 0 ? head.slice(0, gap) : clean.slice(0, QUERY_TEXT_MAX))
    .replace(HALF_A_SYMBOL, ' ').replace(/\s+/g, ' ').replace(/[ ,'+\-/]+$/, '').trim();
};

// Card types as words: 'Legendary Creature' → ['legendary', 'creature']. A
// leading hyphen would be Scryfall's "not", so a word starts with a letter;
// and a word is at least three letters and at most twenty, which every card
// type is and "or" is not.
const typeWords = (type) => (typeof type === 'string'
  ? type.toLowerCase().split(/[^a-z-]+/).map(word => word.replace(/^-+|-+$/g, ''))
    .filter(word => word.length >= 3 && word.length <= 20).slice(0, 3)
  : []);

// A price cap as Scryfall wants it: 1 → '1', 0.5 → '0.5'. '' for anything
// that is not a usable price — and for a cap so high it caps nothing.
const priceCap = (value) => {
  if (typeof value !== 'number' && typeof value !== 'string') return '';
  if (typeof value === 'string' && !value.trim()) return '';
  const cents = Math.round(Number(value) * 100);
  return Number.isFinite(cents) && cents > 0 && cents < 100000000 ? String(cents / 100) : '';
};

const OPENS_WITH = 'legal:commander';
const ENDS_WITH = 'prefer:usd-low';

// Where a search looks. 'legal' is Commander's own list and the only pool
// there was before Rule 0. 'any' is every card (Scryfall leaves tokens, art
// cards and the like out unasked — and no word is added to say so, because
// naming one of those switches them all back in). 'outside' is only what the
// format keeps out: banned, digital-only, novelty sets, not yet legal.
const POOL_OPENS = Object.freeze({ legal: OPENS_WITH, any: '', outside: '-legal:commander' });
const POOL_WORDS = new Set([OPENS_WITH, '-legal:commander', 'banned:commander', '-banned:commander', ENDS_WITH]);

// "Somebody to lead". In the legal pool that is a card the rules let lead.
// Past it the table has waived that rule too, and the commonest thing it is
// waived for is a planeswalker with no commander line — so those are looked
// for beside the cards that could lead anyway. (Any other card can still be
// crowned under Rule 0; it is found by an ordinary search.)
//
// 'outside' asked for somebody to lead means the leaders ONLY Rule 0 allows,
// and that is two sets: a commander the list keeps out, and a planeswalker
// the list lets in but the rules will not let lead (most of them — and the
// ones a Rule 0 table most often wants). The second set is legal cards, so
// this one question is not asked of the outside pool: it carries its own
// two halves and no opener.
const LEADS = Object.freeze({
  legal: 'is:commander',
  any: '(is:commander or t:planeswalker)',
  outside: '((-legal:commander is:commander) or (t:planeswalker -is:commander))'
});

/**
 * The Scryfall search for an ask — the only place search syntax is written.
 *
 * `ask` is `{ role?, theme?, tribe?, type?, text?, maxUsd?, commander?, lands? }`;
 * `clauses` are the room's own fragments (the identity, the brief's hard
 * rules), trusted and written first. The query always opens `legal:commander`
 * and always ends `prefer:usd-low`, so the printing that comes back is the
 * cheapest one. Basic lands are left out unless the ask says `lands: true`:
 * the room hands basics out itself, and one in a pack is a wasted card.
 * `{ fallback: true }` asks with plain text where a tag was asked the first
 * time — the second try when a tag brought nothing back.
 *
 * `{ pool }` is where the search looks: 'legal' (the default, and what every
 * query was before Rule 0), 'any' or 'outside' — see `POOL_OPENS`. It is the
 * CALLER'S to set, from the room's Rule 0 switch; no field of the ask reaches
 * it, and a clause that tries to speak for it is dropped like one that tries
 * to speak for the opener.
 */
export const buildSearchQuery = (ask, clauses = [], { fallback = false, pool = 'legal' } = {}) => {
  // Exactly one of the three words, as a string: anything else — an array
  // that would stringify to one of them included — is the legal list.
  const where = typeof pool === 'string' && Object.hasOwn(POOL_OPENS, pool) ? pool : 'legal';
  const want = ask && typeof ask === 'object' ? ask : {};
  const role = Object.hasOwn(ROLE_QUERIES, want.role) ? ROLE_QUERIES[want.role] : null;
  const theme = themeByKey(want.theme);
  const tribe = tribeWord(want.tribe);
  const said = sanitizeQueryText(want.text);
  const cap = priceCap(want.maxUsd);
  const leading = want.commander === true;
  const parts = [
    where === 'outside' && leading ? '' : POOL_OPENS[where],
    // The builder's own first and last words are not a caller's to place.
    ...(Array.isArray(clauses) ? clauses : [])
      .filter(clause => typeof clause === 'string').map(clause => clause.trim())
      .filter(clause => clause && !POOL_WORDS.has(clause)),
    role ? (fallback ? role.text : role.tag) : '',
    theme ? (fallback || !theme.tag ? theme.text : theme.tag) : '',
    tribe ? tribeClause(tribe) : '',
    ...typeWords(want.type).map(word => `t:${word}`),
    said ? `o:"${said}"` : '',
    cap ? `usd<=${cap}` : '',
    leading ? LEADS[where] : '',
    want.lands === true ? '' : '-t:basic',
    ENDS_WITH
  ];
  // A fragment the room and the ask both wrote is said once.
  return [...new Set(parts.filter(Boolean))].join(' ');
};
