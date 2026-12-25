import { isModified } from './modified';
import {commanderIdentity} from './commandZone';
import {splitSecondProblem} from './splitSecond';
import {combatDeclarationProblem} from './declarationWindow';
import {activationAbilityExists} from './borrowedAbilities';
import { hasCityBlessing } from './ascend';
import { loyaltyAmongJaces } from './empower';
// Activated-ability cost checking and payment (0.3.0 R2).
//
// Pure counterpart to the abilities.js compiler: given an ability's parsed
// cost atoms, decide whether they can be paid, say which ones need the player
// to choose something, and apply them to state.
//
// The mana atom is deliberately NOT paid here — mana already has an owner
// (rules.js's bundle solver plus the ManaPaymentModal fallback), and routing
// it through a second path would fork the one thing 0.2.0 worked hardest to
// unify. validateCosts reports whether the mana is solvable; Tabletop spends
// it with the same plumbing casting uses.

import { normalizeCounters, activationSummoningSick, getStats, hasKeywordWithStatics } from '../services/rules';
import { computeStatics, effectiveStats, hasLostAllAbilities, boastLimitFor } from './statics';
import { attemptUntap, collectUntapTriggers } from './untap';
import { lastKnownRecord } from './lastKnown';
import { sacrificePreference } from './sacrificePreference';
import { cantBeSacrificed } from './selfRestrictions';
import { effectiveTypeLine } from './replacements';
import { distinctCardTypes, cardTypeLinesOf } from './cardTypes';
import { isLifeLocked } from './playerProtection';
import { zoneKey, asSeat, labelFor, opponentsOf, isSeatId, seatOfPermanent, defaultDefender, nextSeatAfter, liveSeats, findPermanent } from './seats';
import { creatureTypeNames, cardHasCreatureSubtype } from './creatureTypeEffects';

const PERMANENT_TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'land', 'planeswalker'];
import { playerCountersOf, spendEnergy } from './playerCounters';
import { permanentCounterLock } from './counterLocks';
import { loyaltyDelta } from './loyaltyX';
import { exhaustSpent, exhaustRefueled } from './exhaust';
import { evidenceCandidates, evidenceValue, canCollectEvidence, collectEvidenceMutations } from './evidence';
import { hasMaxSpeed, speedOf } from './speed';
import { normalizeStep, labelOf,turnOrdinal, COMBAT_STEPS } from './phases';
import { activationRestrictionError } from './namedActivations';
import {collectTappedTriggers,queueTappedTriggers} from './tappedTriggers';
import { cardColors } from './colors';
import { activeOpponentTargetOf } from './opponentReanimationShape';
import { spellManaValue } from './delayedMana';
import { shedOrder } from './shedOrder';
import { detachEquipment } from './equipment';
import { matchesOfferingType } from './offering';
import { counted } from './words';
import { craftCandidates, craftMaterialsPay, craftMaterialsMax, autoCraftMaterials, canCraft, craftStamp, craftKey } from './craft';

const typeOf = (card) => String(card?.typeLine || '').toLowerCase();
const isCreature = (card) => typeOf(card).includes('creature');

/**
 * 0.7.0 P7 — the power crew counts, read THROUGH the statics layer.
 *
 * "Tap any number of untapped creatures you control with total power N or
 * greater" is a question about current power, so an anthem's +1/+1, an
 * Equipment's bonus and a +1/+1 counter all count toward it. `effectiveStats`
 * is the same shared answer the SBA and DAMAGE_CREATURE read, so a creature big
 * enough to crew here is big enough to crew everywhere.
 */
const statPower = (card, state) => {
  // A bare `{}` is a board with no seat's field — the statics scan reads every
  // seat's battlefield with a default, so no two-key stand-in is needed.
  const p = effectiveStats(state || {}, card).power;
  return Number.isFinite(p) ? p : 0;
};

/**
 * 0.7.20 — the SAME power the crew validator counts, for the picker to show.
 *
 * Reported live: Scrapyard Recombiner could not be chosen to crew Demonic
 * Junker. It is a printed 0/0 with modular 2, so it sits on the battlefield as
 * a 2/2 — `validateCosts` above counted it (through `effectiveStats`) while
 * CostChoiceModal summed the PRINTED `power` field and showed 0/2 with the
 * creature ticked. Two answers to "how much does this creature crew for", and
 * the one the player saw was wrong. Exported so the modal reads this one.
 */
export const crewPowerOf = (state, card, atom = null) => statPower(card, state) + (atom?.kind === 'crew' ? crewBonusOf(card, !!atom.saddle) : 0);

// EDHREC cluster 361 — the Pilot token's "This token crews Vehicles as though
// its power were 2 greater." (Shorikai, Reckoner Bankbuster), and Defend the
// Rider's "saddles Mounts and crews Vehicles": a bonus to the power it taps
// for, counted only where it says.
export const CREW_BONUS_RE = /^this (?:token|creature) (saddles mounts and crews vehicles|crews vehicles|saddles mounts) as though its power were (\d+) greater\.?$/i;
export const crewBonusOf = (card, saddle = false) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = line.trim().match(CREW_BONUS_RE);
    if (m && (saddle ? /saddles/i : /crews/i).test(m[1])) return Number(m[2]) || 0;
  }
  return 0;
};

// Any seat's keys (four-seat series, step 1D); an unknown side reads the
// AI's, the bias these helpers have always had.
const fieldKey = (side) => zoneKey(asSeat(side, 'ai'), 'Battlefield');
const handKey = (side) => zoneKey(asSeat(side, 'ai'), 'Hand');
const lifeKey = (side) => zoneKey(asSeat(side, 'ai'), 'Life');
const label = (side) => labelFor(asSeat(side, 'ai'));

// Without a commander the number is undefined and the cost can't be paid (CR 903.4f).
export const activationLifeCost=(atom,state,side)=>atom.amount==='commanderColors'?
  commanderIdentity(state?.[zoneKey(side,'CommandZone')])?.length??Infinity:Number(atom.amount);

// Life committed to another activated cost cannot also pay a Phyrexian pip.
export const activationLifePaymentContext = (state, side, ability) => ({
  life: Math.max(0, (Number(state?.[lifeKey(side)]) || 0) - (ability?.costs || [])
    .filter(cost => cost.kind === 'life').reduce((total,cost) => total + Math.max(0,activationLifeCost(cost,state,side) || 0),0)),
  lifeLocked: isLifeLocked(state,side),
  ...(ability?.borrowedGrant?.blueAsAnyColor && ability.borrowedGrant.controller === side ? {blueAsAnyColor:true} : {})
});

/**
 * Does a permanent match a cost filter like "a creature", "two Elves",
 * "another artifact"? Deliberately loose in the same way statics.js is: a
 * filter we can't read matches nothing rather than matching everything.
 */
// 0.7.7 review — qualifiers a TYPE-LINE test cannot judge. A negation of one of
// these must refuse rather than pass, because "is it absent from the type line"
// is trivially true for every card and would widen the filter to everything.
const NON_TYPE_QUALIFIERS = new Set([
  'attacking', 'blocking'
]);

// … and the ones it can judge from the card itself, asked word by word ahead
// of the type words: a colour (CR 105.2 — "another black creature", "a green
// creature"), a token (CR 111.1), tapped, and the host of the source ("Sacrifice
// enchanted creature").
const FILTER_COLORS = new Set(['white', 'blue', 'black', 'red', 'green']);
const FILTER_ADJECTIVES = {
  // Artifacts, legendaries, and Sagas are historic (CR 700.6).
  historic: card => /\b(?:artifact|legendary|saga)\b/i.test(card.typeLine || ''),
  // Assassins, Mercenaries, Pirates, Rogues and Warlocks are outlaws (CR 700.12).
  outlaw: (card, statics) => creatureTypeNames(card, statics).some(type => /^(?:assassin|mercenary|pirate|rogue|warlock)$/i.test(type)),
  colorless: (card, statics) => cardColors(card, statics).size === 0,
  monocolored: (card, statics) => cardColors(card, statics).size === 1,
  multicolored: (card, statics) => cardColors(card, statics).size > 1,
  token: card => !!card.isToken,
  tokens: card => !!card.isToken,
  tapped: card => !!card.tapped,
  untapped: card => !card.tapped,
  enchanted: (card, _statics, source) => !!source?.attachedTo && source.attachedTo === card.instanceId,
  equipped: (card, _statics, source) => !!source?.attachedTo && source.attachedTo === card.instanceId
};
const adjectiveHolds = (word, card, statics, source) => FILTER_COLORS.has(word) ? cardColors(card, statics).has(word)
  : FILTER_ADJECTIVES[word] ? FILTER_ADJECTIVES[word](card, statics, source) : null;

// Words that carry no type information inside a filter phrase. "creature card"
// and "creature" restrict the same set; keeping `card` would fail every match,
// since no type line contains it.
const FILTER_FILLER = new Set(['card', 'cards', 'target', 'permanent', 'permanents']);

// Whole words of the type line: a Pirate is no Rat. A changeling is every
// creature type, wherever it is (CR 702.73a).
const hasTypeWord = (card, word, statics) => new RegExp(`(?:^|[^a-z-])${word.replace(/[^a-z-]/g, '\\$&')}(?![a-z-])`).test(typeOf(card)) ||
  ((!!card?.lastKnownChangeling || hasKeywordWithStatics(card, 'changeling', statics)) && cardHasCreatureSubtype(card, word, statics));

