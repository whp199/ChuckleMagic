import {temporaryTypeLine} from './temporaryCharacteristics';
import creatureTypeCatalog from './creatureTypes.json';
import {hasSpellTriggerDoubler} from './stackCopies';
import {creatureTypeNames} from './creatureTypeEffects';
import { hasDrawReplacement } from './drawReplacements';
import {combatPreventionReplacements} from './combatPrevention';
import { isShieldSpend } from './preventionRewards';
import { shieldCounterReplacements, shieldCountersOn } from './shieldCounters';
import { lifeGainDoublerOf, lifeLossDoublerOf } from './lifeGainShape';
import { turnOrdinal } from './phases';
import {WARLOCK_EXILE_LINE} from './graveyardCollectorShape';
import {graveyardReplacementLine} from './graveyardReplacementShape';
import { protectionReplacements } from './playerProtection';
import { protectionFrom, protectionBlocksSource } from './targeting';
import { cardColors } from './colors';
import { isClass, classLevelOf } from './classLevels';
import { liveStationText } from './station';
import { computeStatics, hasLostAllAbilities } from './statics';
import { triggerSuppressions } from './triggerSuppressionShape';
import {powerTriggerDoublerOf} from './powerStaticShape';
import {scopedTriggerDoublers,hasScopedTriggerDoubler} from './triggerDoublerShape';
import {canTellStory} from './storied';
import {getStats,hasKeywordWithStatics} from '../services/rules';
import { staticShieldOf, shieldNames } from './shieldShape';
import { absorbReplacementsFor } from './absorb';
import { zoneKey, asSeat, seatsOf, liveSeats, findPermanent, seatOfPermanent } from './seats';
import { selfNamesOf } from './cardNames';
import { rememberBoards, rememberRules, rememberText } from './rememberedReads';
import { saying, says } from './fieldTexts';
// Replacement effects (CR 614). 0.5.0 B1.
//
// Deferred from 0.4.0, 0.4.2 and 0.4.3, each time as "structural work that
// would eat a release for 3 cards". Scoping 0.5.0 found the count was six, not
// three — `As ~ enters, choose …` is CR 614.12 and belongs to the same layer.
//
// ---------------------------------------------------------------------------
// Where this lives, and why it is cheap
// ---------------------------------------------------------------------------
//
// In `applyMutations`, in front of its switch. Architecture rule 2 says there
// is exactly ONE state applier, and every rung already funnels through it —
// the named registry, the compiled IR, and the LLM enactor. So Doubling Season
// doubles tokens created by all three without any of them knowing this module
// exists, which is the entire argument for putting it here rather than
// teaching each rung about it.
//
//     mutations → [this] → the existing switch
//
// ---------------------------------------------------------------------------
// The rules that are easy to get wrong, each of which is a real bug
// ---------------------------------------------------------------------------
//
// * **A given replacement applies at most ONCE to a given event** (CR 614.5).
//   Without it, one Doubling Season re-reads its own output forever. Here that
//   falls out of the shape: each collected effect is applied once, in a single
//   pass, and the result is never fed back in.
//
// * **Two DIFFERENT replacements both apply, and order changes the answer**
//   (CR 616.1). Doubling Season plus Hardened Scales on one +1/+1 counter is
//   `(1 + 1) × 2 = 4` or `1 × 2 + 1 = 3` depending which goes first. The rules
//   give the choice to the affected player; prompting on every counter would
//   be unplayable, so additive effects are applied BEFORE multiplicative ones
//   — the order that favours the player who is being asked — and the result is
//   logged so it is never silently surprising.
//
// * **`you control` scopes it.** Doubling Season does not double an opponent's
//   tokens. This engine has been caught by exactly that scoping twice
//   (0.3.1's LORD_RE, 0.4.4's Reliquary Tower), so the side is compared
//   explicitly rather than assumed from the mutation's controller.
//
// * **Every seat's battlefield is scanned** (the four-seat series, step 1B):
//   the collection walks `seatsOf(state)` and every record carries the seat
//   id that controls it, so "you control" keeps meaning that seat in a pod.

// Doubling Season, first clause — and the PASSIVE-voice templating Adrix and
// Nev, Twincasters uses ("If one or more tokens would be created under your
// control, twice that many of those tokens are created instead"), which is
// the same replacement. Parallel Lives matches the active form. 0.6.0 E3.
const TOKEN_MULTIPLY =
  /if an effect would create one or more tokens under your control, it creates (twice|three times) that many|if one or more tokens would be created under your control, (twice|three times) that many of those tokens are created instead/i;

// EDHREC cluster 385 — Kaya, Geist Hunter's "−2: Until end of turn, if one or
// more tokens would be created under your control, twice that many …" is an
// ACTIVATED doubler: its resolution stamps the seat's turn
// (state.tokenMultipliersThisTurn), so the printed line is never a static one.
const staticTokenText = text => String(text || '').split('\n')
  .filter(line => !/^(?:[+−–-]?(?:\d+|x)\s*:\s*)?until end of turn, if one or more tokens would be created/i.test(line.trim())).join('\n');
// "Whenever Brad Boimler becomes tapped, until end of turn, if one or more counters would be put on a permanent you
// control, …": what an ability sets up for a while is no replacement the permanent has by itself (CR 614.1, 611.2a).
const FOR_A_WHILE = /\buntil (?:end of turn|your next turn), if\b/i;
const lastingText = text => FOR_A_WHILE.test(text) ? text.split('\n').filter(line => !FOR_A_WHILE.test(line)).join('\n') : text;

// EDHREC — the token-creation replacements beyond the doublers, each on the
// whole printed sentence:
//   Ojer Taq      "If one or more creature tokens would be created under your
//                  control, three times that many of those tokens are created
//                  instead."                     — a multiplier on CREATURE tokens
//   Xorn          "If you would create one or more Treasure tokens, instead
//                  create those tokens plus an additional Treasure token."
//                                                — one more of the SAME kind
//   Peregrin Took "If one or more tokens would be created under your control,
//                  those tokens plus an additional Food token are created
//                  instead."                     — one OTHER token beside them
//   Academy Manufactor "If you would create a Clue, Food, or Treasure token,
//                  instead create one of each."  — one recipe becomes three
// The first two ride the amount arm of replaceMutation with a recipe FILTER;
// the last two change the LIST of recipes, which only replaceTokenRecipes
// (asked by tokenEntry.js's normalizeCreation, the one place tokens are
// minted) can express.
const TOKEN_MULTIPLY_CREATURE =
  /if one or more creature tokens would be created under your control, (twice|three times) that many of those tokens are created instead/i;
const TOKEN_ADD_NAMED =
  /if you would create one or more (treasure|clue|food) tokens?, instead create those tokens plus an additional (treasure|clue|food) token/i;
const TOKEN_EXTRA_NAMED =
  /if one or more tokens would be created under your control, those tokens plus an additional (treasure|clue|food) token are created instead/i;
const TOKEN_ONE_OF_EACH =
  /if you would create a clue, food, or treasure token, instead create one of each/i;

// Doubling Season, second clause.
const COUNTER_MULTIPLY =
  /if an effect would put one or more counters on a permanent you control, it puts (twice|three times) that many/i;
// EDHREC cluster 119 — Loading Zone: every kind of counter, on the permanent
// types it names ("a creature, Spacecraft, or Planet you control").
const TYPED_COUNTER_MULTIPLY =
  /if one or more counters would be put on an? ((?:[a-z]+, )*[a-z]+,? or [a-z]+|[a-z]+) you control, (twice|three times) that many of each of those kinds of counters are put on it instead/i;
// EDHREC — Branching Evolution's +1/+1-only wording of the same doubler.
const PLUS_COUNTER_MULTIPLY =
  /if one or more \+1\/\+1 counters would be put on a creature you control, (twice|three times) that many \+1\/\+1 counters are put on (?:it|that creature) instead/i;

// EDHREC cluster 108 — Innkeeper's Talent's level 3: "If you would put one or
// more counters on a permanent or player, put twice that many of each of
// those kinds of counters on that permanent or player instead". Keyed on the
// PUTTER (the seat whose batch places the counters), every kind, permanents
// of any controller and players alike.
const PUTTER_COUNTER_MULTIPLY =
  /if you would put one or more counters on a permanent or player, put (twice|three times) that many of each of those kinds of counters on that permanent or player instead/i;
// The Class level a line sits under: the count of level headers before it,
// plus one (the first stage is level 1). A card that is not a Class has every
// line at level 1.
const LEVEL_HEADER = /^(?:\{.*\}\s*:\s*Level\s+\d|LEVEL\s+\d)/i;
const lineLevelOf = (text, re) => {
  const lines = String(text || '').split('\n');
  let level = 1;
  for (const line of lines) {
    const header = line.trim().match(/:\s*Level\s+(\d+)/i);
    if (header && LEVEL_HEADER.test(line.trim())) level = Number(header[1]);
    if (re.test(line)) return level;
  }
  return 1;
};

// Hardened Scales, and the shape it shares with Conclave Mentor / Kalonian Hydra's
// cousins: "that many plus N". EDHREC cluster 159 — the kind is optional
// (Winding Constrictor's "one or more counters … that many plus one of each of
// those kinds") and "another" leaves the source itself out (Benevolent Hydra).
const COUNTER_PLUS =
  /if one or more (?:([\w+/-]+) )?counters would be put on (an? |another )(artifact or creature|[a-z]+) (?:you control|your team controls), that many plus (one|two|\d+)/i;
// EDHREC cluster 460 — a list of creature types ("on an Army, Goblin, or Orc
// you control", Mauhúr, Uruk-hai Captain): any one of them.
const TYPED_COUNTER_PLUS =
  /[Ii]f one or more (?:([\w+/-]+) )?counters would be put on an? ([A-Z][a-z]+(?:, [A-Z][a-z]+)*,? or [A-Z][a-z]+) you control, that many plus (one|two|\d+)/;

// EDHREC cluster 159 — the counter and token replacements the shapes above did
// not read, each on its whole printed sentence.
//   Primal Vigor        every player's tokens, and +1/+1 counters on every
//                       creature — no "you control", so no side.
//   Winding Constrictor "If you would get one or more counters" — the
//                       controller as a player.
//   Lae'zel             "If you would put … on a creature or planeswalker you
//                       control or on yourself" — the putter, on their own.
//   Vorinclex           "If an opponent would put …" — half, rounded down.
const TOKEN_MULTIPLY_ANY =
  /if one or more tokens would be created, (twice|three times) that many of those tokens are created instead/i;
const PLUS_COUNTER_MULTIPLY_ANY =
  /if one or more \+1\/\+1 counters would be put on a creature, (twice|three times) that many \+1\/\+1 counters are put on that creature instead/i;
const PLAYER_COUNTER_PLUS =
  /if you would get one or more counters, you get that many plus (one|two|\d+) of each of those kinds of counters instead/i;
const PUTTER_OWN_COUNTER_PLUS =
  /if you would put one or more counters on a (creature or planeswalker|creature|permanent) you control or on yourself, put that many plus (one|two|\d+) of each of those kinds of counters on that permanent or player instead/i;
const OPPONENT_PUTTER_COUNTER_HALF =
  /if an opponent would put one or more counters on a permanent or player, they put half that many of each of those kinds of counters on that permanent or player instead, rounded down/i;
//   Chatterfang         "those tokens plus that many 1/1 green Squirrel
//                       creature tokens" — as many again, of a named kind.
//   Stridehangar        "if one or more artifact tokens … those tokens plus an
//                       additional 1/1 colorless Thopter artifact creature
//                       token with flying" — one creature token beside them.
//   Divine Visitation   "that many 4/4 white Angel creature tokens with flying
//                       and vigilance are created instead" — the creature
//                       tokens become Angels.
const TOKEN_PLUS_THAT_MANY =
  /if one or more tokens would be created under your control, those tokens plus that many (\d+)\/(\d+) ([a-z]+) ([a-z]+) creature tokens are created instead/i;
const TOKEN_EXTRA_CREATURE =
  /if one or more (artifact |creature )?tokens would be created under your control, those tokens plus an additional (\d+)\/(\d+) ([a-z]+) ([a-z]+) (artifact )?creature token(?: with ([a-z, ]+?))? are created instead/i;
const TOKEN_REPLACE_CREATURE =
  /if one or more creature tokens would be created under your control, that many (\d+)\/(\d+) ([a-z]+) ([a-z]+) creature tokens(?: with ([a-z, ]+?))? are created instead/i;
// The creature token a replacement names, as tokenEntry's draftToken reads a
// recipe (keywords ride in the rules text, where hasKeyword finds them).
const creatureTokenRecipe = (power, toughness, color, subtype, artifact, keywords) => {
  const sub = subtype[0].toUpperCase() + subtype.slice(1).toLowerCase(), col = color.toLowerCase();
  return { name: `${sub} Token`, typeLine: `Token ${artifact ? 'Artifact ' : ''}Creature — ${sub}`,
    power: Number(power), toughness: Number(toughness), color: col,
    rulesText: `${power}/${toughness} ${col} ${sub} ${artifact ? 'artifact ' : ''}creature token${keywords ? ` with ${keywords}` : ''}.`, custom: true };
};

const FACTORS = { twice: 2, 'three times': 3, double: 2, triple: 3 };
const WORDS = { one: 1, two: 2, three: 3 };
const toN = (w) => WORDS[String(w).toLowerCase()] ?? Number(w);

// ---------------------------------------------------------------------------
// Damage replacements (CR 614.6) — the family Gisela, Blade of Goldnight
// needed and never had (reported live: her doubling and halving both did
// nothing for an entire game; the one halving in the capture was the LLM
// enactor doing the math itself).
//
// Anchored to exact oracle templating, so an unreadable variant matches
// nothing and the card stays silent — an unreadable qualifier narrows, never
// widens.
// ---------------------------------------------------------------------------

// Gisela clause 1 — keyed on the AFFECTED side being an opponent of the
// controller. Any source.
const DAMAGE_DOUBLE_TO_OPP =
  /if a source would deal damage to an opponent or a permanent an opponent controls, that source deals double that damage to that player or permanent instead/i;

// Gisela clause 2 — the AFFECTED side is the controller.
const DAMAGE_PREVENT_HALF =
  /if a source would deal damage to you or a permanent you control, prevent half that damage, rounded up/i;

// Gratuitous Violence — keyed on the SOURCE being a creature the controller
// controls.
const DAMAGE_DOUBLE_FROM_OWN =
  /if a creature you control would deal damage to a permanent or player, it deals double that damage instead/i;

