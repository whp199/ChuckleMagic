// Special-land entry behaviors (N5), all funnelled through enterBattlefield.
// Pure detectors + resolvers parameterized by (state, card, controller, ctx).
//
// Two classes of behavior:
//   AUTO    — evaluated synchronously (generic ETB-tapped, check lands,
//             reveal lands, and ALL AI decisions) via applyLandEntry.
//   CHOICE  — player-interactive (shock life payment and fetch). applyLandEntry emits these on
//             state.pendingLandRequests; Tabletop services them via modal
//             and completes through resolveLandChoice.
//
// ctx: { tokensData, commanderIdentity? }
//
// Four-seat series, step 1D: every zone is reached through the seat vocabulary
// and the human/AI fork asks the seat RECORD (`seatIsAi`), never the id — an
// AI seat other than `ai` takes the policy arm under its own label.

import { zoneKey, asSeat, seatIsAi, labelFor } from './seats';
import { applyMutations } from './mutations';
import { isLifeLocked } from './playerProtection';
import {computeStatics} from './statics';
import { readEntryCondition, entryConditionMetBy } from './entryCondition';
import { beholdLandClause, beholdLandSatisfied } from './behold';
import { selfNamesOf } from './cardNames';

// ---------- detectors ----------
// An unknown controller reads the AI's keys, the bias this file always had.
const fieldKeyFor = (controller) => zoneKey(asSeat(controller, 'ai'), 'Battlefield');
const text = (card) => (card?.rulesText || '').toLowerCase();
const type = (card) => (card?.typeLine || '').toLowerCase();
export const isLand = (card) => type(card).includes('land');

const LAND_SUBTYPES = ['forest', 'island', 'swamp', 'mountain', 'plains'];

// Wizards reworded oracle text in 2024: "CARDNAME enters the battlefield
// tapped" became "This land enters tapped". BOTH must match. Scryfall serves
// the new wording while cardDatabase.js (the offline fallback, and every test
// fixture) still carries the old one — matching only the old form meant every
// triome and check land entered UNTAPPED in online play while the suite
// stayed green. See scripts/verify-oracle.mjs, which now guards that drift.
const ENTERS_TAPPED = 'enters(?:\\s+the\\s+battlefield)?\\s+tapped';

// 0.7.1 Q9 — the SAME reword bit a second time, and this time it INVERTED the
// sentence rather than renaming the card. Reported live: "I played a Foreboding
// Ruins on turn 1" and it entered tapped with no reveal offered.
//
//   old:  "Foreboding Ruins enters the battlefield tapped unless you reveal a
//          Swamp or Mountain card from your hand."
//   new:  "As this land enters, you may reveal a Swamp or Mountain card from
//          your hand. If you don't, this land enters tapped."
//
// There is no "unless" in the new form at all, so `tappedUnlessClause` returned
// null, `isRevealLand` said false, and `entersTappedAlways` matched the trailing
// "enters tapped" and called it unconditional. All five of the cycle — Foreboding
// Ruins, Choked Estuary, Game Trail, Port Town, Fortified Village — always
// entered tapped and never offered the choice.
//
// Architecture rule 12, word for word: match BOTH oracle templatings, forever.
const INVERTED_REVEAL = new RegExp(
  `you may reveal ([^.\\n]+?) from your hand\\.\\s*if you don'?t,[^.\\n]*?${ENTERS_TAPPED}`, 'i');

// "enters tapped unless <condition>" → the unless clause, in either templating.
const tappedUnlessClause = (card) => {
  const m = text(card).match(new RegExp(`${ENTERS_TAPPED}\\s+unless\\s+([^.\\n]+)`));
  if (m) return m[1];
  // Normalised into the same shape the old wording produced, so the condition
  // reader (entryCondition.js) sees one clause shape for two templatings.
  const inv = text(card).match(INVERTED_REVEAL);
  return inv ? `you reveal ${inv[1]} from your hand` : null;
};

