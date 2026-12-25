import { hasMutate } from './mutate';
import { readTriggerPhrase, namesItself } from './triggerReading';
import { triggerReadingHolds } from './triggerChecks';
import {dealtDamageThisTurn} from './damageLedger';
import { hiddenCardsOf } from './hideaway';
import {soulbondConditionHolds} from './soulbondShape';
import { eventAmountOf, actingSeatOf, attackDeclarationOf, qualifyingAttacks } from './eventAmount';
import {HOST_DEPARTURE_RETURN} from './departureReturnShape';
import { cardColors } from './colors';
import {entryAttachmentShape} from './entryAttachmentShape';
import {isMagecraftTrigger} from './stackCopies';
import {phraseOfItsOwn} from './ownTriggers';
import {boardTriggerConditionHolds,sourceForCondition} from './boardTriggerConditions';
import {normalizeCounters} from '../services/rules';
import {chapterReached} from './sagaShape';
import { spellManaValue } from './delayedMana';
import { spentManaProducedBy } from './spentMana';
// Compiled triggered abilities (0.3.0 R4).
//
// Reads the "When[ever] <condition>" half of a triggered ability and decides
// which event bus kind it listens for and whose events it cares about. This is
// the generic form of the hand-written `when` predicates in triggers.js: that
// registry becomes a set of exact OVERRIDES for cards the templates get wrong,
// rather than the whole of what the game can trigger on.
//
// The ladder in events.js gains one rung and keeps its shape:
//   named registry  ->  compiled trigger (here)  ->  stack trigger + enactor
//
// Anything this module can't read returns no match, so the card falls through
// to the enactor exactly as before. Silence is the safe answer.

import { compileAbilities, toMutations, hasTargetedEffect, abilityIsLive, evaluateCondition, namesCard, mandatoryReflexive, isGraveyardReturnAbility } from './abilities';
import { zoneKey, asSeat, opponentsOf, findPermanent, liveSeats, seatsOf } from './seats';
import { goadersOf } from './goad';
import { ownerOf } from './ownership';
import { ownCommanderCreatures } from './commanderGrants';
import { computeStatics, effectiveStats } from './statics';
import { hasMaxSpeed } from './speed';
import { isSaddled } from './saddle';
import {linkedCastCard} from './linkedCastExile';
import { effectiveTypeLine } from './replacements';
import { hasKeyword, hasKeywordWithStatics } from '../services/rules';
import { creatureTypeNames, CREATURE_TYPES } from './creatureTypeEffects';
// 2A — the positional turn clock the once-per-turn latch is keyed by.
import { turnOrdinal, hasSeating, normalizeStep, extraTurnTag, isFirstUpkeep } from './phases';
// 3D — the 'compiledAudience' resumer (plan §9.3): a parked CHOOSE_PLAYER
// answers through it. `applyMutations` is reached ONLY when a parked choice
// is answered — never at load — so the import closes a cycle (mutations →
// events → this file → mutations) that no module-time code ever walks;
// a caller that hands `ctx.applyMutations` to `resumeRequest` is preferred.
import { registerResumer } from './resumers';
import { applyMutations as applyMutationsModule } from './mutations';
import { entryBatchShapeOf, leaveBatchShapeOf, qualifyingBatch, batchFromGraveyard } from './battlefieldBatch';
import {hasToxic} from './toxic';
import { graveyardArrivalEffect } from './graveyardTriggerShape';
import { GRAVEYARD_CARD_ARRIVED, GRAVEYARD_CARD_LEFT, graveyardCardWatchOf, graveyardCardMatches } from './graveyardCardTriggers';

const lower = (s) => String(s || '').toLowerCase();
const typeOf = (card,state=null) => lower(state?effectiveTypeLine(card,computeStatics(state)):card?.typeLine);

/**
 * Map a trigger condition to an EVENT_CATALOG kind. Order matters: landfall
 * is a land ETB seen by an observer, so it must be tested before the generic
 * "enters" case, and combat damage before the bare "deals damage".
 */