// 0.7.19 — "a SOURCE you control", the top-1000's own damage-multiplier
// cluster (Twinflame Tyrant, Fiery Emancipation, City on Fire). One capture
// for the factor word, and the two printed target scopes are distinguished
// because Twinflame's is opponent-only: reading its narrower scope as the
// wider one would double a player's damage to their OWN permanents.
const DAMAGE_MULTIPLY_FROM_OWN_TO_OPP =
  /if a source you control would deal damage to an opponent or a permanent an opponent controls, it deals (double|triple) that damage instead/i;
const DAMAGE_MULTIPLY_FROM_OWN_ANY =
  /if a source you control would deal damage to a permanent or player, it deals (double|triple) that damage(?: to that permanent or player)? instead/i;

const HELLBENT_LEAD = /\bas long as you have no cards in hand, $/i;

// EDHREC — Torbran, Thane of Red Fell: a source OF A COLOUR the controller
// controls, plus a fixed amount, to an opponent or their permanent. The
// colour is read off the event's source card; an event that names no source
// narrows to "does not apply".
const DAMAGE_PLUS_FROM_OWN_COLOR_TO_OPP =
  /if a (white|blue|black|red|green) source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus (\d+) instead/i;
// EDHREC cluster 546 — Tok-Tok, Volcano Born: a source of a colour, whoever
// controls it, plus a fixed amount, to any player (never to a permanent).
const DAMAGE_PLUS_COLOR_TO_PLAYER =
  /^if a (white|blue|black|red|green) source would deal damage to a player, it deals that much damage plus (\d+) to that player instead\.?$/i;
// EDHREC — Solphim, Mayhem Dominus: NONCOMBAT damage from any source the
// controller controls, multiplied, to an opponent or their permanent.
const DAMAGE_MULTIPLY_NONCOMBAT_FROM_OWN_TO_OPP =
  /if a source you control would deal noncombat damage to an opponent or a permanent an opponent controls, it deals (double|triple) that damage to that player or permanent instead/i;

// EDHREC cluster 160 — the damage replacements the shapes above did not read:
//   Dictate of the Twin Gods  every source, every permanent and player.
//   Artist's Talent (level 3) Torbran's "plus 2" without the colour, NONCOMBAT.
//   Fated Firepower           plus the fire counters on the enchantment.
//   Uncivil Unrest            a creature you control with a +1/+1 counter.
//   Ojer Axonil               a red source's noncombat damage to an opponent
//                             below Ojer's power becomes Ojer's power.
const DAMAGE_DOUBLE_ANY =
  /^if a source would deal damage to a permanent or player, it deals double that damage to that permanent or player instead\.?$/i;
const DAMAGE_PLUS_NONCOMBAT_FROM_OWN_TO_OPP =
  /^if a source you control would deal noncombat damage to an opponent or a permanent an opponent controls, it deals that much damage plus (\d+) instead\.?$/i;
const DAMAGE_PLUS_COUNTERS_FROM_OWN_TO_OPP =
  /^if a source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus an amount of damage equal to the number of ([a-z]+) counters on this (?:enchantment|artifact|creature|permanent) instead\.?$/i;
const DAMAGE_DOUBLE_FROM_OWN_COUNTERED =
  /^if a creature you control with a \+1\/\+1 counter on it would deal damage to a permanent or player, it deals double that damage instead\.?$/i;
// EDHREC cluster 381 — Neriv, Heart of the Storm: a creature its controller
// controls that entered the battlefield this turn.
const DAMAGE_DOUBLE_FROM_OWN_ENTERED =
  /^if a creature you control that entered this turn would deal damage, it deals twice that much damage instead\.?$/i;
// EDHREC cluster 302 — The Sound of Drums: the Aura's host, combat damage only.
const DAMAGE_DOUBLE_FROM_HOST_COMBAT =
  /^if enchanted creature would deal combat damage to a permanent or player, it deals double that damage instead\.?$/i;
// EDHREC cluster 354 — an Equipment's host: all of its damage (Mjölnir,
// Hammer of Thor), its combat damage (Inquisitor's Flail), and the combat
// damage another creature deals TO it (the Flail's second line).
const DAMAGE_DOUBLE_FROM_EQUIPPED =
  /^double all damage equipped creature would deal\.?$/i;
const DAMAGE_DOUBLE_FROM_EQUIPPED_COMBAT =
  /^if equipped creature would deal combat damage, it deals double that damage instead\.?$/i;
const DAMAGE_DOUBLE_TO_EQUIPPED_COMBAT =
  /^if another creature would deal combat damage to equipped creature, it deals double that damage to equipped creature instead\.?$/i;
const DAMAGE_RAISE_TO_POWER =
  /^if a (white|blue|black|red|green) source you control would deal an amount of noncombat damage less than [^.]+?['’]s power to an opponent, that source deals damage equal to [^.]+?['’]s power instead\.?$/i;
const linesIn = rememberText(text => text.split('\n').map(line => line.trim()));
const lineOf = (text, re) => linesIn(String(text || '')).find(line => re.test(line)) || null;

// Losheel, Clockwork Scholar — combat-only, and only ATTACKING artifact
// creatures on the controller's own side.
const COMBAT_PREVENT_OWN_ATTACKING_ARTIFACTS =
  /prevent all combat damage that would be dealt to attacking artifact creatures you control/i;