export const matchesFilter = (card, filter, source, statics = null) => {
  if (card && statics) card = { ...card, typeLine: effectiveTypeLine(card, statics) };
  const f = String(filter || '').toLowerCase().trim();
  if (!f) return false;
  // "A land with a trap counter on it": the counter, and the rest of the words.
  const marked = f.match(/^(.+?) with an? (\S+) counter on it$/);
  if (marked) return Number(normalizeCounters(card)[marked[2]]) > 0 && matchesFilter(card, marked[1], source, statics);
  if (/^(?:(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:another|other)\s+/.test(f) && !/\bor\b(?! (?:greater|less)\b)/.test(f) &&
      card.instanceId === source?.instanceId) return false;
  // "Monocolored instant or sorcery" (Maestros Confluence): the color goes for both.
  const tinted = f.match(/^(\S+) (instant or sorcery)$/), tint = tinted && adjectiveHolds(tinted[1], card, statics, source);
  if (typeof tint === 'boolean') return tint && matchesFilter(card, tinted[2], source, statics);
  // A compound type filter — Deadly Dispute's "an artifact or creature",
  // Chaos Warp's "artifact or enchantment". Split and accept either side.
  // Without this the filter matched nothing at all, so a cost the parser had
  // just accepted could never be paid: the picker would offer zero legal
  // sacrifices on a board full of them.
  // "artifacts and/or creatures" is the same choice for each one picked.
  if (/\bor\b(?! (?:greater|less)\b)/.test(f)) {
    const parts = f.split(/,?\s+(?:and\/)?or\s+(?!greater\b|less\b)|,\s+/).map(p => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      // One "another" goes for the whole choice ("another creature or
      // artifact"), unless the next word has a determiner of its own ("another
      // creature or an artifact"); and "a black or artifact creature" is a creature.
      const other = /^(?:(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:another|other)\s+/.test(f);
      const noun = parts.at(-1).match(/\s(creatures?|permanents?)$/);
      return parts.map((p, i) => i < parts.length - 1 && noun && FILTER_COLORS.has(p.replace(/^(?:an?|another|other)\s+/, '')) ? `${p} ${noun[1]}` : p)
        .some((p, i) => matchesFilter(card, i > 0 && other && !/^(?:an?|another|other)\s/.test(p) ? `other ${p}` : p, source, statics));
    }
  }
  // Drop determiners and a leading count. The parser normally hands us a bare
  // noun (it captures the count separately), but direct callers may not.
  const noun = f
    .replace(/^(a|an|another|other|each|all)\s+/, '')
    .replace(/^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+/, '')
    .replace(/^(other|another)\s+/, '')
    .replace(/\s+you control$/, '')
    .trim();
  // 0.7.7 O1 — a NEGATED type binds to its own word and the rest of the filter
  // still has to match: "non-Avatar creature" is a creature that is not an
  // Avatar, "nonland permanent" is a permanent that is not a land. Both
  // spellings, because oracle text uses "non-Avatar" and "nonland". Without
  // this the whole phrase went to `tl.includes('non-avatar creature')` and
  // matched nothing, so a filter the parser had just read offered zero
  // candidates. The `/^non-?(.+)$/` read at abilities.js:4455 and 4550 is the
  // existing in-repo shape; this is the same question asked in the one place
  // every filtered cost and pool already asks it.
  // EDHREC cluster 237 — "a suspected creature" (Rune-Brand Juggler): the
  // designation, and then the rest of the filter.
  const suspectedNoun = noun.match(/^suspected\s+(.+)$/);
  if (suspectedNoun) return !!card?.suspected && matchesFilter(card, suspectedNoun[1], source);
  // EDHREC cluster 360 — "a creature with defender" (Towering Titan's cost): the
  // keyword, granted ones included, and then the rest of the filter.
  const withKeyword = noun.match(/^(.+?)\s+with\s+(flying|defender|reach|trample|haste|vigilance|deathtouch|lifelink|menace|first strike|double strike)$/);
  if (withKeyword) return hasKeywordWithStatics(card, withKeyword[2], statics) && matchesFilter(card, withKeyword[1], source, statics);
  // "a creature with power 4 or greater" (Savage Order), "a creature named
  // Festering Newt", "a creature of the chosen type" (Etchings of the Chosen).
  const withStat = noun.match(/^(.+?)\s+with\s+(power|toughness|mana value)\s+(\d+)(?:\s+or\s+(greater|less))?$/);
  if (withStat) {
    const have = withStat[2] === 'mana value' ? spellManaValue({ ...card, xValue: 0 }) : getStats(card, statics?.get?.(card.instanceId))[withStat[2]];
    const want = Number(withStat[3]);
    return (withStat[4] === 'greater' ? have >= want : withStat[4] === 'less' ? have <= want : have === want) && matchesFilter(card, withStat[1], source, statics);
  }
  const namedNoun = noun.match(/^(.+?)\s+named\s+(.+)$/);
  if (namedNoun) return String(card?.name || '').toLowerCase() === namedNoun[2] && matchesFilter(card, namedNoun[1], source, statics);
  const chosenNoun = noun.match(/^(.+?)\s+of the chosen type$/);
  if (chosenNoun) return !!source?.chosenType && creatureTypeNames(card, statics).some(t => t.toLowerCase() === String(source.chosenType).toLowerCase()) &&
    matchesFilter(card, chosenNoun[1], source, statics);
  const [adjective, afterAdjective] = noun.split(/\s+(.*)/s);
  const holds = adjectiveHolds(adjective, card, statics, source);
  if (holds !== null) return holds && (!afterAdjective || matchesFilter(card, afterAdjective, source, statics));
  const negated = noun.match(/^non-?([\w-]+)(?:\s+(.*))?$/);
  if (negated) {
    // 0.7.7 review — a negation this predicate cannot EVALUATE must narrow,
    // not widen. It answers by looking in the type line, so it can only judge
    // negated TYPES. "nonblack creature" negates a colour, which no type line
    // mentions, so `includes('black')` is false for a black creature and the
    // filter would let it through — wrong in the direction that matters
    // (0.5.0 rule 3). Refuse instead. No corpus filter reaches this today;
    // Dark Hatchling's "destroy target nonblack creature" is one template away.
    if (NON_TYPE_QUALIFIERS.has(negated[1])) return false;
    const judged = adjectiveHolds(negated[1], card, statics, source);
    if (judged === null ? hasTypeWord(card, negated[1], statics) : judged) return false;
    const rest = (negated[2] || '').trim();
    return rest ? matchesFilter(card, rest, source, statics) : true;
  }
  if (!noun || noun === 'permanent' || noun === 'permanents') return true;
  // 0.7.7 review — a MULTI-WORD type phrase is a conjunction of its words, not
  // a substring. Oracle text writes "Dragon creature card" and the type line
  // writes "Creature — Dragon", so `tl.includes('dragon creature')` is false
  // for every Dragon ever printed. Haven of the Spirit Dragon found this the
  // expensive way: the entry claimed the clause, offered nothing, and the land
  // had already been sacrificed to pay for it.
  const words = noun.split(/\s+/).filter(w => w && !FILTER_FILLER.has(w));
  if (words.length === 0) return true;
  const wordMatches = (w) => {
    const forms = [w];
    if (w.endsWith('ves')) forms.push(w.slice(0, -3) + 'f');
    if (w.endsWith('ies')) forms.push(w.slice(0, -3) + 'y');
    if (w.endsWith('es')) forms.push(w.slice(0, -2));
    if (w.endsWith('s')) forms.push(w.slice(0, -1));
    return forms.some(f => hasTypeWord(card, f, statics)) || (/^tokens?$/.test(w) && !!card.isToken);
  };
  return words.every(wordMatches);
};

// EDHREC cluster 124 — whom a returned attacker was attacking: its stored
// defender, the controller of the planeswalker it attacked, else the seat a
// two-seat attack always meant (attackers.js `defenderOf`, restated here
// because this module sits below it).
export const returnedAttackerDefender = (state, card, side) => {
  if (isSeatId(card.attackingPlayer)) return card.attackingPlayer;
  const walkerSeat = card.attackingWalkerId ? seatOfPermanent(state, card.attackingWalkerId) : null;
  if (walkerSeat && walkerSeat !== side) return walkerSeat;
  return defaultDefender(state, side) || nextSeatAfter(state, side);
};

/** Permanents on `side`'s battlefield that could pay a filtered cost atom. */
// EDHREC cluster 361 — which counter to remove for "remove a counter from …":
// a -1/-1 counter first (losing it helps), then any other kind, then +1/+1,
// lore and loyalty last.
const COUNTER_KEEP = ['+1/+1', 'lore', 'loyalty'];
export const counterToRemove = (card) => {
  const kinds = Object.entries(normalizeCounters(card)).filter(([, n]) => Number(n) > 0).map(([k]) => k);
  return kinds.find(k => k === '-1/-1') || kinds.find(k => !COUNTER_KEEP.includes(k)) || COUNTER_KEEP.find(k => kinds.includes(k)) || null;
};
const countersOf = (card, type) => Number(normalizeCounters(card)[type]) || 0;
/** A creature the loss of its +1/+1 counter would kill pays last. */
const NAMED_COUNTER_RANK = (card, type) => Number(type === '+1/+1' && isCreature(card) && getStats(card).toughness <= 1) * 100 - countersOf(card, type);
const COUNTER_LOSS_RANK = (card) => { const k = counterToRemove(card); return k === '-1/-1' ? 0 : !COUNTER_KEEP.includes(k) ? 1 : 2 + COUNTER_KEEP.indexOf(k); };

export const candidatesFor = (state, side, atom, source) => {
  const field = (state[fieldKey(side)] || []).filter(c => !c.phasedOut);
  const statics = computeStatics(state);
  switch (atom.kind) {
    // EDHREC cluster 120 — the Flares' "a nontoken white creature": the
    // qualifiers a type line cannot judge ride the atom as fields.
    // EDHREC cluster 152 — a permanent that can't be sacrificed (Alexios)
    // pays no sacrifice cost.
    // EDHREC cluster 243 — casualty's "with power N or greater" (`minPower`).
    // EDHREC cluster 552 — a return chosen like a sacrifice (`returnToHand`)
    // is no sacrifice; sneak's is of an unblocked attacker, web-slinging's of
    // a tapped creature.
    case 'sacrifice':
      return field.filter(c => (atom.offering ? matchesOfferingType(c, atom.filter, statics) : matchesFilter(c, atom.filter, source, statics)) && (atom.returnToHand || !cantBeSacrificed(c)) &&
        (!atom.unblockedAttacker || (c.attacking && !(c.blockedBy || []).length)) && (!atom.tappedOnly || !!c.tapped) && !(atom.exceptIds || []).includes(c.instanceId) &&
        !(atom.notSource && c.instanceId === source?.instanceId) && (!atom.nontoken || !c.isToken) && (!atom.color || cardColors(c, statics).has(atom.color)) &&
        (!Number.isFinite(atom.minPower) || effectiveStats(state, c).power >= atom.minPower));
    // EDHREC cluster 243 — conspire's "that share a color with it" (the spell).
    case 'tapOther':
      return field.filter(c => !c.tapped && matchesFilter(c, atom.filter, source, statics) &&
        (atom.sourceToo || c.instanceId !== source?.instanceId) &&
        (!atom.color || cardColors(c, statics).has(atom.color)) &&
        (!atom.sharesColorWith || [...cardColors(c, statics)].some(color => cardColors(source, statics).has(color))));
    // EDHREC cluster 361 — a permanent of the filter with a counter on it.
    case 'removeCounterFrom':
      return field.filter(c => matchesFilter(c, atom.filter, source, statics) && (atom.counterType ? countersOf(c, atom.counterType) > 0 : Object.values(normalizeCounters(c)).some(n => Number(n) > 0)));
    case 'returnToHand':
      // EDHREC cluster 124 — ninjutsu's "an unblocked attacking creature you
      // control": attacking, and no blocker named it once blocks were made.
      if (atom.unblockedAttacker) return field.filter(c => c.attacking && !(c.blockedBy || []).length &&
        /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
      return field.filter(c => matchesFilter(c, atom.filter, source, statics));
    case 'discard':
      // EDHREC cluster 151 — a TYPED discard ("Discard a creature card",
      // Fauna Shaman) offers only the cards of that type.
      // EDHREC cluster 528 — and a bound one (Kozilek), the cards of exactly
      // the mana value its activation bound.
      return (state[handKey(side)] || []).filter(c => (!atom.filter || matchesFilter(c, atom.filter, source, statics)) &&
        (!Number.isFinite(atom.mvExact) || spellManaValue({ ...c, xValue: 0 }) === atom.mvExact));
    // EDHREC cluster 269 — and from the battlefield ("Exile a creature you
    // control", The Soul Stone's harness), never the source itself.
    case 'exile':
      if (atom.zone === 'battlefield') return field.filter(c => c.instanceId !== source?.instanceId && matchesFilter(c, atom.filter, source, statics));
      return (state[zoneKey(side, 'Graveyard')] || []).filter(c => matchesFilter(c, atom.filter, source, statics));
    // 0.7.0 P7 — crew taps UNTAPPED CREATURES you control, and the Vehicle
    // itself is a legal crewer once it is one (it never is here — a Vehicle is
    // not a creature until it has been crewed). Excluding the source anyway
    // would be a rule this file invented.
    // EDHREC cluster 238 — collect evidence: the cards in its graveyard.
    case 'collectEvidence':
      return evidenceCandidates(state, side);
    // EDHREC cluster 545 — craft's materials: the seat's other permanents and
    // the cards in its graveyard, in one pool (engine/craft.js).
    case 'craft':
      return craftCandidates(state, side, atom, source, statics);
    // EDHREC cluster 236 — saddle taps OTHER creatures (CR 702.171a).
    case 'crew':
      return field.filter(c => !c.tapped && !(atom.saddle && c.instanceId === source?.instanceId) &&
        /\bcreature\b/i.test(effectiveTypeLine(c, statics)));
    default:
      return [];
  }
};

/** Cost atoms that require the player to pick specific cards. */
export const costNeeds = (ability, source) =>
  (ability?.costs || []).filter(atom =>
    (atom.kind === 'sacrifice' && !atom.self) ||
    // 0.7.19 — a SELF discard names its own card, exactly as `sacrifice.self`
    // does: cycling's cost is "discard THIS card", so there is nothing to pick
    // and opening a picker would let the player pay it with a different card.
    // The exclusion is guarded on `self` so every ordinary discard cost still
    // walks the CostChoiceModal it always has.
    (atom.kind === 'discard' && !atom.self) ||
    atom.kind === 'tapOther' ||
    atom.kind === 'exile' ||
    (atom.kind === 'returnToHand' && !atom.self) ||
    atom.kind === 'crew' ||
    atom.kind === 'collectEvidence' ||
    atom.kind === 'craft' ||
    atom.kind === 'removeCounterFrom'
  ).map(atom => ({
    atom,
    // 0.7.0 P7 — crew is the first cost whose requirement is a THRESHOLD rather
    // than a count: "tap any number of creatures with total power N or
    // greater". Every consumer reads `metric` and falls back to `count`, so a
    // cost that does not carry one behaves exactly as it always did.
    ...(atom.kind === 'crew' ? { metric: 'power', threshold: atom.power } : {}),
    // EDHREC cluster 238 — and collect evidence's, by mana value.
    ...(atom.kind === 'collectEvidence' ? { metric: 'manaValue', threshold: atom.amount } : {}),
    // 0.7.19 — a count of 'X' is the CONTROLLER's to size ("Sacrifice X
    // Treasures", "Tap X untapped creatures you control"). `variable` is what
    // the modal's ready check and autoCostChoices read; `count: null` so no
    // consumer ever compares against the string 'X' — the 0.7.4-review NaN
    // trap this replaces. min 1 on purpose: an X of 0 pays nothing for
    // nothing, and offering it is noise.
    ...(atom.count === 'X' || atom.amount === 'X' ? { variable: true, min: 1 } : {}),
    // "Sacrifice three artifact tokens with different names": one of a name.
    ...(atom.distinctNames ? { groupBy: 'name' } : {}),
    // EDHREC cluster 545 — craft's materials, from both zones in one picker:
    // "N or more" is sized by the picks (never fewer than N); a list or a
    // shared card type is checked as a whole (craftMaterialsPay).
    ...(atom.kind === 'craft' ? { prompt: `Craft — exile ${atom.materials.text}`,
      description: 'Choose from among the permanents you control and the cards in your graveyard.',
      ...(atom.materials.max === null ? { variable: true, min: atom.materials.min } : {}) } : {}),
    count: atom.count === 'X' || atom.amount === 'X' || (atom.kind === 'craft' && atom.materials.max === null)
      ? null
      : atom.kind === 'craft' ? craftMaterialsMax(atom, [])
      : atom.kind === 'discard'
        ? (atom.amount === 'hand' ? 'hand' : atom.amount)
        : (atom.count ?? atom.amount ?? 1),
    source
  }));

/**
 * Mana sources usable to pay an ability's own mana cost.
 *
 * A permanent whose {T} is part of the cost cannot also be tapped for mana to
 * pay that same cost — it only untaps once. Without this filter the solver
 * happily picks the source itself, and the log shows it tapped twice
 * ("[Mana] AI taps Mind Stone" followed by "[Cost] AI taps Mind Stone").
 *
 * Sacrificing is different and stays allowed: tapping a permanent for mana and
 * then sacrificing it to its own ability is legal and idiomatic.
 */
export const manaSourcesFor = (battlefield, ability, source) => {
  const tapsItself = (ability?.costs || []).some(c => c.kind === 'tap' || c.kind === 'untap');
  if (!tapsItself || !source) return battlefield || [];
  return (battlefield || []).filter(c => c.instanceId !== source.instanceId);
};

/** Osgir's X is the mana value of the chosen cost card, not a free number. */
export const hasExileBoundX = (ability) => (ability?.costs || []).some(c => c.kind === 'exile' && c.manaValueX);

export const exileCostX = (state, ability, source, side, chosen = {}) => {
  const needs = costNeeds(ability, source);
  const index = needs.findIndex(n => n.atom.kind === 'exile' && n.atom.manaValueX);
  if (index < 0 || chosen[index]?.length !== 1) return null;
  const picked = candidatesFor(state, side, needs[index].atom, source).find(c => c.instanceId === chosen[index][0]);
  return picked ? Math.max(0, Number(picked.cmc) || 0) : null;
};

/**
 * EDHREC cluster 528 — Kozilek, the Great Distortion: "Discard a card with
 * mana value X: Counter target spell with mana value X." The target is
 * chosen before the cost is paid (CR 602.2b), and the only X the sentence
 * allows is that spell's mana value, so both activation flows take the
 * target first and bind X into the discard (`mvExact`): the pick, the
 * payment check and the AI's choice then read the one number, and the
 * activation stamps it on the stack item as `xValue` for the counter.
 */
export const discardBoundX = (ability) => ability?.kind === 'activated' &&
  (ability.costs || []).some(c => c.kind === 'discard' && c.manaValueX);
export const bindDiscardX = (ability, mv) => ({ ...ability, costs: (ability.costs || []).map(c =>
  c.kind === 'discard' && c.manaValueX ? { ...c, mvExact: mv } : c) });

export const validExileCostChoices = (state, ability, source, side, chosen = {}) =>
  // One permanent sacrificed (or returned) pays one part of the cost.
  !paidTwice(costNeeds(ability, source), chosen) && costNeeds(ability, source).every((need, index) => {
    // EDHREC cluster 528 — a bound discard (Kozilek) is paid with exactly one
    // card of that mana value from the hand; an unbound one is not payable.
    if (need.atom.kind === 'discard' && need.atom.manaValueX) {
      const picked = chosen[index] || [];
      return Number.isFinite(need.atom.mvExact) && picked.length === 1 &&
        candidatesFor(state, side, need.atom, source).some(c => c.instanceId === picked[0]);
    }
    // EDHREC cluster 545 — craft's materials: each a candidate, and together a payment.
    if (need.atom.kind === 'craft') {
      const pool = candidatesFor(state, side, need.atom, source), picked = (chosen[index] || []).map(id => pool.find(c => c.instanceId === id));
      return picked.every(Boolean) && craftMaterialsPay(need.atom, picked);
    }
    if (need.atom.kind !== 'exile') return true;
    const picked = chosen[index] || [];
    const candidates = candidatesFor(state, side, need.atom, source);
    return picked.length === need.count && new Set(picked).size === picked.length &&
      picked.every(id => candidates.some(c => c.instanceId === id));
  });

/** Can every part of a cost be paid with cards of its own (a bipartite matching)? */
const distinctPayment = (parts, idsFor) => {
  const slots = parts.flatMap(a => { const ids = idsFor(a); return Array.from({ length: a.count ?? 1 }, () => ids); });
  const holder = new Map();
  const place = (slot, seen) => slots[slot].some(id => {
    if (seen.has(id)) return false;
    seen.add(id);
    if (holder.has(id) && !place(holder.get(id), seen)) return false;
    holder.set(id, slot);
    return true;
  });
  return slots.every((_, slot) => place(slot, new Set()));
};

/**
 * What may be picked for one part of a cost: nothing an earlier part already
 * takes, and nothing that would leave a later sacrifice without a card.
 */
export const costPickCandidates = (state, side, needs, index, chosen, source) => {
  // A creature tapped for one part may still be sacrificed for the next.
  const need = needs[index], taps = n => n.atom.kind === 'tapOther' || n.atom.kind === 'crew';
  const spent = needs.slice(0, index).flatMap((n, i) => n.atom.kind === 'removeCounterFrom' || (taps(n) && !taps(need)) ? [] : chosen?.[i] || []);
  // The counters named for the parts before this one are gone.
  const removed = id => needs.slice(0, index).filter((n, i) => n.atom.kind === 'removeCounterFrom' && n.atom.counterType === need.atom.counterType && (chosen?.[i] || []).includes(id)).length;
  const free = candidatesFor(state, side, need.atom, source).filter(c => !spent.includes(c.instanceId) &&
    !(need.atom.kind === 'removeCounterFrom' && need.atom.counterType && countersOf(c, need.atom.counterType) <= removed(c.instanceId)));
  const later = need.atom.kind === 'sacrifice' && need.count === 1
    ? needs.slice(index + 1).map(n => n.atom).filter(a => a.kind === 'sacrifice' && Number.isInteger(a.count ?? 1)) : [];
  if (!later.length) return free;
  const open = later.map(a => candidatesFor(state, side, a, source).map(c => c.instanceId).filter(id => !spent.includes(id)));
  return free.filter(c => distinctPayment(later, a => open[later.indexOf(a)].filter(id => id !== c.instanceId)));
};

const paidTwice = (needs, chosen) => {
  const ids = needs.flatMap((need, index) => ['sacrifice', 'returnToHand', 'exile'].includes(need.atom.kind) ? chosen[index] || [] : []);
  return new Set(ids).size !== ids.length;
};

/**
 * The X a counted cost sets ("Tap X untapped Knights you control", "Sacrifice
 * X Squirrels"): how many were chosen, or null when no part of the cost does.
 */
export const countedCostX = (ability, source, chosen) => {
  const at = costNeeds(ability, source).findIndex(need => need.variable && ['sacrifice', 'tapOther'].includes(need.atom.kind));
  return at < 0 ? null : (chosen?.[at] || []).length;
};
/** … and as it was paid, off the stack item's record. */
export const paidCostX = (ability, costPaid) => {
  const atom = (ability?.costs || []).find(a => a.count === 'X' || a.amount === 'X');
  const paid = atom?.kind === 'sacrifice' ? costPaid?.sacrificed : atom?.kind === 'tapOther' ? costPaid?.tapped : null;
  return Array.isArray(paid) ? paid.length : null;
};
/** … and the choices for an X the activating seat names: no more than that, null when it can't. */
export const costChoicesForX = (ability, source, chosen, x) => {
  const at = Number.isSafeInteger(x) && x > 0 ? costNeeds(ability, source).findIndex(need => need.variable && ['sacrifice', 'tapOther'].includes(need.atom.kind)) : -1;
  return at < 0 ? chosen : (chosen?.[at] || []).length < x ? null : { ...chosen, [at]: chosen[at].slice(0, x) };
};

/**
 * Pick cards to pay each choice-requiring cost, for a side with no UI
 * (0.3.0 R3). Returns the same { needIndex: [instanceId] } shape the player's
 * modals produce.
 *
 * `claimed` lets a model propose its own picks; anything it names that isn't a
 * legal candidate is dropped, and the remainder is topped up automatically.
 * The model can therefore influence the choice but never pay a cost with a
 * card it doesn't control or that doesn't match the filter.
 */
export const autoCostChoices = (state, ability, source, side, claimed = {}) => {
  const chosen = {};
  costNeeds(ability, source).forEach((need, index, all) => {
    // EDHREC cluster 545 — craft: the materials the seat misses least
    // (engine/craft.js), or the model's own picks when they pay.
    if (need.atom.kind === 'craft') {
      chosen[index] = autoCraftMaterials(state, side, need.atom, source, computeStatics(state), claimed[index]);
      return;
    }
    // What pays one part of the cost can't pay another ("Sacrifice a Swamp and
    // a Forest" is two lands), and a card a later part could need goes last.
    const candidates = costPickCandidates(state, side, all, index, chosen, source);
    const later = new Set(all.slice(index + 1).filter(n => n.atom.kind === need.atom.kind).flatMap(n => candidatesFor(state, side, n.atom, source).map(c => c.instanceId)));

    // 0.7.0 P7 — a THRESHOLD need takes the FEWEST creatures that reach it, so
    // biggest first. The count-based sort below is ascending on purpose (give
    // up the least valuable permanent), and using it here would tap the most
    // creatures possible to crew — legal, and a terrible choice nobody would
    // make by hand.
    if (need.metric === 'power' || need.metric === 'manaValue') {
      const valueOf = c => (need.metric === 'manaValue' ? evidenceValue(c) : crewPowerOf(state, c, need.atom));
      const legalIds = (claimed[index] || [])
        .filter(id => candidates.some(c => c.instanceId === id));
      // EDHREC cluster 236 — saddling taps creatures that could have attacked
      // beside the Mount: those that cannot attack this turn go first, then
      // the smallest.
      const idle = c => !!c.summoningSickness && !c.haste && !/(?:^|\n)haste\b/i.test(c.rulesText || '');
      const byPower = [...candidates].sort((a, b) => need.atom.saddle
        ? Number(idle(b)) - Number(idle(a)) || (idle(a) ? statPower(b, state) - statPower(a, state) : statPower(a, state) - statPower(b, state))
        : valueOf(b) - valueOf(a));
      const picked = [];
      let total = 0;
      [...legalIds.map(id => candidates.find(c => c.instanceId === id)),
        ...byPower.filter(c => !legalIds.includes(c.instanceId))].forEach(c => {
        if (total >= need.threshold) return;
        picked.push(c.instanceId);
        total += valueOf(c);
      });
      chosen[index] = total >= need.threshold ? picked : [];
      return;
    }

    const legal = (claimed[index] || [])
      .filter(id => candidates.some(c => c.instanceId === id));

    // 0.7.19 — a VARIABLE need: the model's claimed picks set X, and with no
    // claim the AI pays with everything — the tapXPump policy (the payoff is
    // why the ability was activated at all).
    if (need.variable) {
      chosen[index] = legal.length > 0 ? legal : candidates.map(c => c.instanceId);
      return;
    }

    const want = need.count === 'hand' ? candidates.length : need.count;

    // Order the remainder by what a competent opponent would give up first:
    // the least valuable permanent, or the most expensive card in hand.
    // EDHREC cluster 119 — Station's payoff IS the tapped creature's power,
    // so it taps the biggest one; every other tap gives up the smallest.
    // EDHREC cluster 140 — a sacrifice whose record the effect reads gives up
    // what the effect wants (engine/sacrificePreference.js), and no sacrifice
    // gives up the commander while another permanent will do.
    // EDHREC cluster 269 — a permanent exiled from the battlefield is given up as a sacrifice is.
    const givesUpPermanent = need.atom.kind === 'sacrifice' || (need.atom.kind === 'exile' && need.atom.zone === 'battlefield');
    const prefer = givesUpPermanent ? sacrificePreference(ability?.effects, state, side, { activated: true }) : null;
    // EDHREC cluster 528 — a bound mana value (Kozilek): the cards of that
    // mana value tie on cost, so the one the seat values least goes, in the
    // order its forced discards shed (engine/shedOrder.js).
    const shed = need.atom.kind === 'discard' && Number.isFinite(need.atom.mvExact)
      ? shedOrder(state, side, state[handKey(side)] || []).map(c => c.instanceId) : null;
    const rest = candidates
      .filter(c => !legal.includes(c.instanceId))
      .sort((a, b) => shed ? shed.indexOf(a.instanceId) - shed.indexOf(b.instanceId)
        : need.atom.kind === 'discard'
        ? (b.cmc || 0) - (a.cmc || 0)
        // EDHREC cluster 361 — the counter that costs least to lose (counterToRemove).
        : need.atom.kind === 'removeCounterFrom' && need.atom.counterType ? NAMED_COUNTER_RANK(a, need.atom.counterType) - NAMED_COUNTER_RANK(b, need.atom.counterType)
        : need.atom.kind === 'removeCounterFrom' ? COUNTER_LOSS_RANK(a) - COUNTER_LOSS_RANK(b)
        : ability?.keyword === 'station' ? statPower(b, state) - statPower(a, state)
        : prefer ? prefer(a, b)
        : (givesUpPermanent ? Number(!!a.isCommander) - Number(!!b.isCommander) : 0) ||
          (Number(a.power) || 0) - (Number(b.power) || 0));

    // An ability of a graveyard card doesn't pay with that card while others will do (Salvage Titan).
    if (need.atom.kind === 'exile' && need.atom.zone === 'graveyard') rest.sort((a, b) => Number(a.instanceId === source?.instanceId) - Number(b.instanceId === source?.instanceId));
    // Nor does one that taps permanents tap its source first ("Tap an untapped creature you control: This creature gains flying").
    if (need.atom.sourceToo) rest.sort((a, b) => Number(a.instanceId === source?.instanceId) - Number(b.instanceId === source?.instanceId));
    if (later.size) rest.sort((a, b) => Number(later.has(a.instanceId)) - Number(later.has(b.instanceId)));
    const nameOf = id => candidates.find(c => c.instanceId === id)?.name;
    chosen[index] = [...legal, ...rest.map(c => c.instanceId)]
      .filter((id, i, ids) => !need.atom.distinctNames || ids.findIndex(x => nameOf(x) === nameOf(id)) === i).slice(0, want);
  });
  return chosen;
};

/**
 * Can this ability be activated right now? Returns { ok, reason }.
 * `manaSolvable` is supplied by the caller (Tabletop runs the solver) so this
 * module stays free of the mana engine's context plumbing.
 */
/**
 * 0.8.4 S16 — does an "Activate only if …" restriction the compiler could
 * read hold right now? The compiler hoists it onto `ability.activationCondition`
 * (classifyClause), and this is THE check: validateCosts asks it, and every
 * activation surface asks validateCosts — Tabletop's beginAbilityActivation,
 * the AI validator, priority's response walk, the practice AI's pickAbility.
 * A condition kind nobody here can evaluate refuses, never passes: an
 * unenforced restriction that reads as satisfied is the over-claim direction.
 */
export const activationConditionHolds = (condition, state, side, source = null) => {
  if (!condition) return { ok: true, reason: null };
  // EDHREC cluster 162 — the board, hand, turn and source facts.
  const ok = { ok: true, reason: null }, no = reason => ({ ok: false, reason });
  // EDHREC cluster 554 — forecast: "Activate only during your upkeep".
  if (condition.kind === 'ownUpkeep') return state?.activePlayer === side && /^upkeep$/i.test(String(state?.currentPhase || '')) ? ok : no('Activate only during your upkeep.');
  if (condition.kind === 'beforeAttackers') return state?.activePlayer === side && ['untap', 'upkeep', 'draw', 'main1', 'beginCombat'].includes(state?.currentPhase)
    ? ok : no('Activate only during your turn, before attackers are declared.');
  if (condition.kind === 'controlsLegendaryCreature') {
    const statics = computeStatics(state);
    return (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut && /\blegendary\b/i.test(effectiveTypeLine(c, statics)) && /\bcreature\b/i.test(effectiveTypeLine(c, statics)))
      ? ok : no('Activate only if you control a legendary creature.');
  }
  if (condition.kind === 'opponentMoreLands') {
    const statics = computeStatics(state);
    const lands = seat => (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics))).length;
    const mine = lands(asSeat(side, 'ai'));
    return opponentsOf(state, side).some(seat => lands(seat) > mine) ? ok : no('Activate only if an opponent controls more lands than you.');
  }
  // EDHREC cluster 250 — "an opponent was dealt damage this turn" (combat or not).
  if (condition.kind === 'opponentDamagedThisTurn') return opponentsOf(state, side).some(seat => (Number(state?.damageToPlayersThisTurn?.[seat]) || 0) > 0)
    ? ok : no('Activate only if an opponent was dealt damage this turn.');
  if (condition.kind === 'creatureDiedThisTurn') return (Number(state?.creaturesDiedThisTurn) || (state?.creatureDiedThisTurn ? 1 : 0)) > 0
    ? ok : no('Activate only if a creature died this turn.');
  if (condition.kind === 'creaturesDiedAtLeast') return (Number(state?.creaturesDiedThisTurn) || (state?.creatureDiedThisTurn ? 1 : 0)) >= condition.min
    ? ok : no(`Activate only if ${condition.min} or more creatures died this turn.`);
  // EDHREC cluster 219 — reconfigure's unattach.
  if (condition.kind === 'sourceAttached') return findPermanent(state, source?.instanceId)?.card?.attachedTo ? ok : no('Activate only if it is attached to a creature.');
  if (condition.kind === 'sourceAttacking') return findPermanent(state, source?.instanceId)?.card?.attacking ? ok : no('Activate only while it is attacking.');
  if (condition.kind === 'sourceEnteredThisTurn') {
    const live = findPermanent(state, source?.instanceId)?.card;
    return live && live.enteredTurn === turnOrdinal(state) ? ok : no('Activate only if it entered this turn.');
  }
  // EDHREC cluster 284 — Luminarch Ascension's quest counters.
  if (condition.kind === 'sourceCountersAtLeast') {
    const live = findPermanent(state, source?.instanceId)?.card;
    return live && (normalizeCounters(live)[condition.counterType] || 0) >= condition.min ? ok : no(`Activate only if it has ${condition.min} or more ${condition.counterType} counters on it.`);
  }
  // EDHREC cluster 541 — Temple of Cyclical Time: "it has no time counters
  // on it"; Temple of Power: the noncombat damage red sources this seat
  // controlled dealt this turn (mutations.js recordDamageHit keeps it).
  if (condition.kind === 'sourceCountersAtMost') {
    const live = findPermanent(state, source?.instanceId)?.card, n = live ? normalizeCounters(live)[condition.counterType] || 0 : 0;
    return live && n <= condition.max ? ok
      : no(`Activate only if it has ${condition.max ? `${condition.max} or fewer` : 'no'} ${condition.counterType} counters on it${live ? ` (it has ${n})` : ''}.`);
  }
  if (condition.kind === 'colorNoncombatDamageAtLeast') {
    const n = Number(state?.noncombatDamageByColorThisTurn?.[asSeat(side, 'ai')]?.[condition.color]) || 0;
    return n >= condition.min ? ok
      : no(`Activate only if ${condition.color} sources you controlled dealt ${condition.min} or more noncombat damage this turn (they dealt ${n}).`);
  }
  if (condition.kind === 'sourcePowerAtLeast') {
    const live = findPermanent(state, source?.instanceId)?.card;
    return live && effectiveStats(state, live).power >= condition.min ? ok : no(`Activate only if its power is ${condition.min} or greater.`);
  }
  if (condition.kind === 'controlsColorCount') {
    const statics = computeStatics(state);
    const n = (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && cardColors(c, statics).has(condition.color)).length;
    return n >= condition.min ? ok : no(`Activate only if you control ${condition.min} or more ${condition.color} permanents (you control ${n}).`);
  }
  if (condition.kind === 'landsSameNameAtLeast') {
    const statics = computeStatics(state), names = new Map();
    (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics)))
      .forEach(c => names.set(c.name, (names.get(c.name) || 0) + 1));
    const most = Math.max(0, ...names.values());
    return most >= condition.min ? ok : no(`Activate only if you control ${condition.min} or more lands with the same name (the most is ${most}).`);
  }
  // EDHREC cluster 548 — coven (Ambitious Farmhand): the different powers among its controller's creatures, statics applied.
  if (condition.kind === 'differentPowersAtLeast') {
    const statics = computeStatics(state);
    const n = new Set((state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)))
      .map(c => effectiveStats(state, c).power)).size;
    return n >= condition.min ? ok : no(`Activate only if you control ${condition.min} or more creatures with different powers (you control ${n}).`);
  }
  if (condition.kind === 'handAtLeast') {
    const n = (state?.[zoneKey(asSeat(side, 'ai'), 'Hand')] || []).length;
    return n >= condition.min ? ok : no(`Activate only if you have ${condition.min} or more cards in your hand (you have ${n}).`);
  }
  // EDHREC cluster 124 — ninjutsu: once blockers are declared, through the
  // end of combat (the unblocked attacker the cost returns is its own check).
  if (condition.kind === 'ninjutsuWindow') {
    const step = normalizeStep(state?.currentPhase);
    const open = (step === 'declareBlockers' && !!state?.blocksDeclared) || step === 'combatDamage' || step === 'endCombat';
    return open ? { ok: true, reason: null } : { ok: false, reason: 'Ninjutsu can be activated only after blockers are declared, during combat.' };
  }
  // EDHREC cluster 123 — corrupted: some live opponent has the poison.
  // EDHREC cluster 310 — the energy its controller paid or lost this turn.
  if (condition.kind === 'energySpentAtLeast') return (Number(state?.energySpentThisTurn?.[asSeat(side, 'ai')]) || 0) >= condition.min
    ? { ok: true, reason: null } : { ok: false, reason: `Activate only if you've paid or lost ${condition.min} or more {E} this turn.` };
  if (condition.kind === 'opponentPoisonAtLeast') return opponentsOf(state, side).some(seat => (playerCountersOf(state, seat).poison || 0) >= condition.min)
    ? { ok: true, reason: null } : { ok: false, reason: `Activate only if an opponent has ${condition.min} or more poison counters.` };
  // The Beamtown Bullies — "target opponent whose turn it is": the ability has
  // a legal player target only during a live opponent's turn, and only while
  // that opponent may be targeted (CR 601.2c via 602.2b).
  if (condition.kind === 'activeOpponentTarget') return activeOpponentTargetOf(state, side, source) ? { ok: true, reason: null }
    : { ok: false, reason: "Its target is the opponent whose turn it is — activate it during an opponent's turn." };
  // EDHREC cluster 553 — the loyalty counters among the seat's Jaces (engine/empower.js).
  if (condition.kind === 'loyaltyAmongJacesAtLeast') { const n = loyaltyAmongJaces(state, side);
    return n >= condition.min ? { ok: true, reason: null } : { ok: false, reason: `Activate only if there are ${condition.min} or more loyalty counters among Jaces you control (there are ${n}).` }; }
  if (condition.kind === 'cityBlessing') return hasCityBlessing(state,side) ? {ok:true,reason:null}
    : {ok:false,reason:"Activate only if you have the city's blessing."};
  // EDHREC cluster 555 — Sarevok's Tome: a dungeon completed (engine/venture.js).
  if (condition.kind === 'completedDungeon') return (state?.dungeons?.[side]?.completed || []).length ? {ok:true,reason:null}
    : {ok:false,reason:"Activate only if you've completed a dungeon."};
  if (condition.kind === 'noCreatures') {
    const statics=computeStatics(state);
    return (state[zoneKey(side,'Battlefield')]||[]).some(c=>!c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c,statics)))
      ? {ok:false,reason:'Activate only if you control no creatures.'} : {ok:true,reason:null};
  }
  if(condition.kind==='graveyardCount')return (state?.[zoneKey(side,'Graveyard')]||[]).length>=condition.min?{ok:true,reason:null}:
    {ok:false,reason:`Activate only with ${condition.min} or more cards in your graveyard.`};
  if (condition.kind === 'graveyardSubtypeAtLeast') {
    const n = (state?.[zoneKey(asSeat(side, 'ai'), 'Graveyard')] || [])
      .filter(c => new RegExp(`\\b${condition.subtype}\\b`, 'i').test(c.typeLine || '') || /(?:^|\n)changeling\b/i.test(c.rulesText || '')).length;
    return n >= condition.min ? ok : no(`Activate only if there is ${/^[AEIOU]/i.test(condition.subtype) ? 'an' : 'a'} ${condition.subtype} card in your graveyard.`);
  }
  if (condition.kind === 'graveyardCardTypes') {
    const grave = state?.[zoneKey(asSeat(side, 'ai'), 'Graveyard')] || [];
    // EDHREC cluster 136 — "permanent types" (Matzalantli): kindred is a card
    // type but not a permanent type.
    const types = distinctCardTypes(grave.flatMap(cardTypeLinesOf))
      .filter(type => !condition.permanentTypes || PERMANENT_TYPES.includes(String(type).toLowerCase()));
    if (types.length >= condition.min) return { ok: true, reason: null };
    return {
      ok: false,
      reason: `Activate only if there are ${condition.min} or more ${condition.permanentTypes ? 'permanent' : 'card'} types among cards in your graveyard (you have ${types.length}).`
    };
  }
  // EDHREC cluster 136 — a player's small hand (Temple of the Dead), an
  // opponent's graveyard (Sheoldred), instants and sorceries cast this turn
  // (Urabrask).
  if (condition.kind === 'anyPlayerHandAtMost') {
    const least = Math.min(...liveSeats(state).map(seat => (state[zoneKey(seat, 'Hand')] || []).length));
    return least <= condition.max ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if a player has ${condition.max} or fewer cards in hand (the fewest is ${least}).` };
  }
  if (condition.kind === 'opponentGraveyardAtLeast') {
    const most = Math.max(0, ...opponentsOf(state, side).map(seat => (state[zoneKey(seat, 'Graveyard')] || []).length));
    return most >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if an opponent has ${condition.min} or more cards in their graveyard (the most is ${most}).` };
  }
  if (condition.kind === 'instantSorceryCastAtLeast') {
    const n = state?.spellsCastThisTurn?.[asSeat(side, 'ai')]?.instantSorcery || 0;
    return n >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: condition.min === 1 ? "Activate only if you've cast an instant or sorcery spell this turn."
        : `Activate only if you've cast ${condition.min} or more instant and/or sorcery spells this turn (you have cast ${n}).` };
  }
  // EDHREC — a board type, a power threshold, and the two per-turn facts the
  // engine tracks (tokenEntry.js counts tokens created; attackers.js counts
  // attackers declared; the turn change clears both).
  if (condition.kind === 'controlsType') {
    const statics = computeStatics(state);
    const has = (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut &&
      new RegExp(`\\b${condition.type}\\b`, 'i').test(effectiveTypeLine(c, statics)));
    return has ? { ok: true, reason: null } : { ok: false, reason: `Activate only if you control ${/^[aeiou]/.test(condition.type) ? 'an' : 'a'} ${condition.type}.` };
  }
  if(condition.kind==='controlsAnyType'){
    const statics=computeStatics(state),has=(state[zoneKey(side,'Battlefield')]||[]).some(c=>!c.phasedOut &&
      condition.types.some(type=>new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(c,statics))));
    return has?{ok:true,reason:null}:{ok:false,reason:`Activate only if you control ${condition.types.join(' or ')}.`};
  }
  // EDHREC — Inventors' Fair's "three or more artifacts", by effective type.
  if (condition.kind === 'controlsCount') {
    const statics = computeStatics(state);
    // EDHREC cluster 136 — every permanent (Temple of Cultivation), or a
    // creature type read through the catalog, Changeling included (Bloodline
    // Keeper's Vampires).
    const counts = c => condition.type === 'permanent' ? true
      : condition.subtype ? creatureTypeNames(c, statics).includes(condition.subtype)
      : new RegExp(`\\b${condition.type}\\b`, 'i').test(effectiveTypeLine(c, statics));
    const n = (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && counts(c)).length;
    const noun = condition.subtype ? `${condition.subtype}s` : `${condition.type}s`;
    return n >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if you control ${condition.min} or more ${noun} (you control ${n}).` };
  }
  if (condition.kind === 'creaturePowerAtLeast') {
    const statics = computeStatics(state);
    const has = (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut &&
      /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && effectiveStats(state, c).power >= condition.min);
    return has ? { ok: true, reason: null } : { ok: false, reason: `Activate only if you control a creature with power ${condition.min} or greater.` };
  }
  if (condition.kind === 'createdTokenThisTurn') {
    return (state?.tokensCreatedThisTurn?.[asSeat(side, 'ai')] || 0) > 0 ? { ok: true, reason: null }
      : { ok: false, reason: 'Activate only if you created a token this turn.' };
  }
  // EDHREC cluster 371 — an opponent's board count (Tectonic Edge), life
  // over the starting total (Speaker of the Heavens), an attacking modified
  // creature (Goro-Goro, CR 700.9), and the turn's entries under this seat's
  // control: a creature type among them (Lilypad Village), or how many
  // creatures (Diamond City). A changeling's entry counts as its type line
  // reads, which is every type only on the battlefield.
  if (condition.kind === 'opponentControlsCount') {
    const statics = computeStatics(state);
    const n = seat => (state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && new RegExp(`\\b${condition.type}\\b`, 'i').test(effectiveTypeLine(c, statics))).length;
    const most = Math.max(0, ...opponentsOf(state, side).map(n));
    return most >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if an opponent controls ${condition.min} or more ${condition.type}s (the most is ${most}).` };
  }
  if (condition.kind === 'lifeOverStarting') {
    const seat = asSeat(side, 'ai'), start = state?.startingLife?.[seat], life = Number(state?.[zoneKey(seat, 'Life')]) || 0;
    const floor = (Number.isFinite(start) ? start : 40) + condition.over;
    return life >= floor ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if you have at least ${condition.over} life more than your starting life total (you need ${floor}).` };
  }
  if (condition.kind === 'controlsAttackingModified') {
    const seat = asSeat(side, 'ai'), statics = computeStatics(state);
    const has = (state?.[zoneKey(seat, 'Battlefield')] || []).some(c => !c.phasedOut && c.attacking &&
      /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && isModified(state, c, seat));
    return has ? { ok: true, reason: null } : { ok: false, reason: 'Activate only if you control an attacking modified creature.' };
  }
  if (condition.kind === 'typeEnteredThisTurn') {
    const entries = state?.entriesThisTurn?.[asSeat(side, 'ai')] || [];
    const has = entries.some(e => /\bcreature\b/i.test(e.typeLine || '') && condition.types.some(type => new RegExp(`\\b${type}\\b`).test(e.typeLine || '')));
    return has ? { ok: true, reason: null } : { ok: false, reason: `Activate only if a ${condition.types.join(', ')} entered the battlefield under your control this turn.` };
  }
  if (condition.kind === 'creaturesEnteredAtLeast') {
    const n = (state?.entriesThisTurn?.[asSeat(side, 'ai')] || []).filter(e => /\bcreature\b/i.test(e.typeLine || '')).length;
    return n >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if ${condition.min} or more creatures entered the battlefield under your control this turn (${n} did).` };
  }
  if (condition.kind === 'attackedWithAtLeast') {
    const n = state?.attackedWithThisTurn?.[asSeat(side, 'ai')] || 0;
    return n >= condition.min ? { ok: true, reason: null }
      : { ok: false, reason: `Activate only if you attacked with ${condition.min} or more creatures this turn (you attacked with ${n}).` };
  }
  return { ok: false, reason: 'This engine cannot check that ability\'s activation restriction yet.' };
};