// EDHREC cluster 355 — "Whenever an opponent activates an ability of a
// creature or land that isn't a mana ability" (Runic Armasaur), "… of an
// artifact, creature, or land on the battlefield, if it isn't a mana
// ability" (Harsh Mentor), "Whenever you activate a ninjutsu ability"
// (Satoru Umezawa). Mana abilities never raise the event (events.js
// emitActivatedAbility). Rings of Brighthearth's bare "an ability" is its
// copy module's (activationCopyOf) and not read here. {who, types, keyword}
// or null.
export const ACTIVATION_TRIGGER_RE = /^whenever (you|an opponent|a player) activates? (?:an ability of (?:an? )?((?:artifact|creature|land|planeswalker|enchantment)(?:,? (?:or )?(?:artifact|creature|land|planeswalker|enchantment))*)(?: on the battlefield)?(?:,? (?:that|if it) isn['’]t a mana ability)?|a ([a-z]+) ability)$/i;
export const activationTriggerOf = (trigger) => {
  const m = String(trigger || '').trim().match(ACTIVATION_TRIGGER_RE);
  if (!m) return null;
  return { who: m[1].toLowerCase() === 'you' ? 'you' : m[1].toLowerCase() === 'an opponent' ? 'opponent' : 'any',
    types: m[2] ? m[2].toLowerCase().split(/,? (?:or )?|, /).map(t => t.trim()).filter(Boolean) : null, keyword: m[3] ? m[3].toLowerCase() : null };
};

// EDHREC cluster 532 — Cunning Rhetoric's trigger, shared by the event table,
// the matcher and the attacker-impulse shape (abilities.js).
export const OPPONENT_ATTACKS_YOU_RE = /^whenever an opponent attacks you and\/or one or more planeswalkers you control$/i;

const EVENT_PATTERNS = [
  // EDHREC cluster 152 — Bronze Bombshell's state trigger (CR 603.8), checked
  // with the state-based actions (engine/sba.js), and Coveted Jewel's once-a-
  // combat "one or more creatures an opponent controls attack you and aren't
  // blocked" (engine/combatDeclarations.js) — ahead of the attack rows.
  [/^when a player other than (?:this creature|this permanent|this artifact)['’]s owner controls it$/i, 'nonOwnerControl'],
  // EDHREC cluster 179 — Dark Depths' state trigger: "When Dark Depths has
  // no ice counters on it" (engine/sba.js raises it).
  [/^[Ww]hen (?:this (?:creature|permanent|artifact|land|enchantment)|[A-Z][^,]*?) has no [\w+/-]+ counters on it$/, 'noCounters'],
  // EDHREC cluster 445 — Darksteel Reactor: "has twenty or more charge counters on it".
  [/^[Ww]hen (?:this (?:creature|permanent|artifact|land|enchantment)|[A-Z][^,]*?) has (?:\d+|[a-z]+) or more [\w+/-]+ counters on it$/, 'counterThreshold'],
  // EDHREC cluster 542 — The Millennium Calendar: "When there are 1,000 or more time counters on …".
  [/^[Ww]hen there are (?:\d[\d,]*|[a-z]+) or more [\w+/-]+ counters on (?:this (?:creature|permanent|artifact|land|enchantment)|[A-Z][^,]*?)$/, 'counterThreshold'],
  // EDHREC cluster 501 — Endrek Sahr: "When you control seven or more Thrulls".
  [/^[Ww]hen you control (?:\d+|[a-z]+) or more [A-Z][a-z]+s$/, 'typeThreshold'],
  // EDHREC cluster 535 — "When you control no Islands" (Dandân): the state
  // trigger engine/sba.js raises (events.js controlNoneTrigger reads the kind).
  [/^[Ww]hen you control no (?:Plains|Islands|Swamps|Mountains|Forests|snow lands|lands|artifacts|enchantments)$/, 'controlNone'],
  // EDHREC cluster 546 — the flip cards' state triggers: "When you have 30 or
  // more life" (Rune-Tail), "When this creature has flying" (Student of
  // Elements); engine/sba.js raises them (events.js flipStateTrigger).
  [/^[Ww]hen you have (?:\d+|[a-z]+) or more life$/, 'flipState'],
  [/^[Ww]hen this creature has flying$/, 'flipState'],
  // EDHREC cluster 523 — Grafted Exoskeleton: "Whenever this Equipment
  // becomes unattached from a permanent" (engine/equipment.js notes it).
  [/^whenever this equipment becomes unattached from a permanent$/i, 'unattached'],
  [/^whenever one or more creatures an opponent controls attack you and aren['’]?t blocked$/i, 'unblockedOnYou'],
  // EDHREC cluster 168 — "Whenever one or more [creature] cards leave your
  // graveyard" (Teval, Insidious Roots): one event per batch per graveyard.
  // EDHREC cluster 329 — "… during your turn" (Kheru Goldkeeper).
  // EDHREC cluster 446 — and "artifact cards" (Imotekh the Stormlord).
  [/^whenever one or more (?:creature |artifact )?cards leave your graveyard(?: during your turn)?$/i, 'graveyardLeft'],
  // … and one event for each card (graveyardCardTriggers.js).
  [GRAVEYARD_CARD_ARRIVED, 'graveyardCardArrived'],
  [GRAVEYARD_CARD_LEFT, 'graveyardCardLeft'],
  // EDHREC cluster 131 — the Ring (CR 701.54).
  [/^when(?:ever)? the ring tempts you$/i,'ringTempts'],
  // EDHREC cluster 279 — Selfless Squire (the replacement layer reports it).
  [/^whenever damage that would be dealt to you is prevented$/i,'damagePrevented'],
  [/^whenever you choose a creature as your ring-bearer$/i,'ringBearerChosen'],
  [/^whenever (?:an opponent|a player|you) searches? (?:their|your) library$/i,'librarySearched'],
  // EDHREC cluster 249 — explore's event (engine/explore.js).
  [/^whenever (?:a|another) creature you control explores(?: a (?:land|nonland) card)?$/i,'explored'],
  [/^whenever this creature explores$/i,'explored'],
  [/^whenever (?:an opponent|a player|you) plays? a land$/i,'landPlayed'],
  // EDHREC cluster 178 — City of Traitors: "When you play another land".
  [/^when(?:ever)? you play another land$/i,'landPlayed'],
  // EDHREC cluster 178 — Baral: "Whenever a spell or ability you control counters a spell".
  [/^whenever a spell or ability you control counters a spell$/i,'spellCountered'],
  // EDHREC cluster 178 — Exemplar of Light: the counters its controller put on it.
  [/^whenever you put one or more \+1\/\+1 counters on this creature$/i,'countersPlaced'],
  // EDHREC cluster 209 — "When this creature is turned face up" (morph,
  // disguise, manifest) and "Whenever a permanent you control is turned face up".
  [/\bis turned face up\b/i,'turnedFaceUp'],
  // EDHREC cluster 213 — "When this card becomes plotted" (engine/plot.js).
  [/^when this card becomes plotted$/i,'plotted'],
  // EDHREC cluster 215 — "When this creature becomes monstrous".
  [/\bbecomes monstrous\b/i,'becameMonstrous'],
  // EDHREC cluster 551 — "Whenever this creature mutates" and "Whenever a
  // creature you control mutates" (engine/mutate.js).
  [/^whenever (?:this creature|a creature you control) mutates$/i,'mutated'],
  // EDHREC cluster 534 — "Whenever this creature transforms into Ravager of
  // the Fells", and "Whenever day becomes night or night becomes day".
  [/^when(?:ever)? this creature transforms into .+$/i,'transformed'],
  // EDHREC cluster 548 — "When this land transforms into Havengul Mystery",
  // and an Equipment's "When equipped creature transforms" (Neglected Heirloom).
  [/^when(?:ever)? this (?:land|artifact|enchantment|permanent) transforms into .+$/i,'transformed'],
  [/^when(?:ever)? equipped creature transforms$/i,'transformed'],
  [/^whenever day becomes night or night becomes day$/i,'dayNightChanged'],
  [/\bexploits a creature\b/i,'exploited'],
  [/\bbecomes level \d+\b/i,'classLevel'],
  // EDHREC cluster 281 — a Room's door (engine/rooms.js).
  [/^when you unlock this door$/i,'doorUnlocked'],
  [/\bbecomes? untapped\b/i, 'untapped'],
  [/\bbecomes? tapped\b/i, 'becameTapped'],
  // EDHREC cluster 349 — and a Food, a Treasure or a Blood (Trail of Crumbs).
  [/^whenever (?:you|a player|an opponent) sacrifices? (?:a|an) (?:permanent|token|Clue|Food|Treasure|Blood)$/i,'sacrificed'],
  // EDHREC cluster 548 — "When you sacrifice a Clue" (Daring Sleuth), and a
  // token of one subtype's creation ("Whenever you create a Blood token",
  // Voldaren Bloodcaster).
  [/^when you sacrifice (?:a|an) (?:Clue|Food|Treasure|Blood)$/i,'sacrificed'],
  [/^whenever you create (?:a|an) (?:Clue|Food|Treasure|Blood) token$/i,'tokenCreated'],
  // EDHREC cluster 367 — a card type (Baloth Prime's land, Riveteers Ascendancy's creature).
  [/^whenever you sacrifice (?:a|an) (?:land|creature|artifact|enchantment)$/i,'sacrificed'],
  // EDHREC cluster 547 — "When you sacrifice this creature" (Biolume Egg): its own sacrifice.
  [/^when you sacrifice this creature$/i,'sacrificed'],
  [/^whenever you create a token$/i,'tokenCreated'],
  // EDHREC cluster 378 — Staff of the Storyteller: once for each batch with a
  // creature token in it; Matoya, Archon Elder's scry or surveil; Ezuri,
  // Stalker of Spheres' proliferate.
  [/^whenever you create one or more creature tokens$/i,'tokenCreated'],
  [/^whenever you (?:scry or surveil|scry|surveil)$/i,'lookedTop'],
  [/^whenever you proliferate$/i,'proliferated'],
  // EDHREC cluster 542 — The Millennium Calendar's untap-step count (gameEngine.js tallies it).
  [/^whenever you untap one or more permanents during your untap step$/i,'untapStepUntaps'],
  [/^whenever one or more \+1\/\+1 counters are put on this creature$/i,'countersPlaced'],
  // EDHREC cluster 141 — Simic Ascendancy: anyone's counters on your creatures.
  [/^whenever one or more \+1\/\+1 counters are put on a (?:creature|permanent) you control$/i,'countersPlaced'],
  // EDHREC cluster 108 — the observer form (Terrasymbiosis: "whenever you put
  // one or more +1/+1 counters on a creature you control") and the ORDINAL
  // form on the source itself (Midnight Clock: "when the twelfth hour
  // counter is put on this artifact"), both on the counters-placed event.
  [/^whenever you put one or more \+1\/\+1 counters on a creature you control$/i,'countersPlaced'],
  [/^when the \w+ [\w+/-]+ counter is put on this \w+$/i,'countersPlaced'],
  // EDHREC cluster 252 — flanking's "a creature without flanking blocks this
  // creature" and "this creature becomes blocked by a creature": one trigger
  // per blocker, on each blocker's block event (the attacker observes it).
  [/^whenever a creature without flanking blocks this creature$/i,'block'],
  [/^whenever this creature becomes blocked by a creature$/i,'block'],
  // EDHREC cluster 252 — renown: "When this creature becomes renowned" and
  // "Whenever a creature you control becomes renowned".
  [/^when(?:ever)? this creature becomes renowned$/i,'becameRenowned'],
  [/^whenever a creature you control becomes renowned$/i,'becameRenowned'],
  // EDHREC cluster 256 — "Whenever you win a clash" (Marvo).
  [/^whenever you win a clash$/i,'clashWon'],
  // EDHREC cluster 443 — "Whenever you expend N" (Wandertale Mentor,
  // Trailtracker Scout): the cast that spends the Nth total mana on spells
  // this turn (events.js emits the threshold crossings).
  [/^whenever you expend \d+$/i,'expend'],
  // EDHREC cluster 287 — a won coin flip, yours or anyone's.
  [/^whenever (?:you win|a player wins) a coin flip$/i,'coinFlipWon'],
  // EDHREC cluster 293 — a crime, yours or an opponent's.
  [/^whenever (?:you commit|an opponent commits) a crime$/i,'crimeCommitted'],
  // EDHREC cluster 295 — a discard of one or more cards, once for the whole
  // discard (Inti, Magmakin Artillerist, Cryptcaller Chariot).
  [/^whenever (?:you discard|an opponent discards) one or more cards$/i,'cardsDiscarded'],
  // EDHREC cluster 253 — "Whenever you exert a creature".
  [/^whenever you exert a creature$/i,'exerted'],
  // EDHREC cluster 538 — "Whenever this creature enlists a creature" (engine/enlist.js).
  [/^whenever this creature enlists a creature$/i,'enlisted'],
  // EDHREC cluster 250 — Generous Patron: any kind, on a creature you don't control.
  [/^whenever you put one or more counters on a creature you don'?t control$/i,'countersPlaced'],
  // EDHREC cluster 290 — "Whenever a counter is put on a creature you control" (Hollowmurk Siege's Sultai).
  [/^whenever (?:a counter is|one or more counters are) put on a creature you control$/i,'countersPlaced'],
  // EDHREC cluster 369 — the -1/-1 payoffs: counters the listener's
  // controller put on any creature (Nest of Scarabs, Hapatra, Obelisk
  // Spider), any kind of them (Rikku), each -1/-1 counter anyone put
  // (Flourishing Defenses), and +1/+1 counters on another creature its
  // controller controls, a type left out (Wildwood Scourge's non-Hydra).
  [/^whenever you put one or more (?:-1\/-1 )?counters on a creature$/i,'countersPlaced'],
  [/^whenever a -1\/-1 counter is put on a creature$/i,'countersPlaced'],
  [/^whenever one or more \+1\/\+1 counters are put on another (?:non-[a-z]+ )?creature you control$/i,'countersPlaced'],
  [/\bbecomes the target of\b/i, 'becameTarget'],
  [/\bbecomes blocked\b/i, 'becomesBlocked'],
  [/whenever a player mills one or more creature cards/i, 'milled'],
  // EDHREC cluster 297 — "Whenever one or more nonland cards are milled" (The
  // Wise Mothman, Mirelurk Queen, Screeching Scorchbeast): any player's mill.
  [/^whenever one or more nonland cards are milled$/i, 'milled'],
  // EDHREC cluster 370 — Glowing One: "Whenever a player mills a nonland
  // card" — once for each nonland card milled (stackTriggerCopies).
  [/^whenever a player mills a nonland card$/i, 'milled'],
  // EDHREC cluster 297 — "Whenever a player attacks you with one or more
  // creatures" (Struggle for Project Purity's Enclave): once per attacker.
  [/^whenever (?:a player|an opponent) attacks you with one or more creatures$/i, 'playerAttack'],
  // EDHREC cluster 329 — "Whenever a player attacks one or more of your
  // opponents" (Jolene, the Plunder Queen): once per declaration.
  [/^whenever a player attacks one or more of your opponents$/i, 'attackDeclared'],
  // EDHREC cluster 391 — "Whenever a player attacks one of your opponents"
  // (Combat Calligrapher): once for each of those opponents attacked.
  [/^whenever a player attacks one of your opponents$/i, 'playerAttack'],
  // EDHREC cluster 333 — "Whenever one or more creatures attack one of your
  // opponents or a planeswalker they control" (Frontier Warmonger).
  [/^whenever one or more creatures attack one of your opponents or a planeswalker they control$/i, 'attackDeclared'],
  // EDHREC cluster 333 — battalion (eventAmount.js attackDeclarationOf).
  [/^whenever this creature and at least (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) other creatures? attack$/i, 'attackDeclared'],
  // 0.4.3 Z5 — "whenever a land YOU CONTROL enters" must match too, and this
  // is a shipped bug rather than a new wording. 0.4.2 Y1a strips the italic
  // ability word before classification, which removed the literal "Landfall"
  // this pattern was relying on; what remains is "Whenever a land you control
  // enters", which the old `whenever a land enters` alternative could not
  // match because of the words in between. Every real landfall card therefore
  // fell through to the generic `\benters\b` rule and classified as **etb** —
  // so the compiled rung never fired on a land drop, and the ability was
  // instead consulted when the permanent ITSELF entered. Only the wording no
  // printed card uses ("whenever a land enters") worked.
  // 0.6.2 audit — the events the orphaned-trigger sweep found missing. Each
  // one is ABOVE the generic rules below it because each contains a word the
  // generic rules would otherwise claim: "tokens ... enter" would classify as
  // etb, "play a card from exile" has no trigger word at all.
  // 0.7.6 V1 — "Whenever one or more cards are put into exile from your
  // library and/or your graveyard" (Laelia). ABOVE the generic rules for the
  // same reason as its neighbours: the sentence carries no other trigger
  // word the generic rules would not mis-claim. Batch by construction —
  // "one or more" is one trigger per event, not one per card.
  [/^whenever you tap this (?:land|creature|artifact|permanent) for mana$/i, 'tappedForMana'],
  [/whenever one or more cards? (?:are|is) put into exile/i, 'cardsExiled'],
  [/whenever one or more tokens[^,]*\benters?\b/i, 'tokenEnters'],
  [/whenever you (?:play|cast) a card from exile/i, 'playFromExile'],
  // 0.7.19 — "When you cycle this card". ABOVE the generic rules for the same
  // reason as its neighbours: the sentence carries no other trigger word, so
  // nothing below would claim it and it classified as NO event at all —
  // Decree of Savagery and Fractured Sanity both compiled their cycle trigger
  // perfectly and had nothing on the bus to fire it. Checked against the two
  // corpus wordings: neither contains "discard" or "draws a card", so the
  // discard/draw rules below cannot claim this ahead of it either way.
  [/when(?:ever)? you cycle this card/i, 'cycle'],
  [/whenever you activate a boast ability/i, 'boasted'],
  // EDHREC cluster 355 — an activated ability that isn't a mana ability
  // (Runic Armasaur, Harsh Mentor) or one keyword's (Satoru Umezawa's ninjutsu).
  [ACTIVATION_TRIGGER_RE, 'abilityActivated'],
  // EDHREC cluster 238 — "Whenever you collect evidence".
  [/^whenever you collect evidence$/i, 'collectEvidence'],
  // EDHREC cluster 239 — Wiretapping: the first draw of the controller's own draw step.
  [/^whenever you draw your first card during each of your draw steps$/i, 'draw'],
  // EDHREC — "draws their second card each turn" (Faerie Mastermind) is the
  // same event with an ordinal the matcher reads off the payload.
  // EDHREC cluster 161 — and "whenever you draw your second card each turn"
  // (Homunculus Horde, Alandra, Jolrael).
  [/whenever (?:you|an opponent|each opponent|a player|another player) (?:draws?|drew) (?:a card|their second card each turn|their second card during their turn|your (?:second|third|fourth|fifth) card each turn)/i, 'draw'],
  // EDHREC cluster 547 — "When you draw your third card in a turn" (Tamiyo,
  // Inquisitive Student): the same event, the ordinal read off its payload.
  [/^when you draw your (?:second|third|fourth|fifth) card in a turn$/i, 'draw'],
  [/\bwhen(?:ever)? (?:you|an opponent|each opponent|a player|another player) loses? life\b/i, 'lifeLost'],
  // EDHREC — the gain's mirror (Sanguine Bond, Vito, Enduring Tenacity,
  // Ajani's Pridemate). Beside lifeLost for the same reason: the sentence
  // carries no other trigger word, so nothing below would claim it.
  [/\bwhen(?:ever)? (?:you|an opponent|each opponent|a player|another player) gains? life\b/i, 'lifeGained'],
  [/\bdiscards?\b[^.]*\bcard\b/i, 'discard'],
  // 0.6.2 G3 — "Whenever you roll one or more dice" (Vrondiss, Barbarian
  // Class). Ahead of the generic rules below because the sentence contains no
  // other trigger word at all; it is here for order-consistency, not conflict.
  [/\brolls? one or more dice\b/i, 'diceRolled'],
  // EDHREC cluster 555 — "Whenever you complete a dungeon" (Varis, Silverymoon
  // Ranger; Loot Dispute): engine/venture.js raises it.
  [/\bwhenever you complete a dungeon\b/i, 'completedDungeon'],
  [/whenever a land an opponent controls enters/i, 'etb'],
  // EDHREC cluster 322 — and any player's land, the bare wording only (Zo-Zu
  // the Punisher, Ankh of Mishra); "… enters the battlefield under your
  // control" is landfall's.
  [/^whenever a land enters$/i, 'etb'],
  [/whenever this land or another land you control enters|\blandfall\b|whenever a land\b[^,]*\benters\b/i, 'landfall'],
  [/at the beginning of [^,]*?upkeep/i, 'upkeep'],
  [/at the beginning of [^,]*?first main phase/i, 'firstMain'],
  // EDHREC cluster 290 — the postcombat main phase.
  [/at the beginning of [^,]*?(?:postcombat|second) main phase/i, 'secondMain'],
  [/at the beginning of [^,]*?draw step/i, 'drawStep'],   // 0.8.0 S7
  [/at the beginning of (?:each )?combat\b/i, 'beginCombat'],
  // EDHREC cluster 547 — "At end of combat" (Kytheon, Hero of Akros): the end
  // of combat step's own event.
  [/^at end of combat$/i, 'endCombat'],
  [/at the beginning of [^,]*?end step/i, 'endStep'],
  // 0.6.2 audit — the BATCH form first: "whenever one or more creatures you
  // control deal combat damage to a player" is one trigger for the whole
  // combat, not one per attacker, and the per-creature rule below would have
  // claimed it and fired it once per connecting creature.
  // EDHREC cluster 386 — "… to one or more players" (Contaminant Grafter):
  // once per combat damage step, however many players were hit.
  // EDHREC cluster 558 — the defending side's batch (Norn's Decree): the
  // attacking seat's creatures, together, hitting this trigger's controller.
  [/^whenever one or more creatures an opponent controls deal combat damage to you$/i, 'combatDamagedYou'],
  [/whenever one or more[^,]*\bdeal combat damage to one or more players/i, 'combatDamageBatchAll'],
  [/whenever one or more[^,]*\bdeal combat damage to a player/i, 'combatDamageBatch'],
  [/deals combat damage to a player or planeswalker/i, 'damageDealt'],
  // EDHREC cluster 544 — "… to a player or battle" (Rooftop Saboteurs): the damage event's, like the line above.
  [/deals combat damage to a player or battle/i, 'damageDealt'],
  [/deals combat damage to a player/i, 'combatDamageToPlayer'],
  [/\bdeals combat damage\b/i, 'damageDealt'],
  // EDHREC cluster 441 — "Whenever you're dealt damage" (Darien, King of
  // Kjeldor): a source dealing damage to its controller, the player.
  [/^whenever you(?:'|’)re dealt damage$/i, 'damageDealt'],
  [/\bis dealt damage\b/i, 'damageReceived'],
  [/\bdeals (?:\d+ or more )?damage\b/i, 'damageDealt'],
  // EDHREC cluster 141 — "deals noncombat damage to an opponent" (Niv-Mizzet,
  // Visionary; Chandra's Incinerator); the matcher refuses a combat hit.
  [/\bdeals noncombat damage\b/i, 'damageDealt'],
  // 0.6.6 L2 — BEFORE the dies rule, which would otherwise never see it: a
  // leave clause has no "dies" in it, but the etb rule below matches the bare
  // word "battlefield" in some wordings, so order still matters.
  // EDHREC cluster 179 — Soulherder: a creature's departure into exile.
  [/^whenever a creature is exiled from the battlefield$/i, 'leavesBattlefield'],
  [/\bleaves the battlefield\b/i, 'leavesBattlefield'],
  // 0.7.20 ZE — the PLURAL batch wording: "Whenever one or more other
  // creatures die" (Morbid Opportunist). This engine emits `dies` per
  // creature, so a listener printing this WITHOUT "triggers only once each
  // turn" would fire per death rather than once per batch; measured over the
  // 762-card cache there is no such card, and the rider makes the per-event
  // firing exact by construction. Ahead of the singular rule, which cannot
  // see "die".
  [/\bwhenever one or more[^,]*\bdie\b/i, 'dies'],
  // EDHREC cluster 403 — "is put into your graveyard from the battlefield" (Nim Deathmantle) too.
  // EDHREC cluster 442 — and "into an opponent's graveyard" (Viridian Revel).
  [/\bdies\b|is put into (?:a|your|an opponent['’]s) graveyard from the battlefield/i, 'dies'],
  // EDHREC cluster 310 — "Whenever a permanent you control is put into a
  // graveyard" (Aetherworks Marvel): a permanent goes there only from the
  // battlefield, so it is the same leaving.
  // EDHREC cluster 562 — "Whenever a permanent is put into an opponent's graveyard" (Patron of the Nezumi).
  [/\bwhenever (?:a|another) (?:nontoken )?permanent(?: you control)? is put into (?:a|your|an opponent['’]s) graveyard\b/i, 'dies'],
  // EDHREC — a subtype LIST between the verb and "spell" (Sram: "casts an
  // Aura, Equipment, or Vehicle spell") carries commas the generic rule
  // below stops at.
  [/\bcasts? an? [\w-]+(?:, [\w-]+)*, (?:or|and) [\w-]+ spell\b/i, 'cast'],
  [/\bcasts?\b[^,]*\bspell\b/i, 'cast'],
  // 0.6.5 K4 — a Saga chapter. The compiler writes this exact phrase as the
  // chapter's trigger; it is not printed on any card, so no oracle text can
  // collide with it. Ahead of the generic rules only for order-consistency.
  [/a lore counter is put on this saga/i, 'sagaChapter'],
  // 0.7.19 — the PLURAL subject ("Whenever one or more artifact creatures you
  // control attack", Alibou): the verb is "attack", which the singular rule
  // below cannot see, so the trigger classified as no event at all and could
  // never be matched at resolution. Narrowed to the "one or more" wording on
  // purpose. The attack bus chooses the first qualifying artifact creature
  // in a declaration, so Alibou triggers only once for that group.
  // 0.7.19 — BEFORE the two generic attack rows, which would otherwise keep
  // claiming it. "Attacks and isn't blocked" is not the attack event: the
  // attack bus fires at DECLARE ATTACKERS, when no block has been declared and
  // the condition cannot yet be true. Guiltfeeder therefore fired every combat
  // it attacked, blocked or not, at the wrong step — a trigger that was
  // reachable, counted, and wrong.
  [/attacks(?: a player)? and isn'?t blocked/i, 'attackUnblocked'],
  // EDHREC cluster 166 — the qualified declarations (eventAmount.js
  // attackDeclarationOf): ahead of the plural attack row, which would claim
  // "one or more Dragons you control attack" for a per-creature event its
  // scan cannot qualify. "One or more creatures attack" stays on that row.
  // EDHREC cluster 444 — and "When you attack with three or more creatures"
  // (Legion's Landing, which transforms the first time).
  [/^[Ww]hen you attack with (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more creatures$/, 'attackDeclared'],
  // EDHREC cluster 548 — "When you attack with exactly two creatures" (Alluring Suitor).
  [/^[Ww]hen(?:ever)? you attack with exactly (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) creatures?$/, 'attackDeclared'],
  [/^[Ww]henever (?:you attack with (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more (?:non-[A-Z][a-z]+ )?creatures|another player attacks with (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more creatures|one or more [A-Z][a-z]+ you control attack|one or more creatures you control with power \d+ or greater attack|one or more modified creatures you control attack|an opponent attacks with creatures|you attack with this creature and\/or your commander|you attack with one or more [A-Z][a-z]+s|you attack with [A-Z][^,]*? and another legendary creature)$/, 'attackDeclared'],
  [/whenever one or more[^,]*\battack\b/i, 'attack'],
  // EDHREC cluster 61 — "Whenever you attack" (Karlach): once per declaration.
  [/^whenever you attack$/i, 'attackDeclared'],
  // EDHREC cluster 558 — "Whenever a player attacks" (Norn's Decree): any
  // player's declaration of one or more attackers (CR 508.3a), once.
  [/^whenever a player attacks$/i, 'attackDeclared'],
  // EDHREC cluster 532 — "Whenever an opponent attacks you and/or one or more
  // planeswalkers you control" (Cunning Rhetoric): once per declaration that
  // attacks its controller or a planeswalker of theirs.
  [OPPONENT_ATTACKS_YOU_RE, 'attackDeclared'],
  // EDHREC cluster 166 — Akiri's "a player with one or more equipped
  // creatures", on the per-player event.
  [/^whenever you attack a player with one or more equipped creatures$/i, 'playerAttack'],
  // EDHREC cluster 362 — Bitter Work: "with one or more creatures with power 4 or greater".
  [/^whenever you attack a player with one or more creatures with power \d+ or greater$/i, 'playerAttack'],
  // EDHREC cluster 349 — Horn of the Mark: "two or more creatures you control
  // attack a player", once for each player so attacked.
  [/^whenever (?:two|three|four|five|\d+) or more creatures you control attack a player$/i, 'playerAttack'],
  [/^whenever enchanted player is attacked$/i, 'playerAttack'],
  [/^whenever you attack a player$|^whenever an opponent attacks another one of your opponents$/i, 'playerAttack'],
  [/\battacks\b/i, 'attack'],
  [/\benters?\b/i, 'etb']
];

// EDHREC cluster 210 — "Whenever one or more face-down creatures (Ninjas,
// tokens) you control deal combat damage to a player" (Yarus): the attackers
// that connected, carried by the batch event, must include a qualifying one.
// No attacker list on the event is the old reading (any connection).
const isCreatureTypeWord = word => CREATURE_TYPES.some(t => t.toLowerCase() === word);
export const combatBatchQualifierHolds = (trigger, attackers) => {
  // EDHREC cluster 301 — "… you control with power 7 or greater deal combat
  // damage to a player" (Tifa, Martial Artist): the power as the damage was dealt.
  const powered = String(trigger || '').match(/^whenever one or more creatures you control with power (\d+) or greater deal combat damage to a player/i);
  if (powered && Array.isArray(attackers)) return attackers.some(a => Number(a.combatPower ?? a.power) >= Number(powered[1]));
  // EDHREC cluster 399 — "… you control with trample deal combat damage to a player" (Quartzwood Crasher).
  const keyworded = String(trigger || '').match(/^whenever one or more creatures you control with (trample|flying|deathtouch|lifelink|menace|haste|vigilance|first strike|double strike) deal combat damage to a player/i);
  if (keyworded && Array.isArray(attackers)) return attackers.some(a => (a.combatKeywords || []).includes(keyworded[1].toLowerCase()));
  const m = String(trigger || '').match(/^whenever one or more (.+?) you control deal combat damage to a player/i);
  if (!m || !Array.isArray(attackers)) return true;
  // "Ninja or Rogue creatures": either kind will do.
  const kinds = m[1].toLowerCase().split(/,? or |, /).map(kind => kind.split(/\s+/).filter(w => !/^(?:creatures?|other)$/.test(w)));
  if (kinds.some(words => !words.length)) return true;
  // "Allies", "Elves"; and the five kinds an outlaw is (CR 700.12).
  const typeWord = (a, w) => { const forms = [w, w.replace(/s$/, ''), w.replace(/ves$/, 'f'), w.replace(/ies$/, 'y'), ...(/^outlaws?$/.test(w) ? ['assassin', 'mercenary', 'pirate', 'rogue', 'warlock'] : [])];
    return forms.some(t => new RegExp(`\\b${t}\\b`, 'i').test(a.combatTypeLine || a.typeLine || '')) ||
      (a.combatKeywords || []).includes('changeling') && forms.some(isCreatureTypeWord); };
  return attackers.some(a => kinds.some(words => words.every(w => w === 'face-down' ? !!(a.faceDown && a.faceDownFront)
    : /^tokens?$/.test(w) ? !!a.isToken : /^nontoken$/.test(w) ? !a.isToken
      // "Non-Human creatures" (Keeper of Fables).
      : /^non-/.test(w) ? !typeWord(a, w.slice(4)) : typeWord(a, w))));
};

// The patterns above that name a WHOLE phrase, from its first word to its last
// with no open part: triggerMatches answers each by those very words, so a
// phrase one of them takes is fully read. (An open "[A-Z][^,]*?" stands for the
// card's own name, which wholePhraseRead is handed as "this creature".)
const WHOLE_PHRASES = EVENT_PATTERNS
  .map(([re]) => [re.source.replaceAll('|[A-Z][^,]*?', ''), re.flags])
  .filter(([source]) => source.startsWith('^') && source.endsWith('$') && !/\.[+*]|\[\^/.test(source))
  .map(([source, flags]) => new RegExp(source, flags));
const WHOLE_COMPOUNDS = [
  /^whenever an opponent attacks you with two or more creatures, draws their second card each turn, or casts their second spell each turn$/i,
  /^whenever an opponent who controls an artifact named .+? (?:draws a card|gains life) during their turn$/i,
  /^whenever you copy an? (?:instant|sorcery|instant or sorcery) spell$/i,
  /^whenever you create or sacrifice a token$/i,
  /^whenever you put one or more counters on a permanent or player$/i,
  /^whenever you get one or more \{E\}(?: during your turn)?$/i,
  /^whenever an opponent sacrifices a nontoken permanent or discards a permanent card$/i,
  /^at the beginning of each of your main phases$/i,
  /^whenever (?:two|three|four|five|\d+) or more creatures you control attack a player$/i,
  /^whenever you attack a player with one or more equipped creatures$/i,
  /^whenever you attack a player with one or more creatures with power \d+ or greater$/i,
  /^when(?:ever)? this creature enters and whenever an opponent draws a card except the first one they draw in each of their draw steps$/i,
  /^whenever an opponent draws a card except the first one they draw in each of their draw steps$/i,
  /^whenever one or more cards are put into exile from your library and\/or your graveyard$/i,
  HOST_DEPARTURE_RETURN, /^a lore counter is put on this saga$/i,
  /^when this creature enters or the creature it haunts dies$/i, /^when the creature this card haunts dies$/i
];
/** Is this phrase, its own name said as "this creature", one a matcher arm reads whole? */
export const wholePhraseRead = (text) => WHOLE_PHRASES.some(re => re.test(text)) || WHOLE_COMPOUNDS.some(re => re.test(text)) ||
  isMagecraftTrigger(text) || !!entryBatchShapeOf(text) || !!leaveBatchShapeOf(text) || !!attackDeclarationOf(text) || !!activationTriggerOf(text) ||
  /^whenever you attack with this creature and another legendary creature$/i.test(text) || OPPONENT_ATTACKS_YOU_RE.test(text);

export const triggerEventOf = (condition) => {
  const text = String(condition || '');
  for (const [re, event] of EVENT_PATTERNS) {
    if (re.test(text)) return event;
  }
  return null;
};

/**
 * 0.6.0 E8c — the events a condition listens for, plural. "When this
 * creature enters or dies" (Chaos Defiler) is one trigger on TWO events;
 * triggerEventOf's first-match order classified it as 'dies' only, so the
 * enters half never fired. Only the printed compound is special-cased —
 * generalising "or" over arbitrary conditions would guess.
 */
// EDHREC cluster 108 — the ordinal words an "Nth counter" trigger prints.
const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, twentieth: 20 };

const ENTERS_AND_CAST_RE = /^(when (?:this \w+|.+?) enters) and (whenever you cast\b.*\bspells?\b.*)$/i;

/**
 * EDHREC cluster 145 — a cast qualifier on the spell's numbers: "a creature
 * spell with power 5 or greater" (Monstrous Vortex), "with mana value 3 or
 * less", "with mana value 4, 5, or 6" (Kozilek's Unsealing). The spell's
 * printed numbers are read; a star reads as no number.
 */
export const castStatQualifierOf = (trigger) => {
  const m = String(trigger || '').match(/\bspells?\s+with\s+(power|toughness|mana value)\s+(\d+(?:,\s*\d+)*,?\s+or\s+(?:\d+|greater|less))\b/i);
  if (!m) return null;
  const stat = m[1].toLowerCase(), range = m[2].match(/^(\d+)\s+or\s+(greater|less)$/i);
  if (range) return { stat, test: n => (range[2].toLowerCase() === 'greater' ? n >= Number(range[1]) : n <= Number(range[1])) };
  const allowed = m[2].match(/\d+/g).map(Number);
  return { stat, test: n => allowed.includes(n) };
};

// "When this creature enters and whenever you fully unlock a Room": two
// conditions of one ability, each heard on its own events (CR 603.2). "It" in
// the second half is the permanent the first half names.
const AND_WHEN = /,? and (?=(?:when(?:ever)?|at the beginning) )/i;
const triggerHalvesOf = (text) => {
  if (!AND_WHEN.test(text) || ENTERS_AND_CAST_RE.test(text) || WHOLE_COMPOUNDS.some(re => re.test(text))) return null;
  return text.split(AND_WHEN).map((half, i) => i ? half.replace(/^(when(?:ever)?) it(?= )/i, '$1 this creature').replace(/\bsacrifice it$/i, 'sacrifice this creature').replace(/^w/, 'W') : half);
};
const patternEventsOf = (text) => {
  // EDHREC cluster 409 — the batch forms (battlefieldBatch.js). A riderless
  // "one or more … enter" is the entry batch's; with "This ability triggers
  // only once each turn" it stays the etb event's — the matcher reads the rider.
  if (entryBatchShapeOf(text)) return ['etb', 'enteredBatch'];
  // EDHREC cluster 422 — a death batch is the dies event's too: with "This
  // ability triggers only once each turn" it stays there (Homicide
  // Investigator); without, it is the batch's (The Skullspore Nexus).
  if (leaveBatchShapeOf(text)) return leaveBatchShapeOf(text).died ? ['dies', 'leftBatch'] : ['leftBatch'];
  // EDHREC cluster 122 — Trouble in Pairs: an opponent attacking you with two
  // or more creatures, drawing their second card, casting their second spell.
  if (/^whenever an opponent attacks you with two or more creatures, draws their second card each turn, or casts their second spell each turn$/i.test(text)) return ['playerAttack', 'draw', 'cast'];
  if(HOST_DEPARTURE_RETURN.test(text))return ['leavesBattlefield'];
  if(isMagecraftTrigger(text))return ['cast','spellCopied'];
  // EDHREC cluster 396 — "Whenever you copy an instant spell" (Kalamax).
  if(/^whenever you copy an? (?:instant|sorcery|instant or sorcery) spell$/i.test(text))return ['spellCopied'];
  if(/^whenever you create or sacrifice a token$/i.test(text))return ['tokenCreated','sacrificed'];
  // EDHREC cluster 434 — Wedding Ring: an opponent who controls an artifact
  // with that name, drawing or gaining life on their own turn.
  { const ring = /^whenever an opponent who controls an artifact named .+? (draws a card|gains life) during their turn$/i.exec(text);
    if (ring) return [/^draws/i.test(ring[1]) ? 'draw' : 'lifeGained']; }
  // EDHREC cluster 429 — All Will Be One: counters its controller puts on a
  // permanent, or on a player (playerCountersPlaced, mutations.js).
  if (/^whenever you put one or more counters on a permanent or player$/i.test(text)) return ['countersPlaced', 'playerCountersPlaced'];
  // EDHREC cluster 556 — "Whenever you get one or more {E}" (Aether Revolt,
  // Fabrication Module), and Brotherhood Scribe's "during your turn".
  if (/^whenever you get one or more \{E\}(?: during your turn)?$/i.test(text)) return ['playerCountersPlaced'];
  // EDHREC cluster 165 — Tergrid: an opponent's sacrifice or discard.
  if (/^whenever an opponent sacrifices a nontoken permanent or discards a permanent card$/i.test(text)) return ['sacrificed', 'discard'];
  // EDHREC cluster 290 — "At the beginning of each of your main phases" (Frontier Siege's Khans): both of them.
  if (/^at the beginning of each of your main phases$/i.test(text)) return ['firstMain', 'secondMain'];
  if (/^whenever this creature attacks or becomes the target of a spell an opponent controls$/i.test(text)) return ['attack', 'becameTarget'];
  // EDHREC — Goldspan Dragon: "Whenever this creature attacks or becomes the
  // target of a spell" is one trigger on two events. First-match order read
  // it as becameTarget only, so the ATTACK half reached the stack unstamped
  // (the attack event's self-verb anchor found it) and fell to the enactor
  // four times in the round-2 showcase pod while the target half was served.
  // The subject is left to the scope gate, as "enters or attacks" is.
  if (/^whenever .+? attacks or becomes the target of a spell(?: or ability)?$/i.test(text)) return ['attack', 'becameTarget'];
  // EDHREC cluster 440 — a blocker's own trigger: "Whenever this creature
  // blocks" (Shield Sphere) and "… blocks a creature" (Wall of Frost), one
  // event per blocker when blocks are declared (combatDeclarations.js).
  if (/^whenever this creature blocks(?: a creature)?$/i.test(text)) return ['block'];
  // EDHREC cluster 478 — and by its name ("Whenever Brimaz blocks a creature").
  { const named = String(text).match(/^[Ww]henever ([A-Z][^,]*?) blocks(?: a creature)?$/);
    if (named && !/^(?:A|An|Another|Each|One)\b/.test(named[1])) return ['block']; }
  // EDHREC cluster 252 — bushido: "Whenever this creature blocks or becomes blocked".
  if (/^whenever (?:this creature|[^,]+?) blocks or becomes blocked$/i.test(text)) return ['block', 'becomesBlocked'];
  // EDHREC cluster 125 — Giggling Skitterspike: "Whenever this creature
  // attacks, blocks, or becomes the target of a spell".
  if (/^whenever (?:this creature|.+?) attacks, blocks, or becomes the target of a spell$/i.test(text)) return ['attack', 'block', 'becameTarget'];
  // EDHREC cluster 561 — Haunt's linked-creature-dies triggers (engine/haunt.js).
  if (/^when this creature enters or the creature it haunts dies$/i.test(text)) return ['etb', 'hauntedDies'];
  if (/^when the creature this card haunts dies$/i.test(text)) return ['hauntedDies'];
  if (/\benters(?: the battlefield)? or (?:dies|is put into a graveyard from the battlefield)\b/i.test(text)) return ['etb', 'dies'];
  // EDHREC cluster 350 — the God-Eternals: a death, or leaving to exile.
  if (/\bdies or is put into exile from the battlefield\b/i.test(text)) return ['dies', 'leavesBattlefield'];
  // 0.6.0 E11a — Kroxa and Kunoros: "enters or attacks" is one trigger on
  // two events; first-match order classified it attack-only, so the etb
  // half never matched at resolution.
  if (/\benters or attacks\b/i.test(text)) return ['etb', 'attack'];
  // EDHREC cluster 539 — "Whenever Tivit enters or deals combat damage to a
  // player": one trigger on two events, the same way.
  if (/^when(?:ever)? (?:this creature|[^,]+?) enters or deals combat damage to a player$/i.test(text)) return ['etb', 'combatDamageToPlayer'];
  // EDHREC cluster 209 — "When this creature enters or is turned face up".
  if (/\benters or is turned face up\b/i.test(text)) return ['etb', 'turnedFaceUp'];
  // EDHREC cluster 215 — "When this creature enters or becomes monstrous".
  if (/\benters or becomes monstrous\b/i.test(text)) return ['etb', 'becameMonstrous'];
  // EDHREC cluster 534 — "Whenever this creature enters or transforms into Huntmaster of the Fells".
  if (/^when(?:ever)? this creature enters or transforms into .+$/i.test(text)) return ['etb', 'transformed'];
  // "When this creature transforms into Blightsower Thallid or dies".
  if (/^when(?:ever)? this creature transforms into .+ or dies$/i.test(text)) return ['transformed', 'dies'];
  // EDHREC — Orcish Bowmasters: "When this creature enters and whenever an
  // opponent draws a card except the first one they draw in each of their
  // draw steps" — one trigger on two events, each half with its own scope
  // (the matcher's `entersOrOpponentDraw` arm reads them).
  if (/^when this creature enters and whenever an opponent draws a card except the first one they draw in each of their draw steps$/i.test(text)) return ['etb', 'draw'];
  // 0.7.15 ZH — Cityscape Leveler prints "When you cast this spell AND
  // whenever this creature attacks": one trigger on two events, and the
  // first-match order below classified it cast-only. So the ATTACK half never
  // matched, the stack item went unstamped, and the card's only readable
  // ability fell to the enactor — while the CAST half had no subject branch on
  // the bus to reach at all. Both halves were dead. The corpus's one printing
  // of this compound; special-cased for the same reason as its neighbours.
  if (/\bcast this spell\b[^.]{0,40}?\band\b[^.]{0,40}?\battacks\b/i.test(text)) return ['cast', 'attack'];
  // EDHREC cluster 145 (review) — Up the Beanstalk: "When this enchantment
  // enters and whenever you cast a spell with mana value 5 or greater".
  if (ENTERS_AND_CAST_RE.test(text)) return ['etb', 'cast'];
  const one = triggerEventOf(text);
  return one ? [one] : [];
};

const heardAs = new Map();
const ONE_BY_ONE = ['etb', 'landfall', 'dies', 'leavesBattlefield', 'damageDealt', 'damageReceived', 'becameTarget', 'untapped', 'becameTapped', 'block', 'becomesBlocked'];
/**
 * How a phrase is heard: `parts`, the single triggers a compound one is asked
 * as; `read`, the events the reader (triggerReading.js) names for a wording no
 * pattern above knows; and `events`, all of them together. A phrase the
 * patterns already place keeps their answer.
 */
// A verb names the events that may tell it; `all` of them when it is two halves.
const delivered = (verb, events) => verb.events[verb.all ? 'every' : 'some'](e => events.includes(e));
const hearingOf = (text) => {
  const known = heardAs.get(text);
  if (known) return known;
  const reading = readTriggerPhrase(text), patterns = patternEventsOf(text), verbs = reading.clauses.flatMap(c => c.verbs);
  const whole = wholePhraseRead(text);
  const agree = whole || verbs.every(v => delivered(v, patterns)) && patterns.every(e => verbs.some(v => v.events.includes(e))) &&
    // "One or more" on an event told object by object would be a trigger for each.
    !(reading.many && patterns.every(e => ONE_BY_ONE.includes(e)));
  const halves = triggerHalvesOf(text), parts = halves || (!reading.unread && !agree ? reading.parts : null);
  let heard = { parts: null, read: null, events: patterns, whole };
  if (parts) {
    const each = parts.map(part => hearingOf(part).events);
    if (each.every(events => events.length)) heard = { parts, read: null, events: [...new Set(each.flat())] };
  } else if (!reading.unread && !agree && reading.hears) heard = { parts: null, read: reading.hears, events: reading.hears, many: reading.many };
  if (heardAs.size > 20000) heardAs.clear();
  heardAs.set(text, heard);
  return heard;
};
export const triggerEventsOf = (condition) => hearingOf(String(condition || '')).events;
/** Is this a wording no pattern of the bus knows, so that only the reader can say it was heard? */
export const heardByReader = (condition) => { const { read, parts } = hearingOf(String(condition || '')); return !!(read || parts); };

/**
 * Whose events does this condition listen to?
 *   'self'     — "When ~ enters/dies/attacks"
 *   'ownSide'  — "another creature you control dies"
 *   'opponent' — "an opponent casts a spell"
 *   'any'      — "whenever a creature dies"
 */
// EDHREC cluster 141 — a damage condition's SUBJECT half: "whenever a
// creature you control deals combat damage to an opponent" is a trigger on
// your creatures; the opponent is who was hit, which the damage arm of
// triggerMatches reads off the event. Reading the whole sentence scoped
// Coastal Piracy and Kediss to the opponents' creatures.
export const damageSubjectOf = (condition) => {
  const text = String(condition || '');
  const m = text.match(/^(when(?:ever)?\s+.+?)\s+(?:deals?\b[^.]*?\bdamage\b|is dealt\b)/i);
  return m ? m[1] : text;
};
// "Whenever you cast a spell that targets this creature": the spell is any
// spell, and "creature", "you control" or "an opponent" after "that targets"
// are said of its target (engine/triggerChecks.js asks them).
const spokenOf = (condition) => damageSubjectOf(condition).replace(/(\bspells?) (?:that targets?|with|whose) .*$/i, '$1');

/**
 * The words of a trigger nobody enforces, or '' when every one is read: the
 * phrase is one a matcher arm takes whole, or engine/triggerReading.js reads it
 * and each of its events is one the bus delivers for it. The keyword modules
 * write their own trigger strings, and a trigger with no event here belongs to
 * the reader that named its shape.
 */
export const unreadTriggerWords = (ability, card = null) => {
  if (ability?.kind !== 'triggered' || ability.reflexive || !ability.trigger) return '';
  const text = String(ability.trigger), { events, parts } = hearingOf(text), reading = readTriggerPhrase(text, card);
  if (wholePhraseRead(reading.text) || wholePhraseRead(text.trim())) return '';
  if (phraseOfItsOwn(card, ability)) return '';
  if (parts) return parts.map(trigger => unreadTriggerWords({ ...ability, trigger }, card)).find(Boolean) || '';
  if (reading.unread) return reading.unread;
  if (!events.length) return text;
  if (reading.many && !reading.hears && events.every(e => ONE_BY_ONE.includes(e)) && !ability.oncePerTurn) return text;
  const verbs = reading.clauses.flatMap(c => c.verbs);
  const deaf = verbs.find(v => !delivered(v, events));
  if (deaf) return deaf.words;
  return events.every(e => verbs.some(v => v.events.includes(e))) ? '' : text;
};

// Only an ability word or a flavour name and its dash may stand before the
// "When" (CR 207.2c); anything else there says when, and nobody reads it. A
// name is printed Like This; an ability word of several words, like this.
const ABILITY_WORDS = /^(?:council['’]s dilemma|fateful hour|fathomless descent|join forces|max speed|pack tactics|secret council|seek out|spell mastery|strange new worlds|tempting offer|will of the (?:council|planeswalkers))$/i;
const LIMITING = /(?<![-\p{L}])(?:only|unless|except|until|while|during|if|as long as|never|once)(?![-\p{L}])/iu;
const SMALL_WORD = /^(?:an?|the|of|in|on|to|and|or|for|from|with|at|by|is|it|as|into|than|be|but|nor|upon|vs|de|la|du)$/;
const BEFORE_WHEN = /^(?:(?:• ?)?[^—]{1,60} — )?(?:(?:as long as|if|while|during|unless|only|once|except|after|before)\b[^.—"“]*?, )?(?=(?:when|whenever|at the beginning)\b)/i;
const onlyAName = words => ABILITY_WORDS.test(words) || !LIMITING.test(words) && !words.split(/\s+/).slice(1).some(w => /^\p{Ll}/u.test(w) && !SMALL_WORD.test(w));
const wordsBefore = ({ kind, raw, trigger }) => {
  const at = kind === 'triggered' && raw && trigger ? raw.toLowerCase().indexOf(trigger.toLowerCase()) : 0;
  // A trigger told in other words than the card's (its own name for "this creature") is looked for by its "When".
  const lead = at < 0 ? BEFORE_WHEN.exec(raw)?.[0] || '' : raw?.slice(0, at) || '';
  const said = /^(?:(?:• ?)?([^—]{1,60}) — )?(?:when(?:ever)? )?$/i.exec(lead);
  return said && (!said[1] || onlyAName(said[1])) ? '' : lead.trim();
};
// "Whenever …, except the first one each turn, …": the comma did not end what it says of its event.
const wordsAfter = ({ kind, effectText }) => (kind === 'triggered' && /^(?:except|unless|other than|but|only)\b[^,.]*/i.exec(effectText || '')?.[0]) || '';
const latchesByPhrase = (trigger, card) => / for the first time /i.test(trigger) &&
  readTriggerPhrase(trigger, card).clauses.some(clause => clause.conds.some(c => c.latch || c.of?.some(o => o.latch)));

/**
 * A compiled trigger with its phrase settled (`overlooked`: words of its "if"
 * nobody enforces): the ability as it is when every
 * word is read, with the card's own name said as "this creature" when only that
 * lets it be read, and otherwise UNREAD — no effect of it is carried out on its
 * own (CR 603.1), and `unreadTrigger` keeps the words nobody enforces.
 */
export const settleTrigger = (ability, card, overlooked = '') => {
  const around = wordsBefore(ability) || wordsAfter(ability) || overlooked, left = unreadTriggerWords(ability, card) || around;
  // "For the first time each turn" of its own event is the once-a-turn latch.
  if (!left) return !ability.oncePerTurn && ability.trigger && latchesByPhrase(ability.trigger, card) ? { ...ability, oncePerTurn: true } : ability;
  const plain = readTriggerPhrase(ability.trigger, card).text;
  if (!around && plain !== ability.trigger && !unreadTriggerWords({ ...ability, trigger: plain }, card)) return { ...ability, trigger: plain };
  return unreadAbility(ability, left);
};

// "Whenever a creature dies or a creature card is put into a graveyard from a
// library" (Dreadhound): two events, and one of them is read. Either half
// triggers on its own (CR 603.2), so the known one stands without the other —
// unless words of one bind both ("during", "for the first time"), or what
// follows the "or" has no event of its own ("a player or planeswalker with …").
const EVENT_VERB = /\b(?:is|are|becomes?|enters?|leaves?|dies|attacks?|blocks?|casts?|activates?|cycles?|plays?|puts?|deals?|draws?|discards?|sacrifices?|mutates?|transforms?|solves?|taps?|untaps?|mills?)\b/i;
const SAID_OF_BOTH = /\b(?:during|while|until|unless|if|first|second|third|each turn|this turn|this combat|one or more|isn['’]t blocked)\b/i;
/** The half of an "X or Y" trigger that is read, and the other as a trigger of its own; null when there is no such half. */
export const understoodHalf = (ability, card) => {
  const said = readTriggerPhrase(ability.trigger, card).text, first = /^(?:when(?:ever)?|at) /i.exec(said)?.[0];
  if (!first || ability.oncePerTurn || SAID_OF_BOTH.test(said) || !unreadTriggerWords(ability, card)) return null;
  const read = trigger => !unreadTriggerWords({ ...ability, trigger }, card);
  for (const m of said.matchAll(/,? (?:or|and(?= when(?:ever)? )) /gi)) {
    let a = said.slice(0, m.index), b = said.slice(m.index + m[0].length);
    const verb = EVENT_VERB.exec(a.slice(first.length)), own = EVENT_VERB.exec(b);
    if (!own) continue;
    if (!/^when(?:ever)? /i.test(b)) {
      // One verb for two subjects, or one object for two verbs ("When you cast or cycle this card").
      if (!verb && !/^at /i.test(first)) a = `${a} ${b.slice(own.index)}`.replace(/\byou becomes\b/i, 'you become');
      else if (/\b(?:casts?|cycles?|plays?|sacrifices?|discards?)$/i.test(a)) a += b.slice(own.index + own[0].length);
      b = (own.index === 0 && verb ? first + a.slice(first.length, first.length + verb.index) : first) + b;
    }
    if (read(a) !== read(b)) return read(a) ? { trigger: a, other: b } : { trigger: b, other: a };
  }
  return null;
};

// What an unread trigger keeps: which ability it is, where it stands on its
// card, and what may still say no to it. Everything a reader made of its
// effect goes with the effect. This names what stays, so a field some reader
// adds one day cannot outlive the modes or targets it speaks of.
const KEPT_WHEN_UNREAD = ['id', 'source', 'raw', 'kind', 'timing', 'trigger', 'effectText', 'keyword', 'scope', 'derived', 'commanderGrant', 'stage',
  'oncePerTurn', 'interveningIf', 'maxSpeed', 'infinity'];
const unreadAbility = (ability, words) => ({
  ...Object.fromEntries(KEPT_WHEN_UNREAD.filter(key => key in ability).map(key => [key, ability[key]])),
  costs: [], targetSpec: null, effects: [{ kind: 'unparsed', raw: ability.raw || ability.effectText || '' }], confidence: 'unparsed', unreadTrigger: words
});

export const triggerScopeOf = (condition, card) => {
  // EDHREC cluster 141 (review) — a turn qualifier is WHEN, not WHO: "whenever
  // you cast your first spell during each opponent's turn" (Alela) is your
  // cast; the turn gate in triggerMatches reads the phrase.
  // Whose spell or ability aims is not whose trigger it is: "whenever this
  // creature becomes the target of a spell an opponent controls" (Frost Titan)
  // is this creature's (triggerChecks.js asks who controls what targets it).
  const text = spokenOf(condition).replace(/\s*\bduring (?:your|each opponent['’]s|an opponent['’]s|their|each player['’]s) turns?\b/gi, '')
    .replace(/\b(becomes? the target of) .+?\b(?:an opponent controls|your opponents control|you control)$/i, '$1')
    // Nor is it whose planeswalker is attacked (Gahiji, Honored One).
    .replace(/(\battacks? .+?) or a planeswalker (?:an opponent controls|your opponents control)$/i, '$1');
  // 0.7.3 S3 — "whenever enchanted/equipped creature …" binds to the HOST
  // the listener is attached to, never to any creature that fits the noun.
  // Checked first: it is the most specific claim a condition can make.
  // "An enchanted creature you control" (Kestia, Ellivere) is any such creature, not a host of the listener.
  if (/\b(?<!\bdealt damage by |\ban |\banother )(?:enchanted|equipped)\s+(?:creature|permanent)\b/i.test(text)) return 'host';
  // 0.7.19 — the PLAYER-enchanting sibling (Maddening Hex's Curse). Checked
  // beside 'host' and ahead of everything else for the same reason: it is the
  // most specific claim the condition can make, and without it the generic
  // rules below fall through to 'any' — which fires the Curse for a spell cast
  // by ANYBODY, including the Aura's own controller.
  // "Whenever a creature attacks enchanted player" (Curse of Predation): the
  // actor is whoever attacks; whom they attack, the reader asks.
  if (/^whenever a creature attacks enchanted player$/i.test(text)) return 'any';
  if (/\benchanted\s+player\b/i.test(text)) return 'enchantedPlayer';
  // EDHREC cluster 383 — valiant: "whenever this creature becomes the target
  // of a spell or ability you control" — the "you control" is the spell's
  // (triggerMatches reads it), and the subject is this creature alone.
  if (/^when(?:ever)?\s+this\s+\w+\s+becomes the target of a spell or ability you control\b/i.test(text)) return 'self';
  // EDHREC cluster 549 — "whenever a creature attacks you or a planeswalker
  // you control" (Revenge of Ravens, Tamiyo's watch): the attacker is anyone's;
  // "you control" names the planeswalker attacked, which the attack observer
  // reads off the declaration's defender.
  if (/^whenever a creature attacks you or a planeswalker you control$/i.test(text)) return 'any';
  // "Whenever Kaalia attacks an opponent": the card alone, under any name it
  // calls itself; the opponent is who it does it to. (Who aims at it is the
  // event's own controller, so a target trigger keeps the words below.)
  const read = /\btarget\b/i.test(text) && !/\bbecomes the target of$/i.test(text) ? null : readTriggerPhrase(condition, card);
  if (read && !read.unread && read.clauses.length === 1 && read.clauses[0].subject.self && !read.clauses[0].subject.alts?.length && !read.clauses[0].subject.withOthers) return 'self';
  // "… becomes the target of a spell or ability an opponent controls": those
  // words are about the spell; the subject is still what the sentence starts
  // with, one's own permanent or this very card (CR 603.2).
  { const aimed = /^(.*?)\s+becomes the target of a spell(?: or ability)? an opponent controls$/i.exec(text);
    if (aimed) return /\byou control\b/i.test(aimed[1]) ? 'ownSide' : /^whenever an? /i.test(aimed[1]) ? 'any' : 'self'; }
  if (/\bopponent\b|\banother player\b/i.test(text)) return 'opponent';
  if (/\byou control\b|\bunder your control\b/i.test(text)) return 'ownSide';
  // 0.7.15 ZH — "when you cast THIS SPELL" names the listener, not a side.
  // The "when you <verb>" rule below reads it as ownSide, which for a compound
  // whose other half is "whenever this creature attacks" is the wrong answer
  // to both halves: the subject gate never runs, so the trigger matches for
  // anything either player casts. "This spell" is a self reference exactly as
  // "this creature" is, and is checked ahead of the rule that swallowed it.
  if (/\bwhen(?:ever)?\s+you\s+cast\s+this\s+spell\b/i.test(text)) return 'self';
  // EDHREC cluster 131 — "whenever the Ring tempts you" is the listener's own seat.
  if (/\bthe ring tempts you\b/i.test(text)) return 'ownSide';
  // 0.6.2 audit — "whenever YOU discard a creature card" (Wharf Infiltrator)
  // is your side, not anybody's. Without this it fell to 'any' and fired on
  // the opponent's discards too, which is a trigger the card does not have.
  if (/\bwhen(?:ever)?\s+you\s+\w+/i.test(text)) return 'ownSide';

  const cardName = String(card?.name || '').split(' // ')[0];
  const shortName = cardName.split(',')[0];
  // EDHREC cluster 131 — an epithet name ("Samwise the Stouthearted") says
  // its first name in its own text ("When Samwise enters"); a legendary "X of
  // Y" too ("Galadriel of Lothlórien" says "Galadriel").
  const epithet = shortName.split(/\s+the\s+/i)[0];
  const firstName = /legendary/i.test(card?.typeLine || '') ? epithet.split(/\s+of\s+/i)[0] : epithet;
  const selfRe = new RegExp(
    `when(?:ever)?\\s+(?:${escapeRe(cardName)}|${escapeRe(shortName)}|${escapeRe(firstName)}|this\\s+\\w+)\\b`, 'i');
  // "This creature or another creature dies" is the listener's and everyone
  // else's: the matcher's own arm answers for the listener.
  if (cardName && selfRe.test(text)) return new RegExp(`${selfRe.source}\\s+(?:and\\/)?or\\s+(?:another|an?|one or more)\\b`, 'i').test(text) ? 'any' : 'self';

  return 'any';
};

const escapeRe = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "another creature" excludes the listener itself — UNLESS the compound
 * names the listener first ("this creature dies OR another artifact…",
 * Scrap Trawler): there the self half is explicit. 0.6.0 E11b. */
const excludesSelf = (condition, card = null) => {
  const text = String(condition || '');
  if (/(?:dies|enters|attacks)\s+or\s+another\b/i.test(text)) return false;
  // EDHREC cluster 131 — "Whenever Frodo Baggins or another legendary
  // creature you control enters": the named source is the first half.
  const named = /^when(?:ever)?\s+(.+?)\s+or\s+another\b/i.exec(text);
  if (named && card && namesCard(named[1], card)) return false;
  // EDHREC cluster 341 — and the batch's "one or more other creatures"
  // (Celes, Rune Knight): its own entry is not among them.
  return /\banother\b|\bone or more other\b/i.test(text);
};

/**
 * Subject type gate: "whenever another CREATURE dies" must not fire on a land.
 * Only a handful of type words appear in trigger conditions; anything else is
 * left unconstrained rather than guessed at.
 */
const SUBJECT_TYPES = ['creature', 'artifact', 'enchantment', 'land', 'planeswalker'];

export const attackingSubtypeOf = (condition) => {
  const m = String(condition || '').match(/^whenever (?:a|an|another) ([\w'-]+) you control attacks$/i);
  return m && !SUBJECT_TYPES.includes(m[1].toLowerCase()) ? m[1] : null;
};

// EDHREC cluster 165 — a discard clause's qualifier ("a creature card", "a
// noncreature, nonland card", "a permanent card"): every negation refuses,
// the positive words take any ("or") or all of them. Shared with the discard
// observer in events.js.
export const discardQualifierOk = (qualifier, subject) => {
  const q = String(qualifier || '').trim().toLowerCase();
  if (!q || q === 'card') return true;
  const tl = String(subject?.typeLine || '').toLowerCase();
  const negated = [...q.matchAll(/\bnon-?(creature|land|artifact|enchantment|instant|sorcery|planeswalker|legendary)\b/g)].map(m => m[1]);
  if (negated.some(t => new RegExp(`\\b${t}\\b`).test(tl))) return false;
  const positive = q.replace(/\bnon-?\w+\b/g, ' ').split(/[\s,]+/).filter(w => ['creature', 'land', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'permanent', 'legendary'].includes(w));
  if (positive.includes('permanent')) return /\b(artifact|creature|enchantment|land|planeswalker|battle)\b/.test(tl);
  return !positive.length || (/\bor\b/.test(q) ? positive.some(t => new RegExp(`\\b${t}\\b`).test(tl)) : positive.every(t => new RegExp(`\\b${t}\\b`).test(tl)));
};

/** EDHREC cluster 531 — a cast trigger that asks for a legendary spell. */
export const LEGENDARY_CAST_RE = /\bcasts? an? legendary spell\b/i;
const CAST_TYPE = '(?:artifact|creature|enchantment|instant|sorcery|planeswalker|battle|land)';
const CAST_TYPE_LIST = new RegExp(`\\bcasts? an? ((?:${CAST_TYPE}, )+(?:or|and) ${CAST_TYPE}|${CAST_TYPE} or ${CAST_TYPE}) spell\\b`, 'i');
/** EDHREC cluster 163 — the card types a cast trigger lists, or null. */
export const castTypeListOf = (trigger) => {
  const m = String(trigger || '').match(CAST_TYPE_LIST);
  return m ? m[1].toLowerCase().split(/,\s*(?:or\s+|and\s+)?|\s+or\s+/).map(t => t.trim()).filter(Boolean) : null;
};

export const subjectTypeOf = (condition) => {
  // EDHREC cluster 141 — a damage condition's type word belongs to its
  // subject half: Phyrexian Obliterator's "a source deals damage to this
  // creature" is any source, not a creature.
  const text = lower(spokenOf(condition));
  // 0.6.0 E11b — a compound trigger's SUBJECT type is the one after
  // "another" ("this creature dies or another ARTIFACT you control is put
  // into a graveyard", Scrap Trawler): the first type word in the text is
  // the self-noun's, and gating the observed subject on it refused every
  // non-creature artifact. The listener's own type always satisfies its
  // self half (an Artifact Creature includes 'artifact').
  const another = text.match(/\banother\s+([a-z]+)\b/);
  if (another && SUBJECT_TYPES.includes(another[1])) return another[1];
  return SUBJECT_TYPES.find(t => new RegExp(`\\b${t}\\b`).test(text)) || null;
};

// "Another creature or planeswalker you control": a thing of either type.
const TYPE_WORD = `(?:${SUBJECT_TYPES.join('|')})`;
const TYPE_LIST = new RegExp(`\\b${TYPE_WORD}(?:(?:,? or |, )(?:another |an? )?${TYPE_WORD})+\\b`);
const subjectTypesOf = (condition) => { const list = lower(spokenOf(condition)).replace(/\bthis \w+/g, '~').match(TYPE_LIST); return list ? SUBJECT_TYPES.filter(t => list[0].includes(t)) : [subjectTypeOf(condition)].filter(Boolean); };

/**
 * Does one compiled triggered ability fire for this event?
 * ctx: { controller, subjectController, subject }
 */
// "At the beginning of your upkeep, if you control three or more artifacts, …"
// whose condition was read with the effect it stands before: it is asked as
// the event happens all the same (CR 603.4), and again as the effect resolves.
// Conditions on the table only; how the card was cast is its effect's to ask.
const ASKED_TWICE = [undefined, 'creaturePower', 'differentPowersAtLeast', 'controlCommander', 'selfTapped', 'graveyardCount', 'handAtLeast', 'sourceNoCounters'];
export const leadingIfHolds = (ability, card, state, controller) => {
  const first = ability?.effects?.[0];
  if (!state || first?.kind !== 'conditional' || first.live || first.otherwise?.length || !ASKED_TWICE.includes(first.condition?.kind) ||
    !/^if\b/i.test(ability.effectText || '') || !/^if\b/i.test(first.raw || '')) return true;
  return evaluateCondition(state, first.condition, controller, card);
};

export const interveningConditionHolds = (ability, ctx = {}) => {
  if (!ability?.interveningIf) return true;
  // EDHREC cluster 409 — Celes, Rune Knight: "if one or more of them entered
  // from a graveyard or was cast from a graveyard" — the batch it heard.
  if (ability.interveningIf.kind === 'batchFromGraveyard') {
    const shape = entryBatchShapeOf(ability.trigger);
    return !!shape && batchFromGraveyard(qualifyingBatch(shape, ctx.entered ?? ctx.payload?.entered, ctx.sourceCard));
  }
  // EDHREC cluster 131 — "if you chose a creature other than ~ as your
  // Ring-bearer": a creature was chosen this time, and not this one.
  if (ability.interveningIf.kind === 'ringBearerOther') {
    const chosen = ctx.chosenId ?? ctx.payload?.chosenId ?? null;
    return !!chosen && chosen !== ctx.sourceCard?.instanceId;
  }
  // EDHREC cluster 240 — a permanent's gift: the cast's promise on the entering object.
  if(ability.interveningIf.kind==='giftPromised')return !!(ctx.subject||ctx.sourceCard)?.giftPromised;
  // EDHREC cluster 332 — "if it was kicked" (Skyclave Relic): the cast's kick on the entering object.
  if(ability.interveningIf.kind==='subjectKicked')return !!(ctx.subject||ctx.sourceCard)?.isKicked;
  // "if you cast it", "if it was cast" (Tiamat, Wedding Ring): the entry's own stamp.
  if(ability.interveningIf.kind==='subjectWasCast')return !!(ctx.subject||ctx.sourceCard)?.wasCast;
  // EDHREC cluster 537 — "with its {R} kicker" and "kicked twice": the kickers the cast paid, by cost.
  if(ability.interveningIf.kind==='subjectKickedWith')return ((ctx.subject||ctx.sourceCard)?.kickedWith||[]).includes(ability.interveningIf.cost);
  if(ability.interveningIf.kind==='subjectKickedTwice')return ((ctx.subject||ctx.sourceCard)?.kickedWith||[]).length>=2;
  // EDHREC cluster 239 — Evercoat Ursine: "if there are cards exiled with it".
  if(ability.interveningIf.kind==='hiddenCardsExist')return hiddenCardsOf(ctx.state,(sourceForCondition(ctx)||ctx.sourceCard)?.instanceId).length>0;
  if(ability.interveningIf.kind==='echo')return (ctx.sourceCard?.controlledSinceUpkeep??0)>=(ctx.state?.upkeepsBegun?.[ctx.controller]||1)-1;
  if(ability.interveningIf.kind==='departedCounters')return Object.keys(normalizeCounters(ctx.subjectLastKnown||ctx.subject)).length>0;
  // EDHREC cluster 367 — "if it had a -1/-1 counter on it" (Blowfly Infestation).
  if(ability.interveningIf.kind==='departedCounterType')return (Number(normalizeCounters(ctx.subjectLastKnown||ctx.subject)[ability.interveningIf.counterType])||0)>0;
  // EDHREC cluster 167 — the creature the event named, as it was: Unstoppable
  // Slasher's "if it had no counters on it", Wilhelt's "if it didn't have
  // decayed", Massacre Girl's "if its toughness was less than 1", and
  // Chainer's "if you didn't cast it from your hand" (the entry's stamp).
  // EDHREC cluster 168 — Liberator: the mana the cast spent, against the source's power now.
  if(ability.interveningIf.kind==='manaSpentAbovePower'){
    const spent=Number(ctx.subject?.castManaSpent),source=sourceForCondition(ctx);
    return Number.isFinite(spent)&&!!source&&!!ctx.state&&spent>effectiveStats(ctx.state,source).power;
  }
  // EDHREC cluster 553 — increment: more than the source's power or its
  // toughness, as it is now (the lesser of the two decides).
  if(ability.interveningIf.kind==='manaSpentAbovePowerOrToughness'){
    const spent=Number(ctx.subject?.castManaSpent),source=sourceForCondition(ctx),live=source&&ctx.state?findPermanent(ctx.state,source.instanceId)?.card:null;
    if(!Number.isFinite(spent)||!live)return false;
    const stats=effectiveStats(ctx.state,live);
    return spent>(Number(stats.power)||0)||spent>(Number(stats.toughness)||0);
  }
  // EDHREC cluster 541 — The Emperor of Palamecia: "if at least four mana was
  // spent to cast it" (a cast that never said how much reads as none).
  if(ability.interveningIf.kind==='manaSpentAtLeast'){
    const spent=Number(ctx.subject?.castManaSpent);
    return Number.isFinite(spent)&&spent>=ability.interveningIf.min;
  }
  if(ability.interveningIf.kind==='departedNoCounters')return !!(ctx.subjectLastKnown||ctx.subject)&&Object.keys(normalizeCounters(ctx.subjectLastKnown||ctx.subject)).length===0;
  if(ability.interveningIf.kind==='subjectLacksKeyword'){const s=ctx.subjectLastKnown||ctx.subject;return !!s&&!hasKeyword(s,ability.interveningIf.keyword);}
  if(ability.interveningIf.kind==='subjectHasKeyword'){const s=ctx.subjectLastKnown||ctx.subject,kw=ability.interveningIf.keyword;
    return !!s&&(hasKeyword(s,kw)||(s.keywords||[]).some(k=>String(k).toLowerCase()===kw)||new RegExp(`(?:^|\\n)${kw}\\b`,'i').test(s.rulesText||''));}
  // EDHREC cluster 230 — Young Hero Role: the attacking host as it is now.
  if(ability.interveningIf.kind==='subjectToughnessAtMost'){
    const live=ctx.subject&&ctx.state?findPermanent(ctx.state,ctx.subject.instanceId)?.card:null;
    return !!live&&effectiveStats(ctx.state,live).toughness<=ability.interveningIf.max;
  }
  // EDHREC cluster 233 — ravenous: the X the entering creature was cast with.
  if(ability.interveningIf.kind==='entryXAtLeast'){
    const s=ctx.subject||ctx.sourceCard;
    return !!s&&(Number(s.entryX)||0)>=ability.interveningIf.min;
  }
  if(ability.interveningIf.kind==='subjectToughnessBelow'){
    const s=ctx.subjectLastKnown||ctx.subject;if(!s)return false;
    const counters=normalizeCounters(s),t=Number.isFinite(s.lastKnownToughness)?s.lastKnownToughness:(Number(s.toughness)||0)+(counters['+1/+1']||0)-(counters['-1/-1']||0);
    return t<ability.interveningIf.below;
  }
  // EDHREC cluster 237 — "if it's not suspected": the source as it is now.
  // EDHREC cluster 252 — renown's "if it isn't renowned", and "if it's renowned".
  if(ability.interveningIf.kind==='sourceNotRenowned'||ability.interveningIf.kind==='sourceRenowned'){
    const live=(ctx.state&&ctx.sourceCard?findPermanent(ctx.state,ctx.sourceCard.instanceId)?.card:null)||ctx.sourceCard;
    return !!live&&(ability.interveningIf.kind==='sourceRenowned')===!!live.renowned;
  }
  // EDHREC cluster 547 — Kytheon, Hero of Akros: "if Kytheon and at least two
  // other creatures attacked this combat" — the combat's own list of
  // attackers (attackers.js), this object among them.
  if(ability.interveningIf.kind==='attackedThisCombatWith'){
    const ledger=ctx.state?.attackedThisCombat,source=ctx.sourceCard;
    if(!ledger||!source||ledger.ordinal!==(ctx.state.combatOrdinal||1))return false;
    const own=r=>r.cardId===source.instanceId&&r.enteredAt===(source.enteredAt??null);
    return ledger.refs.some(own)&&ledger.refs.filter(r=>!own(r)).length>=ability.interveningIf.others;
  }
  // EDHREC cluster 547 — Grist, Voracious Larva: "if it entered from your
  // graveyard or you cast it from your graveyard" — the creature that entered:
  // where the entry event says it came from, or its cast stamp.
  if(ability.interveningIf.kind==='subjectFromYourGraveyard'){
    const from=ctx.from??ctx.payload?.from,entered=ctx.subject;
    return !!ctx.controller&&(from?.zone==='Graveyard'&&from.seat===ctx.controller||
      !!entered?.wasCast&&entered.castFromZone==='graveyard'&&(entered.owner??ctx.controller)===ctx.controller);
  }
  // EDHREC cluster 397 — "if you cast it from your hand" (Wakening Sun's Avatar): the entering object's cast stamp.
  if(ability.interveningIf.kind==='castFromHand'){
    const live=(ctx.state&&ctx.sourceCard?findPermanent(ctx.state,ctx.sourceCard.instanceId)?.card:null)||ctx.subject||ctx.sourceCard;
    return !!live?.wasCast&&(live.castFromZone??'hand')==='hand';
  }
  // EDHREC cluster 533 — Thousand-Faced Shadow's "if it's attacking": the source as it is now.
  if(ability.interveningIf.kind==='sourceAttacking'){
    const live=(ctx.state&&ctx.sourceCard?findPermanent(ctx.state,ctx.sourceCard.instanceId)?.card:null)||ctx.sourceCard;
    return !!live&&!!live.attacking;
  }
  // EDHREC cluster 395 — survival's "if this creature is tapped": the source as it is now.
  if(ability.interveningIf.kind==='sourceTapped'){
    const live=(ctx.state&&ctx.sourceCard?findPermanent(ctx.state,ctx.sourceCard.instanceId)?.card:null)||ctx.sourceCard;
    return !!live&&!!live.tapped;
  }
  // EDHREC cluster 395 — Lost Monarch of Ifnir: a hit of the turn's ledger by a creature of the type.
  if(ability.interveningIf.kind==='combatHitBySubtype'){
    const want=String(ability.interveningIf.subtype||'').toLowerCase();
    return (ctx.state?.combatPlayerDamageThisTurn||[]).some(hit=>hit.amount>0&&(hit.everyType||(hit.types||[]).some(t=>String(t).toLowerCase()===want)));
  }
  if(ability.interveningIf.kind==='selfNotSuspected'){
    const live=ctx.state&&ctx.sourceCard?findPermanent(ctx.state,ctx.sourceCard.instanceId)?.card:null;
    return !!live&&!live.suspected;
  }
  // EDHREC cluster 238 — "if evidence was collected": the entering object's cast stamp.
  if(ability.interveningIf.kind==='subjectEvidenceCollected')return !!(ctx.subject||ctx.sourceCard)?.evidenceCollected;
  // EDHREC cluster 257 — "if tribute wasn't paid": the entering object's stamp.
  if(ability.interveningIf.kind==='tributeNotPaid')return !(ctx.subject||ctx.sourceCard)?.tributePaid;
  // EDHREC cluster 227 — "if it was bargained": the entering object's cast stamp.
  if(ability.interveningIf.kind==='subjectBargained')return !!(ctx.subject||ctx.sourceCard)?.bargained;
  // EDHREC cluster 551 — "if it has mutate": the cast card prints it (engine/mutate.js).
  if(ability.interveningIf.kind==='subjectHasMutate')return !!ctx.subject&&hasMutate(ctx.subject);
  if(ability.interveningIf.kind==='subjectNotCastFromHand'){const s=ctx.subject;return !!s&&!(s.wasCast&&(s.castFromZone??'hand')==='hand');}
  // EDHREC cluster 300 — Preston, the Vanisher: the entering creature wasn't cast.
  if(ability.interveningIf.kind==='subjectNotCast'){const s=ctx.subject;return !!s&&!s.wasCast;}
  if(ability.interveningIf.kind==='sourceHasCounters')return Object.keys(normalizeCounters(sourceForCondition(ctx))).length>0;
  if(ability.interveningIf.kind==='sourceCounters')return (normalizeCounters(sourceForCondition(ctx))[ability.interveningIf.counterType]||0)>=ability.interveningIf.min;
  if(ability.interveningIf.kind==='boardTrigger')return boardTriggerConditionHolds(ability.interveningIf.condition,ctx,ability.interveningIf.params);
  // EDHREC cluster 223 — soulbond: both unpaired, and a partner to take.
  if(ability.interveningIf.kind==='soulbondSelf'||ability.interveningIf.kind==='soulbondOther')
    return !!ctx.state&&soulbondConditionHolds(ctx.state,ctx.sourceCard,ctx.controller,ability.interveningIf.kind==='soulbondSelf'?'self':'other',ctx.subject);
  if(['graft','evolve'].includes(ability.interveningIf.kind)){
    const original=ctx.sourceCard,found=findPermanent(ctx.state,original?.instanceId);
    const source=found&&!found.card.phasedOut&&(found.card.enteredAt??null)===(original?.enteredAt??null)?found.card:null;
    if(!source)return false;
    if(ability.interveningIf.kind==='graft')return normalizeCounters(source)['+1/+1']>0;
    const subject=ctx.subject,live=findPermanent(ctx.state,subject?.instanceId);
    const current=live&&!live.card.phasedOut&&!ctx.subjectLastKnown&&(live.card.enteredAt??null)===(subject?.enteredAt??null)?live.card:null;
    const known=ctx.subjectLastKnown;
    if(!current&&!known)return false;
    const a=effectiveStats(ctx.state,source),b=current?effectiveStats(ctx.state,current):{
      power:known.lastKnownPower??Number(known.power),toughness:known.lastKnownToughness??Number(known.toughness)};
    return b.power>a.power||b.toughness>a.toughness;
  }
  if (ability.interveningIf.kind==='linkedCastCard')return !!linkedCastCard(ctx.state,ctx.sourceCard||ctx.subject);
  if (ability.interveningIf.kind==='creatureDiedThisTurn')return !!ctx.state?.creatureDiedThisTurn;
  // EDHREC cluster 290 — a creature its controller controlled died this turn (the per-seat ledger, events.js).
  if (ability.interveningIf.kind==='creatureDiedUnderYouThisTurn')return (Number(ctx.state?.creatureDeathsBySeatThisTurn?.[ctx.controller])||0)>0;
  if (ability.interveningIf.kind === 'boardCondition') return evaluateCondition(ctx.state,ability.interveningIf.condition,ctx.controller,
    ability.interveningIf.ofSource ? sourceForCondition(ctx) || ctx.sourceCard : ctx.subject);
  if (ability.interveningIf.kind === 'isMonarch') return !!ctx.controller && ctx.state?.monarch === ctx.controller;
  // EDHREC — Boromir: "if no mana was spent to cast it". The cast event's
  // payload says whether the payment moved any mana (both cast paths stamp
  // it, manaPool.js manaSpentFor); a cast that never said — a bare push, or
  // sandbox mode — reads as unknown, and unknown refuses.
  if (ability.interveningIf.kind === 'noManaSpent') return (ctx.manaSpent ?? ctx.payload?.manaSpent) === false;
  // EDHREC cluster 392 — Alchemist's Talent: a Treasure's mana paid for the cast.
  if (ability.interveningIf.kind === 'treasureManaSpent') return (ctx.treasureManaSpent ?? ctx.payload?.treasureManaSpent) === true;
  // EDHREC cluster 61 — the additional-combat gates. Moraug's "if it's your
  // main phase" is the listener's controller's own main phase; Karlach's
  // "first combat phase of the turn" reads the combat ordinal progressPhase
  // keeps; Scourge of the Throne's "attacking the player with the most life
  // or tied for most life" reads the declaration's defender.
  if (ability.interveningIf.kind === 'yourMainPhase') return !!ctx.state && !!ctx.controller && ctx.state.activePlayer === ctx.controller &&
    ['main1', 'main2'].includes(normalizeStep(ctx.state.currentPhase));
  if (ability.interveningIf.kind === 'firstCombatOfTurn') return (ctx.state?.combatOrdinal || 1) === 1;
  // EDHREC cluster 542 — Paradox Haze's "first upkeep each turn": the upkeep
  // ordinal progressPhase keeps, so its own additional upkeep adds no third.
  if (ability.interveningIf.kind === 'firstUpkeepOfTurn') return isFirstUpkeep(ctx.state);
  if (ability.interveningIf.kind === 'attackingMostLife') {
    const defender = ctx.defender ?? ctx.payload?.defender;
    if (!ctx.state || !defender) return false;
    const seats = ability.interveningIf.opponentsOnly && ctx.controller ? opponentsOf(ctx.state, ctx.controller) : liveSeats(ctx.state);
    const most = Math.max(...seats.map(s => ctx.state[zoneKey(s, 'Life')] ?? 0));
    return (ctx.state[zoneKey(defender, 'Life')] ?? 0) >= most;
  }
  // EDHREC cluster 166 — Mangara: "if two or more of those creatures are
  // attacking you and/or planeswalkers you control" (a planeswalker's attack
  // names its controller as the defender).
  // Firemane Commando's "if none of those creatures attacked you" is `max: 0`.
  if (ability.interveningIf.kind === 'attackersAtYou') {
    const atYou = (ctx.attacks ?? ctx.payload?.attacks ?? []).filter(a => a.defender === ctx.controller).length;
    return ability.interveningIf.max != null ? atYou <= ability.interveningIf.max : atYou >= ability.interveningIf.min;
  }
  if (ability.interveningIf.kind === 'subjectHasMoreLands') {
    if (!ctx.state || !ctx.controller || !ctx.subjectController) return false;
    const lands = side => (ctx.state[zoneKey(side, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && /\bland\b/i.test(c.typeLine || '')).length;
    return lands(ctx.subjectController) > lands(ctx.controller);
  }
  return false;
};

// EDHREC cluster 233 — "attacks with another creature with greater power"
// (training): read as the attack triggers, after the whole declaration.
const trainingPartnerAttacks = (card, ctx) => {
  const state = ctx.state;
  if (!state || !card) return false;
  const field = state[zoneKey(ctx.controller, 'Battlefield')] || [];
  const self = field.find(c => c.instanceId === card.instanceId) || card;
  const power = effectiveStats(state, self).power;
  return field.some(c => c.instanceId !== card.instanceId && c.attacking && !c.phasedOut && effectiveStats(state, c).power > power);
};

export const triggerMatches = (ability, card, eventType, ctx = {}) => {
  if(ability?.keyword==='exalted'&&!(ctx.attackingAlone??ctx.payload?.attackingAlone))return false;
  if (!ability || ability.kind !== 'triggered') return false;
  // EDHREC cluster 365 — a Background's quoted trigger: each commander creature
  // its controller owns and controls has it, and "this creature" is that
  // commander (a self trigger listens for the commander as its subject).
  if (ability.scope === 'ownCommander') {
    // The commander that died of this event still had the ability (CR 603.10a).
    const hosts = ctx.state && ctx.controller ? ownCommanderCreatures(ctx.before || ctx.state, ctx.controller) : [];
    const own = /^(?:when|whenever) this creature\b/i.test(ability.trigger || '');
    return hosts.some(host => triggerMatches({ ...ability, scope: own ? 'self' : undefined }, host, eventType, ctx));
  }
  if (!(ability.grantedDamageTokens?eventType==='damageDealt':triggerEventsOf(ability.trigger).includes(eventType))) return false;
  const heard = hearingOf(String(ability.trigger || ''));
  if (heard.parts) return heard.parts.some(trigger => triggerMatches({ ...ability, trigger }, card, eventType, ctx));
  // "Whenever one or more creatures die", whoever controls them: the first
  // event of the batch carries them all (events.js asOneDeparture).
  if (eventType === 'leftBatch' && Array.isArray(ctx.all) && !/\bcontrols?\b/i.test(ability.trigger)) {
    if (!ctx.all.length) return false;
    ctx = { ...ctx, left: ctx.all };
  }
  // Every word of the phrase, asked as the event happens (engine/triggerChecks.js).
  // The arms below re-read a stacked trigger at resolution, when a condition
  // on the event is no longer asked.
  if (ctx.happening && !ability.unreadTrigger && !triggerReadingHolds(ability, card, eventType, ctx)) return false;
  // EDHREC cluster 409 — a batch trigger hears its batch once, however many
  // permanents it names entered or left together: its controller's, by the
  // printed qualifier, "other" never counting the listener itself. (A batch
  // only the reader words was counted by it above.)
  if (!heard.read) {
    const entry = entryBatchShapeOf(ability.trigger);
    // EDHREC cluster 533 — a once-each-turn trigger that reads its batch
    // (Twilight Diviner's "one of them") hears the batch, not each entry.
    const perEntry = !!ability.oncePerTurn && !ability.entryBatch;
    if (entry && eventType === 'etb' && !perEntry) return false;
    if (eventType === 'enteredBatch' && (!entry || perEntry || ctx.subjectController !== ctx.controller ||
      !qualifyingBatch(entry, ctx.entered ?? ctx.payload?.entered, card).length)) return false;
    const leave = eventType === 'leftBatch' || eventType === 'dies' ? leaveBatchShapeOf(ability.trigger) : null;
    if (eventType === 'dies' && leave?.died && !ability.oncePerTurn) return false;
    if (eventType === 'leftBatch' && (!leave || (leave.died && ability.oncePerTurn) || ctx.subjectController !== ctx.controller ||
      !qualifyingBatch(leave, ctx.left ?? ctx.payload?.left, card).length)) return false;
  }
  // EDHREC cluster 533 — "enters from your hand" (Thousand-Faced Shadow): the
  // entry's own zone, its controller's hand (ninjutsu; a put from hand).
  if (ability.entersFromHand && !(eventType === 'etb' && ctx.from?.zone === 'Hand' && ctx.from?.seat === ctx.controller)) return false;
  if (!interveningConditionHolds(ability, {...ctx,sourceCard:card})) return false;
  if (ctx.happening && !leadingIfHolds(ability, card, ctx.state, ctx.controller)) return false;
  // EDHREC cluster 233 — training: another attacker of this controller with greater power.
  if (ability.keyword === 'training' && eventType === 'attack' && !trainingPartnerAttacks(card, ctx)) return false;
  // EDHREC cluster 232 — "Max speed — Whenever …" triggers only at max speed.
  if (ability.maxSpeed && !(ctx.state && hasMaxSpeed(ctx.state, ctx.controller))) return false;
  // EDHREC cluster 541 — "… using mana produced by Tecutlan": only a cast that
  // spent mana this permanent produced (the cast's own record).
  if (ability.manaProducedBySelf && !(eventType === 'cast' && spentManaProducedBy(ctx.subject, card))) return false;
  // EDHREC cluster 269 — "∞ — …" triggers only while its permanent is harnessed.
  if (ability.infinity && !((ctx.state && findPermanent(ctx.state, card?.instanceId)?.card?.harnessed) || card?.harnessed)) return false;
  // EDHREC cluster 236 — "attacks while saddled": the Mount as it attacks. A
  // trigger condition, not an intervening if, so resolution does not ask again.
  if (ability.whileSaddled && !(ctx.state && isSaddled(ctx.state, findPermanent(ctx.state, card?.instanceId)?.card))) return false;
  // EDHREC cluster 61 — "attacks for the first time each turn" (Aurelia, Godo,
  // Scourge of the Throne) reads the declaration's stamp; an exert trigger
  // (Combat Celebrant) is spent once the object has been exerted this turn.
  if (eventType === 'attack' && /\battacks for the first time each turn$/i.test(ability.trigger || '') && ctx.firstAttackThisTurn === false) return false;
  if (ability.exertGate && card?.exertedThisTurn) return false;
  // "One or more …" is told of them together, or, when it triggers only once
  // each turn, of each: the first one is the trigger.
  if (heard.many && !['attack', 'becameTapped'].includes(eventType) && ONE_BY_ONE.includes(eventType) !== !!ability.oncePerTurn) return false;
  // A wording only the reader knows has been asked in full above, and none of
  // the arms below is about it.
  if (heard.read) return true;

  const { controller, subjectController, subject } = ctx;
  // EDHREC cluster 434 — Wedding Ring: the drawing or gaining player is an
  // opponent, it is their turn, and they control an artifact of that name.
  { const ring = /^whenever an opponent who controls an artifact named (.+?) (?:draws a card|gains life) during their turn$/i.exec(ability.trigger || '');
    if (ring) {
      if (!subjectController || subjectController === controller || ctx.state?.activePlayer !== subjectController) return false;
      return (ctx.state?.[`${subjectController}Battlefield`] || []).some(c => !c.phasedOut && c.name === ring[1] && /\bartifact\b/i.test(c.typeLine || ''));
    } }
  // EDHREC cluster 252 — a blocker blocking THIS creature (the block event's
  // attacker): flanking's only when the blocker lacks flanking.
  if (eventType === 'block' && /^whenever (?:a creature without flanking blocks this creature|this creature becomes blocked by a creature)$/i.test(ability.trigger || '')) {
    if (!subject || (ctx.attackerId ?? ctx.payload?.attackerId) !== card.instanceId) return false;
    return !ability.flanking || !hasKeywordWithStatics(subject, 'flanking', ctx.state && computeStatics(ctx.state));
  }
  // EDHREC cluster 318 — a token batch's side (Kambal, Profiteering Mayor):
  // "tokens you control" is its controller's, "tokens your opponents
  // control" anyone else's.
  if (eventType === 'tokenEnters') {
    const head = String(ability.trigger || '');
    if (/\btokens (?:you control|under your control)\b/i.test(head) && subjectController !== controller) return false;
    if (/\btokens (?:your opponents control|an opponent controls)\b/i.test(head) && (!subjectController || subjectController === controller)) return false;
  }
  // EDHREC cluster 256 — "Whenever you win a clash": its controller's.
  if (eventType === 'clashWon') return subjectController === controller;
  // EDHREC cluster 443 — the Nth mana: this cast took the seat's spell mana
  // this turn from below N to N or more.
  if (eventType === 'expend') {
    const n = Number(/^whenever you expend (\d+)$/i.exec(ability.trigger || '')?.[1]);
    const from = Number(ctx.expendFrom ?? ctx.payload?.expendFrom), to = Number(ctx.expendTo ?? ctx.payload?.expendTo);
    return subjectController === controller && Number.isFinite(n) && from < n && to >= n;
  }
  // EDHREC cluster 355 — an activation: whose it is, what it is an ability of
  // (a permanent on the battlefield), and its keyword.
  if (eventType === 'abilityActivated') {
    const shape = activationTriggerOf(ability.trigger);
    if (!shape) return false;
    if (shape.who === 'you' && subjectController !== controller) return false;
    if (shape.who === 'opponent' && (!subjectController || subjectController === controller)) return false;
    const payload = ctx.payload || ctx;
    if (shape.keyword && String(payload.keyword || '').toLowerCase() !== shape.keyword) return false;
    if (shape.types) {
      if (payload.sourceZone !== 'battlefield' || !subject) return false;
      const line = effectiveTypeLine(subject, ctx.state && computeStatics(ctx.state)).toLowerCase();
      if (!shape.types.some(t => new RegExp(`\\b${t}\\b`).test(line))) return false;
    }
    return true;
  }
  // EDHREC cluster 287 — "Whenever you win a coin flip" is its controller's;
  // "Whenever a player wins a coin flip" (Okaun, Zndrsplt) is anyone's.
  if (eventType === 'coinFlipWon') return /^whenever a player wins\b/i.test(ability.trigger || '') || subjectController === controller;
  // EDHREC cluster 293 — "you commit a crime" is its controller's; "an opponent commits" anyone else's.
  if (eventType === 'crimeCommitted') return /^whenever an opponent commits\b/i.test(ability.trigger || '') ? !!subjectController && subjectController !== controller : subjectController === controller;
  // EDHREC cluster 295 — "you discard one or more cards" is its controller's.
  if (eventType === 'cardsDiscarded') return /^whenever an opponent discards\b/i.test(ability.trigger || '') ? !!subjectController && subjectController !== controller : subjectController === controller;
  // EDHREC cluster 253 — "Whenever you exert a creature": its controller's.
  if (eventType === 'exerted') return !!subject && subjectController === controller;
  // EDHREC cluster 538 — "Whenever this creature enlists a creature": its own enlist only.
  if (eventType === 'enlisted') return !!subject && card?.instanceId === subject.instanceId;
  // EDHREC cluster 551 — the merged permanent's own mutating, or (Essence
  // Symbiote) a creature its controller controls.
  if (eventType === 'mutated') return !!subject && (/^whenever a creature you control mutates$/i.test(ability.trigger || '')
    ? subjectController === controller : subject.instanceId === card.instanceId);
  // EDHREC cluster 252 — "When this creature becomes renowned" / "a creature you control".
  if (eventType === 'becameRenowned') return !!subject && (/^whenever a creature you control/i.test(ability.trigger || '')
    ? subjectController === controller : subject.instanceId === card.instanceId);
  const attachment=entryAttachmentShape(ability);
  if(attachment){
    // EDHREC cluster 167 — the entering creature is the host (Hero's Blade's
    // legendary creature you control, Thornbite Staff's Shaman on any side).
    if(attachment.scope==='subjectHost'){
      if(eventType!=='etb'||!subject||subject.instanceId===card.instanceId)return false;
      const statics=ctx.state&&computeStatics(ctx.state),tl=effectiveTypeLine(subject,statics);
      if(!/\bcreature\b/i.test(tl))return false;
      const f=attachment.hostFilter||{};
      if(f.own&&controller!==subjectController)return false;
      if(f.legendary&&!/\blegendary\b/i.test(tl))return false;
      if(f.subtype&&!creatureTypeNames(subject,statics).some(t=>String(t).toLowerCase()===f.subtype.toLowerCase()))return false;
      // EDHREC cluster 388 — any of several types (Sword of the Squeak).
      if(f.subtypes&&!creatureTypeNames(subject,statics).some(t=>f.subtypes.includes(String(t).toLowerCase())))return false;
      return true;
    }
    if(eventType!=='etb'||!subject||controller!==subjectController)return false;
    const self=subject.instanceId===card.instanceId;
    if(attachment.scope==='self')return self;
    return attachment.scope==='selfOrEquipment'&&self||/\bequipment\b/i.test(effectiveTypeLine(subject,ctx.state&&computeStatics(ctx.state)));
  }
  if(isMagecraftTrigger(ability.trigger))return controller===subjectController&&!!subject&&/\b(?:instant|sorcery)\b/i.test(subject.typeLine||'');
  // EDHREC cluster 396 — Kalamax: a copy its controller made of a spell of that type.
  { const copied=String(ability.trigger||'').match(/^whenever you copy an? (instant|sorcery|instant or sorcery) spell$/i);
    if(copied&&eventType==='spellCopied')return controller===subjectController&&!!subject&&
      (/or/i.test(copied[1])?/\b(?:instant|sorcery)\b/i:new RegExp(`\\b${copied[1]}\\b`,'i')).test(subject.typeLine||''); }
  if(subject?.isToken&&/\bnontoken\b/i.test(ability.trigger||''))return false;
  // EDHREC cluster 178 — City of Traitors: a land its controller played, not itself.
  if(eventType==='landPlayed'&&/^when(?:ever)? you play another land$/i.test(ability.trigger||''))
    return subjectController===controller&&!!subject&&subject.instanceId!==card.instanceId;
  // EDHREC cluster 179 — Soulherder: any creature, into exile.
  if(eventType==='leavesBattlefield'&&/^whenever a creature is exiled from the battlefield$/i.test(ability.trigger||''))
    return (ctx.departureZone??ctx.payload?.departureZone)==='exile'&&!!subject&&/\bcreature\b/i.test(subject.lastKnownTypeLine||typeOf(subject,ctx.state));
  // EDHREC cluster 179 — Dark Depths: its own counters ran out.
  if(eventType==='noCounters')return subject?.instanceId===card.instanceId;
  if(eventType==='counterThreshold')return subject?.instanceId===card.instanceId;
  if(eventType==='typeThreshold')return subject?.instanceId===card.instanceId;
  if(eventType==='controlNone')return subject?.instanceId===card.instanceId;
  // EDHREC cluster 546 — a flip card's own state trigger.
  if(eventType==='flipState')return subject?.instanceId===card.instanceId;
  // EDHREC cluster 523 — the Equipment's own unattaching.
  if(eventType==='unattached')return subject?.instanceId===card.instanceId;
  if((eventType==='combatDamageBatch'||eventType==='combatDamageBatchAll')&&!combatBatchQualifierHolds(ability.trigger,ctx.attackers??ctx.payload?.attackers))return false;
  // EDHREC cluster 558 — Norn's Decree: an opponent's creatures dealt the damage, to this trigger's controller.
  if(eventType==='combatDamagedYou')return (ctx.defender??ctx.payload?.defender)===ctx.controller&&!!ctx.subjectController&&ctx.subjectController!==ctx.controller;
  // EDHREC cluster 215 — only the creature that became monstrous.
  if(eventType==='becameMonstrous')return !!subject&&subject.instanceId===card.instanceId;
  // EDHREC cluster 534 — only the permanent that transformed, and only into
  // the face the trigger names (the face it shows now).
  if(eventType==='transformed'){
    // EDHREC cluster 548 — the creature this Equipment is attached to (Neglected Heirloom).
    if(/^when(?:ever)? equipped creature transforms$/i.test(ability.trigger||''))return !!subject&&!!card.attachedTo&&card.attachedTo===subject.instanceId;
    const face=/\btransforms into (.+?)(?: or dies)?$/i.exec(ability.trigger||'')?.[1].trim().toLowerCase();
    const shown=String(card.transformFaceIndex===1?card.name:String(card.name||'').split(' // ')[0]).toLowerCase();
    return !!subject&&subject.instanceId===card.instanceId&&!!face&&face===shown;
  }
  // …and day turning to night, or night to day: every listener's.
  if(eventType==='dayNightChanged')return true;
  // EDHREC cluster 209 — its own turning face up, or (Secret Plans, Trail of
  // Mystery) a permanent or creature its controller controls.
  if(eventType==='turnedFaceUp'){
    if(!subject)return false;
    if(/^when(?:ever)? (?:this \w+|.+?) (?:enters or )?is turned face up$/i.test(ability.trigger||'')&&!/\byou control\b/i.test(ability.trigger||''))
      return subject.instanceId===card.instanceId;
    const m=String(ability.trigger||'').match(/^whenever (?:a|another) (permanent|creature) you control is turned face up$/i);
    if(!m||subjectController!==controller)return false;
    if(/^whenever another/i.test(ability.trigger)&&subject.instanceId===card.instanceId)return false;
    return m[1].toLowerCase()==='permanent'||/\bcreature\b/i.test(typeOf(subject,ctx.state));
  }
  // EDHREC cluster 178 — Baral: the counter was its controller's.
  if(eventType==='spellCountered')return subjectController===controller;
  // EDHREC cluster 249 — explore: a creature its controller controls (another
  // one, or this one), and Nicanzil's land or nonland card.
  if(eventType==='explored'){
    const t=ability.trigger||'';
    if(/^whenever this creature explores$/i.test(t))return !!subject&&subject.instanceId===card.instanceId;
    const m=t.match(/^whenever (a|another) creature you control explores(?: a (land|nonland) card)?$/i);
    if(!m||!subject||subjectController!==controller)return false;
    if(m[1].toLowerCase()==='another'&&subject.instanceId===card.instanceId)return false;
    const land=ctx.land??ctx.payload?.land;
    return !m[2]||(m[2].toLowerCase()==='land'?land===true:land===false);
  }
  // EDHREC cluster 429 — any counters its controller put on a player.
  // EDHREC cluster 556 — energy its controller got, whoever gave it (on their own turn, for "during your turn").
  if(eventType==='playerCountersPlaced'&&/^whenever you get one or more \{E\}/i.test(ability.trigger||''))
    return (Number(ctx.amount ?? ctx.payload?.amount)||0)>0 && (ctx.counterType ?? ctx.payload?.counterType)==='energy' && subjectController===controller &&
      (!/during your turn$/i.test(ability.trigger) || ctx.state?.activePlayer===controller);
  if(eventType==='playerCountersPlaced')return (Number(ctx.amount ?? ctx.payload?.amount)||0)>0 && (ctx.by ?? ctx.payload?.by)===controller;
  if(eventType==='countersPlaced'){
    const counterType=ctx.counterType ?? ctx.payload?.counterType, amount=ctx.amount ?? ctx.payload?.amount;
    // EDHREC cluster 429 — All Will Be One: any counters its controller put on a permanent.
    if(/^whenever you put one or more counters on a permanent or player$/i.test(ability.trigger||''))
      return !!subject && amount>0 && (ctx.by ?? ctx.payload?.by)===controller;
    if(/^whenever you put one or more \+1\/\+1 counters on this creature$/i.test(ability.trigger||'')){
      const by=ctx.by ?? ctx.payload?.by;
      return subject?.instanceId===card.instanceId && counterType==='+1/+1' && amount>0 && (!by || by===controller);
    }
    // EDHREC cluster 108 — "whenever you put one or more +1/+1 counters on a
    // creature you control": the counters were put by the listener's
    // controller (the batch that placed them) on a creature that controller
    // controls; the listener itself is a creature too, so it counts.
    // EDHREC cluster 141 — "whenever one or more +1/+1 counters are put on a
    // creature you control" (Simic Ascendancy): whoever put them.
    // EDHREC cluster 342 — and "on a permanent you control" (Animation Module).
    const anyPlacement=String(ability.trigger||'').match(/^whenever one or more \+1\/\+1 counters are put on a (creature|permanent) you control$/i);
    if(anyPlacement)
      return !!subject && counterType==='+1/+1' && amount>0 && subjectController===controller && (anyPlacement[1].toLowerCase()==='permanent' || /\bcreature\b/i.test(typeOf(subject,ctx.state)));
    if(/^whenever you put one or more \+1\/\+1 counters on a creature you control$/i.test(ability.trigger||'')){
      const by=ctx.by ?? ctx.payload?.by;
      return !!subject && counterType==='+1/+1' && amount>0 && subjectController===controller && (!by || by===controller) &&
        /\bcreature\b/i.test(subject.typeLine||'');
    }
    // EDHREC cluster 369 — counters the listener's controller put on a
    // creature anyone controls (-1/-1 only, or any kind), each -1/-1 counter
    // whoever put it (stackTriggerCopies fires once per counter), and +1/+1
    // counters on another creature its controller controls that isn't of the
    // excluded type (a changeling is every type, so it is excluded too).
    const youPut=String(ability.trigger||'').match(/^whenever you put one or more (-1\/-1 )?counters on a creature$/i);
    if(youPut){
      const by=ctx.by ?? ctx.payload?.by;
      return !!subject && amount>0 && by===controller && (!youPut[1] || counterType==='-1/-1') && /\bcreature\b/i.test(typeOf(subject,ctx.state));
    }
    if(/^whenever a -1\/-1 counter is put on a creature$/i.test(ability.trigger||''))
      return !!subject && amount>0 && counterType==='-1/-1' && /\bcreature\b/i.test(typeOf(subject,ctx.state));
    const anotherOne=String(ability.trigger||'').match(/^whenever one or more \+1\/\+1 counters are put on another (?:non-([a-z]+) )?creature you control$/i);
    if(anotherOne)
      return !!subject && subject.instanceId!==card.instanceId && counterType==='+1/+1' && amount>0 && subjectController===controller &&
        /\bcreature\b/i.test(typeOf(subject,ctx.state)) &&
        (!anotherOne[1] || !creatureTypeNames(subject, ctx.state && computeStatics(ctx.state)).some(t=>t.toLowerCase()===anotherOne[1].toLowerCase()));
    // EDHREC cluster 290 — any kind, by anyone, on a creature its controller controls.
    if(/^whenever (?:a counter is|one or more counters are) put on a creature you control$/i.test(ability.trigger||''))
      return !!subject && amount>0 && subjectController===controller && /\bcreature\b/i.test(typeOf(subject,ctx.state));
    // EDHREC cluster 250 — Generous Patron: "whenever you put one or more
    // counters on a creature you don't control" (support's other targets).
    if(/^whenever you put one or more counters on a creature you don'?t control$/i.test(ability.trigger||'')){
      const by=ctx.by ?? ctx.payload?.by;
      return !!subject && amount>0 && by===controller && subjectController!==controller && /\bcreature\b/i.test(typeOf(subject,ctx.state));
    }
    // EDHREC cluster 108 — "when the twelfth hour counter is put on this
    // artifact" (Midnight Clock): the Nth counter of that kind arrived in this
    // placement — the total after it reached N, and was below N before.
    const ordinal=String(ability.trigger||'').match(/^when the (\w+) ([\w+/-]+) counter is put on this \w+$/i);
    if(ordinal){
      const n=ORDINALS[ordinal[1].toLowerCase()] ?? (/^\d+(?:st|nd|rd|th)$/i.test(ordinal[1])?parseInt(ordinal[1],10):null);
      const total=ctx.total ?? ctx.payload?.total;
      return subject?.instanceId===card.instanceId && n!==null && counterType===ordinal[2].toLowerCase() && amount>0 &&
        Number.isFinite(total) && total>=n && total-amount<n;
    }
    return subject?.instanceId===card.instanceId && counterType==='+1/+1' && amount>0;
  }
  if(eventType==='tokenCreated'&&/^whenever you create one or more creature tokens$/i.test(ability.trigger||''))
    return !!subject&&subjectController===controller&&(ctx.firstCreatureOfBatch??ctx.payload?.firstCreatureOfBatch)===true;
  // EDHREC cluster 378 — the look's own mode, by its controller.
  if(eventType==='lookedTop'){
    const mode=ctx.mode??ctx.payload?.mode,want=String(ability.trigger||'').match(/^whenever you (scry or surveil|scry|surveil)$/i)?.[1]?.toLowerCase();
    return !!want&&subjectController===controller&&(want==='scry or surveil'?['scry','surveil'].includes(mode):mode===want);
  }
  if(eventType==='proliferated')return /^whenever you proliferate$/i.test(ability.trigger||'')&&subjectController===controller;
  // EDHREC cluster 542 — the untap step's count is its controller's own.
  if(eventType==='untapStepUntaps')return /^whenever you untap one or more permanents during your untap step$/i.test(ability.trigger||'')&&subjectController===controller;
  // EDHREC cluster 547 — "When you sacrifice this creature" (Biolume Egg):
  // the permanent itself, sacrificed by the player who controls the trigger.
  if(eventType==='sacrificed'&&/^when you sacrifice this creature$/i.test(ability.trigger||''))
    return !!subject&&!!card&&subject.instanceId===card.instanceId&&!!subjectController&&controller===subjectController;
  if(['sacrificed','tokenCreated'].includes(eventType)){
    const compound=/^whenever you create or sacrifice a token$/i.test(ability.trigger);
    // EDHREC cluster 165 — Tergrid's sacrifice half ("an opponent sacrifices
    // a nontoken permanent or discards …").
    const tergrid=eventType==='sacrificed'&&/^whenever an opponent sacrifices a nontoken permanent or discards a permanent card$/i.test(ability.trigger||'');
    const match=String(ability.trigger||'').match(/^whenever (you|a player|an opponent) (?:creates?|sacrifices?) (?:a|an) (permanent|token|Clue|Food|Treasure|Blood|land|creature|artifact|enchantment)$/i)||
      // EDHREC cluster 548 — "When you sacrifice a Clue"; "Whenever you create a Blood token" (a token of that subtype).
      (eventType==='sacrificed'?String(ability.trigger||'').match(/^when (you) sacrifice (?:a|an) (Clue|Food|Treasure|Blood)$/i)
        :String(ability.trigger||'').match(/^whenever (you) create (?:a|an) (Clue|Food|Treasure|Blood) token$/i));
    if(!compound&&!match&&!tergrid)return false;
    const who=compound?'you':tergrid?'an opponent':match[1].toLowerCase(),type=compound?'token':tergrid?'nontoken permanent':match[2].toLowerCase();
    if(!subject||!subjectController)return false;
    if(who==='you'&&controller!==subjectController||who==='an opponent'&&controller===subjectController)return false;
    return type==='permanent'||type==='nontoken permanent'&&!subject.isToken||type==='token'&&!!subject.isToken||
      ['clue','food','treasure','blood','land','creature','artifact','enchantment'].includes(type)&&new RegExp(`\\b${type}\\b`,'i').test(subject.lastKnownTypeLine||subject.typeLine||'');
  }
  // EDHREC — the two draw qualifiers, read off the event's payload (spread
  // into ctx at emission and carried on the stacked trigger's context):
  // Faerie Mastermind's ordinal, and Orcish Bowmasters' compound whose enter
  // half is the listener itself and whose draw half is an opponent's draw
  // that is not the first of their draw step.
  // (spread at emission; nested under `payload` when a stacked item re-matches).
  if(HOST_DEPARTURE_RETURN.test(ability.trigger)&&!['graveyard','exile'].includes(ctx.departureZone??ctx.payload?.departureZone))return false;
  // EDHREC cluster 350 — the exile half only for exile (the death half is the dies event's).
  if(eventType==='leavesBattlefield'&&/\bdies or is put into exile from the battlefield\b/i.test(ability.trigger||'')&&
    ((ctx.departureZone??ctx.payload?.departureZone)!=='exile'||subject?.instanceId!==card?.instanceId))return false;
  const drawIndex = ctx.drawIndex ?? ctx.payload?.drawIndex;
  const firstOfDrawStep = ctx.firstOfDrawStep ?? ctx.payload?.firstOfDrawStep;
  if (ability.drawOrdinal && eventType === 'draw' && drawIndex !== ability.drawOrdinal) return false;
  // "… except the first one they draw in each of their draw steps": that draw is no such event (CR 603.2, 504.1).
  if (eventType === 'draw' && firstOfDrawStep === true && /^whenever an opponent draws a card except the first one they draw in each of their draw steps$/i.test(ability.trigger || '')) return false;
  // EDHREC cluster 239 — Wiretapping's "first card during each of your draw steps".
  if (/^whenever you draw your first card during each of your draw steps$/i.test(ability.trigger || ''))
    return eventType === 'draw' && !!controller && subjectController === controller && firstOfDrawStep === true;
  // EDHREC cluster 185 — "during their turn": the drawer or caster is the active player.
  if (ability.duringOwnTurn && (!ctx.state || subjectController !== ctx.state.activePlayer)) return false;
  // EDHREC — the cast qualifiers: Ledger Shredder's ordinal (the tally the
  // cast event stamps, which already counts the spell being cast; the live
  // tally when a bare event carried none) and Sram's subtype list, which
  // subjectTypeOf cannot see because Aura, Equipment and Vehicle are not
  // card types.
  if (ability.castOrdinal) {
    // EDHREC cluster 168 — a kind's own tally ("their first multicolored
    // spell each turn"), stamped only when the spell is of that kind.
    const ordinal = ability.castOrdinalKind === 'multicolored' ? (ctx.multicoloredOrdinal ?? ctx.payload?.multicoloredOrdinal)
      : ctx.castOrdinal ?? ctx.payload?.castOrdinal ?? ctx.state?.spellsCastThisTurn?.[subjectController]?.all;
    if (eventType !== 'cast' || ordinal !== ability.castOrdinal) return false;
  }
  // EDHREC cluster 168 — Gonti, Night Minister: "a spell they don't own".
  if (ability.castNotOwned && (eventType !== 'cast' || !subject || ownerOf(subject, subjectController) === subjectController)) return false;
  if (ability.castSubtypes && (eventType !== 'cast' || !subject ||
      !ability.castSubtypes.some(t => new RegExp(`\\b${t}\\b`, 'i').test(typeOf(subject,ctx.state))))) return false;
  // EDHREC cluster 128 — a colour-qualified cast: "Whenever you cast a
  // colorless spell" (Ugin, Eye of the Storms), "… a multicolored spell", "… a
  // blue spell". The spell's colours as it was cast (a colour-setting effect on
  // it included); a cast with no spell to read is no match.
  if (eventType === 'cast') {
    // A spell being cast is on the stack: only what speaks of the spell itself
    // hears its casting, not what the permanent will do (CR 113.6, 113.6h).
    if (subject && card?.instanceId && subject.instanceId === card.instanceId && !/\bthis (?:spell|card)\b/i.test(ability.trigger || '')) return false;
    const colourCast = /\bcasts? an? (colorless|multicolored|monocolored|white|blue|black|red|green) spell\b/i.exec(ability.trigger || '');
    if (colourCast) {
      if (!subject) return false;
      const colors = cardColors(subject, ctx.state ? computeStatics(ctx.state) : null);
      const q = colourCast[1].toLowerCase();
      if (!(q === 'colorless' ? colors.size === 0 : q === 'multicolored' ? colors.size > 1 : q === 'monocolored' ? colors.size === 1 : colors.has(q))) return false;
    }
  }
  // EDHREC cluster 531 — "a legendary spell" (Jodah, the Unifier; Reki, the
  // History of Kamigawa): the supertype is no card type, so the type gates
  // below never saw it and every spell matched.
  if (eventType === 'cast' && LEGENDARY_CAST_RE.test(ability.trigger || '') && !/\blegendary\b/.test(typeOf(subject, ctx.state))) return false;
  // EDHREC cluster 122 — Trouble in Pairs: each half by its own measure, and
  // always an opponent's doing (the attack aimed at the listener's
  // controller, not at a planeswalker).
  if (ability.opponentSecondEvent) {
    if (!subjectController || subjectController === controller) return false;
    if (eventType === 'playerAttack') return (ctx.defender ?? ctx.payload?.defender) === controller && (ctx.attackerCount ?? ctx.payload?.attackerCount ?? 0) >= 2;
    if (eventType === 'draw') return drawIndex === 2;
    if (eventType === 'cast') return (ctx.castOrdinal ?? ctx.payload?.castOrdinal ?? ctx.state?.spellsCastThisTurn?.[subjectController]?.all) === 2;
    return false;
  }
  // EDHREC cluster 145 (review) — "When this enchantment enters and whenever
  // you cast …": its own entry, and the cast half read as its own trigger.
  const entersAndCast = ENTERS_AND_CAST_RE.exec(ability.trigger || '');
  if (entersAndCast) {
    if (eventType === 'etb') return !!subject && subject.instanceId === card?.instanceId;
    return triggerMatches({ ...ability, trigger: entersAndCast[2].replace(/^w/, 'W') }, card, eventType, ctx);
  }
  if (ability.entersOrOpponentDraw) {
    if (eventType === 'etb') return !!subject && subject.instanceId === card.instanceId;
    if (eventType === 'draw') return !!subjectController && subjectController !== controller &&
      !(ability.entersOrOpponentDraw.exceptFirstOfDrawStep && firstOfDrawStep === true);
    return false;
  }
  // EDHREC cluster 281 — the door unlocked, not another one already open.
  if(eventType==='doorUnlocked')return subject?.instanceId===card.instanceId&&
    String(ctx.doorText||'').toLowerCase().includes(String(ability.raw||'').trim().replace(/\.$/,'').toLowerCase());
  if(eventType==='classLevel')return subject?.instanceId===card.instanceId&&
    Number(ability.trigger.match(/becomes level (\d+)/i)?.[1])===ctx.level;
  // EDHREC cluster 152 — Coveted Jewel: the attacking player (the event's)
  // is an opponent and the listener's controller the one attacked; Bronze
  // Bombshell: its own control by a player other than its owner.
  if (eventType === 'unblockedOnYou') return !!subjectController && subjectController !== controller && (ctx.defender ?? ctx.payload?.defender) === controller;
  if (eventType === 'nonOwnerControl') return !!subject && subject.instanceId === card?.instanceId && !!controller && ownerOf(card, controller) !== controller;
  if (eventType === 'milled') return (ctx.milledCards || []).some(c => /\bnonland\b/i.test(ability.trigger || '') ? !/\bland\b/i.test(c.typeLine || '') : /\bcreature\b/i.test(c.typeLine || ''));
  if (ability.opponentOwnedEntry) return eventType === 'etb' && controller === subjectController &&
    opponentsOf(ctx.state, controller).includes(subject?.owner) &&
    !/\bland\b/i.test(effectiveTypeLine(subject, ctx.state && computeStatics(ctx.state)));
  if (ability.artifactCreatureEntry) {
    const types = effectiveTypeLine(subject, ctx.state && computeStatics(ctx.state));
    return eventType === 'etb' && controller === subjectController && !subject?.phasedOut &&
      /\bartifact\b/i.test(types) && /\bcreature\b/i.test(types);
  }
  // Deck D — Flayer of the Hatebound: a ZONE-qualified entry ("whenever this
  // creature or another creature enters from your graveyard"). The etb
  // event carries `from` (stamped by the MOVE_CARD applier for the arriving
  // card only); "your graveyard" is the LISTENER's controller's, whoever
  // controls the arriving creature.
  if (ability.entersFromGraveyard) return eventType === 'etb' && ctx.from?.zone === 'Graveyard' && ctx.from?.seat === controller &&
    !!subject && /\bcreature\b/i.test(effectiveTypeLine(subject, ctx.state && computeStatics(ctx.state)));
  // EDHREC cluster 131 — subject qualifiers the event scopes did not read,
  // which the Ring cards print (each refuses only; the rest of the gate runs):
  // "Whenever Frodo Baggins or another legendary creature you control enters",
  // "Whenever an Army you control deals combat damage to a player" (Sauron,
  // the Dark Lord), "Whenever a commander an opponent controls dies" (Sauron,
  // Lord of the Rings).
  {
    const t = String(ability.trigger || '');
    const statics = ctx.state && computeStatics(ctx.state);
    if (eventType === 'etb' && /^whenever (.+?) or another legendary creature you control enters(?: the battlefield)?$/i.test(t) &&
        !(controller === subjectController && subject && (subject.instanceId === card.instanceId || /\blegendary\b/i.test(effectiveTypeLine(subject, statics)))))
      return false;
    // EDHREC cluster 558 — "a creature you control with toxic" (Necrogen
    // Rotpriest): the attacker has toxic, printed or granted.
    if (eventType === 'combatDamageToPlayer' && /^whenever a creature you control with toxic deals combat damage to a player$/i.test(t) && !(subject && hasToxic(subject, statics)))
      return false;
    const subtypeEtb = /^whenever (?:a|an|another) (?:nontoken )?([A-Z][\w-]*)(?: you control)? enters(?: the battlefield)?$/i.exec(t);
    if (eventType === 'etb' && subtypeEtb && !['creature', 'permanent', 'artifact', 'enchantment', 'land', 'planeswalker', 'token', 'battle', 'commander', 'outlaw'].includes(subtypeEtb[1].toLowerCase())) {
      const sub = subtypeEtb[1].toLowerCase();
      if (/^whenever (?:a|an|another) nontoken /i.test(t) && subject?.isToken) return false;
      if (!(subject && (creatureTypeNames(subject, statics).some(n => n.toLowerCase() === sub) || new RegExp(`\\b${sub}\\b`, 'i').test(effectiveTypeLine(subject, statics)))))
        return false;
    }
    const subtypeHit = /^whenever (?:a|an|another) ([a-z][\w-]*) you control deals combat damage to a player$/i.exec(t);
    if (eventType === 'combatDamageToPlayer' && subtypeHit && !['creature', 'permanent', 'artifact', 'token', 'outlaw'].includes(subtypeHit[1].toLowerCase()) &&
        !(subject && creatureTypeNames(subject, statics).some(n => n.toLowerCase() === subtypeHit[1].toLowerCase())))
      return false;
    if (eventType === 'dies' && /^whenever a commander an opponent controls dies$/i.test(t) && !(subject?.isCommander || ctx.subjectLastKnown?.isCommander))
      return false;
  }
  if (ability.entrySelfOrType) return eventType === 'etb' && controller === subjectController &&
    (subject?.instanceId === card.instanceId || (subject && creatureTypeNames(subject, ctx.state && computeStatics(ctx.state)).includes(ability.entrySelfOrType)));
  if (ability.entrySelfOrTypeAny) return eventType === 'etb' &&
    (subject?.instanceId === card.instanceId || (subject && creatureTypeNames(subject, ctx.state && computeStatics(ctx.state)).includes(ability.entrySelfOrTypeAny)));
  if (ability.entrySelfOrCardType) return eventType === 'etb' && controller === subjectController &&
    (subject?.instanceId === card.instanceId || new RegExp(`\\b${ability.entrySelfOrCardType}\\b`,'i').test(effectiveTypeLine(subject,ctx.state&&computeStatics(ctx.state))) &&
      // EDHREC cluster 414 — and its toughness greater than its power (Fecund Greenshell).
      (!ability.entryToughnessOverPower || (ctx.state ? effectiveStats(ctx.state, subject).toughness > effectiveStats(ctx.state, subject).power : Number(subject.toughness) > Number(subject.power))));
  if (ability.dragonTargeted) return eventType === 'becameTarget' && controller === subjectController &&
    !!ctx.sourceSide && ctx.sourceSide !== controller && creatureTypeNames(subject,ctx.state && computeStatics(ctx.state)).includes('Dragon');
  // EDHREC cluster 125 — Giggling Skitterspike: its own attack, its own
  // block, or any spell targeting it (whoever's).
  if (ability.attackBlockOrSpellTargeted) return subject?.instanceId === card.instanceId &&
    (eventType === 'attack' || eventType === 'block' || (eventType === 'becameTarget' && (ctx.isSpell ?? ctx.payload?.isSpell) === true));
  if (ability.attackOrOpponentSpellTargeted) return subject?.instanceId === card.instanceId &&
    (eventType === 'attack' || (eventType === 'becameTarget' && ctx.isSpell && ctx.sourceSide !== controller));
  const hostReturn = ability.effects?.find(e => e.kind === 'returnAuraAfterHostDies');
  // EDHREC cluster 312 — Angelic Destiny's return names no subtype.
  if (hostReturn?.subtype && !new RegExp(`\\b${hostReturn.subtype}\\b`, 'i').test(subject?.lastKnownTypeLine ?? subject?.typeLine ?? '') &&
      !(subject?.lastKnownChangeling ?? hasKeyword(subject, 'changeling'))) return false;
  // EDHREC cluster 166 — a qualified attack declaration (eventAmount.js):
  // whose declaration, and how many of its attackers qualify.
  if (eventType === 'attackDeclared') {
    const shape = attackDeclarationOf(ability.trigger);
    if (shape) {
      if (shape.who === 'you' && subjectController !== controller) return false;
      if ((shape.who === 'opponent' || shape.who === 'other') && subjectController === controller) return false;
      const payload = ctx.payload || ctx;
      const n = qualifyingAttacks(shape, payload, card).length;
      return n >= shape.min && (shape.max == null || n <= shape.max);
    }
  }
  // The arrivals with a reader of their own (Bloodchief Ascension) trigger there.
  if (['graveyardCardArrived', 'graveyardCardLeft'].includes(eventType)) return !graveyardArrivalEffect(ability) && graveyardCardMatches(graveyardCardWatchOf(ability.trigger), eventType,
    { controller, owner: subjectController, subject, from: ctx.from ?? ctx.payload?.from, activePlayer: ctx.state?.activePlayer, listenerId: card?.instanceId });
  // EDHREC cluster 168 — your graveyard, and "creature cards" when it says so.
  if (eventType === 'graveyardLeft') return subjectController === controller &&
    (!/\bcreature cards\b/i.test(ability.trigger || '') || (ctx.creatureCount ?? ctx.payload?.creatureCount ?? 0) > 0) &&
    // EDHREC cluster 446 — Imotekh's "artifact cards".
    (!/\bartifact cards\b/i.test(ability.trigger || '') || (ctx.artifactCount ?? ctx.payload?.artifactCount ?? 0) > 0) &&
    // EDHREC cluster 329 — Kheru Goldkeeper's "during your turn".
    (!/\bduring your turn\b/i.test(ability.trigger || '') || !ctx.state?.activePlayer || ctx.state.activePlayer === controller);
  // EDHREC cluster 329 — Jolene: any player's attack on one or more of the
  // controller's opponents (their faces), its attacking player the subject.
  // EDHREC cluster 333 — Frontier Warmonger: any attack on one of the
  // controller's opponents (or a planeswalker of theirs).
  if (eventType === 'attackDeclared' && /^whenever one or more creatures attack one of your opponents or a planeswalker they control$/i.test(ability.trigger || ''))
    return !!controller && (ctx.payload?.defenders ?? ctx.defenders ?? []).some(d => d !== controller && liveSeats(ctx.state || {}).includes(d));
  if (eventType === 'attackDeclared' && /^whenever a player attacks one or more of your opponents$/i.test(ability.trigger || ''))
    return !!controller && (ctx.payload?.defenders ?? ctx.defenders ?? []).some(d => d !== controller && liveSeats(ctx.state || {}).includes(d));
  // EDHREC cluster 532 — Cunning Rhetoric: an opponent's declaration with an
  // attacker aimed at the controller or at a planeswalker of theirs (a
  // planeswalker's attack names its controller as the defender).
  if (eventType === 'attackDeclared' && OPPONENT_ATTACKS_YOU_RE.test(ability.trigger || ''))
    return !!controller && !!subjectController && subjectController !== controller && (ctx.payload?.defenders ?? ctx.defenders ?? []).includes(controller);
  // EDHREC cluster 391 — Combat Calligrapher: an attack on a player other than the controller.
  if (eventType === 'playerAttack' && /^whenever a player attacks one of your opponents$/i.test(ability.trigger || '')) {
    const defender = ctx.defender ?? ctx.payload?.defender;
    return !!controller && !!defender && defender !== controller && liveSeats(ctx.state || {}).includes(defender);
  }
  // EDHREC cluster 166 — Akiri: a player attacked by one or more equipped creatures.
  if (eventType === 'playerAttack' && /^whenever (?:a player|an opponent) attacks you with one or more creatures$/i.test(ability.trigger || ''))
    return (ctx.defender ?? ctx.payload?.defender) === controller && !!subjectController && subjectController !== controller;
  if (eventType === 'playerAttack' && /^whenever you attack a player with one or more equipped creatures$/i.test(ability.trigger || ''))
    return subjectController === controller && !!(ctx.equippedAttacker ?? ctx.payload?.equippedAttacker);
  { const strong = String(ability.trigger || '').match(/^whenever you attack a player with one or more creatures with power (\d+) or greater$/i);
    if (eventType === 'playerAttack' && strong) return subjectController === controller &&
      (ctx.payload?.attacks ?? ctx.attacks ?? []).some(a => Number(a.power) >= Number(strong[1])); }
  // EDHREC cluster 349 — Horn of the Mark: how many of its controller's creatures attack that player.
  { const many = String(ability.trigger || '').match(/^whenever (two|three|four|five|\d+) or more creatures you control attack a player$/i);
    if (eventType === 'playerAttack' && many) return subjectController === controller &&
      (ctx.attackerCount ?? ctx.payload?.attackerCount ?? 0) >= ({ two: 2, three: 3, four: 4, five: 5 }[many[1].toLowerCase()] ?? Number(many[1])); }
  if (ability.playerAttack === 'enchanted') return eventType === 'playerAttack' && !!ctx.defender && card.attachedToPlayer === ctx.defender;
  if (ability.playerAttack) return eventType === 'playerAttack' && !!ctx.defender &&
    (ability.playerAttack === 'own' ? subjectController === controller :
      subjectController !== controller && ctx.defender !== controller);
  if (ability.goadedAttack) return eventType === 'attack' && !!ctx.state &&
    (ctx.wasGoaded === true || goadersOf(ctx.state, subject, computeStatics(ctx.state)).length > 0);
  if (ability.combatDeathRoles) return eventType === 'dies' && !!controller && !!subjectController &&
    /\bcreature\b/i.test(subject?.typeLine || '') &&
    (subjectController === controller ? !!subject.attacking : !!subject.blocking);
  if (eventType === 'damageDealt') {
    if (/deals combat damage/i.test(ability.trigger || '') && ctx.isCombat === false) return false;
    // EDHREC cluster 141 — "deals noncombat damage" refuses a combat hit.
    if (/deals noncombat damage/i.test(ability.trigger || '') && ctx.isCombat === true) return false;
    const threshold = String(ability.trigger || '').match(/deals (\d+) or more damage to a player/i);
    if (threshold && ctx.damage != null && (ctx.targetKind !== 'player' || ctx.damage < Number(threshold[1]))) return false;
    const playerOrBattle=/deals combat damage to a player or battle/i.test(ability.trigger);
    const playerOrWalker=playerOrBattle||/deals combat damage to a player or planeswalker/i.test(ability.trigger);
    if(playerOrWalker&&!(ctx.targetKind==='player'||(playerOrBattle?/\bbattle\b/i:/\bplaneswalker\b/i).test(ctx.targetTypeLine||'')))return false;
    // EDHREC cluster 141 — "a source deals damage to THIS creature" (Phyrexian
    // Obliterator): the hit was on the listener, from any source.
    const toSelf = /deals (?:combat |noncombat )?damage to this (?:creature|permanent)\b/i.test(ability.trigger || '');
    if (toSelf && (ctx.targetKind === 'player' || (ctx.damagedId !== undefined && ctx.damagedId !== card?.instanceId))) return false;
    // EDHREC cluster 142 — "… to a creature" (Kaldra Compleat): a creature hit.
    const toCreature = /deals (?:combat |noncombat )?damage to a creature\b(?! or\b)/i.test(ability.trigger || '');
    if (toCreature && (ctx.targetKind === 'player' || (ctx.targetTypeLine && !/\bcreature\b/i.test(ctx.targetTypeLine)))) return false;
    const recipientNamed = toSelf || toCreature || /deals (?:combat |noncombat )?damage to (?:a player|an opponent|one of your opponents|you)\b(?! or planeswalker| or battle)/i.test(ability.trigger || '') ||
      // EDHREC cluster 441 — "Whenever you're dealt damage" names its recipient too.
      /^whenever you(?:'|’)re dealt damage$/i.test(ability.trigger || '');
    // A trigger that names who was hit fires once per source AND recipient (a
    // trampler's blocker hit does not spend its hit on the player); one that
    // names nobody, once per source.
    if (!threshold && !playerOrWalker && !ability.grantedDamageTokens &&
      (recipientNamed && ctx.firstForRecipient !== undefined ? ctx.firstForRecipient === false : ctx.firstForSource === false)) return false;
    // "deals damage to a player / an opponent / you" (Curiosity, Keen Sense)
    // is not a hit on a creature or planeswalker: the generic damageDealt
    // event carries every hit, so the matcher reads the damaged party off the
    // payload. Refused only when the payload names what was hit — a payload
    // without `targetKind` matches as it always did — and "a player or
    // planeswalker" keeps its own arm above.
    // EDHREC cluster 441 — "you're dealt damage" is "a source deals damage to you".
    const toPlayer = String(ability.trigger || '').replace(/^whenever you(?:'|’)re dealt damage$/i, 'whenever a source deals damage to you')
      .match(/deals (?:\d+ or more )?(?:combat |noncombat )?damage to (a player|an opponent|one of your opponents|you)\b(?! or planeswalker| or battle)/i);
    if (toPlayer && ctx.targetKind && ctx.targetKind !== 'player') return false;
    if (toPlayer && ctx.defender && controller && (toPlayer[1].toLowerCase() === 'you' ? ctx.defender !== controller : toPlayer[1].toLowerCase() !== 'a player' && ctx.defender === controller)) return false;
  }
  // EDHREC cluster 141 — subject qualifiers on the damage events: "a
  // commander you control" (Kediss), a creature type ("a Human deals damage
  // to you", Mikaeus; "a Dragon you control is dealt damage", Wrathful Red
  // Dragon). Refusing only; a subject the event did not carry is no match.
  // EDHREC cluster 141 (review) — "whenever an opponent is dealt damage" is
  // about a PLAYER; damageReceived is a permanent's event.
  if (eventType === 'damageReceived' && /^when(?:ever)? (?:an opponent|a player|you|each opponent|another player|target player)\b/i.test(damageSubjectOf(ability.trigger || ''))) return false;
  if (eventType === 'damageDealt' || eventType === 'damageReceived' || eventType === 'combatDamageToPlayer') {
    const head = damageSubjectOf(ability.trigger || '');
    if (/^when(?:ever)? (?:a|another) commander\b/i.test(head) && !(subject?.isCommander)) return false;
    // EDHREC cluster 441 — "a permanent deals damage" (Dissipation Field): never an instant's or a sorcery's.
    if (/^when(?:ever)? a permanent$/i.test(head) && /\b(?:instant|sorcery)\b/i.test(subject?.typeLine || '')) return false;
    const typed = /^when(?:ever)? (?:a|an|another) ([a-z][\w-]*)(?: you control| an opponent controls)?$/i.exec(head);
    if (typed && !['creature', 'permanent', 'artifact', 'token', 'source', 'commander', 'player', 'opponent', 'enchantment', 'planeswalker', 'land'].includes(typed[1].toLowerCase()) &&
        !(subject && creatureTypeNames(subject, ctx.state && computeStatics(ctx.state)).some(n => n.toLowerCase() === typed[1].toLowerCase())))
      return false;
  }
  // EDHREC cluster 141 — a turn qualifier on any trigger: "during your turn"
  // (Quilled Greatwurm, Kefka), "during an opponent's turn". Read against the
  // state the event fired in; a probe with no state is not refused.
  if (ctx.state?.activePlayer && controller) {
    const t = String(ability.trigger || '');
    if (/\bduring your turn\b/i.test(t) && ctx.state.activePlayer !== controller) return false;
    if (/\bduring (?:an|each) opponent['’]s turn\b/i.test(t) && ctx.state.activePlayer === controller) return false;
  }
  // EDHREC cluster 368 — "attacks alone" (Idolized's creature, and every
  // printed "Whenever ~ attacks alone"): not when the declaration had another
  // attacker (events.js stamps every attack; an older fixture that says
  // nothing is not refused). Exalted keeps its own gate above.
  if (eventType === 'attack' && ability.keyword !== 'exalted' && /\battacks alone\b/i.test(ability.trigger || '') &&
      (ctx.attackingAlone ?? ctx.payload?.attackingAlone) === false) return false;
  // EDHREC cluster 548 — "a non-Angel creature you control dies" (Archangel Avacyn).
  if (eventType === 'dies' && diedOfExcludedType(ability.trigger, ctx.subjectLastKnown || subject)) return false;
  // EDHREC cluster 367 — "a creature you control with a +1/+1 counter on it
  // dies" (Marchesa, the Black Rose): the counter as the creature last existed.
  // EDHREC cluster 546 — "a creature dealt damage by this creature this turn
  // dies" (Bushi Tenderfoot, Sengir Vampire): the turn's damage ledger must
  // name this permanent and the creature that died (engine/damageLedger.js).
  if (eventType === 'dies' && /\bdealt damage by (?:this creature|[A-Z][^,]*?) this turn dies$/.test(String(ability.trigger || '')) &&
    !dealtDamageThisTurn(ctx.state, ctx.sourceLastKnown || card, ctx.subjectLastKnown || subject)) return false;
  if (eventType === 'dies' && subject) {
    const counterQ = String(ability.trigger || '').match(/\bwith an? ([\w+/-]+) counter on it dies$/i);
    if (counterQ && !((Number(normalizeCounters(ctx.subjectLastKnown || subject)[counterQ[1].toLowerCase()]) || 0) > 0)) return false;
  }
  // EDHREC — an ENTRY qualifier ("a creature you control with flying
  // enters" — Dragon Tempest; "with power 3 or greater"): the event
  // observer reads it (events.js), and so must the matcher, or a non-flier
  // entering would take the haste inline. A keyword word, or a
  // power/toughness/mana-value comparison; any other qualifier refuses, as
  // the observer does.
  if (eventType === 'etb' && subject) {
    // EDHREC cluster 412 — "enters untapped" (Charismatic Conqueror): the permanent as it entered.
    if (/\benters untapped$/i.test(ability.trigger || '') && subject.tapped) return false;
    // EDHREC cluster 210 — "Whenever a face-down creature (permanent) you
    // control enters" (Kadena, Trail of Mystery, Threats Around Every Corner).
    if (/\bface-down (?:creature|permanent)\b/i.test(ability.trigger || '') && !(subject.faceDown && subject.faceDownFront)) return false;
    const withM = String(ability.trigger || '').match(/\b(?:creature|permanent|artifact|token)s?\s+(?:you control\s+)?with\s+([^,]+?)\s+(?:you control\s+)?enters?\b/i);
    if (withM) {
      const q = withM[1].trim();
      const cmp = q.match(/^(power|toughness|mana value)\s+(\d+)\s+or\s+(greater|less)$/i);
      // EDHREC cluster 414 — "with toughness greater than its power" (Fecund Greenshell).
      if (/^toughness greater than its power$/i.test(q)) {
        const stats = ctx.state ? effectiveStats(ctx.state, subject) : { power: Number(subject.power) || 0, toughness: Number(subject.toughness) || 0 };
        if (!(stats.toughness > stats.power)) return false;
      } else if (cmp) {
        const stats = ctx.state ? effectiveStats(ctx.state, subject) : { power: Number(subject.power) || 0, toughness: Number(subject.toughness) || 0 };
        const have = cmp[1].toLowerCase() === 'power' ? stats.power : cmp[1].toLowerCase() === 'toughness' ? stats.toughness : (subject.cmc ?? subject.manaValue ?? 0);
        if (!(cmp[3].toLowerCase() === 'greater' ? have >= Number(cmp[2]) : have <= Number(cmp[2]))) return false;
      } else if (/^[a-z]+$/i.test(q)) {
        if (!hasKeyword(subject, q.toLowerCase())) return false;
      } else {
        return false;
      }
    }
  }
  // EDHREC cluster 272 — where the spell was cast from ("Whenever you cast a
  // spell from exile", Nalfeshnee), off the cast event's payload. A cast that
  // never said where (an older fixture) reads as cast from the hand.
  // EDHREC cluster 365 — "a spell that shares a creature type with this
  // creature" (Folk Hero's commander): one creature type in common.
  if (eventType === 'cast' && /\bspell that shares a creature type with (?:this creature|it)\b/i.test(ability.trigger || '')) {
    const statics = ctx.state ? computeStatics(ctx.state) : null;
    const mine = creatureTypeNames(card, statics).map(t => String(t).toLowerCase());
    const theirs = creatureTypeNames(ctx.subject, statics).map(t => String(t).toLowerCase());
    if (!mine.some(t => theirs.includes(t))) return false;
  }
  if (eventType === 'cast') {
    // EDHREC cluster 531 — and "a spell from your hand" (Sunbird's Invocation,
    // Jodah, the Unifier): a spell cast from anywhere else is no match.
    const origin = String(ability.trigger || '').match(/\bspells? from (exile|your graveyard|a graveyard|anywhere other than (?:your|their) hand|(?:your|their) hand)\b/i);
    if (origin) {
      const from = String(ctx.castFrom ?? ctx.payload?.castFrom ?? 'hand');
      const want = origin[1].toLowerCase();
      if (want === 'exile' ? from !== 'exile' : /graveyard/.test(want) ? from !== 'graveyard' : /^(?:your|their) hand$/.test(want) ? from !== 'hand' : from === 'hand') return false;
    }
  }
  // EDHREC cluster 145 — and a cast qualifier after "spell": "a creature
  // spell with power 5 or greater" (Monstrous Vortex), "with mana value 3 or
  // greater": the spell's printed numbers (a star reads as no number).
  // EDHREC cluster 417 — Talion, the Kindly Lord: the spell's mana value,
  // power or toughness equal to the number chosen as it entered.
  if (eventType === 'cast' && /\bspell with mana value, power, or toughness equal to the chosen number$/i.test(ability.trigger || '')) {
    const live = ctx.state ? findPermanent(ctx.state, card?.instanceId)?.card : null, n = Number((live || card)?.chosenNumber);
    if (!subject || !Number.isFinite(n)) return false;
    const values = [spellManaValue({ ...subject, xValue: subject.xValue ?? 0 }), Number(subject.power), Number(subject.toughness)];
    if (!values.some(v => Number.isFinite(v) && v === n)) return false;
  }
  if (eventType === 'cast' && subject) {
    const q = castStatQualifierOf(ability.trigger);
    if (q) {
      const have = q.stat === 'mana value' ? spellManaValue({ ...subject, xValue: subject.xValue ?? 0 }) : Number(q.stat === 'power' ? subject.power : subject.toughness);
      if (!Number.isFinite(have) || !q.test(have)) return false;
    }
  }
  const attackType = attackingSubtypeOf(ability.trigger);
  if (attackType && !new RegExp(`\\b${escapeRe(attackType)}\\b`, 'i').test(subject?.typeLine || '')) return false;
  // 0.8.2 S13 — a granted quoted trigger (Bear Umbra's "Whenever this
  // creature attacks…" on the HOST) says whose it is; the text alone would
  // read as the Aura's own.
  // EDHREC cluster 354 — a host's quoted trigger on its controller's cast
  // ("Equipped creature … has "Whenever you cast a noncreature spell, this
  // creature deals 1 damage to each opponent,"", Black Mage's Rod): only while
  // the attachment is on a permanent, and "you" is that permanent's controller;
  // the rest reads as the printed trigger would.
  // EDHREC cluster 368 — and its controller's life gain (Light of Promise).
  if (ability.scope === 'host' && eventType === 'lifeGained' && /^whenever you gain life\b/i.test(ability.trigger || '')) {
    const host = card?.attachedTo && ctx.state ? findPermanent(ctx.state, card.attachedTo) : null;
    if (!host || host.card.phasedOut || host.seat !== subjectController) return false;
    return triggerMatches({ ...ability, scope: undefined }, card, eventType, { ...ctx, controller: host.seat });
  }
  if (ability.scope === 'host' && eventType === 'cast' && /^whenever you cast\b/i.test(ability.trigger || '')) {
    const host = card?.attachedTo && ctx.state ? findPermanent(ctx.state, card.attachedTo) : null;
    if (!host || host.card.phasedOut || host.seat !== subjectController) return false;
    return triggerMatches({ ...ability, scope: undefined }, card, eventType, { ...ctx, controller: host.seat });
  }
  const scope = ability.scope || triggerScopeOf(ability.trigger, card);

  // 'scan' events (upkeep, end step, landfall) have no subject card to gate on
  if (eventType === 'landfall') return true;
  if (eventType === 'upkeep' || eventType === 'endStep' || eventType === 'drawStep' || eventType === 'beginCombat' || eventType === 'firstMain' || eventType === 'secondMain') {
    // Whose-step scoping is PER ABILITY, not per card. The bus scopes its
    // feeds per CARD (the one-sided scan, the cross-side "each" pass), which
    // is not enough: a card can carry BOTH a "your upkeep" ability and an
    // "each opponent's upkeep" ability (Sheoldred, Whispering One), and the
    // wrong half firing on the wrong step is a real game action. ctx here:
    // `controller` is the ability's controller, `subjectController` the
    // player whose step it is. When either is missing (older fixtures), the
    // feed's card-level scoping is all we have — fall back to true.
    const stepOwner = subjectController;
    if (controller && stepOwner) {
      const t = String(ability.trigger || '').toLowerCase();
      if (/enchanted player'?s/.test(t)) {
        return card?.attachedToPlayer ? card.attachedToPlayer === stepOwner : true;
      }
      if (/each (?:of your|of my)\b/.test(t)) return stepOwner === controller;
      if (/each\b[^.]*?\bopponent/.test(t) || /each other player/.test(t)) {
        return stepOwner !== controller;
      }
      if (!/\beach\b/.test(t) && /\byour\b/.test(t)) return stepOwner === controller;
      // 0.8.3 S15 — a bare "at the beginning of combat" (no owner named) is
      // every combat; "on your turn" was caught by the line above.
      // "each upkeep", "each player's upkeep", "the upkeep": every step
    }
    return true;
  }

  // EDHREC — "becomes the target of A SPELL" (Goldspan Dragon) is not
  // "a spell or ability": the target event says which kind of stack object
  // aimed at the subject, and an ability targeting it is refused. A payload
  // that never said (an older fixture) matches as it always did.
  if (eventType === 'becameTarget' && ctx.isSpell === false &&
      /\bbecomes the target of a spell\b(?!\s+or\s+ability)/i.test(ability.trigger || '')) return false;
  // EDHREC cluster 383 — valiant: a spell or ability its controller controls.
  if (eventType === 'becameTarget' && /\bbecomes the target of a spell or ability you control\b/i.test(ability.trigger || '') &&
      ctx.sourceSide != null && ctx.sourceSide !== controller) return false;
  if (eventType === 'becameTarget' && /\bbecomes the target of a spell(?: or ability)? an opponent controls\b/i.test(ability.trigger || '') &&
      ctx.sourceSide != null && ctx.sourceSide === controller) return false;
  if (eventType === 'hauntedDies') {
    return !!subject && card?.haunting?.targetId === subject.instanceId &&
      (card.haunting.targetEnteredAt ?? null) === (subject.enteredAt ?? null);
  }
  if (scope === 'self') {
    return !!subject && subject.instanceId === card.instanceId;
  }
  if(ability.chosenPlayerCast&&(!card.chosenPlayer||card.chosenPlayer!==subjectController))return false;
  // 0.7.3 S3 — a host-scoped trigger fires only for the permanent the
  // listener is attached to. An unattached listener has no host and matches
  // nothing.
  if (scope === 'host') {
    if (eventType === 'dies' && /\bcreature\b/i.test(ability.trigger || '') && (subject?.phasedOut ||
      !/\bcreature\b/i.test(subject?.lastKnownTypeLine ?? effectiveTypeLine(subject, ctx.state && computeStatics(ctx.state))))) return false;
    // "Whenever this creature or enchanted creature attacks" (Spiteful Returned).
    // What a permanent gives to others in quotes is not said of itself.
    if (!ability.derived && subject?.instanceId === card.instanceId && namesItself(ability.trigger, card, eventType)) return true;
    return !!subject && !!card.attachedTo && subject.instanceId === card.attachedTo;
  }
  // 0.7.19 — its PLAYER sibling. The event's actor is the enchanted player or
  // the trigger does not belong to this event; an unattached Aura matches
  // nothing, exactly as an unattached 'host' listener does. The subject-type
  // gates below still run, which is what makes "a NONCREATURE spell" bind.
  if (scope === 'enchantedPlayer' &&
      (!card?.attachedToPlayer || card.attachedToPlayer !== (eventType === 'attack' && /\battacks enchanted player\b/i.test(ability.trigger || '') ? ctx.defender : subjectController))) {
    return false;
  }
  if (scope === 'ownSide' && subjectController !== controller) return false;
  if (scope === 'opponent' && (/\binto an opponent['’]s graveyard\b/i.test(ability.trigger || '') ? ownerOf(subject, subjectController) === controller : subjectController === controller)) return false;

  // "Whenever this creature or another creature with power 4 or greater you
  // control enters": what follows "another" is asked of the others only.
  if (subject?.instanceId === card.instanceId && namesItself(ability.trigger, card, eventType)) return true;
  if (excludesSelf(ability.trigger, card) && subject?.instanceId === card.instanceId) return false;

  // 0.8.4 S16 — "whenever you cast a spell OF THE CHOSEN TYPE" (Reflections
  // of Littjara) reads the card type its as-enters choice stamped. No choice
  // (a listener that never entered through the funnel) matches nothing —
  // narrowing, the 0.5.0 rule — and the subject's type line must carry it.
  if (/\bof the chosen type\b/i.test(ability.trigger || '')) {
    const chosen = String(card?.chosenType || '').toLowerCase();
    if (!chosen || !subject || !(typeOf(subject,ctx.state).split(/\W+/).includes(chosen)||creatureTypeNames(subject,ctx.state&&computeStatics(ctx.state)).some(type=>type.toLowerCase()===chosen))) return false;
  }

  // EDHREC cluster 163 — a cast trigger naming a LIST of card types ("an
  // artifact, instant, or sorcery spell", Jin-Gitaxias) takes any of them;
  // the first type word alone refused every instant.
  const castTypes = eventType === 'cast' ? castTypeListOf(ability.trigger) : null;
  if (castTypes && subject && !castTypes.some(t => new RegExp(`\\b${t}\\b`).test(typeOf(subject, ctx.state)))) return false;
  // EDHREC cluster 547 — and one naming a single spell type the subject-type
  // gate does not know ("an instant spell from your hand", Ojer Pakpatiq):
  // a sorcery or a creature spell is no match.
  { const one = eventType === 'cast' && !castTypes ? /\bcasts? an? (instant|sorcery) spell\b/i.exec(ability.trigger || '') : null;
    if (one && subject && !new RegExp(`\\b${one[1].toLowerCase()}\\b`).test(typeOf(subject, ctx.state))) return false; }
  // Words read to the last one have had their types asked, "artifact creature
  // or Vehicle" and "noncreature or Dragon spell" as they are joined; the two
  // simpler gates below are for a condition nobody read.
  const typesAsked = (ctx.happening || /\bor\b/i.test(ability.trigger || '') || !!subject?.lastKnownTypeLine) && !readTriggerPhrase(ability.trigger, card).unread;
  const wantTypes = castTypes || typesAsked ? [] : subjectTypesOf(ability.trigger);
  if (wantTypes.length && subject) {
    const line = ability.interveningIf?.kind === 'departedCounters' ? lower(subject.lastKnownTypeLine || typeOf(subject, ctx.state)) : typeOf(subject, ctx.state);
    if (!wantTypes.some(type => line.includes(type))) return false;
  }
  // EDHREC cluster 145 (review) — "a permanent spell": an artifact, creature,
  // enchantment, planeswalker or battle spell (Tecutlan), never an instant.
  if (eventType === 'cast' && /\bpermanent spells?\b/i.test(ability.trigger || '') && subject &&
      !/\b(?:artifact|creature|enchantment|planeswalker|battle|land)\b/i.test(typeOf(subject, ctx.state))) return false;
  if(/^whenever one or more artifact creatures you control attack$/i.test(ability.trigger||'')&&
    (!subject||!(/\bartifact\b/i.test(typeOf(subject,ctx.state))&&/\bcreature\b/i.test(typeOf(subject,ctx.state)))))return false;

  // 0.7.19 — a NEGATED subject type ("whenever you cast a NONCREATURE
  // spell", Shark Typhoon). subjectTypeOf cannot see it — \bcreature\b has no
  // boundary inside "noncreature" — so without this the compiled match fired
  // for every spell and the token template's arrival would have turned a
  // harmlessly-unread trigger into a deterministic over-mint. Narrowing only:
  // a subject OF the negated type is refused, everything else is unchanged.
  // EDHREC cluster 165 — a discard trigger's qualifier as the discard
  // observer reads it ("a permanent card", Tergrid); and a "nontoken
  // permanent" sacrifice.
  if (eventType === 'discard' && subject) {
    const clause = String(ability.trigger || '').match(/\bdiscards?\s+(?:one or more\s+)?(?:a|an|another)?\s*([^.\n]{0,40}?)\s*cards?\b/i);
    if (clause && !discardQualifierOk(clause[1], subject)) return false;
  }
  if (eventType === 'sacrificed' && subject && /\bsacrifices? a nontoken\b/i.test(ability.trigger || '') && subject.isToken) return false;
  // EDHREC cluster 165 — every negated type ("a noncreature, nonland card",
  // Bone Miser, Waste Not), not only the first.
  const negs = typesAsked ? [] : [...spokenOf(ability.trigger).matchAll(/\bnon-?(creature|artifact|enchantment|land|planeswalker)\b/gi)];
  if (subject && negs.some(neg => typeOf(subject,ctx.state).includes(neg[1].toLowerCase()))) return false;

  return true;
};

/** Every compiled triggered ability on `card` that fires for this event. */
/**
 * 0.7.20 ZE — "This ability triggers only once each turn." A turn number
 * alone would let Morbid Opportunist draw once on each player's turn of the
 * same number, so the key names the turn — in one of two spellings, by the
 * rule phases.js's clock header states (the four-seat series, step 2A):
 *
 *   - a state that carries its seating (`hasSeating`: every pod) is keyed by
 *     the POSITIONAL turn ordinal, `String(turnOrdinal(state))` — unique per
 *     turn in a pod, where `4:ai` could not tell the seats apart from a third
 *     chair, and seat-invariant under the transposition because `turnOrder`
 *     and `activePlayer` are swapped together;
 *   - a seatless state (every two-seat game, save, scenario and fixture)
 *     keeps the 0.7.20 key `${turnNumber}:${activePlayer}` — byte-identical
 *     to the tree before this step. The mirror relabels the seat in it
 *     (mirror.js, TURN_STAMP); the bare ordinal would drift by one between
 *     the chairs, since without a `turnOrder` there is no seating to rotate.
 *
 * A state with no turn is a probe, not a game, and never suppresses.
 */
export const turnKeyOf = (state) => {
  if (!state || state.turnNumber == null) return null;
  // EDHREC cluster 122 — an extra turn of the same seat in the same round is a new turn.
  return hasSeating(state) ? String(turnOrdinal(state)) : `${state.turnNumber}:${state.activePlayer || ''}${extraTurnTag(state)}`;
};

// EDHREC cluster 395 — "This ability triggers only once." keys its stamp 'ever':
// spent for as long as this object stays (freshOnEntry scrubs the stamp).
const onceKeyOf = (ability, state) => ability?.oncePerTurn === 'ever' ? (state ? 'ever' : null) : turnKeyOf(state);
export const oncePerTurnSpent = (card, ability, state) => {
  if (!ability?.oncePerTurn) return false;
  const key = onceKeyOf(ability, state);
  return !!key && (card?.oncePerTurnFired?.[ability.id] === key ||
    !!state.oncePerTurnGone?.some(g => g.key === key && g.abilityId === ability.id && g.cardId === card?.instanceId && g.enteredAt === (card?.enteredAt ?? null)));
};

/**
 * Stamp `listener`'s once-per-turn abilities among `abilities` as fired this
 * turn, on the copy of the permanent that sits on `side`'s battlefield.
 * Returns the same state when there is nothing to stamp. The stamp is
 * battlefield residue: freshOnEntry scrubs it when the object changes zones
 * (CR 400.7), and the turn key makes it expire on its own.
 */
export const stampOncePerTurn = (state, listener, side, abilities) => {
  // One nobody could read has only perhaps triggered: whoever judges it says so.
  const once = (abilities || []).filter(a => a?.oncePerTurn && !a.unreadTrigger && onceKeyOf(a, state));
  if (once.length === 0 || !listener) return state;
  // Any seat's field; an unknown side reads the AI's, as this site always did.
  const fieldKey = zoneKey(asSeat(side, 'ai'), 'Battlefield');
  const field = state[fieldKey] || [];
  // It left together with what it saw die (CR 603.10a: Morbid Opportunist in a
  // sweep): the object is gone, so the game remembers it for the rest of them.
  if (!field.some(c => c.instanceId === listener.instanceId)) return { ...state, oncePerTurnGone: [
    ...(state.oncePerTurnGone || []).filter(g => once.some(a => onceKeyOf(a, state) === g.key)),
    ...once.map(a => ({ cardId: listener.instanceId, enteredAt: listener.enteredAt ?? null, abilityId: a.id, key: onceKeyOf(a, state) }))] };
  return {
    ...state,
    [fieldKey]: field.map(c => c.instanceId === listener.instanceId
      ? { ...c, oncePerTurnFired: { ...(c.oncePerTurnFired || {}), ...Object.fromEntries(once.map(a => [a.id, onceKeyOf(a, state)])) } }
      : c)
  };
};

/** CR 603.2 — "Do this only once each turn", and it was declined: not done yet, so it may trigger again. */
export const onceNotDone = (state, sourceId, ability) => {
  const seat = ability?.onceDone ? findPermanent(state, sourceId)?.seat : null;
  if (!seat) return state;
  const fieldKey = zoneKey(seat, 'Battlefield');
  return { ...state, [fieldKey]: state[fieldKey].map(c => c.instanceId === sourceId && c.oncePerTurnFired
    ? { ...c, oncePerTurnFired: Object.fromEntries(Object.entries(c.oncePerTurnFired).filter(([id]) => id !== ability.id)) } : c) };
};

// EDHREC cluster 548 — "a non-Angel creature … dies" (Archangel Avacyn): did
// a creature of the type the trigger leaves out die? Read as it last existed;
// a changeling is every type. (The dies observer in events.js asks it too.)
export const diedOfExcludedType = (trigger, subject) => {
  const non = /\bnon-([a-z]+) creature\b/i.exec(String(trigger || ''));
  if (!non || !subject) return false;
  const subtypes = String(subject.lastKnownTypeLine || subject.typeLine || '').split(/\s[—–-]\s|—/)[1] || '';
  return new RegExp(`\\b${non[1]}\\b`, 'i').test(subtypes) || !!(subject.lastKnownChangeling ?? hasKeyword(subject, 'changeling'));
};

export const matchTriggeredAbilities = (card, eventType, ctx = {}) =>
  compileAbilities(card)
    // Printed and granted instances are emitted together by their keyword modules.
    .filter(a => !['extort', 'myriad'].includes(a.keyword))
    // 0.7.20 ZE — already fired this turn: not this event's.
    .filter(a => !oncePerTurnSpent(card, a, ctx.state))
    // 0.6.5 K1 — a permanent does not have an ability it has not reached yet.
    // Measured before this line existed: Barbarian Class's LEVEL 3 trigger
    // ("Whenever a creature you control attacks alone…") matched here on the
    // attack event, and `triggerReachable` said true, while the Class sat at
    // level 1 with no level counters at all. Practice Mode was saved only by
    // accident — the effect is unparsed, so it emitted nothing and dropped to
    // the enactor, which with an LLM configured is handed a trigger the card
    // does not have. 0.6.3 H3 closed this for the statics rung; this is the
    // trigger rung's half of the same rule.
    .filter(a => a.stage?.kind==='chapter'&&eventType==='sagaChapter'?chapterReached(card,a,ctx.state,ctx.payload||ctx):abilityIsLive(card, a))
    .filter(a => !tokenBlocked(card, a))
    .filter(a => !onlyFromGraveyard(card, a, ctx.state))
    .filter(a => triggerMatches(a, card, eventType, ctx));

// CR 113.6m: "return this card from your graveyard" works in the graveyard only. The Bloodghast on the battlefield does
// not trigger, and nobody pays {B} for the Forsaken Miner that is there already. Its own death still counts, and so does
// what an Aura enchants leaving the battlefield (Genju of the Spires): the Aura goes to the graveyard for that.
const ENCHANTED_LEAVES = /^When(?:ever)? enchanted [^,]+? (?:dies|leaves the battlefield|is put into a graveyard)\b/i;
export const onlyFromGraveyard = (card, ability, state) => isGraveyardReturnAbility(ability) &&
  !(ENCHANTED_LEAVES.test(ability.trigger || '') && /\bAura\b/.test(card.typeLine || '')) &&
  !namesCard((/^When (.+?) dies$/.exec(ability.trigger || '') || [])[1] || '', card) &&
  !!state && seatsOf(state).some(seat => (state[zoneKey(seat, 'Battlefield')] || []).some(c => c.instanceId === card.instanceId));

/**
 * Do the words of this trigger rule the event out? A definite no: the reader
 * takes the phrase and the event does not meet it, or the matcher owns the
 * wording and refuses. An arm that merely fails to find a phrase the reader
 * takes is no such answer.
 */
export const triggerPhraseRefuses = (ability, card, eventType, ctx = {}) => {
  if (ability.unreadTrigger) return false;
  const heard = hearingOf(String(ability.trigger || ''));
  if (heard.parts) return heard.parts.every(trigger => !triggerEventsOf(trigger).includes(eventType) || triggerPhraseRefuses({ ...ability, trigger }, card, eventType, ctx));
  return heard.whole || heard.read ? !triggerMatches(ability, card, eventType, ctx) : !triggerReadingHolds(ability, card, eventType, ctx);
};

/**
 * 0.7.6 V4 — is this ability one a TOKEN can never satisfy? "if it isn't a
 * token, create two copies of it" (Gruff Triplets, Vaultborn Tyrant) is an
 * intervening-if checked before the ability does anything, so for a token the
 * ability is not live at all.
 */
const tokenBlocked = (card, ability) =>
  !!card?.isToken && (ability.effects || []).some(e => e.notToken);

/**
 * 0.7.6 V4 — does the TOKEN-ness of this permanent silence every ability it
 * would otherwise have for this event?
 *
 * The bus needs this separately from the filter above, because "no live
 * ability" and "an ability the compiler could not read" are the same empty
 * list at the emitter — and the bus spells the second one "stack it for the
 * enactor". Without this distinction a Gruff Triplets token stacked its own
 * "if it isn't a token, create two copies" for an LLM that cannot see
 * isToken: a runaway on the one rung no guard can bound.
 */
export const tokenSilencesTriggers = (card, eventType, ctx = {}) => {
  if (!card?.isToken) return false;
  const matching = compileAbilities(card)
    .filter(a => a.stage?.kind==='chapter'&&eventType==='sagaChapter'?chapterReached(card,a,ctx.state,ctx.payload||ctx):abilityIsLive(card, a))
    .filter(a => triggerMatches(a, card, eventType, ctx));
  return matching.length > 0 && matching.every(a => tokenBlocked(card, a));
};

/**
 * Mutations for all of a card's compiled triggers for this event, or an empty
 * array when nothing matched or nothing was readable. An empty result is the
 * signal for events.js to fall through to the stack-trigger/enactor rung.
 */
/**
 * EDHREC cluster 240 — the STRUCTURAL refusals of the inline rung, shared
 * with the event bus: an ability that can only resolve from the stack (a
 * choice, a target, a decision, a may, an unread sentence). One answer, so
 * the bus's "stack every sibling" check and the rung cannot drift.
 */
export const inlineRefused = (ability) => {
  // 0.4.3 Z5 — an ability carrying a CHOICE is not resolvable here. This
  // rung applies mutations inline, with no way to ask anybody anything, so
  // emitting the rest of the ability would silently resolve everything
  // except the decision. Returning nothing sends the whole trigger to the
  // STACK (events.js), where the request channel exists. Same rule as the
  // search and reorder atoms, in the one rung that had no way to express it.
  // A search is one too, whatever stands beside it: Clay-Fired Bricks gained
  // the life and never looked for its Plains.
  if ((ability.effects || []).some(e => e.kind === 'chooseOne' || e.kind === 'search')) return true;
  // 0.6.0 E7 — a TARGETED atom cannot be resolved inline either: nothing
  // here can ask for the target. The trigger stacks, the click flow (or
  // the AI's pick) supplies targetCardId, and resolution.js's trigger
  // rung emits with it.
  if (hasTargetedEffect(ability)) return true;
  // 0.6.0 E8/E7b/E8c — decisions the resolution rungs own: pay-gates
  // (Mirrorworks), the opponent's keep-sacrifice (Archfiend), any-target
  // damage (Terror of the Peaks), player targets (Bloodgift Demon), the
  // hand peek-and-pick (Oildeep Gearhulk) and the punisher pair
  // (Combustible Gearhulk).
  if ((ability.effects || []).some(e =>
    e.kind === 'payGate' || e.kind === 'ifYouDo' || e.kind === 'keepSacrifice' ||
    // EDHREC cluster 140 — the resolution-time sacrifice gate.
    e.kind === 'sacrificeGate' ||
    // Deck D — the upkeep ransom (Piru): the rung asks, or pays and keeps.
    e.kind === 'sacrificeUnlessPay' ||
    e.kind === 'damageSubjectPower' || e.kind === 'targetPlayerDrawLose' ||
    e.kind === 'lookTargetHand' || e.kind === 'pickFromHand' || e.kind === 'discardChosen' ||
    e.kind === 'punisherDraw' || e.kind === 'ifTheyDont' || e.kind === 'millSetDamage' ||
    e.kind === 'choosePerOpponent' || e.kind === 'destroyChosenRandom' ||
    e.kind === 'destroyPerPlayer' || e.kind === 'ownCasualtyCounters' ||
    e.kind === 'searchTwoSplit' || e.kind === 'revealChosen' ||
    e.kind === 'opponentChoosesOne' || e.kind === 'splitChosenHandGrave' ||
    e.kind === 'putLandFromHand' || e.kind === 'drawAndRepeat' ||
    e.kind === 'villainousChoice' || e.kind === 'putFromHand' ||
    // EDHREC cluster 296 — except after a mandatory instruction, which emits it.
    e.kind === 'gyExileGate' || (e.kind === 'whenYouDo' && !mandatoryReflexive(ability)) || e.kind === 'gyToTop' ||
    e.kind === 'gyToHandLesser' ||
    e.kind === 'exileTopTargetX' || e.kind === 'exileTopDamageX' ||
    e.kind === 'exileTopSubjectPower' || e.kind === 'castExiledUnboundedAnyType' ||
    e.kind === 'castExiledFreeX' ||
    // 0.8.4 S16 — copying a spell (Reflections of Littjara's "copy that
    // spell"): the spell is read off the cast event's stack id and "you may
    // choose new targets" is the copier's decision, both of which only the
    // copy rung on the stack can serve. The targeted form is already refused
    // above by hasTargetedEffect.
    e.kind === 'copySpell')) return true;
  // 0.7.3 S7 — an OPTIONAL atom is a DECISION (CR 603.3c: "may" is the
  // controller's choice), and this rung applies mutations inline with no
  // way to ask anybody anything — the same sentence the Z5 comment above
  // opens with. The parser has tagged `optional` since 0.3.3 U4; nothing
  // ever read it, so every compiled may took itself: Frilled Mystic
  // auto-countered, Vrondiss auto-damaged its own creature, and eleven
  // beneficial mays could never be declined. Refusing sends the whole
  // trigger to the STACK, where the may-gate rung asks the player or
  // answers for the AI.
  if ((ability.effects || []).some(e => e.optional)) return true;
  // (E9b's partial-trio hazard is closed at PARSE time — a partial or
  // optional trio re-reads as unparsed, refused by the guard below.)
  // 0.6.0 E5 — rule 9 at the trigger level: an ability with ANY unreadable
  // effect refuses WHOLE. Latent until the mill verb existed: Cemetery
  // Tampering's "you may mill three cards. Then if there are twenty or
  // more cards in your graveyard, you may play the exiled card…" would
  // have milled the three and silently dropped the entire payoff — the
  // half-resolution the ladder exists to prevent. An unparsed sibling
  // sends the whole trigger to the stack, where the enactor reads all of it.
  if ((ability.effects || []).some(e => e.kind === 'unparsed')) return true;
  return false;
};

export const compiledTriggerMutations = (card, eventType, ctx = {}) => {
  const out = [];
  (ctx.stackedAbility?[ctx.stackedAbility]:matchTriggeredAbilities(card, eventType, ctx)).forEach(ability => {
    if (inlineRefused(ability)) return;
    const muts = toMutations(ability, {
      controller: ctx.controller,
      sourceCard: card,
      targetId: ctx.targetId ?? null,
      ...(ctx.targetIds ? { targetIds: ctx.targetIds } : {}),
      ...(ctx.chosenSeat ? { chosenSeat: ctx.chosenSeat } : {}),
      // 0.3.3 U4: conditionals need the board to evaluate against. events.js
      // passes it in ctx; without it a conditional emits nothing, which is the
      // safe answer rather than a guess.
      state: ctx.state || null,
      // Round-3 game (2026-09-18) — the seat a model seat named when it cast
      // the permanent, answering the entry trigger's "target player".
      ...(ctx.entryTargetHint ? { entryTargetHint: ctx.entryTargetHint } : {}),
      // 0.7.1 Q7b — the EVENT's own facts, for a clause sized by what just
      // happened rather than by what the card says. Captain N'ghathrod mills
      // "that many cards", and neither the number nor the victim is anywhere in
      // its text. Absent here, the emitter refuses rather than guessing a count.
      damage: ctx.damage,
      lifeLost: ctx.lifeLost,
      // EDHREC — the life just GAINED, for "that much" (Sanguine Bond).
      lifeGained: ctx.lifeGained,
      // EDHREC cluster 141 — the event's own number for this ability ("that
      // much", "that many": engine/eventAmount.js), and the counters' count.
      ...(Number.isFinite(ctx.amount) ? { amount: ctx.amount } : {}),
      ...(eventAmountOf(eventType, ctx, ability) !== null ? { eventAmount: eventAmountOf(eventType, ctx, ability) } : {}),
      // EDHREC cluster 422 — a token batch's tokens (Kambal, Profiteering Mayor).
      ...(Array.isArray(ctx.tokens) ? { eventTokens: ctx.tokens } : {}),
      affectedPlayer: ctx.affectedPlayer,
      // EDHREC — the seat a life or draw event happened TO is the seat a
      // "that player" / "they" atom addresses (scope 'damaged' in the
      // audience resolver): Sheoldred's "they lose 2 life" is the drawer,
      // Exquisite Blood's "that much" the seat that lost it. Only stamped
      // when the event carried one; a damage event's own `damaged` wins.
      damaged: ctx.damaged ?? ctx.affectedPlayer ?? actingSeatOf(ability, ctx.subjectController),
      // EDHREC — the cast event's stack id, for "counter that spell"
      // (Boromir); null when the event was not a cast.
      stackInstanceId: ctx.stackInstanceId ?? null,
      subject: ctx.subject || null,
      subjectController: ctx.subjectController || null,
      attachmentMemory: ctx.attachmentMemory,
      sourceLastKnown: ctx.sourceLastKnown,
      subjectLastKnown: ctx.subjectLastKnown,
      // 3D — the seat the event was aimed at (events.js stamps the attack
      // and combat-damage payloads' `defender`), for "defending player" and
      // "that player" atoms; null when the event carried none.
      defender: ctx.defender ?? null,
      // … and the one whose spell or ability aimed at the subject (Ashenmoor Liege).
      sourceSide: ctx.sourceSide ?? ctx.payload?.sourceSide ?? null,
      // EDHREC cluster 142 — the permanent a damage event hit, for "exile
      // that creature" (Kaldra Compleat).
      ...(ctx.damagedId !== undefined ? { damagedId: ctx.damagedId, damagedEnteredAt: ctx.damagedEnteredAt ?? null } : {}),
      // EDHREC cluster 440 — the creature a blocker blocks, for Wall of
      // Frost's "that creature" (the block event's attacker).
      ...(eventType === 'block' && ctx.attackerId ? { blockedAttackerId: ctx.attackerId } : {}),
      // EDHREC cluster 333 — the declaration's attacks, for "those creatures"
      // (Frontier Warmonger).
      ...(Array.isArray(ctx.attacks) ? { attacks: ctx.attacks } : {}),
      // EDHREC cluster 533 — an entry batch's permanents, for "a copy of one
      // of them" (Twilight Diviner).
      ...(Array.isArray(ctx.entered) ? { entered: ctx.entered } : {}),
      // EDHREC cluster 523 — the permanent an Equipment became unattached
      // from, for Grafted Exoskeleton's "sacrifice that permanent".
      ...(ctx.unattachedFrom ? { unattachedFrom: ctx.unattachedFrom } : {}),
      // EDHREC cluster 562 — the colors of mana produced when tapping a land
      // for mana, for C.A.M.P.'s Junk token check.
      ...(Array.isArray(ctx.manaProducedColors) ? { manaProducedColors: ctx.manaProducedColors } : {})
    });
    if (muts.length > 0) {
      out.push(
        { type: 'LOG_MESSAGE', message: `[Trigger] "${card.name}": ${ability.effectText || ability.raw}` },
        ...muts
      );
    }
  });
  return out;
};

// ---------------------------------------------------------------------------
// 3D — the 'compiledAudience' resumer (plan §9.2, §9.3, §0.4 M18)
// ---------------------------------------------------------------------------
//
// A "target opponent" (or a multi-defender "defending player") atom whose
// controller is the human at a table of three or more cannot be resolved by
// the emitter: it emits the CHOOSE_PLAYER pseudo-mutation instead
// (`choose-player.fixture.js` is the shape), the applier parks it in
// `pendingPlayerChoice` with `payload.rest` = the rest of its batch, and the
// answer arrives through `resumeRequest(state, request, seatId, ctx)`. The
// factory below is what that call finds under the request's `resumeKey`:
// a single-audience walk (nothing left to `decide`) whose `settle` re-runs
// the emitter for `payload.atoms` — the parked atom and every atom after it
// in its sentence, so one choice serves all of them — with `chosenSeat`,
// and applies the result followed by `payload.rest` in ONE batch.
export const COMPILED_AUDIENCE_RESUME_KEY = 'compiledAudience';

const chosenSeatOf = (request, batch) => {
  const answered = (batch || []).slice().reverse().find(a => a && a.answer !== null && a.answer !== undefined)?.answer;
  const seat = typeof answered === 'string' ? answered : (answered?.seat ?? answered?.instanceId ?? null);
  return seat || request?.chosenSeat || null;
};

const settleCompiledAudience = (state, request, batch, ctx = {}) => {
  const payload = request?.payload || {};
  const atoms = Array.isArray(payload.atoms) && payload.atoms.length > 0 ? payload.atoms : (payload.atom ? [payload.atom] : []);
  const controller = asSeat(request?.controller ?? payload.ctx?.controller, 'player');
  const chosenSeat = chosenSeatOf(request, batch);
  const emitCtx = { ...(payload.ctx || {}), controller, state, chosenSeat };
  const muts = chosenSeat ? toMutations({ effects: atoms }, emitCtx) : [];
  const rest = Array.isArray(payload.rest) ? payload.rest : [];
  const apply = typeof ctx.applyMutations === 'function' ? ctx.applyMutations : applyMutationsModule;
  const withLog = !chosenSeat
    ? { ...state, logHistory: [...(state?.logHistory || []), `[Request] "${request?.sourceCardName || 'ability'}" — no player was chosen; the clause is dropped.`] }
    : state;
  return apply(withLog, [...muts, ...rest], controller, { tokensData: ctx.tokensData || {}, resolvingCard: null });
};

registerResumer(COMPILED_AUDIENCE_RESUME_KEY, (request, ctx) => ({
  // Never asked: the parked choice IS the only audience of this walk.
  decide: () => null,
  settle: (state, batch) => settleCompiledAudience(state, request, batch, ctx)
}));