// EDHREC cluster 118 — the static prevention lines and the lines that forbid
// prevention, one printed line each, read the way Losheel's is. Every scope is
// answered in replaceDamageAmount below; a line outside this table is not a
// replacement this layer applies.
const STATIC_PREVENTION = [
  // Iroas, God of Victory; Dolmen Gate (combat only).
  { re: /^prevent all (combat )?damage that would be dealt to attacking creatures you control\.?$/i,
    build: m => ({ mode: 'preventAll', scope: 'toOwnAttackingCreatures', ...(m[1] ? { combatOnly: true } : {}) }) },
  // Glacial Chasm.
  { re: /^prevent all damage that would be dealt to you\.?$/i, build: () => ({ mode: 'preventAll', scope: 'playerOnly' }) },
  // Crystal Barricade.
  { re: /^prevent all noncombat damage that would be dealt to other creatures you control\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'toOwnOtherCreatures', noncombatOnly: true }) },
  // EDHREC cluster 390 — The Wanderer: noncombat damage to its controller and
  // their other permanents.
  { re: /^prevent all noncombat damage that would be dealt to you and other permanents you control\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'toYouAndOtherPermanents', noncombatOnly: true }) },
  // Fog Bank; and the to-only form ("… dealt to this creature").
  { re: /^prevent all (combat )?damage that would be dealt to and dealt by this creature\.?$/i,
    build: m => ({ mode: 'preventAll', scope: 'fromOrToSelf', ...(m[1] ? { combatOnly: true } : {}) }) },
  { re: /^prevent all (combat )?damage that would be dealt to this creature\.?$/i,
    build: m => ({ mode: 'preventAll', scope: 'toSelf', ...(m[1] ? { combatOnly: true } : {}) }) },
  // Frenzied Baloth; Questing Beast (the creatures its controller controls).
  { re: /^combat damage can['’]?t be prevented\.?$/i, build: () => ({ mode: 'cannotPrevent', scope: 'all', combatOnly: true }) },
  { re: /^combat damage that would be dealt by creatures you control can['’]?t be prevented\.?$/i,
    build: () => ({ mode: 'cannotPrevent', scope: 'fromOwnCreatures', combatOnly: true }) },
  // Sunspine Lynx, Everlasting Torment (already collected below; listed so the
  // audit's replacement question knows the line).
  { re: /^damage can['’]?t be prevented\.?$/i, build: null },
  // EDHREC cluster 279 — a prevention with a payoff (engine/preventionRewards.js):
  // Vigor's counters on the creature spared, The Mindskinner's mill.
  { re: /^if damage would be dealt to another creature you control, prevent that damage\. put a \+1\/\+1 counter on that creature for each 1 damage prevented this way\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'toOwnOtherCreatures', reward: { kind: 'countersOnTarget', counterType: '+1/+1' } }) },
  { re: /^if a source you control would deal damage to an opponent, prevent that damage and each opponent mills that many cards\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'fromOwnSourcesToOpponentPlayers', reward: { kind: 'opponentsMill' } }) },
  // EDHREC cluster 364 — Anti-Venom's counters on itself and Angel of
  // Suffering's mill of twice the damage (the creature's own name is read as
  // "this creature").
  { re: /^if damage would be dealt to this creature, prevent that damage and put that many \+1\/\+1 counters on (?:it|him|her|them)\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'toSelf', reward: { kind: 'countersOnTarget', counterType: '+1/+1' } }) },
  { re: /^if damage would be dealt to you, prevent that damage and mill twice that many cards\.?$/i,
    build: () => ({ mode: 'preventAll', scope: 'playerOnly', reward: { kind: 'selfMill', factor: 2 } }) },
  // EDHREC cluster 364 — Temple Altisaur: "prevent all but 1 of that damage"
  // to another creature of a type its controller controls.
  { re: /^if a source would deal damage to another ([a-z]+) you control, prevent all but (\d+) of that damage\.?$/i,
    build: m => ({ mode: 'preventAllBut', keep: Number(m[2]), scope: 'toOwnOtherSubtype', subtype: m[1] }) },
  // EDHREC cluster 364 — Fiendish Duo: double damage to an opponent (the player only).
  { re: /^if a source would deal damage to an opponent, it deals double that damage to that player instead\.?$/i,
    build: () => ({ mode: 'multiply', factor: 2, scope: 'toOpponentPlayers' }) }
];
// EDHREC cluster 364 — damage dealt to a creature instead (CR 614.9):
// Pariah, With Great Power . . . and Pariah's Shield send damage that would be
// dealt to their controller to the creature they're attached to; Ancient
// Adamantoise takes the damage that would be dealt to its controller and their
// other permanents.
const REDIRECT_TO_HOST = /^all damage that would be dealt to you is dealt to (?:enchanted|equipped) creature instead\.?$/i;
// Ancient Adamantoise's other line, read by the cleanup sweep (services/gameEngine.js).
export const KEEPS_DAMAGE_LINE = /^damage isn['’]?t removed from this creature during cleanup steps\.?$/i;
const REDIRECT_TO_SELF = /^all damage that would be dealt to you and other permanents you control is dealt to this creature instead\.?$/i;
// The card's own name in a line is "this creature" (Anti-Venom).
const selfWords = (text, card) => {
  const names = card ? selfNamesOf(card).filter(Boolean).sort((a, b) => b.length - a.length) : [];
  return names.reduce((t, n) => t.split(n).join('this creature'), String(text || ''));
};
// EDHREC cluster 279 — "Whenever damage that would be dealt to you is
// prevented" (Selfless Squire): a watcher, not a replacement; the layer
// reports each prevention to its player as an event the trigger reads.
const PREVENTION_WATCH = /(?:^|\n)whenever damage that would be dealt to you is prevented,/i;
// EDHREC cluster 536 — a line outside the table, read as printed
// (engine/shieldShape.js): "Prevent all damage that would be dealt to
// creature tokens you control." (Emmara Tandris), "… dealt by enchanted
// creature." (Temporal Isolation), "During your turn, …" (Frodo, Determined
// Hero) and the rest of that grammar, answered by the `shield` scope below.
// (Losheel's line keeps its own reader above.)
const readShieldLine = line => { const read = COMBAT_PREVENT_OWN_ATTACKING_ARTIFACTS.test(line) ? null : staticShieldOf(line);
  return read ? [{ entry: { build: () => ({ mode: 'preventAll', scope: 'shield', ...read }) }, m: null }] : []; };
const staticPreventionLines = (text, card = null) => selfWords(text, card).split('\n').map(line => line.trim())
  .flatMap(preventionsIn);
const preventionsIn = rememberText(line => { const listed = STATIC_PREVENTION.map(entry => ({ entry, m: line.match(entry.re) })).filter(({ m }) => m).slice(0, 1); return listed.length ? listed : readShieldLine(line); });

// EDHREC cluster 536 — is this damage event one a shield read as printed
// prevents? Each side of the event is asked against the shield's groups: a
// player, an object the shield follows by its entry (`refs`), or a class of
// permanents or sources read off the event's own cards.
const shieldApplies = (r, event, statics) => {
  const refIs = (name, card) => { const ref = r.refs?.[name]; return !!ref && !!card && card.instanceId === ref.id && (ref.enteredAt === undefined || (card.enteredAt ?? null) === ref.enteredAt); };
  const has = (group, who, facing) => group.some(a => {
    if (a.p) return !!who.player && (a.p === 'any' || who.side === r.side);
    if (who.player) return false;
    if (a.ref) return refIs(a.ref, who.card);
    const c = a.c, card = who.card;
    if (a.ctrl && !(who.side && (a.ctrl === 'you') === (who.side === r.side))) return false;
    if (c.type === 'source') {
      if (!card && (c.artifact || c.colorless)) return false;
      return (!c.artifact || /\bartifact\b/i.test(effectiveTypeLine(card, statics))) && (!c.colorless || cardColors(card.originalCard || card, statics).size === 0);
    }
    if (!card) return false;
    const line = effectiveTypeLine(card, statics);
    if (c.type === 'creature' && !/\bcreature\b/i.test(line)) return false;
    if (c.artifact && !/\bartifact\b/i.test(line)) return false;
    if (c.token && !(card.isToken || /^token\b/i.test(line))) return false;
    if (c.subtype && !creatureTypeNames(card, statics).some(t => String(t).toLowerCase() === c.subtype.toLowerCase())) return false;
    if (c.combat === 'attacking' && !(card.attacking || who.attacking)) return false;
    if (c.combat === 'unblocked' && !(card.attacking && !(card.blockedBy || []).length)) return false;
    if (c.combat === 'blocked' && !(card.attacking && (card.blockedBy || []).length > 0)) return false;
    if (c.notColor && cardColors(card.originalCard || card, statics).has(c.notColor)) return false;
    if (c.flying !== undefined && hasKeywordWithStatics(card, 'flying', statics) !== c.flying) return false;
    if (a.other && card.instanceId === r.sourceInstanceId) return false;
    if (c.exceptTarget && refIs('target', card)) return false;
    // "creatures it's blocking" / "creatures blocking it": the creature the damage is dealt to.
    if (c.rel === 'blockedByIt' && facing?.blocking !== card.instanceId) return false;
    if (c.rel === 'blockingIt' && !(facing && card.blocking === facing.instanceId)) return false;
    return true;
  });
  const source = { card: event.sourceCard || null, side: event.sourceSide || null };
  const recipient = event.targetKind === 'player' ? { player: true, side: event.targetSide } : { card: event.targetCard || null, side: event.targetSide || null, attacking: !!event.targetAttacking };
  const { to, by, both } = r.shield;
  if (both) return has(both, source) || has(both, recipient);
  return (!to || has(to, recipient)) && (!by || has(by, source, event.targetCard || null));
};

/**
 * Every replacement effect in play, from every seat's battlefield.
 *
 * Each carries the SIDE that controls it, because "you control" in the oracle
 * text means that side and nothing else.
 */
export const collectReplacements = (state) => {
  // 0.8.4 S18 — a player's protection from everything prevents all damage to
  // that player: one synthetic preventAll entry per protected side, so
  // combat and every CHANGE_LIFE tagged isDamage meet it here, where the
  // printed preventions already live.
  const out = [...protectionReplacements(state),...combatPreventionReplacements(state)];
  // EDHREC cluster 385 — a seat's doublers for the rest of the turn.
  Object.entries(state?.tokenMultipliersThisTurn || {}).forEach(([side, list]) => (list || []).forEach((m, i) =>
    out.push({ id: `turn:${side}:token:${i}`, source: m.source || 'this turn', side, event: 'token', mode: 'multiply', factor: Number(m.factor) || 2 })));
  if (state) out.push(...boardReplacements(state));
  // A shield counter last (CR 122.1c): another prevention spares it.
  out.push(...shieldCounterReplacements(state));
  return out;
};
// Every replacement and prevention read below says "would" or "prevent" (CR 614.1a, 615.1a).
const printsReplacement = rememberText(text => /\bwould\b|\bprevent/i.test(text));
// What the permanents replace, the same for every mutation tried on one board.
const boardReplacements = rememberBoards((state) => {
  const out = [], statics = computeStatics(state);
  seatsOf(state).forEach(side => {
    (state?.[zoneKey(side, 'Battlefield')] || []).forEach(source => {
      if (source.phasedOut) return;
      // EDHREC cluster 560 — absorb N (CR 702.64): prevent N damage from each
      // source; collected before the losesAbilities skip so a grant applied
      // after an ability loss still protects the creature.
      for (const r of absorbReplacementsFor(source, side, statics)) out.push(r);
      if (statics.get(source.instanceId)?.losesAbilities) return;
      // EDHREC cluster 119 — a Station permanent's reached bands only.
      const prints = printsReplacement(source.rulesText || ''), text = prints ? lastingText(String(liveStationText(source) || '')) : '';
      if(!source.phasedOut&&!statics.get(source.instanceId)?.losesAbilities&&/(?:^|\n)damage can['’]?t be prevented\.?$/im.test(text))
        out.push({id:source.instanceId+':noPrevention',source:source.name,sourceInstanceId:source.instanceId,side,event:'damage',mode:'cannotPrevent',scope:'all'});
      // EDHREC cluster 354 — a host given "Prevent all damage that would be
      // dealt to this creature." (Caduceus, Staff of Hermes, at 30 life).
      if (statics.get(source.instanceId)?.preventAllDamage) out.push({ id: `${source.instanceId}:grantedPrevention`, source: source.name,
        sourceInstanceId: source.instanceId, side, event: 'damage', mode: 'preventAll', scope: 'toSelf' });
      const protection = protectionFrom(source, statics);
      if (protection.length) out.push({ id: `${source.instanceId}:protection`,
        source: source.name, sourceInstanceId: source.instanceId, side,
        event: 'damage', mode: 'preventAll', scope: 'protectedPermanent', protection });
      if (!prints) return;

      // 0.7.23 ZO — Esix is collected so the applier consults the layer at all
      // (it skips replaceMutation on a batch with an empty collection); whether
      // this particular creation is the turn's FIRST is decided live there.
      if (ESIX_RE.test(text)) {
        out.push({ id: `${source.instanceId}:esix`, source: source.name, side, event: 'esix', mode: 'ask' });
      }

      const tokenM = staticTokenText(text).match(TOKEN_MULTIPLY);
      if (tokenM) {
        out.push({
          id: `${source.instanceId}:token`, source: source.name, side,
          // Group 1 is the active-voice factor, group 2 the passive-voice one.
          event: 'token', mode: 'multiply', factor: FACTORS[(tokenM[1] || tokenM[2]).toLowerCase()] || 2
        });
      }
      // EDHREC — see the four shapes above the doubler regexes.
      const creatureM = text.match(TOKEN_MULTIPLY_CREATURE);
      if (creatureM) {
        out.push({ id: `${source.instanceId}:creatureTokens`, source: source.name, side,
          event: 'token', mode: 'multiply', factor: FACTORS[creatureM[1].toLowerCase()] || 2, filter: 'creature' });
      }
      const addNamed = text.match(TOKEN_ADD_NAMED);
      if (addNamed && addNamed[1].toLowerCase() === addNamed[2].toLowerCase()) {
        out.push({ id: `${source.instanceId}:tokenAdd`, source: source.name, side,
          event: 'token', mode: 'add', amount: 1, filter: addNamed[1].toLowerCase() });
      }
      const extraNamed = text.match(TOKEN_EXTRA_NAMED);
      if (extraNamed) {
        out.push({ id: `${source.instanceId}:tokenExtra`, source: source.name, side,
          event: 'token', mode: 'extra', extraName: extraNamed[1][0].toUpperCase() + extraNamed[1].slice(1).toLowerCase() });
      }
      if (TOKEN_ONE_OF_EACH.test(text)) {
        out.push({ id: `${source.instanceId}:oneOfEach`, source: source.name, side, event: 'token', mode: 'oneOfEach' });
      }

      const counterM = text.match(COUNTER_MULTIPLY);
      if (counterM) {
        out.push({
          id: `${source.instanceId}:counter`, source: source.name, side,
          event: 'counter', mode: 'multiply', factor: FACTORS[counterM[1].toLowerCase()] || 2,
          counterType: null, filter: 'permanent', effectOnly:true
        });
      }

      const typedM = text.match(TYPED_COUNTER_MULTIPLY);
      if (typedM) {
        out.push({
          id: `${source.instanceId}:typedCounter`, source: source.name, side,
          event: 'counter', mode: 'multiply', factor: FACTORS[typedM[2].toLowerCase()] || 2,
          counterType: null, filter: typedM[1].toLowerCase().split(/,\s*(?:or\s+)?|\s+or\s+/).filter(Boolean).join(' or ')
        });
      }

      // EDHREC cluster 108 — Innkeeper's Talent, at its level or above.
      const putterM = text.match(PUTTER_COUNTER_MULTIPLY);
      if (putterM && (!isClass(source) || classLevelOf(source) >= lineLevelOf(text, PUTTER_COUNTER_MULTIPLY))) {
        out.push({
          id: `${source.instanceId}:putterCounter`, source: source.name, side,
          event: 'counter', mode: 'multiply', factor: FACTORS[putterM[1].toLowerCase()] || 2,
          counterType: null, filter: 'permanent', byPutter: true, players: true
        });
      }

      const plusMultiply = text.match(PLUS_COUNTER_MULTIPLY);
      if (plusMultiply) {
        out.push({
          id: `${source.instanceId}:plusCounter`, source: source.name, side,
          event: 'counter', mode: 'multiply', factor: FACTORS[plusMultiply[1].toLowerCase()] || 2,
          counterType: '+1/+1', filter: 'creature'
        });
      }
      const plusM = text.match(COUNTER_PLUS);
      if (plusM) {
        const amount = toN(plusM[4]);
        if (Number.isFinite(amount)) {
          out.push({
            id: `${source.instanceId}:counterPlus`, source: source.name, side,
            event: 'counter', mode: 'add', amount,
            counterType: plusM[1] || null, filter: plusM[3].toLowerCase(),
            ...(/another/i.test(plusM[2]) ? { notSelf: source.instanceId } : {})
          });
        }
      }
      const typedPlusM = text.match(TYPED_COUNTER_PLUS);
      if (typedPlusM && Number.isFinite(toN(typedPlusM[3]))) out.push({
        id: `${source.instanceId}:typedCounterPlus`, source: source.name, side,
        event: 'counter', mode: 'add', amount: toN(typedPlusM[3]), counterType: typedPlusM[1] || null,
        filter: typedPlusM[2].split(/,? or |, /).map(w => w.trim().toLowerCase()).filter(Boolean).join(' or ')
      });
      // EDHREC cluster 159 — see the shapes above TOKEN_MULTIPLY_ANY.
      const anyTokenM = text.match(TOKEN_MULTIPLY_ANY);
      if (anyTokenM) out.push({ id: `${source.instanceId}:anyToken`, source: source.name, side, anySide: true,
        event: 'token', mode: 'multiply', factor: FACTORS[anyTokenM[1].toLowerCase()] || 2 });
      const anyPlusM = text.match(PLUS_COUNTER_MULTIPLY_ANY);
      if (anyPlusM) out.push({ id: `${source.instanceId}:anyPlusCounter`, source: source.name, side, anySide: true,
        event: 'counter', mode: 'multiply', factor: FACTORS[anyPlusM[1].toLowerCase()] || 2, counterType: '+1/+1', filter: 'creature' });
      const playerPlusM = text.match(PLAYER_COUNTER_PLUS);
      if (playerPlusM && Number.isFinite(toN(playerPlusM[1]))) out.push({ id: `${source.instanceId}:playerCounterPlus`, source: source.name, side,
        event: 'counter', mode: 'add', amount: toN(playerPlusM[1]), counterType: null, players: true, noPermanents: true });
      const ownPutterM = text.match(PUTTER_OWN_COUNTER_PLUS);
      if (ownPutterM && Number.isFinite(toN(ownPutterM[2]))) out.push({ id: `${source.instanceId}:ownPutterCounterPlus`, source: source.name, side,
        event: 'counter', mode: 'add', amount: toN(ownPutterM[2]), counterType: null, filter: ownPutterM[1].toLowerCase(),
        byPutter: true, ownOnly: true, players: true });
      if (OPPONENT_PUTTER_COUNTER_HALF.test(text)) out.push({ id: `${source.instanceId}:opponentCounterHalf`, source: source.name, side,
        event: 'counter', mode: 'half', counterType: null, filter: 'permanent', byPutter: 'opponent', players: true });
      const thatManyM = text.match(TOKEN_PLUS_THAT_MANY);
      if (thatManyM) out.push({ id: `${source.instanceId}:tokenThatMany`, source: source.name, side, event: 'token', mode: 'extraThatMany',
        recipe: creatureTokenRecipe(thatManyM[1], thatManyM[2], thatManyM[3], thatManyM[4], false, '') });
      const extraCreatureM = text.match(TOKEN_EXTRA_CREATURE);
      if (extraCreatureM) out.push({ id: `${source.instanceId}:tokenExtraCreature`, source: source.name, side, event: 'token', mode: 'extra',
        filter: extraCreatureM[1] ? extraCreatureM[1].trim().toLowerCase() : null, extraName: extraCreatureM[5],
        recipe: creatureTokenRecipe(extraCreatureM[2], extraCreatureM[3], extraCreatureM[4], extraCreatureM[5], !!extraCreatureM[6], extraCreatureM[7] || '') });
      const replaceCreatureM = text.match(TOKEN_REPLACE_CREATURE);
      if (replaceCreatureM) out.push({ id: `${source.instanceId}:tokenReplaceCreature`, source: source.name, side, event: 'token', mode: 'replaceRecipe',
        filter: 'creature', recipe: creatureTokenRecipe(replaceCreatureM[1], replaceCreatureM[2], replaceCreatureM[3], replaceCreatureM[4], false, replaceCreatureM[5] || '') });

      // Damage family (CR 614.6). Records ride the same collection so the
      // applyMutations seam — which only calls replaceMutation when this
      // list is non-empty — sees them; the counter/token paths already
      // filter on r.event and never touch these.
      if (DAMAGE_DOUBLE_TO_OPP.test(text)) {
        out.push({
          id: `${source.instanceId}:dmgDoubleOpp`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'multiply', factor: 2, scope: 'toOpponents'
        });
      }
      if (DAMAGE_PREVENT_HALF.test(text)) {
        out.push({
          id: `${source.instanceId}:dmgPreventHalf`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'preventHalf', scope: 'toYou'
        });
      }
      const ownToOppM = text.match(DAMAGE_MULTIPLY_FROM_OWN_TO_OPP);
      if (ownToOppM) {
        out.push({
          id: `${source.instanceId}:dmgOwnSrcOpp`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'multiply',
          factor: FACTORS[ownToOppM[1].toLowerCase()] || 2, scope: 'fromOwnSourcesToOpponents'
        });
      }
      const ownAnyM = text.match(DAMAGE_MULTIPLY_FROM_OWN_ANY);
      // "Hellbent — As long as you have no cards in hand, if …" (Anthem of Rakdos).
      if (ownAnyM && !(HELLBENT_LEAD.test(text.slice(0, ownAnyM.index)) && (state[zoneKey(side, 'Hand')] || []).length)) {
        out.push({
          id: `${source.instanceId}:dmgOwnSrcAny`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'multiply',
          factor: FACTORS[ownAnyM[1].toLowerCase()] || 2, scope: 'fromOwnSources'
        });
      }
      if (DAMAGE_DOUBLE_FROM_OWN.test(text)) {
        out.push({
          id: `${source.instanceId}:dmgDoubleOwn`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'multiply', factor: 2, scope: 'fromOwnCreatures'
        });
      }
      // EDHREC — Torbran (a coloured source, plus N) and Solphim (noncombat, multiplied).
      const colorPlusM = text.match(DAMAGE_PLUS_FROM_OWN_COLOR_TO_OPP);
      if (colorPlusM) {
        out.push({
          id: `${source.instanceId}:dmgPlusColorOpp`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'add', amount: Number(colorPlusM[2]), scope: 'fromOwnSourcesToOpponents',
          sourceColor: colorPlusM[1].toLowerCase()
        });
      }
      // EDHREC cluster 546 — Tok-Tok, Volcano Born.
      { const tokLine = lineOf(text, DAMAGE_PLUS_COLOR_TO_PLAYER), tok = tokLine && tokLine.match(DAMAGE_PLUS_COLOR_TO_PLAYER);
        if (tok) out.push({ id: `${source.instanceId}:dmgPlusColorPlayer`, source: source.name, side, sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'add', amount: Number(tok[2]), scope: 'toAnyPlayer', sourceColor: tok[1].toLowerCase() }); }
      const noncombatM = text.match(DAMAGE_MULTIPLY_NONCOMBAT_FROM_OWN_TO_OPP);
      if (noncombatM) {
        out.push({
          id: `${source.instanceId}:dmgNoncombatOpp`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'multiply', factor: FACTORS[noncombatM[1].toLowerCase()] || 2,
          scope: 'fromOwnSourcesToOpponents', noncombatOnly: true
        });
      }
      // EDHREC cluster 160 — see the shapes above DAMAGE_DOUBLE_ANY.
      if (lineOf(text, DAMAGE_DOUBLE_ANY)) out.push({ id: `${source.instanceId}:dmgDoubleAny`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'all' });
      const talentLine = lineOf(text, DAMAGE_PLUS_NONCOMBAT_FROM_OWN_TO_OPP);
      if (talentLine && (!isClass(source) || classLevelOf(source) >= lineLevelOf(text, DAMAGE_PLUS_NONCOMBAT_FROM_OWN_TO_OPP)))
        out.push({ id: `${source.instanceId}:dmgPlusNoncombatOpp`, source: source.name, side, sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'add', amount: Number(talentLine.match(DAMAGE_PLUS_NONCOMBAT_FROM_OWN_TO_OPP)[1]),
          scope: 'fromOwnSourcesToOpponents', noncombatOnly: true });
      const fireLine = lineOf(text, DAMAGE_PLUS_COUNTERS_FROM_OWN_TO_OPP);
      if (fireLine) {
        const kind = fireLine.match(DAMAGE_PLUS_COUNTERS_FROM_OWN_TO_OPP)[1].toLowerCase();
        const n = Number(source.counters?.[kind]) || 0;
        if (n > 0) out.push({ id: `${source.instanceId}:dmgPlusCounters`, source: source.name, side, sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'add', amount: n, scope: 'fromOwnSourcesToOpponents' });
      }
      if (lineOf(text, DAMAGE_DOUBLE_FROM_OWN_COUNTERED)) out.push({ id: `${source.instanceId}:dmgDoubleCountered`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'fromOwnCreaturesWithPlusCounter' });
      if (lineOf(text, DAMAGE_DOUBLE_FROM_OWN_ENTERED)) out.push({ id: `${source.instanceId}:dmgDoubleEntered`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'fromOwnCreaturesEnteredThisTurn' });
      if (source.attachedTo && lineOf(text, DAMAGE_DOUBLE_FROM_HOST_COMBAT)) out.push({ id: `${source.instanceId}:dmgDoubleHost`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'fromHost', hostId: source.attachedTo, combatOnly: true });
      if (source.attachedTo && lineOf(text, DAMAGE_DOUBLE_FROM_EQUIPPED)) out.push({ id: `${source.instanceId}:dmgDoubleEquipped`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'fromHost', hostId: source.attachedTo });
      if (source.attachedTo && lineOf(text, DAMAGE_DOUBLE_FROM_EQUIPPED_COMBAT)) out.push({ id: `${source.instanceId}:dmgDoubleEquippedCombat`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'fromHost', hostId: source.attachedTo, combatOnly: true });
      if (source.attachedTo && lineOf(text, DAMAGE_DOUBLE_TO_EQUIPPED_COMBAT)) out.push({ id: `${source.instanceId}:dmgDoubleToEquipped`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'multiply', factor: 2, scope: 'toHostFromOtherCreatures', hostId: source.attachedTo, combatOnly: true });
      const raiseLine = lineOf(text, DAMAGE_RAISE_TO_POWER);
      if (raiseLine) {
        const power = Number(getStats(source, statics.get(source.instanceId))?.power);
        if (Number.isFinite(power) && power > 0) out.push({ id: `${source.instanceId}:dmgRaiseTo`, source: source.name, side,
          sourceInstanceId: source.instanceId, event: 'damage', mode: 'raiseTo', amount: power, scope: 'fromOwnSourcesToOpponentPlayers',
          noncombatOnly: true, sourceColor: raiseLine.match(DAMAGE_RAISE_TO_POWER)[1].toLowerCase() });
      }
      if (COMBAT_PREVENT_OWN_ATTACKING_ARTIFACTS.test(text)) {
        out.push({
          id: `${source.instanceId}:dmgPreventLosheel`, source: source.name, side,
          sourceInstanceId: source.instanceId,
          event: 'damage', mode: 'preventAll', scope: 'toOwnAttackingArtifacts', combatOnly: true
        });
      }
      staticPreventionLines(text, source).forEach(({ entry, m }, i) => {
        if (!entry.build) return;
        const built = entry.build(m);
        // EDHREC cluster 536 — a shield read as printed: on its controller's
        // turns only ("During your turn"), and for an Aura or Equipment only
        // while it is attached; "this creature" is the permanent, "enchanted
        // creature" its host.
        if (built.during && state.activePlayer !== side) return;
        if (built.shield && shieldNames(built.shield, 'host') && !source.attachedTo) return;
        out.push({ id: `${source.instanceId}:staticPrevention${i}`, source: source.name, side,
          sourceInstanceId: source.instanceId, event: 'damage', ...built,
          ...(built.shield ? { refs: { self: { id: source.instanceId }, ...(source.attachedTo ? { host: { id: source.attachedTo } } : {}) } } : {}) });
      });
      // EDHREC cluster 364 — the redirections, to a host that is a creature on the battlefield.
      for (const line of selfWords(text, source).split('\n').map(l => l.trim())) {
        if (REDIRECT_TO_HOST.test(line) && source.attachedTo) {
          const host = findPermanent(state, source.attachedTo)?.card;
          if (host && !host.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(host, statics)))
            out.push({ id: `${source.instanceId}:redirect`, source: source.name, side, sourceInstanceId: source.instanceId, event: 'damage',
              mode: 'redirect', scope: 'playerOnly', reward: { kind: 'redirect', cardId: host.instanceId, enteredAt: host.enteredAt ?? null } });
        }
        if (REDIRECT_TO_SELF.test(line) && /\bcreature\b/i.test(effectiveTypeLine(source, statics)))
          out.push({ id: `${source.instanceId}:redirectSelf`, source: source.name, side, sourceInstanceId: source.instanceId, event: 'damage',
            mode: 'redirect', scope: 'toYouAndOtherPermanents', reward: { kind: 'redirect', cardId: source.instanceId, enteredAt: source.enteredAt ?? null } });
      }
      if (PREVENTION_WATCH.test(text)) out.push({ id: `${source.instanceId}:preventionWatch`, source: source.name, side,
        sourceInstanceId: source.instanceId, event: 'damage', mode: 'preventionWatch' });
    });
  });
  return out;
}, { closely: true });

/** Which seat controls the permanent a counter is being placed on — any seat's battlefield, or null. */
const sideOfCard = (state, cardId) => seatOfPermanent(state, cardId);

const cardById = (state, cardId) => findPermanent(state, cardId)?.card || null;

const matchesFilter = (card, filter, statics = null) => {
  if (!filter || filter === 'permanent') return true;
  const types=effectiveTypeLine(card,statics).toLowerCase();
  return filter.split(' or ').some(type=>new RegExp(`\\b${type}\\b`,'i').test(types));
};

const sameCounterType = (want, actual) => {
  if (!want) return true;                       // "one or more counters" — any kind
  return String(want).toLowerCase() === String(actual || '+1/+1').toLowerCase();
};

/**
 * Run one mutation through the replacement layer.
 *
 * Returns `{ mutation, notes }` — the mutation to apply instead, and any log
 * lines explaining what changed it. The mutation is returned UNCHANGED when
 * nothing applies, which is the overwhelmingly common case and must stay
 * allocation-cheap: this runs on every mutation in the game.
 */
/**
 * The counter-arithmetic core, shared by replaceMutation's ADD_COUNTER
 * branch and the battlefield-entry path (0.5.1): "enters with N counters"
 * (CR 614.1c) and a planeswalker's starting loyalty are counters being PUT
 * on a permanent — the canonical Doubling Season ruling — but they are
 * stamped on the card object before insertion and never exist as a
 * mutation, so the entry path asks with the card and side given explicitly.
 */
export const replaceCounterAmount = (state, affected, targetCard, counterType, before, replacements = null, putter = null) => {
  // A negative amount is a REMOVAL and zero is no event: "if counters would
  // be put on" matches neither. Doubling Season must not double a removal,
  // and Hardened Scales must not cancel a -1 into 0.
  if (!(before > 0) || !affected) return { amount: before, notes: [] };
  const all = replacements || collectReplacements(state);
  if (all.length === 0) return { amount: before, notes: [] };
  const statics=computeStatics(state);

  const applicable = all.filter(r => {
    if (r.event !== 'counter') return false;
    // EDHREC cluster 108 — "if YOU would put": the putter's record, whoever
    // controls the permanent; every other record is "a permanent you control".
    // EDHREC cluster 159 — Vorinclex's "if an OPPONENT would put" (a putter
    // other than the record's side), Lae'zel's putter on their OWN permanent or
    // themselves, and Primal Vigor's "on a creature" of any controller.
    if (r.byPutter === 'opponent') { if (!putter || putter === r.side) return false; }
    else if (r.byPutter) { if (r.side !== putter || (r.ownOnly && r.side !== affected)) return false; }
    else if (!r.anySide && r.side !== affected) return false;
    if (!sameCounterType(r.counterType, counterType)) return false;
    // A player has no type line: only a record that names players reaches one.
    if (targetCard?.isPlayerTarget) return !!r.players;
    if (r.noPermanents) return false;
    if (r.notSelf && targetCard?.instanceId === r.notSelf) return false;
    return matchesFilter(targetCard, r.filter,statics);
  });
  if (applicable.length === 0) return { amount: before, notes: [] };

  // CR 616.1 — the affected player orders these. Additive first, then
  // multiplicative, which is the order that favours them; see the header.
  // Vorinclex's halving last, for the same reason.
  const ordered = [
    ...applicable.filter(r => r.mode === 'add'),
    ...applicable.filter(r => r.mode === 'multiply'),
    ...applicable.filter(r => r.mode === 'half')
  ];
  let amount = before;
  ordered.forEach(r => {
    amount = r.mode === 'add' ? amount + r.amount : r.mode === 'half' ? Math.floor(amount / 2) : amount * r.factor;
  });
  if (amount === before) return { amount: before, notes: [] };

  const by = ordered.map(r => `"${r.source}"`).join(' then ');
  return {
    amount,
    notes: [`[Replacement] ${by}: ${before} ${counterType} counter${before === 1 ? '' : 's'} becomes ${amount}.`]
  };
};

/**
 * The damage-arithmetic core (CR 614.6), shared by the applyMutations seam
 * (DAMAGE_CREATURE, damage-tagged CHANGE_LIFE) and resolveCombatSide — combat
 * damage never passes through applyMutations, so combat asks directly with
 * the sides given explicitly.
 *
 * event: { amount, sourceCard, sourceSide, targetKind: 'player'|'permanent',
 *          targetSide, targetCard, targetAttacking, isCombat }
 * Unknown facts NARROW: a record whose scope needs a fact the caller could
 * not supply (no sourceCard for a source-scoped doubling, no targetCard for
 * Losheel) does not apply.
 *
 * CR 616.1 — the AFFECTED player orders simultaneous replacements; prevention
 * before multiplication is the order that favours them (5 damage: prevent
 * ceil(5/2)=3 then double 2 → 4; double-first → 5), the same precedent the
 * counter family set with additive-before-multiplicative.
 */
export const replaceDamageAmount = (state, event, replacements = null, choiceContext = {}) => {
  const before = event?.amount || 0;
  // Zero or negative damage is not an event — a prevention has nothing to
  // prevent and a doubling nothing to double.
  if (!(before > 0)) return { amount: before, notes: [] };
  const all = replacements || (state ? collectReplacements(state) : []);
  if (all.length === 0) return { amount: before, notes: [] };

  const applies = (r) => {
    if (r.event !== 'damage') return false;
    if (r.combatOnly && !event.isCombat) return false;
    // EDHREC cluster 525 — a "prevent the next N" shield already used up.
    // EDHREC cluster 536 — and a redirection shield already used up.
    if (['preventNext', 'redirectNext'].includes(r.mode) && !(r.shield?.left > 0)) return false;
    // EDHREC — Solphim's noncombat-only, and Torbran's coloured source (an
    // event naming no source card cannot say its colour: it does not apply).
    if (r.noncombatOnly && event.isCombat) return false;
    if (r.sourceColor && !(event.sourceCard && cardColors(event.sourceCard.originalCard || event.sourceCard).has(r.sourceColor))) return false;
    switch (r.scope) {
      case 'all': return true;
      case 'playerOnly': return event.targetKind==='player'&&event.targetSide===r.side;
      case 'fromOrToObject': {
        const same=c=>c?.instanceId===r.targetCardId&&(c.enteredAt??null)===r.targetEnteredAt;
        return same(event.sourceCard)||same(event.targetCard);
      }
      // EDHREC cluster 271 — a player's protection from a card type (Serra's
      // Emissary): damage from a source of that type.
      // EDHREC cluster 398 — Absolute Virtue: damage to the player from a source an opponent controls.
      case 'fromOpponents':
        return event.targetKind === 'player' && event.targetSide === r.side && !!event.sourceSide && event.sourceSide !== r.side;
      case 'protectedPlayer':
        return event.targetKind === 'player' && event.targetSide === r.side && !!event.sourceCard &&
          protectionBlocksSource(r.protection, event.sourceCard, { staticsMap: state && computeStatics(state) });
      case 'protectedPermanent':
        return event.targetCard?.instanceId === r.sourceInstanceId &&
          protectionBlocksSource(r.protection, event.sourceCard, {
            staticsMap:state && computeStatics(state),
            onStack: !event.isCombat && /\b(?:instant|sorcery)\b/i.test(event.sourceCard?.typeLine || '')
          });
      // EDHREC cluster 546 — any player, its controller included (Tok-Tok).
      case 'toAnyPlayer':
        return event.targetKind === 'player';
      case 'toOpponents':
        return !!event.targetSide && event.targetSide !== r.side;
      // EDHREC cluster 364 — the player only (Fiendish Duo).
      case 'toOpponentPlayers':
        return event.targetKind === 'player' && !!event.targetSide && event.targetSide !== r.side;
      // Ancient Adamantoise: its controller and their other permanents.
      case 'toYouAndOtherPermanents':
        return event.targetSide === r.side && (event.targetKind === 'player' ||
          (event.targetKind === 'permanent' && !!event.targetCard && event.targetCard.instanceId !== r.sourceInstanceId));
      // Temple Altisaur: another creature of the type its controller controls.
      case 'toOwnOtherSubtype':
        return event.targetSide === r.side && event.targetKind === 'permanent' && !!event.targetCard &&
          event.targetCard.instanceId !== r.sourceInstanceId &&
          creatureTypeNames(event.targetCard, state && computeStatics(state)).some(t => String(t).toLowerCase() === String(r.subtype).toLowerCase());
      case 'toYou':
        return event.targetSide === r.side;
      case 'fromOwnCreatures':
        return event.sourceSide === r.side && !!event.sourceCard &&
          /creature/i.test(effectiveTypeLine(event.sourceCard));
      // "a SOURCE you control" — any source, so unlike fromOwnCreatures this
      // needs no sourceCard, only the side that controls it.
      case 'fromOwnSources':
        return event.sourceSide === r.side;
      case 'fromOwnSourcesToOpponents':
        return event.sourceSide === r.side && !!event.targetSide && event.targetSide !== r.side;
      // EDHREC cluster 160 — Ojer Axonil's "to an opponent" (the player only)
      // and Uncivil Unrest's creature with a +1/+1 counter on it.
      case 'fromOwnSourcesToOpponentPlayers':
        return event.sourceSide === r.side && event.targetKind === 'player' && !!event.targetSide && event.targetSide !== r.side;
      case 'fromHost':
        return event.sourceCard?.instanceId === r.hostId;
      case 'toHostFromOtherCreatures':
        return event.targetKind === 'permanent' && event.targetCard?.instanceId === r.hostId && !!event.sourceCard &&
          event.sourceCard.instanceId !== r.hostId && /creature/i.test(effectiveTypeLine(event.sourceCard, state && computeStatics(state)));
      case 'fromOwnCreaturesEnteredThisTurn': {
        if (event.sourceSide !== r.side || !event.sourceCard || !state) return false;
        const src = findPermanent(state, event.sourceCard.instanceId)?.card || event.sourceCard;
        return /creature/i.test(effectiveTypeLine(src, computeStatics(state))) && src.enteredTurn === turnOrdinal(state);
      }
      case 'fromOwnCreaturesWithPlusCounter': {
        if (event.sourceSide !== r.side || !event.sourceCard) return false;
        const live = state ? findPermanent(state, event.sourceCard.instanceId)?.card : null;
        const src = live || event.sourceCard;
        return /creature/i.test(effectiveTypeLine(src, state && computeStatics(state))) && (Number(src.counters?.['+1/+1']) || 0) > 0;
      }
      // EDHREC cluster 118 — the prevention family's scopes.
      case 'toOwnAttackingCreatures':
        return event.targetSide === r.side && event.targetKind === 'permanent' && !!event.targetAttacking &&
          !!event.targetCard && /creature/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)));
      case 'toOwnOtherCreatures':
        return event.targetSide === r.side && event.targetKind === 'permanent' && !!event.targetCard &&
          event.targetCard.instanceId !== r.sourceInstanceId &&
          /creature/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)));
      case 'fromOrToSelf':
        return event.sourceCard?.instanceId === r.sourceInstanceId || event.targetCard?.instanceId === r.sourceInstanceId;
      case 'toSelf':
        return event.targetCard?.instanceId === r.sourceInstanceId;
      case 'shieldCounter':
        return event.targetCard?.instanceId === r.sourceInstanceId && shieldCountersOn(event.targetCard) > 0;
      // EDHREC cluster 279 — a shield on one object only (Mutational
      // Advantage's "those permanents"), the controller and their
      // planeswalkers against sources they don't control (Comeuppance), and
      // the next damage from a chosen source to its player (Deflecting Palm).
      case 'toObject':
        return event.targetCard?.instanceId === r.targetCardId && (event.targetCard.enteredAt ?? null) === r.targetEnteredAt;
      // EDHREC cluster 390 — the damage a targeted creature deals (Kor Haven),
      // to a player and their planeswalkers from anyone (Take the Bait), and
      // from sources of the named colours to a player's creatures (Surge of
      // Salvation).
      case 'fromObject':
        return event.sourceCard?.instanceId === r.targetCardId && (event.sourceCard.enteredAt ?? null) === r.targetEnteredAt;
      case 'toYouAndPlaneswalkers':
        return event.targetSide === r.side && (event.targetKind === 'player' ||
          (event.targetKind === 'permanent' && !!event.targetCard && /\bplaneswalker\b/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)))));
      case 'toOwnCreaturesFromColors': {
        if (event.targetSide !== r.side || event.targetKind !== 'permanent' || !event.targetCard || !event.sourceCard) return false;
        if (!/\bcreature\b/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)))) return false;
        const colors = cardColors(event.sourceCard.originalCard || event.sourceCard);
        return (r.sourceColors || []).some(c => colors.has(c));
      }
      case 'toYouAndPlaneswalkersFromOthers':
        return event.sourceSide !== r.side && event.targetSide === r.side && (event.targetKind === 'player' ||
          (event.targetKind === 'permanent' && !!event.targetCard && /\bplaneswalker\b/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)))));
      case 'fromChosenSourceToYou':
        return event.targetKind === 'player' && event.targetSide === r.side && !!r.chosenSourceId && event.sourceCard?.instanceId === r.chosenSourceId;
      // Obscuring Haze: damage from creatures an opponent of the effect's
      // controller controls. An event that names no source card cannot say.
      case 'fromOpponentCreatures':
        return !!event.sourceSide && event.sourceSide !== r.side && !!event.sourceCard &&
          /creature/i.test(effectiveTypeLine(event.sourceCard, state && computeStatics(state)));
      // EDHREC cluster 258 — Encircling Fissure: damage from the creatures
      // the targeted opponent controls.
      case 'fromTargetPlayerCreatures':
        return !!r.targetSeat && event.sourceSide === r.targetSeat && !!event.sourceCard &&
          /creature/i.test(effectiveTypeLine(event.sourceCard, state && computeStatics(state)));
      // Arachnogenesis, Galadhrim Ambush: damage from creatures without the
      // subtype (a changeling has every creature type).
      case 'fromCreaturesNotOfSubtype': {
        const src = event.sourceCard;
        if (!src) return false;
        const tl = effectiveTypeLine(src, state && computeStatics(state));
        // EDHREC cluster 390 — or several (Moonmist's Werewolves and Wolves).
        return /creature/i.test(tl) && ![].concat(r.nonSubtype).some(t => new RegExp(`\\b${t}\\b`, 'i').test(tl)) && !/\bchangeling\b/i.test(src.rulesText || '');
      }
      // EDHREC cluster 536 — a shield on one player ("any target" aimed at a
      // player, "… dealt to you": Bandage, Thought Lash).
      case 'toSeat':
        return event.targetKind === 'player' && !!r.targetSeat && event.targetSide === r.targetSeat;
      // EDHREC cluster 536 — a shield read as printed (engine/shieldShape.js).
      case 'shield':
        return shieldApplies(r, event, state && computeStatics(state));
      case 'toOwnAttackingArtifacts':
        return event.targetSide === r.side && event.targetKind === 'permanent' &&
          !!event.targetAttacking && !!event.targetCard &&
          /artifact/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state))) &&
          /creature/i.test(effectiveTypeLine(event.targetCard, state && computeStatics(state)));
      default:
        return false;
    }
  };
  const applicable = all.filter(applies);
  if (applicable.length === 0) return { amount: before, notes: [] };
  // EDHREC cluster 321 — and a damage its source says can't be prevented (Banefire).
  const cannotPrevent=!!event.unpreventable||applicable.some(r=>r.mode==='cannotPrevent');

  // EDHREC — an ADDITIVE damage replacement (Torbran's "plus 2") after the
  // multipliers: the affected player orders these (CR 616.1), and for damage
  // dealt to them multiplying first is the order that favours them (3 dealt
  // under Solphim and Torbran: 3×2+2 = 8, not (3+2)×2 = 10) — the mirror of
  // the counter family's additive-first, where more is what favours them.
  // EDHREC cluster 160 — Ojer Axonil's "equal to its power" last: raising a
  // total already raised by the others is the order that favours them.
  // EDHREC cluster 364 — a redirection is not a prevention ("can't be
  // prevented" leaves it), and comes after the preventions: no damage at all
  // favours the affected player over damage dealt elsewhere.
  let ordered = [
    ...applicable.filter(r => !cannotPrevent && r.mode === 'preventAll'),
    ...applicable.filter(r => !cannotPrevent && r.mode === 'preventHalf'),
    ...applicable.filter(r => !cannotPrevent && r.mode === 'preventAllBut'),
    ...applicable.filter(r => !cannotPrevent && r.mode === 'preventAmount'),
    // EDHREC cluster 525 — a shield of the next N damage after the other
    // preventions: what they leave is what it spends itself on.
    ...applicable.filter(r => !cannotPrevent && r.mode === 'preventNext'),
    // EDHREC cluster 536 — a redirection shield of the next N (the en-Kor)
    // takes what the preventions leave; it is no prevention itself.
    ...applicable.filter(r => r.mode === 'redirectNext'),
    ...applicable.filter(r => r.mode === 'redirect').slice(0, 1),
    ...applicable.filter(r => r.mode === 'multiply'),
    ...applicable.filter(r => r.mode === 'add'),
    ...applicable.filter(r => r.mode === 'raiseTo')
  ];
  const reward=ordered.some(r=>r.rewardToken);
  // With a prevention payoff, the affected player chooses each next effect.
  // The pure combat calculation can be replayed with those choices before
  // committing any damage. AI seats maximize the payoff of a full shield.
  const eventKey={step:choiceContext.step||'normal',cardId:event.sourceCard?.instanceId||null,kind:event.targetKind,targetCardId:event.targetCard?.instanceId||null,controller:event.targetSide};
  const chosen=choiceContext.choices?.find(c=>JSON.stringify(c.eventKey)===JSON.stringify(eventKey))?.order||[];
  const ask=reward&&choiceContext.humanSeats?.includes(event.targetSide);
  if(reward&&!ask)ordered=[...ordered.filter(r=>r.mode==='add'),...ordered.filter(r=>r.mode==='multiply'),
    ...ordered.filter(r=>r.rewardToken),...ordered.filter(r=>!r.rewardToken&&['preventAll','preventHalf','preventNext','preventAmount'].includes(r.mode))];
  let amount = before, prevented = 0;
  const notes = [],preventionRewards=[],applied=[];
  // EDHREC cluster 279 — what a payoff reads of the damage it prevented.
  const rewardEvent = { sourceCardId: event.sourceCard?.instanceId ?? null, sourceName: event.sourceCard?.name ?? null, sourceSide: event.sourceSide ?? null,
    sourceIsCreature: !!event.sourceCard && /\bcreature\b/i.test(effectiveTypeLine(event.sourceCard, state && computeStatics(state))),
    targetCardId: event.targetCard?.instanceId ?? null, targetSide: event.targetSide ?? null, targetKind: event.targetKind ?? null,
    // EDHREC cluster 364 — a redirection deals the damage again, from the same source.
    sourceCard: event.sourceCard || null, sourceDeathtouch: !!event.sourceDeathtouch, isCombat: !!event.isCombat };
  while(ordered.length&&amount>0){
    let r=ordered.find(r=>r.id===chosen[applied.length]);
    if(!r&&ask&&ordered.length>1)return {amount:before,notes:[],choice:{eventKey,controller:event.targetSide,order:applied,
      sourceName:event.sourceCard?.name||'Combat damage',amount,
      effects:ordered.map(effect=>({id:effect.id,label:`${effect.source} — ${effect.mode==='preventAll'?
        `prevent ${amount} damage${effect.rewardToken?` and create ${amount} token${amount===1?'':'s'}`:''}`:
        effect.mode==='preventHalf'?`prevent ${Math.ceil(amount/2)} damage`:effect.mode==='preventNext'?`prevent ${Math.min(amount,effect.shield.left)} damage`:effect.mode==='preventAmount'?`prevent ${Math.min(amount,effect.amount||0)} damage`:effect.mode==='add'?`add ${effect.amount} damage`:`multiply damage by ${effect.factor||2}`}`}))}};
    r||=ordered[0];ordered=ordered.filter(effect=>effect!==r);applied.push(r.id);
    const was = amount;
    if (r.mode === 'preventAll') amount = 0;
    else if (r.mode === 'preventHalf') amount = Math.floor(amount / 2);
    else if (r.mode === 'preventAllBut') amount = Math.min(amount, r.keep ?? 1);
    else if (r.mode === 'preventAmount') amount = Math.max(0, amount - (r.amount || 0));
    // EDHREC cluster 525 — the shield spends what it prevents from its ledger
    // (the next event of the same batch sees the rest), and reports the use.
    else if (r.mode === 'preventNext') { amount = Math.max(0, amount - r.shield.left); r.shield.left -= was - amount; }
    else if (r.mode === 'redirectNext') { amount = Math.max(0, amount - r.shield.left); r.shield.left -= was - amount; }
    else if (r.mode === 'redirect') amount = 0;
    else if (r.mode === 'add') amount = amount + (r.amount || 0);
    else if (r.mode === 'raiseTo') amount = Math.max(amount, r.amount || 0);
    else amount = amount * (r.factor || 2);
    if (amount !== was) {
      if(r.rewardToken&&amount<was)preventionRewards.push({controller:r.side,source:r.source,token:r.rewardToken,amount:was-amount});
      if(r.reward&&amount<was)preventionRewards.push({controller:r.side,source:r.source,sourceInstanceId:r.sourceInstanceId,reward:r.reward,effectId:r.id,amount:was-amount,event:rewardEvent});
      if(['preventAll','preventHalf','preventAllBut','preventNext','preventAmount'].includes(r.mode)&&amount<was)prevented+=was-amount;
      // EDHREC cluster 536 — what a redirection shield took is spent from it.
      if(r.mode==='redirectNext'&&amount<was)preventionRewards.push({controller:r.side,source:r.source,reward:{kind:'spendShield'},effectId:r.id,amount:was-amount});
      notes.push(r.mode === 'redirectNext' ? `[Replacement] "${r.source}": ${was - amount} of ${was} damage is dealt to ${r.reward.cardId ? `"${r.reward.name}"` : r.reward.name} instead.`
        : r.mode === 'redirect' ? `[Replacement] "${r.source}": ${was} damage is dealt to ${r.reward?.cardId === r.sourceInstanceId ? `"${r.source}"` : 'its creature'} instead.`
        : `[Replacement] "${r.source}": ${was} damage becomes ${amount}${
        r.mode === 'preventHalf' || r.mode === 'preventAllBut' || r.mode === 'preventNext' || r.mode === 'preventAmount' ? ` (${was - amount} prevented)` :
        r.mode === 'preventAll' ? ' (all prevented)' : ''}.`);
    }
  }
  if (amount === before) return { amount: before, notes: [] };
  // EDHREC cluster 279 — damage to a player prevented, for the watchers (Selfless Squire).
  if (prevented > 0 && event.targetKind === 'player' && all.some(r => r.mode === 'preventionWatch'))
    preventionRewards.push({ controller: event.targetSide, source: 'Prevention', reward: { kind: 'preventedEvent' }, amount: prevented, event: rewardEvent });
  return { amount, notes,...(preventionRewards.length?{preventionRewards}:{}) };
};