export const validateCosts = (ability, source, state, side, { manaSolvable = true, manaReason = null, loyaltyX = null, energyX = null } = {}) => {
  if (!ability) return { ok: false, reason: 'No ability selected.' };
  const split=splitSecondProblem(state,ability);if(split)return {ok:false,reason:split};
  // Play report 2026-10-27 — CR 509.1: no nonmana activation while a block
  // declaration is owed (engine/declarationWindow.js). Asked here and NOT in
  // payNonManaCosts: no caller of that reads its `ok`, so a refusal there
  // would skip the tap and sacrifice costs and still stack the ability.
  const owed=combatDeclarationProblem(state,side,ability);if(owed)return {ok:false,reason:owed};
  const restriction = !activationAbilityExists(source,ability,computeStatics(state),state)
    ? "That permanent no longer has the selected ability." : activationRestrictionError(source, computeStatics(state), ability);
  // EDHREC cluster 132 — the type locks and Grand Abolisher's ability half
  // (on its controller's turn an opponent activates no ability of an
  // artifact, creature or enchantment) are stamped by computeStatics and
  // reported here with the ability, so a "nonmana" or loyalty lock is exact.
  if (restriction) return {ok:false,reason:restriction};
  if (ability.activationTurn==='own' && state.activePlayer!==side)
    return {ok:false,reason:'Activate only during your turn.'};
  if (ability.keyword === 'boast') {
    if (!(source.attacksThisTurn > 0)) return { ok: false, reason: 'This creature must have attacked this turn to boast.' };
    const used = source.boastUses?.[ability.id.split('#').at(-1)];
    if (used?.turn === turnOrdinal(state) && used.count >= boastLimitFor(state, side)) return { ok: false, reason: 'This boast ability has reached its limit for this turn.' };
  }
  // EDHREC cluster 269 — an ∞ ability exists only while its permanent is harnessed.
  if (ability.infinity && !source?.harnessed)
    return { ok: false, reason: `"${source?.name}": that ability is active only once it is harnessed.` };
  // EDHREC cluster 232 — "Max speed — …": only while the activator's speed is 4.
  if (ability.maxSpeed && !hasMaxSpeed(state, side))
    return { ok: false, reason: `"${source.name}": that ability works only at max speed (your speed is ${speedOf(state, side)} of 4).` };
  // EDHREC cluster 231 — "Activate each exhaust ability only once" (this
  // object), unless Elvish Refueler lets the seat reuse one this turn.
  if (ability.exhaust && exhaustSpent(source, ability) && !exhaustRefueled(state, side, c => !hasLostAllAbilities(computeStatics(state), c)))
    return { ok: false, reason: `"${source.name}": each exhaust ability can be activated only once.` };
  if(ability.activationLimit && source?.activationLimits?.[ability.id.split('#').at(-1)]===turnOrdinal(state))
    return {ok:false,reason:`"${source.name}": activate this ability only once each turn.`};
  if (state.pendingResolutionChoice) return {ok:false,reason:'Finish the current resolution choice first.'};
  if (state.pendingResolutionCast && ability.kind === 'activated') {
    return { ok: false, reason: 'Finish resolving the current spell or ability before activating this ability.' };
  }
  // EDHREC cluster 61 — "Activate only during combat" (Najeela).
  if (ability.activationPhase === 'combat' && !COMBAT_STEPS.includes(normalizeStep(state.currentPhase))) {
    return { ok: false, reason: 'Activate only during combat.' };
  }
  if (ability.activationStep && normalizeStep(state.currentPhase) !== ability.activationStep) {
    return { ok: false, reason: `Activate only during ${labelOf(ability.activationStep)}.` };
  }
  if (ability.activationZone === 'graveyard' && !(state?.[zoneKey(side, 'Graveyard')] || [])
    .some(c => c.instanceId === source?.instanceId)) {
    return { ok: false, reason: 'This ability can only be activated from your graveyard.' };
  }

  // 0.8.4 S16 — the activation restriction, before any cost is weighed:
  // Shifting Woodland's delirium gates the whole activation, on both sides.
  if (ability.activationCondition) {
    const held = activationConditionHolds(ability.activationCondition, state, side, source);
    if (!held.ok) return held;
  }

  for (const atom of ability.costs || []) {
    switch (atom.kind) {
      case 'tap': {
        if (source.tapped) return { ok: false, reason: `"${source.name}" is already tapped.` };
        // A creature's {T} ability needs haste on the turn it arrived.
        // 0.6.3 — haste GRANTED by an Equipment or aura counts (statics).
        if (isCreature(source) && activationSummoningSick(source, computeStatics(state))) {
          return { ok: false, reason: `"${source.name}" has summoning sickness — its {T} ability isn't available yet.` };
        }
        break;
      }
      case 'untap':
        if (!source.tapped) return { ok: false, reason: `"${source.name}" is already untapped.` };
        if (isCreature(source) && activationSummoningSick(source, computeStatics(state))) {
          return { ok: false, reason: `"${source.name}" has summoning sickness — its {Q} ability isn't available yet.` };
        }
        break;

      case 'exert':
        if (!(state[fieldKey(side)] || []).some(c => c.instanceId === source.instanceId && !c.phasedOut)) return { ok: false, reason: 'The permanent cannot be exerted.' };
        break;
      // EDHREC cluster 540 — "Unattach this Equipment" (Sunforger): only while it is attached.
      case 'unattach':
        if (!(state[fieldKey(side)] || []).some(c => c.instanceId === source.instanceId && !c.phasedOut && c.attachedTo)) return { ok: false, reason: `"${source.name}" is not attached to a creature.` };
        break;
      case 'mana':
        if (!manaSolvable) return { ok: false, reason: manaReason || 'Not enough mana.' };
        break;

      case 'life': {
        const amount=activationLifeCost(atom,state,side);
        const life = state[lifeKey(side)] || 0;
        if (amount === Infinity) return { ok: false, reason: 'You have no commander, so this cost can\'t be paid.' };
        if (life <= amount && amount > 0) {
          return { ok: false, reason: `Paying ${amount} life would be lethal (you have ${life}).` };
        }
        // 0.8.4 S18 — "your life total can't change" (Teferi's Protection):
        // a life payment is a change, so it can't be made (ruling).
        if (amount > 0 && isLifeLocked(state, side)) {
          return { ok: false, reason: `Your life total can't change this turn, so ${amount} life can't be paid.` };
        }
        break;
      }

      // 0.7.19 — "Exile this land" (Underdark Rift). Always payable: the source
      // is on the battlefield or its ability could not have been offered, and
      // unlike `sacrifice` there is no filter and nothing to choose. Listed
      // explicitly rather than left to `default:` so the reason is on the
      // record — a cost that falls through the default is indistinguishable
      // from one nobody thought about.
      case 'exileSelf':
        break;
      // EDHREC cluster 554 — forecast's "Reveal this card from your hand": it is there.
      case 'revealSelf':
        if (!(state[zoneKey(side, 'Hand')] || []).some(c => c.instanceId === source?.instanceId)) return { ok: false, reason: `"${source?.name}" is not in your hand.` };
        break;

      case 'sacrifice': {
        if (atom.self) break; // the source itself always qualifies
        const available = candidatesFor(state, side, atom, source);
        // 0.7.19 — an 'X' count needs at least ONE candidate, stated
        // explicitly: `available.length < 'X'` is always false, which offered
        // an unpayable button on an empty board (the 0.7.12 Z8 report class).
        if (atom.count === 'X') {
          if (available.length < 1) {
            return { ok: false, reason: `You control no ${atom.filter} to sacrifice.` };
          }
          break;
        }
        const need = atom.count ?? 1;
        const have = atom.distinctNames ? new Set(available.map(c => c.name)).size : available.length;
        if (have < need) {
          return { ok: false, reason: `You need ${need} ${atom.filter}${atom.distinctNames ? ' with different names' : ''} to sacrifice (you control ${have}).` };
        }
        break;
      }

      case 'discard': {
        const hand = state[handKey(side)] || [];
        // 0.7.19 — a SELF discard is payable only from the zone the card is
        // actually in. A hand-SIZE check cannot answer that: cycling is
        // activated from hand, and a Forgotten Cave already in the graveyard
        // (or on the battlefield) would pass `hand.length >= 1` on the strength
        // of some OTHER card and then discard nothing while charging the mana.
        // The zone is re-read here, at the moment of payment, rather than
        // trusted from whatever surface offered the button — the castableFromExile
        // precedent: a permission that rides on a card is re-checked at every site.
        if (atom.self) {
          if (!hand.some(c => c.instanceId === source?.instanceId)) {
            return { ok: false, reason: `"${source?.name}" isn't in your hand to discard.` };
          }
          break;
        }
        const need = atom.amount === 'hand' ? 0 : atom.amount;
        // EDHREC cluster 528 — a bound mana value needs a card of exactly it.
        if (Number.isFinite(atom.mvExact) && candidatesFor(state, side, atom, source).length < need) {
          return { ok: false, reason: `You need a card with mana value ${atom.mvExact} in hand to discard.` };
        }
        if (atom.filter) {
          const typed = candidatesFor(state, side, atom, source);
          if (typed.length < need) return { ok: false, reason: `You need ${counted(need, `${atom.filter} card`)} in hand to discard (you have ${typed.length}).` };
          break;
        }
        if (hand.length < need) {
          return { ok: false, reason: `You need ${counted(need, 'card')} in hand to discard (you have ${hand.length}).` };
        }
        break;
      }

      case 'tapOther': {
        const available = candidatesFor(state, side, atom, source);
        // 0.7.19 — same explicit 'X' branch as sacrifice above.
        if (atom.amount === 'X') {
          if (available.length < 1) {
            return { ok: false, reason: `You control no untapped ${atom.filter} to tap.` };
          }
          break;
        }
        if (available.length < atom.amount) {
          return { ok: false, reason: `You need ${atom.amount} untapped ${atom.filter} (you have ${available.length}).` };
        }
        break;
      }

      case 'returnToHand': {
        // EDHREC cluster 449 — the source itself (Shigeki): always payable, as exileSelf is.
        if (atom.self) break;
        const available = candidatesFor(state, side, atom, source);
        const need = atom.count ?? 1;
        if (available.length < need) return { ok: false, reason: need > 1 ? `You need ${need} ${atom.filter} to return (you control ${available.length}).` : `You control no ${atom.filter} to return.` };
        break;
      }

      case 'exile': {
        const need = atom.count ?? 1;
        if (candidatesFor(state, side, atom, source).length < need) {
          return { ok: false, reason: atom.zone === 'battlefield' ? `You control no ${atom.filter} to exile.`
            : `You need ${counted(need, /\bcards?$/i.test(atom.filter) ? atom.filter.replace(/s$/i, '') : `${atom.filter} card`)} in your graveyard to exile.` };
        }
        break;
      }

      // EDHREC cluster 361 — a permanent with a counter to remove.
      case 'removeCounterFrom':
        if (atom.counterType) {
          const want = (ability.costs || []).filter(a => a.kind === atom.kind && a.counterType === atom.counterType && a.filter === atom.filter).length;
          const have = candidatesFor(state, side, atom, source).reduce((n, c) => n + countersOf(c, atom.counterType), 0);
          if (have < want) return { ok: false, reason: `You need ${counted(want, `${atom.counterType} counter`)} on ${atom.filter}s you control (you have ${have}).` };
          break;
        }
        if (candidatesFor(state, side, atom, source).length < (atom.amount || 1)) return { ok: false, reason: `You control no ${atom.filter} with a counter on it.` };
        break;

      case 'removeCounter': {
        const counters = normalizeCounters(source);
        const have = counters[atom.counterType] || 0;
        if (have < atom.amount) {
          return { ok: false, reason: `"${source.name}" has ${counted(have, `${atom.counterType} counter`)}; ${atom.amount} needed.` };
        }
        break;
      }

      // CR 118.3 — a counter that can't be put is a price that can't be paid
      // (Devoted Druid beside Solemnity).
      case 'putCounter': {
        const lock = permanentCounterLock(state, source);
        if (lock) return { ok: false, reason: `"${lock.name}": counters can't be put on "${source.name}".` };
        break;
      }

      case 'loyalty': {
        // EDHREC cluster 229 — "−X": the X the activator chose (`loyaltyX`),
        // 0 until one is named.
        const delta = atom.x ? loyaltyDelta(atom, { loyaltyX }) : atom.amount;
        if (delta >= 0) break;
        const counters = normalizeCounters(source);
        const loyalty = counters.loyalty || 0;
        if (loyalty < Math.abs(delta)) {
          return { ok: false, reason: `"${source.name}" has ${loyalty} loyalty; ${Math.abs(delta)} needed.` };
        }
        break;
      }

      // 0.7.0 P7 — crew. Until this existed, `validateCosts` returned
      // `{ok: true}` for "Crew 3" with ZERO creatures on the battlefield, and
      // clicking it paid nothing, tapped nothing, pushed an ability on the
      // stack and resolved to nothing. That is a rules violation independent of
      // the missing effect, and it also made every Vehicle on the board look
      // like a live response to `canRespond` — buying a model round-trip for a
      // play that could not do anything.
      case 'crew': {
        const usable = candidatesFor(state, side, atom, source);
        const total = usable.reduce((n, c) => n + crewPowerOf(state, c, atom), 0);
        if (total < atom.power) {
          return {
            ok: false,
            reason: atom.saddle
              ? `Saddling "${source.name}" needs other untapped creatures with total power ${atom.power}; you have ${total}.`
              : `Crewing "${source.name}" needs untapped creatures with total power ${atom.power}; you have ${total}.`
          };
        }
        break;
      }

      // EDHREC cluster 238 — collect evidence: enough mana value in the graveyard.
      case 'collectEvidence':
        if (!canCollectEvidence(state, side, atom.amount))
          return { ok: false, reason: `Collecting evidence ${atom.amount} needs cards with total mana value ${atom.amount} or more in your graveyard.` };
        break;

      // EDHREC cluster 545 — craft: the materials, among the seat's other
      // permanents and the cards in its graveyard.
      case 'craft':
        if (!canCraft(state, side, atom, source, computeStatics(state)))
          return { ok: false, reason: `Crafting "${source.name}" needs ${atom.materials.text} among the other permanents you control and the cards in your graveyard.` };
        break;

      // More cards than the library holds can't be milled, so the cost can't be paid (CR 701.17b).
      case 'mill': {
        const have = (state[zoneKey(side, 'Library')] || []).length;
        if (have < atom.amount) return { ok: false, reason: `You need ${counted(atom.amount, 'card')} in your library to mill (you have ${have}).` };
        break;
      }

      // EDHREC cluster 167 — energy is a player counter the controller must
      // have: every {E} of the cost together (one atom per symbol).
      case 'energy': {
        // EDHREC cluster 556 — "Pay X {E}": the X its activator named (none yet, nothing).
        const need = (ability.costs || []).filter(a => a.kind === 'energy').reduce((n, a) => n + (a.x ? Math.max(0, Number(energyX) || 0) : (a.amount || 1)), 0);
        const have = playerCountersOf(state, side).energy || 0;
        if (have < need) return { ok: false, reason: `That costs ${need} energy; you have ${have}.` };
        break;
      }

      default:
        break; // unknown atoms don't block activation in R2
    }
  }
  // Two parts of one cost take two different permanents (CR 601.2h): a lone
  // dual land is not "a Swamp and a Forest".
  const parts = (ability.costs || []).filter(a => a.kind === 'sacrifice' && !a.self && Number.isInteger(a.count ?? 1));
  if (parts.length > 1 && !distinctPayment(parts, a => candidatesFor(state, side, a, source).map(c => c.instanceId)))
    return { ok: false, reason: `You need ${parts.map(a => a.filter).join(' and ')} to sacrifice, a different permanent for each.` };

  return { ok: true, reason: null };
};