// "If <condition>, this land enters tapped." (Lair of the Hydra's cycle) →
// the if clause, in either templating: the same reading turned round. "If you
// don't, …" belongs to a choice (shock, reveal, behold), which owns it.
const escapeForRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tappedIfClause = (card) => {
  const self = ['this land', ...selfNamesOf(card).map(name => escapeForRegExp(name.toLowerCase()))].join('|');
  return text(card).match(new RegExp(`(?:^|\\n|\\.\\s)if (?!you don['’]?t\\b)([^.\\n]+?), (?:${self}) ${ENTERS_TAPPED}`))?.[1] || null;
};

// Generic unconditional "enters tapped"
export const entersTappedAlways = (card) =>
  new RegExp(`${ENTERS_TAPPED}(?!\\s+unless)`).test(text(card)) &&
  // 0.7.1 Q9 — a land with ANY entry condition is not unconditional, however
  // the condition is phrased. The negative lookahead above only knows the word
  // "unless", and the new templating puts "enters tapped" at the END of an
  // if-you-don't sentence where nothing follows it.
  !tappedUnlessClause(card) &&
  !tappedIfClause(card) &&
  !beholdLandClause(card) &&
  !text(card).match(/may pay \d+ life/); // shocks handle their own untap

// Shock land: "as ~ enters, you may pay 2 life. if you don't, it enters tapped"
export const landEntryLifeCost=card=>{
  if(!isLand(card))return null;
  const match=text(card).match(/you may pay (\d+) life\. if you don't, (?:it|this land|[^.]+?) enters(?: the battlefield)? tapped/);
  const amount=match&&Number(match[1]);return Number.isInteger(amount)&&amount>0?amount:null;
};
export const isShockLand = card => landEntryLifeCost(card)!==null;

/** The land's own entry condition, read (entryCondition.js), or null. */
const entryConditionOf = (card) => readEntryCondition(tappedUnlessClause(card));
/** The condition that makes the land enter tapped, read the same way, or null. */
const tappingConditionOf = (card) => readEntryCondition(tappedIfClause(card));

/**
 * "Enters tapped unless <condition>" or "If <condition>, this land enters
 * tapped", with a condition the engine reads.
 *
 * Only a condition that was READ counts, because the coverage report credits
 * the card on this answer. Credit for merely having the word "unless" is how
 * 63 lands were reported as working while the engine judged them on another
 * land's condition.
 */
export const isCheckLand = (card) => {
  const condition = entryConditionOf(card) || tappingConditionOf(card);
  return !!condition && condition.every(part => part.kind !== 'reveal');
};

// Reveal land: "enters tapped unless you reveal a <X> card from your hand"
// (and "… or you control a <X>", Temple of the Dragon Queen).
export const isRevealLand = (card) => {
  const condition = entryConditionOf(card);
  return !!condition && condition.some(part => part.kind === 'reveal');
};

/** A land with an entry condition this engine cannot read. */
export const hasUnreadEntryCondition = (card) =>
  (!!tappedUnlessClause(card) && !entryConditionOf(card)) || (!!tappedIfClause(card) && !tappingConditionOf(card));

// Behold land: "As this land enters, you may behold a <subtype>. If you don't, this land enters tapped."
export const isBeholdLand = (card) => isLand(card) && !!beholdLandClause(card);

// Karoo / bounce land: "when ~ enters, return a land you control to its owner's hand"
export const isKarooLand = (card) =>
  isLand(card) && /return a land you control to its owner'?s hand/.test(text(card));

// Temple / scry land: "when ~ enters, scry 1" — ANCHORED to the entry
// trigger, in both oracle templatings (architecture rule 12). The bare
// /scry 1/ read the whole card and called Path of Ancestry a Temple: its
// scry belongs to a reflexive mana-spent trigger, and Lorehold Campus's to
// an activated ability, yet both scried on ETB (reported live). The
// [^.\n] body cannot cross a sentence boundary, so only a scry printed in
// the entry sentence itself matches.
export const isScryLand = (card) =>
  isLand(card) && /when [^.\n]*?enters(?:\s+the\s+battlefield)?, scry 1/.test(text(card));

// Surveil land: "when ~ enters, surveil 1" — same anchor, same reasoning;
// every cached surveil land is a true entry-surveil land today, and this
// keeps the next Path-of-Ancestry-shaped surveil from joining the class.
export const isSurveilLand = (card) =>
  isLand(card) && /when [^.\n]*?enters(?:\s+the\s+battlefield)?, surveil 1/.test(text(card));

// Fetch: "{T}, Pay 1 life, Sacrifice ~: Search your library for a X or Y card"
// or Evolving Wilds / Terramorphic Expanse ("search ... basic land card").
//
// 0.7.9 — the old test was "is a land AND says sacrifice AND says search your
// library for", which is true of any land that sacrifices itself to tutor
// ANYTHING. Measured over the corpus it caught one false positive, and an
// expensive one: Inventors' Fair, whose real ability is "{4}, {T}, Sacrifice
// this land: Search your library for an ARTIFACT card, put it into your HAND".
// Wrong zone and wrong card type, and because `fetchTargets` recognises no
// land subtype in its text it fell through to "all five basics" — so the
// registry offered a basic-land fetch onto the BATTLEFIELD from a card that
// should refuse outright.
//
// Two additional conditions, both taken from what a fetch actually says: the
// search must put the card ONTO THE BATTLEFIELD, and it must name something
// land-shaped (a basic land card, or a land subtype). All eleven real fetches
// in the corpus keep matching; Inventors' Fair stops.
const FETCH_TO_FIELD = /put (?:it|them|that card|those cards) onto the battlefield/;
const FETCH_NAMES_A_LAND = (t) =>
  t.includes('basic land card') || LAND_SUBTYPES.some(s => t.includes(s));

export const isFetchLand = (card) => {
  if (!isLand(card)) return false;
  const t = text(card);
  return /sacrifice/.test(t) && /search your library for/.test(t) &&
    FETCH_TO_FIELD.test(t) && FETCH_NAMES_A_LAND(t);
};

// True fetch (pays 1 life, finds a typed dual) vs. slow fetch (Evolving Wilds)
export const isTrueFetch = (card) => isFetchLand(card) && /pay 1 life/.test(text(card));

// A land that fetches may print other abilities beside it (the Landscapes'
// cycling, Escape Tunnel's evasion): the text of the ability activated is the
// one that is read, and only a search of one land with nothing unread behind it.
const FETCH_ABILITY = /: search your library for an? (?:basic )?(?:land|(?:plains|island|swamp|mountain|forest)(?:(?:, | or |, or )(?:plains|island|swamp|mountain|forest))*) card, put (?:it|that card) onto the battlefield(?: tapped)?, then shuffle\.?$/;
export const fetchAbilityText = (abilityCard) => {
  const source = abilityCard?.originalCard || abilityCard;
  return abilityCard?.ability?.raw ? { ...source, rulesText: abilityCard.ability.raw } : source;
};
export const isFetchAbility = (abilityCard) => {
  const read = fetchAbilityText(abilityCard);
  return isFetchLand(read) && (!abilityCard?.ability?.raw || FETCH_ABILITY.test(text(read).trim()));
};
/** "put it onto the battlefield tapped": the found land's own entry, whatever the ability cost. */
export const fetchedLandTapped = (card) => /put (?:it|that card) onto the battlefield tapped/.test(text(card));

// Which land subtypes a fetch can find. "forest or plains card" → ['forest','plains'];
// "basic land card" (Evolving Wilds) → all five basics; "a basic Swamp, Forest,
// or Island card" (the Landscapes and Panoramas) → those types, basic lands only.
export const fetchTargets = (card) => {
  const t = text(card);
  if (t.includes('basic land card')) return { subtypes: [...LAND_SUBTYPES], basicOnly: true };
  const found = LAND_SUBTYPES.filter(s => t.includes(s));
  return { subtypes: found.length > 0 ? found : [...LAND_SUBTYPES], basicOnly: /search your library for a basic\b/.test(t) };
};

// ---------- auto evaluation ----------

/**
 * Decide how a land enters (tapped?) and what follow-up is needed.
 * Returns { tapped, request? , log? }.
 *   - AUTO cases set `tapped` and optional `log`, no request.
 *   - CHOICE cases (player shock/karoo/scry/surveil) set `request` describing
 *     the modal to open; the card still enters (tapped default) and the
 *     choice is applied on completion.
 * AI shock lands auto-pay 2 life when life > 10 (enters untapped), else tapped.
 *
 * `board` is the state the condition is checked against: the one before this
 * land entered, so that lands entering together do not count each other.
 */
export const evaluateLandEntry = (state, card, controller, forcedTapped = false, board = state) => {
  const seat = asSeat(controller, 'ai');
  const lifeKey = zoneKey(seat, 'Life');
  const life = state[lifeKey] ?? 40;

  // A forced tapped entry suppresses life-payment choices. Printed entry
  // triggers are announced separately by the event engine.
  if(forcedTapped)return {tapped:true};

  // Shock land
  if (isShockLand(card)) {
    const lifeCost=landEntryLifeCost(card);
    if (seatIsAi(state, controller)) {
      const pay = life > 10 && life>=lifeCost && !isLifeLocked(state,controller);
      return {
        tapped: !pay,
        lifeDelta: pay ? -lifeCost : 0,
        log: pay
          ? `${card.name}: ${labelFor(controller)} pays ${lifeCost} life; it enters untapped.`
          : `${card.name} enters tapped (${labelFor(controller)} declines to pay ${lifeCost} life).`
      };
    }
    return {
      tapped: true, // enters tapped unless the player pays its stated life cost
      request: {
        type: 'shockChoice', controller, cardName: card.name, instanceId: card.instanceId, lifeCost,
        prompt: `${card.name}: pay ${lifeCost} life to enter untapped?`,
        options: [
          { id: 'pay', label: `Pay ${lifeCost} life (untapped)`,disabled:isLifeLocked(state,controller)||life<lifeCost },
          { id: 'tapped', label: 'Enter tapped' }
        ]
      }
    };
  }

  // Check land and reveal land (auto): the condition as printed. A card is
  // revealed only when the board does not meet the condition by itself.
  const condition = entryConditionOf(card);
  if (condition) {
    const metBy = entryConditionMetBy(condition, board, seat, { selfId: card.instanceId });
    return {
      tapped: !metBy,
      log: metBy === 'reveal' ? `${card.name} enters untapped (revealed a matching card).`
        : metBy ? `${card.name} enters untapped (condition met).`
        // Never "nothing to reveal": that would be a statement about the hand.
        : isRevealLand(card) ? `${card.name} enters tapped (no card was revealed).`
        : `${card.name} enters tapped (condition not met).`
    };
  }
  const tapping = tappingConditionOf(card);
  if (tapping) {
    const met = !!entryConditionMetBy(tapping, board, seat, { selfId: card.instanceId });
    return { tapped: met, log: `${card.name} enters ${met ? 'tapped (condition met)' : 'untapped (condition not met)'}.` };
  }
  if (hasUnreadEntryCondition(card)) {
    return { tapped: true, log: `${card.name} enters tapped. The game cannot check this land's condition yet.` };
  }

  // EDHREC cluster 563 — behold land ("As this land enters, you may behold a Jace. If you don't, this land enters tapped.")
  const beholdLand = beholdLandSatisfied(card, state, controller, { statics: computeStatics(state) });
  if (beholdLand) {
    return {
      tapped: !beholdLand.satisfied,
      log: beholdLand.satisfied
        ? `${card.name} enters untapped (beheld ${beholdLand.chosen.name}).`
        : `${card.name} enters tapped (nothing was beheld).`
    };
  }

  // Bounce, scry and surveil entry abilities use the ordinary trigger stack.

  // Generic unconditional ETB-tapped
  if (entersTappedAlways(card)) {
    return { tapped: true, log: `${card.name} enters tapped.` };
  }

  return { tapped: false };
};

// ---------- player-choice completion ----------

/**
 * Apply the player's answer to a pending land request.
 *   shockChoice:  answer = 'pay' | 'tapped'
 *   karooBounce:  answer = instanceId of the land to return to hand
 *   scrySurveil:  answer = 'keep' | 'bottom' (scry) | 'graveyard' (surveil)
 * Returns new state with the card's tapped state / zones updated and the
 * request removed from pendingLandRequests.
 */
export const resolveLandChoice = (state, request, answer) => {
  // 0.7.9 — the CONTROLLER of the request, not whoever's turn it is. This read
  // `state.activePlayer`, which is the same thing only while a land is played
  // on its controller's own main phase. A FETCH is an instant-speed activation
  // ({T}, Pay 1 life, Sacrifice), so the player can crack one on the AI's turn
  // — and then this charged the AI two life, left the player's Watery Grave
  // tapped, and logged "PLAYER pays 2 life" over the top of both. Latent until
  // 0.7.9 routed fetched lands through the entry funnel, which is what first
  // let one of these requests exist on the opponent's turn.
  const controller = request?.controller || state.activePlayer || 'player';
  const seat = asSeat(controller, 'ai');
  const WHO = labelFor(controller);
  const fieldKey = fieldKeyFor(controller);
  const clearRequest = (s) => ({
    ...s,
    pendingLandRequests: (s.pendingLandRequests || []).filter(r => r !== request)
  });
  let updated = { ...state, logHistory: [...state.logHistory] };

  if (request.type === 'shockChoice') {
    if(!(state.pendingLandRequests||[]).includes(request))return state;
    const land=(updated[fieldKey]||[]).find(c=>c.instanceId===request.instanceId);
    const lifeCost=landEntryLifeCost(land)??request.lifeCost??2;
    if (answer === 'pay' && land && !isLifeLocked(updated, seat) && updated[zoneKey(seat, 'Life')] >= lifeCost) {
      updated = applyMutations(updated, [{ type: 'CHANGE_LIFE', target: seat, amount: -lifeCost }], seat);
      updated[fieldKey] = (updated[fieldKey] || []).map(c =>
        c.instanceId === request.instanceId ? { ...c, tapped: false } : c);
      updated.logHistory.push(`${WHO} pays ${lifeCost} life; "${request.cardName}" enters untapped.`);
    } else {
      updated.logHistory.push(`"${request.cardName}" enters tapped.`);
    }
  }

  if (request.type === 'karooBounce') {
    const target = (updated[fieldKey] || []).find(c =>
      c.instanceId === answer && !c.phasedOut && (c.typeLine || '').toLowerCase().includes('land'));
    if (target) {
      updated=applyMutations(updated,[{type:'MOVE_CARD',cardId:target.instanceId,to:'hand'}],seat,{forceStackTriggers:true});
      updated.logHistory.push(`${WHO} returns "${target.name}" to their hand ("${request.cardName}").`);
    } else {
      updated.logHistory.push(`"${request.cardName}": no other land to return.`);
    }
  }

  if (request.type === 'scrySurveil') {
    const libKey = zoneKey(seat, 'Library');
    const graveKey = zoneKey(seat, 'Graveyard');
    const lib = updated[libKey] || [];
    if (lib.length > 0) {
      const top = lib[0];
      if (request.mode === 'scry' && answer === 'bottom') {
        updated[libKey] = [...lib.slice(1), top];
        updated.logHistory.push(`${WHO} bottoms "${top.name}" (scry).`);
      } else if (request.mode === 'scry') {
        updated.logHistory.push(`${WHO} keeps "${top.name}" on top (scry).`);
      } else if (request.mode === 'surveil' && answer === 'graveyard') {
        updated[libKey] = lib.slice(1);
        updated[graveKey] = [...(updated[graveKey] || []), top];
        updated.logHistory.push(`${WHO} surveils "${top.name}" into the graveyard.`);
      } else {
        updated.logHistory.push(`${WHO} keeps "${top.name}" on top (surveil).`);
      }
    }
  }

  return clearRequest(updated);
};