// EDHREC cluster 279 — a damage mutation whose prevention pays off: what is
// left of the damage (marked, so this layer does not see it twice) and the
// payoffs, applied by the PREVENTION_REWARDS case in mutations.js.
const preventionPayoff = (left, res) => ({ type: 'PREVENTION_REWARDS',
  damage: Math.abs(Number(left.amount) || 0) > 0 ? { ...left, damageReplaced: true } : null,
  rewards: res.preventionRewards.filter(x => x.reward) });
// EDHREC cluster 525 — with no payoff, a shield's uses ride the replaced
// mutation, and its applier spends them from the state (mutations.js).
const spentShieldsOf = res => { const spent = (res.preventionRewards || []).filter(isShieldSpend); return spent.length ? { spentShields: spent } : {}; };

// 0.7.23 ZO — Esix, Fractal Bloom: "The first time you would create one or
// more tokens during each of your turns, you may instead choose a creature
// other than Esix and create that many tokens that are copies of that
// creature." A CR 614 replacement with a CHOICE. The layer here cannot ask,
// so it hands the applier an ESIX_REPLACE that carries the original token
// mutation: the applier stamps Esix as used for the turn (whether the choice
// is taken or not — the FIRST time has happened), asks the player through the
// card-pick channel, or picks for the AI. Reported live: Deep Forest Hermit's
// four Squirrels arrived with no offer to make them four Hermits.
const ESIX_RE =
  /the first time you would create one or more tokens during each of your turns, you may instead choose a creature other than [\w', ]+? and create that many tokens that are copies of that creature/i;

/** The unused Esix on `side`'s battlefield during `side`'s own turn, or null. */
export const tokenCopyReplacerOf = (state, side) => {
  if (!state || state.activePlayer !== side) return null;
  const key = turnOrdinal(state);
  return (state[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [])
    .find(c => ESIX_RE.test(String(c?.rulesText || '')) && c.esixUsedTurn !== key) || null;
};

export const replaceMutation = (state, mut, controller, replacements = null) => {
  // EDHREC cluster 279 — what is left of a damage after a prevention payoff
  // has already been through this layer once.
  if (mut?.damageReplaced) return { mutation: mut, notes: [] };
  // 0.8.4 S16 (verifier) — CR 111.13: a copy of a permanent spell BECOMES a
  // token as it resolves, and that token "is not created for the purposes of
  // any replacement effects or triggered abilities that refer to creating a
  // token". The applier's copy fallback stamps its mint `notCreated`, and
  // both token arms here — Esix's first-time-each-turn choice and the
  // Doubling Season / Parallel Lives multipliers — step aside for it: a
  // copied Bear under Doubling Season was arriving as two tokens, and Esix's
  // once-per-turn was being spent offering to replace the copy. Nothing else
  // sets the flag; the token still ENTERS (tokenEnters, etb — the applier's).
  if (mut && mut.type === 'CREATE_TOKEN' && mut.notCreated) return { mutation: mut, notes: [] };
  if (mut && mut.type === 'CREATE_TOKEN' && !mut.esixResolved && (mut.amount === undefined || mut.amount > 0)) {
    const affectedSide = mut.controller || controller;
    const esix = tokenCopyReplacerOf(state, affectedSide);
    if (esix) {
      return {
        mutation: { type: 'ESIX_REPLACE', esixId: esix.instanceId, controller: affectedSide, original: { ...mut, esixResolved: true } },
        notes: []
      };
    }
  }
  // Damage-typed mutations (CR 614.6). DAMAGE_CREATURE carries its target on
  // the battlefield; a CHANGE_LIFE is damage ONLY when its emitter tagged it
  // so (`isDamage`) — an untagged life change may be life loss, which no
  // damage replacement may touch (the narrowing direction).
  if (mut && mut.type === 'DAMAGE_CREATURE') {
    const targetSide = sideOfCard(state, mut.cardId);
    const res = replaceDamageAmount(state, {
      amount: mut.amount,
      sourceCard: mut.sourceCard || null,
      sourceSide: mut.sourceSide || controller || null,
      targetKind: 'permanent', targetSide,
      targetCard: cardById(state, mut.cardId),
      targetAttacking: false, isCombat: false, sourceDeathtouch: !!mut.deathtouch, ...(mut.unpreventable ? { unpreventable: true } : {})
    }, replacements);
    if (res.preventionRewards?.some(x => x.reward && !isShieldSpend(x))) return { mutation: preventionPayoff({ ...mut, amount: res.amount }, res), notes: res.notes };
    return res.amount === mut.amount
      ? { mutation: mut, notes: [] }
      : { mutation: { ...mut, amount: res.amount }, notes: res.notes, ...spentShieldsOf(res) };
  }
  if (mut && mut.type === 'CHANGE_LIFE' && mut.isDamage === true && (mut.amount || 0) < 0) {
    const res = replaceDamageAmount(state, {
      amount: -mut.amount,
      sourceCard: mut.sourceCard || null,
      sourceSide: mut.sourceSide || controller || null,
      // The applier normalises the target through `asSeat` with the player
      // fallback — any seat id, the legacy 'Player'/'AI' tokens still read;
      // normalise the same way (the four-seat series, step 1B).
      targetKind: 'player',
      targetSide: asSeat(mut.target, 'player'),
      targetCard: null, targetAttacking: false, isCombat: false, sourceDeathtouch: !!mut.deathtouch, ...(mut.unpreventable ? { unpreventable: true } : {})
    }, replacements);
    if (res.preventionRewards?.some(x => x.reward && !isShieldSpend(x))) return { mutation: preventionPayoff({ ...mut, amount: -res.amount }, res), notes: res.notes };
    return res.amount === -mut.amount
      ? { mutation: mut, notes: [] }
      : { mutation: { ...mut, amount: -res.amount }, notes: res.notes, ...spentShieldsOf(res) };
  }

  if (!mut || (mut.type !== 'CREATE_TOKEN' && mut.type !== 'ADD_COUNTER' && mut.type !== 'ADD_PLAYER_COUNTER')) {
    return { mutation: mut, notes: [] };
  }
  const before = mut.amount !== undefined ? mut.amount : 1;
  // See replaceCounterAmount: a removal or a zero is not this event.
  if (before <= 0) return { mutation: mut, notes: [] };
  const all = replacements || collectReplacements(state);
  if (all.length === 0) return { mutation: mut, notes: [] };

  if (mut.type === 'ADD_COUNTER') {
    const affected = sideOfCard(state, mut.cardId);
    // CR 118.1: a cost is no effect, so what changes the counters an EFFECT puts (Doubling Season) leaves it alone.
    const res = replaceCounterAmount(
      state, affected, cardById(state, mut.cardId), mut.counterType || '+1/+1', before, mut.cost ? all.filter(r => !r.effectOnly) : all, controller);
    return res.amount === before
      ? { mutation: mut, notes: [] }
      : { mutation: { ...mut, amount: res.amount }, notes: res.notes };
  }
  // EDHREC cluster 108 — counters on a PLAYER (poison, energy, experience)
  // pass the same layer: only a record that names players (Innkeeper's
  // Talent's "on a permanent or player") reaches them.
  if (mut.type === 'ADD_PLAYER_COUNTER') {
    const side = mut.target || mut.side || null;
    if (!side) return { mutation: mut, notes: [] };
    const res = replaceCounterAmount(state, side, { isPlayerTarget: true, instanceId: side }, mut.counterType, before, all, controller);
    return res.amount === before
      ? { mutation: mut, notes: [] }
      : { mutation: { ...mut, amount: res.amount }, notes: res.notes };
  }

  const affected = mut.controller || controller;
  if (!affected) return { mutation: mut, notes: [] };
  // EDHREC — an entry may name the tokens it touches (Ojer Taq's creature
  // tokens, Xorn's Treasures); the list-changing modes are not this arm's.
  const applicable = all.filter(r => (r.anySide || r.side === affected) && r.event === 'token' && ['add', 'multiply'].includes(r.mode) && tokenRecipeMatches(r.filter, mut));
  if (applicable.length === 0) return { mutation: mut, notes: [] };

  const ordered = [
    ...applicable.filter(r => r.mode === 'add'),
    ...applicable.filter(r => r.mode === 'multiply')
  ];
  let amount = before;
  ordered.forEach(r => {
    amount = r.mode === 'add' ? amount + r.amount : amount * r.factor;
  });
  if (amount === before) return { mutation: mut, notes: [] };

  const by = ordered.map(r => `"${r.source}"`).join(' then ');
  return {
    mutation: { ...mut, amount },
    notes: [`[Replacement] ${by}: ${before} token${before === 1 ? '' : 's'} becomes ${amount}.`]
  };
};

// EDHREC cluster 160 — the MILL replacements, read by mutations.js's MILL
// applier once the amount is known (a mill never passes through
// replaceMutation — its amount can come from counters read as it applies):
//   Bruvac the Grandiloquent  "If an opponent would mill one or more cards,
//                             they mill twice that many cards instead."
//   The Water Crystal         "… they mill that many cards plus four instead."
// CR 616.1 — the milling player orders them; multiplying first and adding
// after is the smaller total, the order that favours them.
const MILL_MULTIPLY_OPP = /^if an opponent would mill one or more cards, they mill (twice|three times) that many cards instead\.?$/i;
const MILL_PLUS_OPP = /^if an opponent would mill one or more cards, they mill that many cards plus (one|two|three|four|five|six|\d+) instead\.?$/i;
const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const plainLines = text => String(text || '').split('\n').map(line => line.replace(/\s*\([^)]*\)/g, '').trim()).filter(Boolean);
const millReplacementOf = line => {
  const multiply = line.match(MILL_MULTIPLY_OPP);
  if (multiply) return { mode: 'multiply', factor: FACTORS[multiply[1].toLowerCase()] || 2 };
  const plus = line.match(MILL_PLUS_OPP);
  if (plus) return { mode: 'add', amount: NUMBER_WORDS[plus[1].toLowerCase()] ?? Number(plus[1]) };
  return null;
};
export const hasMillReplacement = card => plainLines(card?.rulesText).some(line => !!millReplacementOf(line));
export const replaceMillAmount = (state, side, amount) => {
  if (!(amount > 0) || !state || !side) return { amount, notes: [] };
  let statics = null;
  const found = [];
  seatsOf(state).forEach(seat => {
    if (seat === side) return;
    (state[zoneKey(seat, 'Battlefield')] || []).forEach(source => {
      if (!source || source.phasedOut) return;
      const shapes = plainLines(source.rulesText).map(millReplacementOf).filter(Boolean);
      if (!shapes.length) return;
      statics ||= computeStatics(state);
      if (statics.get(source.instanceId)?.losesAbilities) return;
      shapes.forEach(shape => found.push({ ...shape, source: source.name }));
    });
  });
  if (!found.length) return { amount, notes: [] };
  const ordered = [...found.filter(r => r.mode === 'multiply'), ...found.filter(r => r.mode === 'add')];
  const result = ordered.reduce((n, r) => r.mode === 'add' ? n + r.amount : n * r.factor, amount);
  return { amount: result, notes: [`[Replacement] ${ordered.map(r => `"${r.source}"`).join(' then ')}: ${amount} card${amount === 1 ? '' : 's'} milled becomes ${result}.`] };
};

// EDHREC cluster 160 — Tekuthal, Inquiry Dominus: "If you would proliferate,
// proliferate twice instead." Two of them proliferate four times (each
// applies to the event the other made). Asked once per printed proliferate.
const PROLIFERATE_TWICE = /^if you would proliferate, proliferate twice instead\.?$/i;
export const hasProliferateReplacement = card => plainLines(card?.rulesText).some(line => PROLIFERATE_TWICE.test(line));
export const proliferateTimes = (state, side) => {
  if (!state || !side) return { times: 1, sources: [] };
  const statics = computeStatics(state);
  const sources = (state[zoneKey(side, 'Battlefield')] || []).filter(c => c && !c.phasedOut &&
    !statics.get(c.instanceId)?.losesAbilities && hasProliferateReplacement(c));
  return { times: 2 ** sources.length, sources: sources.map(c => c.name) };
};

// EDHREC cluster 163 — Twinning Staff: "If you would copy a spell one or more
// times, instead copy it that many times plus an additional time." One more
// copy per Staff the copier controls, once per copy event.
const COPY_PLUS_ONE = /^if you would copy a spell one or more times, instead copy it that many times plus an additional time\.?(?: you may choose new targets for the additional copy\.?)?$/i;
export const hasCopyReplacement = card => plainLines(card?.rulesText).some(line => COPY_PLUS_ONE.test(line));
export const twinningExtraCopies = (state, side) => {
  if (!state || !side) return { count: 0, names: [] };
  const statics = computeStatics(state);
  const staffs = (state[zoneKey(side, 'Battlefield')] || []).filter(c => c && !c.phasedOut &&
    !statics.get(c.instanceId)?.losesAbilities && hasCopyReplacement(c));
  return { count: staffs.length, names: staffs.map(c => c.name) };
};

/** EDHREC — does a token recipe match a replacement's filter word? None means every token. */
export const tokenRecipeMatches = (filter, recipe) => {
  if (!filter) return true;
  if (filter === 'creature') return /\bcreature\b/i.test(String(recipe?.typeLine || ''));
  return new RegExp(`\\b${filter}\\b`, 'i').test(`${recipe?.typeLine || ''} ${recipe?.name || ''}`);
};

const tokenCount = recipe => Math.max(0, Math.ceil(Number(recipe?.amount ?? 1) || 0));
// What a replaced recipe keeps: the event's own facts and riders, never the
// replaced token's characteristics (a copy's name, faces, colours, costs).
const TOKEN_EVENT_FIELDS = ['type', 'controller', 'amount', 'esixResolved', 'tapped', 'attacking', 'defaultDefender', 'defender',
  'mustAttackThisCombat', 'atNextEndStep', 'delayedDeparture', 'grantedKeywords', 'temporaryKeywords', 'temporarySize', 'permanentKeywords', 'nextTurnKeywords', 'auraAttachment'];
const ARTIFACT_TOKEN = name => ({ name: `${name} Token`, typeLine: `Token Artifact — ${name}`, rulesText: undefined, power: null, toughness: null, color: null });

/**
 * EDHREC — the token-creation replacements that change the LIST of recipes
 * one event mints, asked by tokenEntry.js's normalizeCreation for the whole
 * batch at once (the amount-only arm of replaceMutation cannot add a Food
 * beside a Goat, or turn one Clue into three tokens):
 *   1. "instead create one of each" (Academy Manufactor) — each Clue, Food or
 *      Treasure recipe of that side becomes a Clue, a Food and a Treasure of
 *      the same count, once per such source (two Manufactors: three of each,
 *      the printed ruling);
 *   2. the amount arm — multipliers and "plus an additional Treasure",
 *      filtered to the tokens they name;
 *   3. "those tokens plus an additional Food token" (Peregrin Took) — ONE
 *      extra token per source per event for a side that is creating any,
 *      itself run through the amount arm (a Doubling Season doubles it) but
 *      never through this step again (it is part of the replaced event).
 * Returns `{ recipes, notes }`; unchanged recipes come back as they were.
 */
export const replaceTokenRecipes = (state, recipes, replacements = null) => {
  const all = replacements || collectReplacements(state);
  const notes = [];
  let out = [...recipes];
  all.filter(r => r.event === 'token' && r.mode === 'oneOfEach').forEach(r => {
    out = out.flatMap(recipe => {
      const n = tokenCount(recipe);
      if (recipe.controller !== r.side || n <= 0 || recipe.notCreated || !['clue', 'food', 'treasure'].some(t => tokenRecipeMatches(t, recipe))) return [recipe];
      notes.push(`[Replacement] "${r.source}": ${n} "${recipe.name || 'Token'}" token${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} that many Clue, Food and Treasure tokens instead.`);
      return ['Clue', 'Food', 'Treasure'].map(name => ({ ...recipe, ...ARTIFACT_TOKEN(name) }));
    });
  });
  // EDHREC cluster 159 — Divine Visitation: each creature token recipe of that
  // side becomes that many of the printed creature (its riders kept), before
  // the amount arm, so a Doubling Season doubles the Angels.
  all.filter(r => r.event === 'token' && r.mode === 'replaceRecipe').forEach(r => {
    out = out.map(recipe => {
      const n = tokenCount(recipe);
      if (recipe.controller !== r.side || n <= 0 || recipe.notCreated || !tokenRecipeMatches(r.filter, recipe)) return recipe;
      notes.push(`[Replacement] "${r.source}": ${n} "${recipe.name || 'Token'}" token${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} ${n} "${r.recipe.name}" instead.`);
      const kept = Object.fromEntries(Object.entries(recipe).filter(([key]) => TOKEN_EVENT_FIELDS.includes(key)));
      return { ...kept, ...r.recipe };
    });
  });
  // Chatterfang counts the tokens each side is creating BEFORE the amount arm:
  // its Squirrels ride the same arm, so either order CR 616.1 allows reaches
  // the same total (n + n, doubled; or 2n, plus 2n).
  const createdBy = new Map();
  out.filter(recipe => tokenCount(recipe) > 0 && !recipe.notCreated && !recipe.fromReplacement)
    .forEach(recipe => createdBy.set(recipe.controller, (createdBy.get(recipe.controller) || 0) + tokenCount(recipe)));
  out = out.map(recipe => {
    const replaced = replaceMutation(state, recipe, recipe.controller, all);
    notes.push(...replaced.notes);
    return replaced.mutation;
  });
  const extras = all.filter(r => r.event === 'token' && (r.mode === 'extra' || r.mode === 'extraThatMany'));
  if (extras.length) {
    const creating = out.filter(recipe => tokenCount(recipe) > 0 && !recipe.notCreated && !recipe.fromReplacement);
    extras.forEach(r => {
      // Stridehangar's extra answers only an event making the tokens it names.
      if (!creating.some(recipe => recipe.controller === r.side && tokenRecipeMatches(r.filter, recipe))) return;
      const amount = r.mode === 'extraThatMany' ? createdBy.get(r.side) || 0 : 1;
      if (amount <= 0) return;
      const kind = r.recipe || ARTIFACT_TOKEN(r.extraName);
      const extra = { type: 'CREATE_TOKEN', controller: r.side, amount, esixResolved: true, fromReplacement: true, ...kind };
      const replaced = replaceMutation(state, extra, r.side, all);
      notes.push(r.mode === 'extraThatMany'
        ? `[Replacement] "${r.source}": ${amount} ${kind.name.replace(/ Token$/, '')} token${amount === 1 ? ' is' : 's are'} created beside them.`
        : `[Replacement] "${r.source}": an additional ${r.extraName} token is created beside them.`, ...replaced.notes);
      out.push(replaced.mutation);
    });
  }
  return { recipes: out, notes };
};

// ---------------------------------------------------------------------------
// Trigger-count replacements (0.5.0 B5)
// ---------------------------------------------------------------------------
//
// Roaming Throne (#127): "If a triggered ability of another creature you
// control of the chosen type triggers, it triggers an additional time."
//
// A different shape from everything above. The effects at the top of this file
// replace a MUTATION — a number of tokens, a number of counters — and live in
// front of applyMutations' switch. This one replaces a TRIGGERING EVENT, which
// happens in events.js before any mutation exists, so it cannot live there and
// is exported for the event bus to ask.
//
// Deliberately narrow. "Another creature you control of the chosen type" is
// four conditions and every one of them matters:
//   another        — the Throne does not double its own triggers
//   creature       — not an artifact's or an enchantment's
//   you control    — not the opponent's
//   of the chosen  — the type stamped as the Throne entered (CR 614.12)
const SHAMAN_WIZARD_TRIGGER_AGAIN = /^if a triggered ability of a Shaman or another Wizard you control triggers, that ability triggers an additional time\.?$/i;
export const hasTypeTriggerDoubler=rememberRules(text=>text.split('\n').some(line=>SHAMAN_WIZARD_TRIGGER_AGAIN.test(line.trim())));

const TRIGGER_AGAIN =
  /if a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time/i;

/**
 * How many EXTRA times `listener`'s triggered ability fires, given who
 * controls it. Zero on any board without such an effect, which is nearly all
 * of them.
 */
// 0.7.21 ZK — the CAUSE-keyed family: Panharmonicon ("If an artifact or
// creature entering the battlefield causes a triggered ability of a permanent
// you control to trigger, that ability triggers an additional time"), Teysa
// Karlov (a creature dying), Wulfgar of Icewind Dale (a creature attacking),
// Felix Five-Boots (a creature you control dealing combat damage to a
// player), Yarok (a permanent entering). Unlike the Throne these double their
// OWN triggers and non-creatures' too; what they key on is the EVENT — its
// type and its subject — which is why `extraTriggerTimes` takes the event now.
const CAUSE_TRIGGER_AGAIN =
  /if (?:an? |one or more )?([\w ,]+?) (entering(?: the battlefield)?|dying|attacking|dealing combat damage to a player) causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time/i;
const CAUSE_EVENTS = {
  entering: 'etb', 'entering the battlefield': 'etb', dying: 'dies', attacking: 'attack',
  'dealing combat damage to a player': 'combatDamageToPlayer'
};

/** The cause a doubler keys on, or null. `{ event, types, yours }`. */
export const causeDoublerOf = rememberRules((text) => {
  const m = CAUSE_TRIGGER_AGAIN.exec(text);
  if (!m) return null;
  const yours = /\byou control\b/i.test(m[1]);
  const types = m[1].replace(/\byou control\b/i, '').split(/\s*(?:,|\bor\b)\s*/)
    .map(w => w.trim().toLowerCase()).filter(Boolean);
  return { event: CAUSE_EVENTS[m[2].toLowerCase()], types, yours };
});
const powerTriggerDoublers = rememberRules(text => text.split('\n').map(line => powerTriggerDoublerOf(line.trim())).filter(Boolean));

const causeApplies = (doubler, event, doublerSide) => {
  if (!doubler || !event) return false;
  if (Array.isArray(event.causes)) return event.causes.some(cause => causeApplies(doubler, cause, doublerSide));
  const cause=event.type==='landfall'?'etb':event.type==='leavesBattlefield'&&event.payload?.departureZone==='graveyard'?'dies':event.type;
  if(cause!==doubler.event)return false;
  const subject = event.subject;
  if (!subject) return false;
  if (doubler.yours && event.controller !== doublerSide) return false;
  const line = effectiveTypeLine(subject).toLowerCase();
  return doubler.types.some(t => t === 'permanent' || line.includes(t));
};

// A grouped "one or more" trigger survives if any contributing cause remains
// unsuppressed. Entry uses the post-entry board; death uses the caller's
// look-back board, including a suppressor dying in the same batch.
const suppressesTriggers = text => triggerSuppressions({ rulesText: text }).length > 0;
export const triggerIsSuppressed = (state, listener, side, event, statics = null) => {
  if (Array.isArray(event?.causes)) return event.causes.length > 0 && event.causes.every(cause => triggerIsSuppressed(state, listener, side, cause, statics));
  const type = event?.type === 'landfall' ? 'etb' : event?.type === 'leavesBattlefield' && event.payload?.departureZone === 'graveyard' ? 'dies' : event?.type;
  if (!['etb', 'dies'].includes(type) || !event.subject) return false;
  const suppressors = liveSeats(state).map(controller => ({ controller, sources: saying(state[zoneKey(controller, 'Battlefield')], suppressesTriggers) })).filter(({ sources }) => sources.length);
  if (!suppressors.length) return false;
  statics ||= computeStatics(state);
  const line = event.subject.lastKnownTypeLine || effectiveTypeLine(event.subject, statics);
  const permanent = (state[zoneKey(side, 'Battlefield')] || []).some(c => sameObject(c, listener));
  return suppressors.some(({ controller, sources }) => sources.some(source =>
    !source.phasedOut && !hasLostAllAbilities(statics, source) && triggerSuppressions(source).some(rule =>
      rule.events.includes(type) && (!rule.opponentsPermanents || controller !== side && permanent) &&
      rule.types.some(t => t === 'permanent' || new RegExp(`\\b${t}\\b`, 'i').test(line)))));
};

const doublesTriggers = rememberText(text => { const source = { rulesText: text };
  return hasTypeTriggerDoubler(source) || hasSpellTriggerDoubler(source) || !!causeDoublerOf(source) || powerTriggerDoublers(source).length > 0; });
export const extraTriggerTimes = (state, listener, side, event = null, statics = null) => {
  if (!listener) return 0;
  statics ||= computeStatics(state);
  // Every consumer adds this adjustment to the original instance. -1
  // suppresses that instance, regardless of any applicable doublers.
  if (triggerIsSuppressed(state, listener, side, event, statics)) return -1;
  // The cause family first: it has no creature-listener requirement.
  let causeExtra = 0;
  saying(state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')], doublesTriggers).forEach(source => {
    if (source.phasedOut || statics?.get(source.instanceId)?.losesAbilities) return;
    if(hasTypeTriggerDoubler(source)){
      const types=creatureTypeNames(listener,statics);
      if(types.includes('Shaman')||(source.instanceId!==listener.instanceId&&types.includes('Wizard')))causeExtra+=1;
    }
    if(hasSpellTriggerDoubler(source)&&['cast','spellCopied'].includes(event?.type)&&event.controller===side&&
      /\b(?:instant|sorcery)\b/i.test(event.subject?.typeLine||'')&&
      (state[zoneKey(side,'Battlefield')]||[]).some(c=>c.instanceId===listener.instanceId&&(c.enteredAt??null)===(listener.enteredAt??null)))causeExtra+=1;
    const doubler = causeDoublerOf(source);
    if (doubler && causeApplies(doubler, event, side)) causeExtra += 1;
    const powerDoubler=powerTriggerDoublers(source);
    if(/\bcreature\b/i.test(effectiveTypeLine(listener,statics)))
      causeExtra+=powerDoubler.filter(d=>getStats(listener,statics.get(listener.instanceId)).power<=d.maxPower).length;
  });
  return causeExtra + throneExtraTimes(state, listener, side, statics) + scopedTriggerExtraTimes(state, listener, side, event, statics);
};