/**
 * Apply every non-mana cost atom. `chosen` maps a needs-index to the array of
 * instanceIds the player picked.
 *
 * Returns { state, logs, mutations, paid }. `paid.sacrificed` is what the
 * payment consumed ({ name, cmc }) — 0.6.4 J3b, for an effect whose amount is a
 * property of the cost rather than of the board. Atoms that only edit a permanent in
 * place (tap, untap, life, counters, loyalty) are applied to `state` directly;
 * atoms that MOVE a card (sacrifice, discard, return-to-hand) are returned as
 * MOVE_CARD mutations instead, so the caller runs them through applyMutations
 * — that is what fires the `dies` event and runs state-based actions. Paying a
 * sacrifice cost must be able to trigger Blood Artist.
 */
export const payNonManaCosts = (state, ability, source, side, chosen = {}) => {
  const split=splitSecondProblem(state,ability);
  if(split)return {state,logs:[`[Cost] ${split}`],mutations:[],paid:{sacrificed:[],tapped:[]},ok:false};
  const restriction = !activationAbilityExists(source,ability,computeStatics(state),state)
    ? "That permanent no longer has the selected ability." : activationRestrictionError(source, computeStatics(state), ability);
  if (restriction) return { state, logs: [`[Cost] ${restriction}`], mutations: [], paid: { sacrificed: [], tapped: [] }, ok: false };
  if (!validExileCostChoices(state, ability, source, side, chosen)) {
    return { state, logs: [ability?.keyword === 'craft' ? '[Cost] The chosen materials no longer pay the craft.' : '[Cost] The chosen graveyard card is no longer available.'], mutations: [], paid: { sacrificed: [], tapped: [] }, ok: false };
  }
  let next = { ...state };
  const logs = [];
  const mutations = [];
  // 0.6.4 J3b — what the payment consumed. 0.7.19 adds `tapped`: an effect
  // sized by a tap-X cost (Belisarius Cawl's look) reads its X back from the
  // ids recorded here, at the only moment the answer exists.
  const paid = { sacrificed: [], tapped: [] };
  const who = label(side);
  const fKey = fieldKey(side);
  let needIndex = 0;

  const takeChoice = (atom) => {
    const picked = chosen[needIndex] || [];
    needIndex += 1;
    return { atom, picked: new Set(picked) };
  };

  (ability.costs || []).forEach(atom => {
    const beforeTap=['tap','crew','tapOther'].includes(atom.kind)?{...next}:null;
    switch (atom.kind) {
      case 'tap':
        next[fKey] = (next[fKey] || []).map(c =>
          c.instanceId === source.instanceId ? { ...c, tapped: true } : c);
        logs.push(`[Cost] ${who} taps "${source.name}".`);
        break;

      case 'exert':
        next[fKey] = (next[fKey] || []).map(c => c.instanceId === source.instanceId ? { ...c, skipNextUntap: true, exertedThisTurn: true } : c);
        logs.push(`[Cost] ${who} exerts "${source.name}".`);
        break;
      // EDHREC cluster 540 — the Equipment leaves its creature and stays (Sunforger).
      case 'unattach': {
        const worn = (next[fKey] || []).find(c => c.instanceId === source.instanceId);
        const host = worn?.attachedTo ? findPermanent(next, worn.attachedTo)?.card || null : null;
        next[fKey] = (next[fKey] || []).map(c => c.instanceId === source.instanceId ? detachEquipment(c, host) : c);
        logs.push(`[Cost] ${who} unattaches "${source.name}"${host ? ` from "${host.name}"` : ''}.`);
        break;
      }
      case 'untap': {
        const before = { ...next };
        next[fKey] = (next[fKey] || []).map(c =>
          c.instanceId === source.instanceId ? attemptUntap(c, logs) : c);
        logs.push(`[Cost] ${who} pays the untap cost of "${source.name}".`);
        const triggers = collectUntapTriggers(before, next, c => !hasLostAllAbilities(computeStatics(next), c));
        if (triggers.length) mutations.push({ type: 'ANNOUNCE_UNTAP_COST', triggers });
        break;
      }

      case 'life': {
        const amount=activationLifeCost(atom,state,side);
        // The caller applies cost mutations after putting the ability on
        // the stack, so triggers from paying life go above that ability.
        mutations.push({ type: 'CHANGE_LIFE', target: side, amount: -amount });
        logs.push(`[Cost] ${who} pays ${amount} life.`);
        break;
      }

      // 0.7.0 P7 — crew taps the chosen creatures.
      //
      // `takeChoice` is not optional and its absence would be invisible: it is
      // what advances `needIndex`, so a crew atom that read `chosen` directly
      // would leave the index short and shift EVERY subsequent atom's picks by
      // one. No Vehicle in the corpus pairs crew with a second choice-requiring
      // cost, so no card would catch it — which is exactly why the invariant is
      // pinned by a test rather than by a card.
      case 'crew': {
        const ids = takeChoice(atom).picked;
        const crewers = (next[fKey] || []).filter(c => ids.has(c.instanceId));
        next[fKey] = (next[fKey] || []).map(c =>
          ids.has(c.instanceId) ? { ...c, tapped: true } : c);
        const names = crewers.map(c => `"${c.name}"`).join(', ');
        // EDHREC cluster 236 — the creatures that saddled it (CR 702.171c).
        if (atom.saddle) paid.saddledBy = crewers.map(c => c.instanceId);
        // And those that crewed it (CR 702.122c), kept on the Vehicle for the turn (engine/saddle.js helpersOf).
        else {
          const turn = turnOrdinal(next);
          next[fKey] = next[fKey].map(c => c.instanceId !== source.instanceId ? c
            : { ...c, crewedTurn: turn, crewedBy: [...new Set([...(c.crewedTurn === turn ? c.crewedBy || [] : []), ...ids])] });
        }
        logs.push(crewers.length
          ? `[Cost] ${who} taps ${names} to ${atom.saddle ? 'saddle' : 'crew'} "${source.name}".`
          : `[Cost] ${who} ${atom.saddle ? 'saddles' : 'crews'} "${source.name}" with nothing.`);
        break;
      }

      case 'sacrifice': {
        const ids = atom.self ? new Set([source.instanceId]) : takeChoice(atom).picked;
        const going = (next[fKey] || []).filter(c => ids.has(c.instanceId));
        if(going.length>1)mutations.push({type:'SACRIFICE_ALL',filter:{side,cardIds:going.map(c=>c.instanceId)}});
        else going.forEach(c => mutations.push({
          type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: side, sacrifice:true
        }));
        // 0.6.4 J3b — an effect may need to know WHAT was paid, not just that
        // payment happened. Bosh, Iron Golem deals damage equal to the
        // sacrificed artifact's mana value, and by resolution that artifact is
        // in the graveyard — no board scan can answer it. Recorded here, at the
        // only moment the answer exists, and carried on the stack item.
        // EDHREC — and its power and toughness as they were at payment
        // (Greater Good's "the sacrificed creature's power").
        // EDHREC cluster 140 — the whole last-known record, shared with the
        // spell's additional cost (castPayment.js) and the casualty ledger:
        // mana value (Birthing Pod, Oswald), legendary, controller.
        // What will be copied is the card as it was printed, not its record (CR 707.2, Cleaver Skaab).
        const copied = ability?.effects?.some(e => e.kind === 'tokenCopyOfSacrificedCost');
        going.forEach(c => paid.sacrificed.push({ ...lastKnownRecord(state, c, side), ...(copied ? { copiable: c } : {}) }));
        // EDHREC cluster 540 — Zack Fair hands on what it carried: its
        // counters and the Equipment attached to it, as it is sacrificed.
        if (atom.self && going.length === 1 && (ability.effects || []).some(e => e.kind === 'handOffSelf'))
          paid.sourceLeft = { counters: Object.fromEntries(Object.entries(normalizeCounters(going[0])).filter(([, n]) => Number(n) > 0)),
            equipment: liveSeats(next).flatMap(seat => next[zoneKey(seat, 'Battlefield')] || []).filter(c => c.attachedTo === going[0].instanceId && !c.phasedOut && /\bequipment\b/i.test(c.typeLine || ''))
              .map(c => ({ cardId: c.instanceId, enteredAt: c.enteredAt ?? null })) };
        if (going.length > 0) {
          logs.push(`[Cost] ${who} sacrifices ${going.map(c => `"${c.name}"`).join(', ')}.`);
        }
        break;
      }

      case 'exile': {
        const ids = takeChoice(atom).picked;
        const cards = candidatesFor(next, side, atom, source).filter(c => ids.has(c.instanceId));
        paid.exiled = [...(paid.exiled || []), ...cards.map(c => ({ ...c }))];
        cards.forEach(c => mutations.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile' }));
        logs.push(`[Cost] ${who} exiles ${cards.map(c => `"${c.name}"`).join(', ')}${atom.zone === 'battlefield' ? '' : ' from their graveyard'}.`);
        break;
      }

      // EDHREC cluster 238 — collect evidence: the picked graveyard cards are
      // exiled, then "Whenever you collect evidence" (engine/evidence.js).
      case 'collectEvidence': {
        const ids = takeChoice(atom).picked;
        const cards = candidatesFor(next, side, atom, source).filter(c => ids.has(c.instanceId));
        paid.exiled = [...(paid.exiled || []), ...cards.map(c => ({ ...c }))];
        mutations.push(...collectEvidenceMutations(side, cards.map(c => c.instanceId), atom.amount));
        logs.push(`[Cost] ${who} collects evidence ${atom.amount}, exiling ${cards.map(c => `"${c.name}"`).join(', ')} from their graveyard.`);
        break;
      }

      // EDHREC cluster 545 — craft's materials are exiled under the craft's
      // key (CR 702.167c), which the stack item carries to the return.
      case 'craft': {
        const ids = takeChoice(atom).picked;
        const cards = candidatesFor(next, side, atom, source).filter(c => ids.has(c.instanceId));
        paid.craft = { key: craftKey(source), materials: cards.map(c => ({ cardId: c.instanceId, name: c.name })) };
        cards.forEach(c => mutations.push({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'exile', exiledBy: craftStamp(source) }));
        logs.push(`[Cost] ${who} exiles ${cards.map(c => `"${c.name}"`).join(', ')} to craft "${source.name}".`);
        break;
      }

      // 0.7.19 — the source exiles itself to pay. A MUTATION, not an in-place
      // edit, for the reason stated in this function's header: a permanent
      // leaving the battlefield must go through applyMutations so
      // `leavesBattlefield` fires and state-based actions settle. The ability is
      // already on the stack with its own snapshot of the source by the time it
      // resolves — the Bosh/`paid.sacrificed` precedent — so resolution reading
      // a board the source has left is expected, not a race.
      case 'exileSelf':
        mutations.push({
          type: 'MOVE_CARD', cardId: source.instanceId, to: 'exile', controller: side
        });
        logs.push(`[Cost] ${who} exiles "${source.name}".`);
        break;

      case 'discard': {
        const hKey = handKey(side);
        // 0.7.19 — `self` names the source and consumes NO choice slot, which
        // is why it must not call takeChoice: `needIndex` is what maps every
        // later atom to its picks, and advancing it for an atom costNeeds
        // never listed would shift them all by one (the 0.7.0 P7 crew
        // invariant, in the opposite direction).
        const ids = atom.self
          ? new Set([source?.instanceId])
          : atom.amount === 'hand'
            ? new Set((next[hKey] || []).map(c => c.instanceId))
            : takeChoice(atom).picked;
        const going = (next[hKey] || []).filter(c => ids.has(c.instanceId));
        // EDHREC cluster 165 — a discard paid as a cost is a discard (cycling,
        // "Discard a card: …"): the applier announces it to the discard triggers.
        going.forEach(c => mutations.push({
          type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', controller: side, discarded: true
        }));
        // As they were, for "If the discarded card was a creature card" (Moria Scavenger).
        if (going.length > 0) paid.discarded = [...(paid.discarded || []), ...going.map(c => ({ instanceId: c.instanceId, name: c.name, typeLine: c.typeLine || '' }))];
        if (going.length > 0) logs.push(`[Cost] ${who} discards ${counted(going.length, 'card')}.`);
        break;
      }

      case 'tapOther': {
        const ids = takeChoice(atom).picked;
        // EDHREC cluster 119 — and each tapped creature's power as it was
        // paid, the last-known value Station reads if it has left by then.
        (next[fKey] || []).filter(c => ids.has(c.instanceId)).forEach(c => {
          paid.tappedPowers = { ...(paid.tappedPowers || {}), [c.instanceId]: statPower(c, state) };
        });
        next[fKey] = (next[fKey] || []).map(c => ids.has(c.instanceId) ? { ...c, tapped: true } : c);
        ids.forEach(id => paid.tapped.push(id));
        logs.push(`[Cost] ${who} taps ${counted(ids.size, `${ids.has(source?.instanceId) ? '' : 'other '}permanent`)}.`);
        break;
      }

      case 'returnToHand': {
        // EDHREC cluster 449 — the source returns itself, consuming no choice slot.
        if (atom.self) {
          mutations.push({ type: 'MOVE_CARD', cardId: source.instanceId, to: 'hand', controller: side });
          logs.push(`[Cost] ${who} returns "${source.name}" to hand.`);
          break;
        }
        const ids = takeChoice(atom).picked;
        const going = (next[fKey] || []).filter(c => ids.has(c.instanceId));
        // EDHREC cluster 124 — whom the returned attacker was attacking, for
        // the ninja that takes its place (CR 702.49c).
        if (atom.unblockedAttacker) paid.returned = going.map(c => ({ cardId: c.instanceId, name: c.name,
          defender: returnedAttackerDefender(state, c, side), walkerId: c.attackingWalkerId || null }));
        going.forEach(c => mutations.push({
          type: 'MOVE_CARD', cardId: c.instanceId, to: 'hand', controller: side
        }));
        if (going.length > 0) {
          logs.push(`[Cost] ${who} returns ${going.map(c => `"${c.name}"`).join(', ')} to hand.`);
        }
        break;
      }

      // EDHREC cluster 361 — one counter off the chosen permanent, the kind
      // that costs least to lose (counterToRemove).
      case 'removeCounterFrom': {
        const { picked } = takeChoice(atom);
        const target = (next[fKey] || []).find(c => picked.has(c.instanceId));
        const kind = !target ? null : atom.counterType ? (countersOf(target, atom.counterType) > 0 ? atom.counterType : null) : counterToRemove(target);
        if (!kind) break;
        next[fKey] = next[fKey].map(c => c.instanceId === target.instanceId
          ? { ...c, counters: { ...normalizeCounters(c), [kind]: Math.max(0, (normalizeCounters(c)[kind] || 0) - 1) } } : c);
        paid.counterRemoved = { cardId: target.instanceId, kind };
        logs.push(`[Cost] ${who} removes a ${kind} counter from "${target.name}".`);
        break;
      }

      case 'removeCounter': {
        next[fKey] = (next[fKey] || []).map(c => {
          if (c.instanceId !== source.instanceId) return c;
          const counters = { ...normalizeCounters(c) };
          counters[atom.counterType] = Math.max(0, (counters[atom.counterType] || 0) - atom.amount);
          return { ...c, counters };
        });
        logs.push(`[Cost] ${who} removes ${counted(atom.amount, `${atom.counterType} counter`)} from "${source.name}".`);
        break;
      }

      // Through the applier, like a card that moves: whatever changes or
      // watches a counter being put (CR 614.1) sees this one too.
      case 'putCounter':
        mutations.push({ type: 'ADD_COUNTER', cardId: source.instanceId, counterType: atom.counterType, amount: atom.amount, controller: side, cost: true });
        logs.push(`[Cost] ${who} puts ${counted(atom.amount, `${atom.counterType} counter`)} on "${source.name}".`);
        break;

      case 'loyalty': {
        // EDHREC cluster 229 — "−X" removes the chosen X.
        const delta = atom.x ? loyaltyDelta(atom, chosen) : atom.amount;
        // CR 606.4 — "+N" puts N counters on it: like the counter above, what changes or watches that sees it.
        if (delta > 0) mutations.push({ type: 'ADD_COUNTER', cardId: source.instanceId, counterType: 'loyalty', amount: delta, controller: side, cost: true });
        else next[fKey] = (next[fKey] || []).map(c => {
          if (c.instanceId !== source.instanceId) return c;
          const counters = { ...normalizeCounters(c) };
          counters.loyalty = Math.max(0, (counters.loyalty || 0) + delta);
          return { ...c, counters };
        });
        logs.push(`[Cost] ${who} ${delta >= 0 ? 'adds' : 'removes'} ${Math.abs(delta)} loyalty on "${source.name}"${atom.x ? ` (X=${Math.abs(delta)})` : ''}.`);
        break;
      }

      case 'mill':
        mutations.push({ type: 'MILL', controller: side, amount: atom.amount });
        logs.push(`[Cost] ${who} mills ${counted(atom.amount, 'card')}.`);
        break;

      // EDHREC cluster 167 — energy paid off the controller's counters.
      case 'energy': {
        // EDHREC cluster 310 — through the turn's tally of energy paid.
        // EDHREC cluster 556 — "Pay X {E}" pays the X its activator named.
        const n = atom.x ? Math.max(0, Math.floor(Number(chosen?.energyX) || 0)) : atom.amount || 1;
        if (!n) break;
        next = spendEnergy(next, side, n);
        logs.push(`[Cost] ${who} pays ${atom.x ? `${n} {E} (X=${n})` : '{E}'} (${playerCountersOf(next, side).energy || 0} energy left).`);
        break;
      }

      // EDHREC cluster 546 — "Reveal your hand" (Sasaya, Orochi Ascendant):
      // every player sees the cards in it as the cost is paid.
      case 'revealSelf':
        logs.push(`[Cost] ${who} reveals "${source.name}" from their hand.`);
        break;
      case 'revealHand': {
        const hand = next[zoneKey(side, 'Hand')] || [];
        logs.push(`[Cost] ${who} reveals their hand: ${hand.length ? hand.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`);
        break;
      }

      default:
        break; // mana is spent by the caller; crew is R3+
    }
    if(beforeTap)next=queueTappedTriggers(next,collectTappedTriggers(beforeTap,next,{forMana:ability.kind==='mana'&&atom.kind==='tap'}));
  });

  if (ability.keyword === 'boast') next[fKey] = (next[fKey] || []).map(c => {
    if (c.instanceId !== source.instanceId) return c;
    const key = ability.id.split('#').at(-1), old = c.boastUses?.[key], turn = turnOrdinal(state);
    return { ...c, boastUses: { ...c.boastUses, [key]: { turn, count: (old?.turn === turn ? old.count : 0) + 1 } } };
  });
  // EDHREC cluster 231 — the exhaust ability is spent for this object (CR
  // 400.7 scrubs it), and the seat has activated one this turn (Elvish Refueler).
  if (ability.exhaust) {
    next[fKey] = (next[fKey] || []).map(c => c.instanceId === source.instanceId
      ? { ...c, exhaustedAbilities: { ...c.exhaustedAbilities, [ability.id.split('#').at(-1)]: true } } : c);
    next = { ...next, exhaustActivatedTurn: { ...(next.exhaustActivatedTurn || {}), [side]: turnOrdinal(state) } };
  }
  // EDHREC cluster 554 — and a hand ability's (forecast), on the card in the hand.
  if(ability.activationLimit)for(const key of [fKey,...(ability.activationZone==='hand'?[zoneKey(side,'Hand')]:[])])next[key]=(next[key]||[]).map(c=>c.instanceId===source.instanceId?{
    ...c,activationLimits:{...c.activationLimits,[ability.id.split('#').at(-1)]:turnOrdinal(state)}
  }:c);
  // EDHREC cluster 188 — the turn's first equip is spent (Bruenor, Forge Anew).
  if(ability.keyword==='equip')next={...next,equipsActivatedTurn:{...(next.equipsActivatedTurn||{}),[side]:turnOrdinal(state)}};
  return { state: next, logs, mutations, paid };
};