const sameObject = (a, b) => a?.instanceId === b?.instanceId && (a?.enteredAt ?? null) === (b?.enteredAt ?? null);
const doublesScoped = text => hasScopedTriggerDoubler({ rulesText: text });
const scopedTriggerExtraTimes = (state, listener, side, event, statics) => {
  if (!seatsOf(state).some(seat => says(state[zoneKey(seat, 'Battlefield')], doublesScoped))) return 0;
  const ownField = state[zoneKey(side, 'Battlefield')] || [];
  const permanent = ownField.find(c => !c.phasedOut && sameObject(c, listener));
  const spell = (state.stack || []).some(i => i.controller === side && i.card?.instanceId === listener.instanceId &&
    !(i.isAbility || i.isTrigger || i.card.isAbility || i.card.isTrigger));
  const line = effectiveTypeLine(listener, statics);
  let extra = 0;
  for (const sourceSide of seatsOf(state)) {
    for (const source of saying(state[zoneKey(sourceSide, 'Battlefield')], doublesScoped)) {
      if (source.phasedOut || statics.get(source.instanceId)?.losesAbilities) continue;
      for (const scope of scopedTriggerDoublers(source)) {
        // Cloud's text does not say "you control": an opponent's Equipment
        // attached to it also gets an extra trigger under that opponent.
        if (scope === 'equippedSource') {
          const attached = seatsOf(state).flatMap(s => state[zoneKey(s, 'Battlefield')] || [])
            .filter(c => !c.phasedOut && c.attachedTo === source.instanceId && /\bequipment\b/i.test(effectiveTypeLine(c, statics)));
          if (attached.length && permanent && (sameObject(listener, source) || attached.some(c => sameObject(c, listener)))) extra++;
          continue;
        }
        // EDHREC cluster 354 — whoever controls the Equipment, the creature
        // it is attached to.
        if (scope === 'equippedCreature') { if (permanent && source.attachedTo === listener.instanceId) extra++; continue; }
        if (sourceSide !== side) continue;
        if (scope === 'legendaryCreature' && permanent && /\blegendary\b/i.test(line) && /\bcreature\b/i.test(line)) extra++;
        if (scope === 'anyPermanent' && permanent) extra++;
        if (scope === 'storyDwarf' && permanent && creatureTypeNames(listener, statics).includes('Dwarf') &&
          (state.enduringStory?.[side] || canTellStory(state, side, statics))) extra++;
        if (scope === 'colorless' && cardColors(listener, statics).size === 0 &&
          (spell || permanent && !sameObject(listener, source))) extra++;
        if (scope === 'legendaryOrArtifactArrivalDeparture' && permanent && (event?.causes || [event]).some(cause => cause?.subject &&
          ['etb', 'landfall', 'dies', 'leavesBattlefield'].includes(cause.type) &&
          /\b(?:legendary|artifact)\b/i.test(cause.subject.lastKnownTypeLine || effectiveTypeLine(cause.subject, statics)))) extra++;
      }
    }
  }
  return extra;
};

const triggersAgain = text => TRIGGER_AGAIN.test(text);
const throneExtraTimes = (state, listener, side, statics) => {
  // 0.5.1: read the DERIVED line, so a type granted by the Throne's own
  // "chosen type in addition to its other types" clause counts here too.
  const field = saying(state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')], triggersAgain);
  if (!field.length || !/creature/i.test(effectiveTypeLine(listener, statics))) return 0;

  let extra = 0;
  field.forEach(source => {
    if (source.phasedOut || statics?.get(source.instanceId)?.losesAbilities) return;
    if (source.instanceId === listener.instanceId) return;        // "another"
    const chosen = String(source.chosenType || '').toLowerCase();
    // No chosen type means it doubles NOTHING. An unstamped Throne doubling
    // every trigger is the over-claim direction, and the one nobody notices.
    if (!chosen) return;
    if (!effectiveTypeLine(listener, statics).toLowerCase().includes(chosen)) return;
    extra += 1;
  });
  return extra;
};

/**
 * Roaming Throne is also "the chosen type in addition to its other types".
 * Read derived rather than written into `typeLine`, so the printed line stays
 * printed and a re-read can never compound.
 */
export const CREATURE_SUBTYPE_RE=new RegExp(`(?:^|\\s)(?:${[...creatureTypeCatalog.types].sort((a,b)=>b.length-a.length).map(type=>type.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')})(?=\\s|$)`,'ig');

export const effectiveTypeLine = (card, staticsMap = null) => {
  // EDHREC cluster 328 — a CARD type joins the types before the dash
  // ("Artifact Creature — Bear", Phyrexian Scriptures I); a subtype after it.
  const base = (card?.permanentAddedTypes||[]).reduce((line,type)=>{
    if(new RegExp(`\\b${type}\\b`,'i').test(line))return line;
    if(/^(artifact|enchantment|creature|land)$/i.test(type)){const [head,tail]=line.split(/\s*[—–]\s*/);return `${type} ${head}${tail?` — ${tail}`:''}`;}
    return `${line}${/[—–]/.test(line)?' ':' — '}${type}`;
  },String(card?.typeLine || ''));
  // 0.7.21 ZH — a transform Aura SETS the whole line (CR 613 layer 4: "is a
  // colorless land", "is a green Elk creature"). Whole, so the add/remove
  // lists and the chosen type below — all of them ADDITIONS to a printed line
  // that no longer applies — are not consulted.
  const override = staticsMap && typeof staticsMap.get === 'function'
    ? staticsMap.get(card?.instanceId)?.typeLineOverride : null;
  if (override) return temporaryTypeLine(card,override,staticsMap.get(card.instanceId)?.typeSetAt??0,staticsMap.get(card.instanceId)?.cardTypeSetAt??-1,staticsMap.get(card.instanceId)?.typeGrants||[]);
  // 0.7.0 P6 — types an ATTACHED permanent adds ("…is an Assassin in addition
  // to its other types"). Read DERIVED here, through the same function that
  // already answered the chosen-type question, rather than stamped onto
  // `typeLine`: the header above records why, and a stamp would have needed a
  // second mechanism and a restore site, which is the collision three separate
  // scoping clusters walked into independently.
  const added = staticsMap && typeof staticsMap.get === 'function'
    ? (staticsMap.get(card?.instanceId)?.addedTypes || []) : [];
  const withAdded = added.reduce((line, t) => {
    if(new RegExp(`\\b${String(t)}\\b`,'i').test(line))return line;
    const [head,tail]=line.split(/\s*[—–]\s*/);
    // EDHREC cluster 131 — a SUPERTYPE goes in front (the Ring-bearer is
    // legendary: "Legendary Creature — Bear", not "Creature — Bear Legendary").
    if (/^(legendary|basic|snow|world)$/i.test(t)) return `${t} ${head}${tail?` — ${tail}`:''}`;
    return /^(artifact|battle|creature|enchantment|kindred|land|planeswalker)$/i.test(t)
      ? `${head} ${t}${tail?` — ${tail}`:''}` : `${head} — ${[tail,t].filter(Boolean).join(' ')}`;
  }, base);
  // 0.7.12 Z7 — and the types a static REMOVES. Arixmethes, Slumbering Isle
  // "isn't a creature as long as it has a slumber counter on it", and until now
  // nothing in the engine could express that at all: this function only ever
  // added, so a 12/12 Kraken blocked while the card said it was a land.
  // Subtraction comes AFTER the additions, so a clause that both grants and
  // removes ("it's a land. (It's not a creature.)") lands the right way round.
  // An empty list is a no-op, which is every caller that passes no map.
  const removed = staticsMap && typeof staticsMap.get === 'function'
    ? (staticsMap.get(card?.instanceId)?.removedTypes || []) : [];
  let afterRemoval = removed.reduce((line, t) =>
    line.replace(new RegExp(`\\b${String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig'), ''), withAdded)
    .replace(/\s{2,}/g, ' ').replace(/\s+—\s*$/, '').trim();

  // A permanent that stops being a creature loses its creature subtypes
  // too, unless Kindred still permits them (CR 205.1a). Land and enchantment
  // subtypes survive this change.
  if(removed.some(type=>String(type).toLowerCase()==='creature')&&!/\b(?:creature|kindred|tribal)\b/i.test(afterRemoval.split(/[—–]/)[0])){
    const [head,rawTail='']=afterRemoval.split(/\s*[—–]\s*/);
    const tail=rawTail.replace(CREATURE_SUBTYPE_RE,' ').replace(/\s+/g,' ').trim();afterRemoval=tail?`${head.trim()} — ${tail}`:head.trim();
  }

  const chosen = card?.chosenType;
  afterRemoval=temporaryTypeLine(card,afterRemoval,-1,-1,staticsMap?.get?.(card?.instanceId)?.typeGrants||[]);
  if (!chosen) return afterRemoval;
  // Its own line only: "each creature you control is the chosen type …" gives the type to others.
  if (!/(?<!\byou control )\bis the chosen type in addition to its other types/i.test(String(card?.rulesText || ''))) return afterRemoval;
  return afterRemoval.toLowerCase().includes(String(chosen).toLowerCase()) ? afterRemoval : `${afterRemoval} ${chosen}`;
};

/**
 * Does this card carry ANY replacement effect this module implements?
 *
 * One question with one answer, so a caller does not have to know that there
 * are two families here — the mutation-replacing ones (`collectReplacements`)
 * and the trigger-count one (`extraTriggerTimes`). `coverage-report` asked the
 * first and therefore filed Roaming Throne as a card doing nothing.
 */
// A copied permanent keeps the effect even if its name changes.
export const hasGameLossReplacement = card =>
  /if you would lose the game, instead exile [^.\n]+ and your life total becomes 1\./i.test(card?.rulesText || '');

// EDHREC — Metallic Mimic's entry replacement on OTHER creatures, applied by
// mutations.js's seedEnterCountersFromBoard as each creature enters.
export const ENTRY_COUNTER_GRANT_RE = /^each other creature you control of the chosen type enters with an additional \+1\/\+1 counter on it\.?$/i;
// EDHREC cluster 159 — the whole family of that line (CR 614.1c printed on
// another permanent), one reader for every shape:
//   Metallic Mimic     "Each other creature you control of the chosen type …"
//   Renata             "Each other creature you control enters with an
//                      additional +1/+1 counter on it."
//   Dragonstorm Globe  "Each Dragon you control …" (a creature type)
//   Grumgully          "Each other non-Human creature you control …"
//   Giada              "… for each Angel you already control."
//   Arwen              "… a number of additional +1/+1 counters on it equal
//                      to Arwen's toughness." (the source's own stat)
// A subject that is neither "creature" nor a creature type reads nothing.
const ENTRY_COUNTER_FAMILY = /^each (other )?(non-)?([a-z]+)( creature)? you control( of the chosen type)? enters with (an additional \+1\/\+1 counter|a number of additional \+1\/\+1 counters) on it(?: for each ([a-z]+) you already control| equal to (.+?)['’]s (power|toughness))?\.?$/i;
const CREATURE_TYPE_WORDS = new Set(creatureTypeCatalog.types.map(type => type.toLowerCase()));
export const entryCounterGrantOf = (line) => {
  // EDHREC cluster 386 — "Each other nontoken creature you control enters with
  // an additional +1/+1 counter on it" (Tromell, Seymour's Butler): tokens
  // take none.
  const raw = String(line || '').trim();
  const nontoken = /^each (?:other )?nontoken creature you control enters with an additional/i.test(raw);
  const m = (nontoken ? raw.replace(/nontoken /i, '') : raw).match(ENTRY_COUNTER_FAMILY);
  if (!m) return null;
  const word = m[3].toLowerCase(), numbered = /^a number/i.test(m[6]);
  if (numbered !== !!m[9]) return null;
  if (word === 'creature' ? !!(m[2] || m[4]) : (!CREATURE_TYPE_WORDS.has(word) || (!!m[2] && !m[4]))) return null;
  if (m[7] && !CREATURE_TYPE_WORDS.has(m[7].toLowerCase())) return null;
  return { other: !!m[1], chosenType: !!m[5], type: word === 'creature' ? null : word, nonType: !!m[2],
    perType: m[7] ? m[7].toLowerCase() : null, stat: m[9] ? m[9].toLowerCase() : null, ...(nontoken ? { nontoken: true } : {}) };
};

export const hasReplacementEffect = (card) => {
  const text = lastingText(String(card?.rulesText || ''));
  if (triggerSuppressions(card).length) return true;
  // EDHREC cluster 127 — instead of the graveyard (graveyardReplacement.js).
  if (text.split('\n').some(line => graveyardReplacementLine(line.trim(), card))) return true;
  if (text.split('\n').some(line => entryCounterGrantOf(line))) return true;
  // Deck D — the draw replacements and the life-gain doublers, read by the
  // draw loop and the life writers rather than by this module's layer.
  if(hasTypeTriggerDoubler(card)||hasSpellTriggerDoubler(card)||hasScopedTriggerDoubler(card))return true;
  if (hasDrawReplacement(card) || text.split('\n').some(line => !!lifeGainDoublerOf(line.trim()))) return true;
  if (TOKEN_MULTIPLY_CREATURE.test(text) || TOKEN_ADD_NAMED.test(text) || TOKEN_EXTRA_NAMED.test(text) || TOKEN_ONE_OF_EACH.test(text)) return true;
  if (hasMillReplacement(card) || hasProliferateReplacement(card) || hasCopyReplacement(card)) return true;
  // EDHREC cluster 159.
  if ([TOKEN_MULTIPLY_ANY, PLUS_COUNTER_MULTIPLY_ANY, PLAYER_COUNTER_PLUS, PUTTER_OWN_COUNTER_PLUS, OPPONENT_PUTTER_COUNTER_HALF,
    TOKEN_PLUS_THAT_MANY, TOKEN_EXTRA_CREATURE, TOKEN_REPLACE_CREATURE].some(re => re.test(text))) return true;
  return text.split('\n').some(line=>WARLOCK_EXILE_LINE.test(line.trim())) || hasGameLossReplacement(card) || TOKEN_MULTIPLY.test(staticTokenText(text)) || COUNTER_MULTIPLY.test(text) || TYPED_COUNTER_MULTIPLY.test(text) || PLUS_COUNTER_MULTIPLY.test(text) || PUTTER_COUNTER_MULTIPLY.test(text) ||
    COUNTER_PLUS.test(text) || TYPED_COUNTER_PLUS.test(text) || TRIGGER_AGAIN.test(text) || CAUSE_TRIGGER_AGAIN.test(text) ||
    text.split('\n').some(line=>powerTriggerDoublerOf(line.trim())) || ESIX_RE.test(text) ||
    DAMAGE_DOUBLE_TO_OPP.test(text) || DAMAGE_PREVENT_HALF.test(text) ||
    DAMAGE_DOUBLE_FROM_OWN.test(text) || COMBAT_PREVENT_OWN_ATTACKING_ARTIFACTS.test(text) || staticPreventionLines(text, card).length > 0 ||
    selfWords(text, card).split('\n').some(line => REDIRECT_TO_HOST.test(line.trim()) || REDIRECT_TO_SELF.test(line.trim()) || KEEPS_DAMAGE_LINE.test(line.trim())) ||
    DAMAGE_MULTIPLY_FROM_OWN_TO_OPP.test(text) || DAMAGE_MULTIPLY_FROM_OWN_ANY.test(text) ||
    DAMAGE_PLUS_FROM_OWN_COLOR_TO_OPP.test(text) || DAMAGE_MULTIPLY_NONCOMBAT_FROM_OWN_TO_OPP.test(text) ||
    [DAMAGE_DOUBLE_ANY, DAMAGE_PLUS_COLOR_TO_PLAYER, DAMAGE_PLUS_NONCOMBAT_FROM_OWN_TO_OPP, DAMAGE_PLUS_COUNTERS_FROM_OWN_TO_OPP, DAMAGE_DOUBLE_FROM_OWN_COUNTERED, DAMAGE_DOUBLE_FROM_OWN_ENTERED, DAMAGE_DOUBLE_FROM_HOST_COMBAT, DAMAGE_RAISE_TO_POWER,
      DAMAGE_DOUBLE_FROM_EQUIPPED, DAMAGE_DOUBLE_FROM_EQUIPPED_COMBAT, DAMAGE_DOUBLE_TO_EQUIPPED_COMBAT]
      .some(re => !!lineOf(text, re)) ||
    text.split('\n').some(line => !!lifeLossDoublerOf(line.trim()));
};
