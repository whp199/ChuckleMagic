// Special-land entry behaviors (N5), all funnelled through enterBattlefield.
// Pure detectors + resolvers parameterized by (state, card, controller, ctx).
//
// Two classes of behavior:
//   AUTO    — evaluated synchronously (generic ETB-tapped, check lands,
//             reveal lands, and ALL AI decisions) via applyLandEntry.
//   CHOICE  — player-interactive (shock pay-2-life, karoo bounce, temple
//             scry, surveil, fetch). applyLandEntry emits these on
//             state.pendingLandRequests; Tabletop services them via modal
//             and completes through resolveLandChoice.
//
// ctx: { tokensData, commanderIdentity? }
//
// Four-seat series, step 1D: every zone is reached through the seat vocabulary
// and the human/AI fork asks the seat RECORD (`seatIsAi`), never the id — an
// AI seat other than `ai` takes the policy arm under its own label.

import { zoneKey, asSeat, seatIsAi, opponentsOf, labelFor } from './seats';
import { applyMutations } from './mutations';
import { isLifeLocked } from './playerProtection';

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
  // Normalised into the same shape the old wording produced, so `isRevealLand`
  // still keys on the word "reveal" and `revealLandSatisfied` still finds the
  // subtype words. One clause shape, two templatings.
  const inv = text(card).match(INVERTED_REVEAL);
  return inv ? `you reveal ${inv[1]} from your hand` : null;
};

// Generic unconditional "enters tapped"
export const entersTappedAlways = (card) =>
  new RegExp(`${ENTERS_TAPPED}(?!\\s+unless)`).test(text(card)) &&
  // 0.7.1 Q9 — a land with ANY entry condition is not unconditional, however
  // the condition is phrased. The negative lookahead above only knows the word
  // "unless", and the new templating puts "enters tapped" at the END of an
  // if-you-don't sentence where nothing follows it.
  !tappedUnlessClause(card) &&
  !text(card).match(/may pay \d+ life/); // shocks handle their own untap

// Shock land: "as ~ enters, you may pay 2 life. if you don't, it enters tapped"
export const isShockLand = (card) =>
  isLand(card) && /you may pay 2 life/.test(text(card));

/**
 * Any conditional-entry land: "enters tapped unless <condition>". Reveal lands
 * are the one exception — they have their own resolver below.
 *
 * Deliberately broad. Requiring "you control" missed "unless you HAVE two or
 * more opponents" (Luxury Suite, Spectator Seating, Vault of Champions), which
 * matched no detector at all and so entered untapped. checkLandSatisfied
 * decides the condition; this only decides that there IS one.
 */
export const isCheckLand = (card) => {
  const clause = tappedUnlessClause(card);
  return !!clause && !clause.includes('reveal');
};

// Reveal land: "enters tapped unless you reveal a <X> card from your hand"
export const isRevealLand = (card) => {
  const clause = tappedUnlessClause(card);
  return !!clause && clause.includes('reveal');
};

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

// Which land subtypes a fetch can find. "forest or plains card" → ['forest','plains'];
// "basic land card" (Evolving Wilds) → all five basics.
export const fetchTargets = (card) => {
  const t = text(card);
  if (t.includes('basic land card')) return { subtypes: [...LAND_SUBTYPES], basicOnly: true };
  const found = LAND_SUBTYPES.filter(s => t.includes(s));
  return { subtypes: found.length > 0 ? found : [...LAND_SUBTYPES], basicOnly: false };
};

// ---------- auto evaluation ----------

const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const countIn = (clause) => {
  const m = clause.match(/\b(\d+|one|two|three|four|five|six|seven)\s+or\s+more\b/);
  if (!m) return null;
  return /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUM_WORDS[m[1]];
};

/**
 * Check land: is the "unless" condition met? Three shapes occur in real decks:
 *   "unless you control a Mountain or a Plains"        — classic check land
 *   "unless you control two or more other lands"       — slow lands
 *   "unless you control two or more basic lands"       — battle lands
 * A fourth, "unless you have two or more opponents" (the Battlebond lands), is
 * a count of LIVE opponents — never satisfied at a two-seat table, so those
 * lands enter tapped there exactly as before, and untapped at a pod.
 *
 * `battlefield` already contains the entering land (enterBattlefield inserts
 * before evaluating), so "other lands" must exclude it by instanceId.
 */
const checkLandSatisfied = (card, battlefield, state, controller) => {
  const clause = tappedUnlessClause(card) || '';
  const field = battlefield || [];
  const isLandCard = (c) => type(c).includes('land');

  const needed = countIn(clause);
  if (needed !== null) {
    // Count-based: "two or more other lands" / "two or more basic lands"
    if (/\bopponents?\b/.test(clause)) return opponentsOf(state, controller).length >= needed;
    const pool = field.filter(c =>
      isLandCard(c) &&
      c.instanceId !== card.instanceId &&
      (/\bbasic\b/.test(clause) ? type(c).includes('basic') : true));
    return pool.length >= needed;
  }

  const wanted = LAND_SUBTYPES.filter(s => clause.includes(s));
  if (wanted.length === 0) return false;
  return field.some(c => {
    const tl = type(c);
    const nm = (c.name || '').toLowerCase();
    return tl.includes('land') && wanted.some(s => tl.includes(s) || nm.includes(s));
  });
};

// Reveal land: is a matching card in hand?
const revealLandSatisfied = (card, hand) => {
  const clause = tappedUnlessClause(card) || '';
  const wanted = LAND_SUBTYPES.filter(s => clause.includes(s));
  // "reveal an Elf card" style: match a creature subtype word too
  const elfMatch = clause.includes('elf') ? ['elf'] : [];
  const needles = [...wanted, ...elfMatch];
  if (needles.length === 0) return false;
  return (hand || []).some(c => {
    const tl = type(c);
    const nm = (c.name || '').toLowerCase();
    return needles.some(s => tl.includes(s) || nm.includes(s));
  });
};

/**
 * Decide how a land enters (tapped?) and what follow-up is needed.
 * Returns { tapped, request? , log? }.
 *   - AUTO cases set `tapped` and optional `log`, no request.
 *   - CHOICE cases (player shock/karoo/scry/surveil) set `request` describing
 *     the modal to open; the card still enters (tapped default) and the
 *     choice is applied on completion.
 * AI shock lands auto-pay 2 life when life > 10 (enters untapped), else tapped.
 */
export const evaluateLandEntry = (state, card, controller, forcedTapped = false) => {
  const seat = asSeat(controller, 'ai');
  const fieldKey = fieldKeyFor(controller);
  const handKey = zoneKey(seat, 'Hand');
  const lifeKey = zoneKey(seat, 'Life');
  const battlefield = state[fieldKey] || [];
  const hand = state[handKey] || [];
  const life = state[lifeKey] ?? 40;

  // 0.6.0 E9a review — a FORCED-tapped entry (Cultivator Colossus' put,
  // search spells) removes the tapped-ness DECISIONS but must not remove
  // the entry ABILITIES: the karoo's bounce is mandatory and a Temple
  // still scries however it entered — and nothing else serves them
  // (events.js deliberately refuses these lands a generic ETB trigger).
  // The shock choice alone evaporates: paying life to untap a land the
  // effect forces tapped is not a choice that exists.
  if (forcedTapped && !(isKarooLand(card) || isScryLand(card) || isSurveilLand(card))) {
    // Everything except the ability classes: stay tapped, no decisions —
    // including the DEFAULT branch, whose { tapped: false } would
    // otherwise flip a forced-tapped basic land back untapped.
    return { tapped: true };
  }
  // karoo/temple/surveil fall through under the force — their branches
  // already return tapped: true plus the ability behavior.

  // Shock land
  if (isShockLand(card)) {
    if (seatIsAi(state, controller)) {
      const pay = life > 10;
      return {
        tapped: !pay,
        lifeDelta: pay ? -2 : 0,
        log: pay
          ? `${card.name}: ${labelFor(controller)} pays 2 life; it enters untapped.`
          : `${card.name} enters tapped (${labelFor(controller)} declines to pay 2 life).`
      };
    }
    return {
      tapped: true, // enters tapped unless the player pays 2 life
      request: {
        type: 'shockChoice', controller, cardName: card.name, instanceId: card.instanceId,
        prompt: `${card.name}: pay 2 life to enter untapped?`,
        options: [
          { id: 'pay', label: 'Pay 2 life (untapped)' },
          { id: 'tapped', label: 'Enter tapped' }
        ]
      }
    };
  }

  // Check land (auto)
  if (isCheckLand(card)) {
    const satisfied = checkLandSatisfied(card, battlefield, state, controller);
    return {
      tapped: !satisfied,
      log: satisfied
        ? `${card.name} enters untapped (condition met).`
        : `${card.name} enters tapped (condition not met).`
    };
  }

  // Reveal land (auto from hand)
  if (isRevealLand(card)) {
    const satisfied = revealLandSatisfied(card, hand);
    return {
      tapped: !satisfied,
      log: satisfied
        ? `${card.name} enters untapped (revealed a matching card).`
        : `${card.name} enters tapped (nothing to reveal).`
    };
  }

  // Karoo bounce land (always tapped; bounce a land)
  if (isKarooLand(card)) {
    if (seatIsAi(state, controller)) {
      return { tapped: true, aiBounce: true, log: `${card.name} enters tapped; ${labelFor(controller)} returns a land to its hand.` };
    }
    return {
      tapped: true,
      request: {
        type: 'karooBounce', controller, cardName: card.name, instanceId: card.instanceId,
        prompt: `${card.name}: return a land you control to its owner's hand.`
      }
    };
  }

  // Temple (scry 1)
  if (isScryLand(card)) {
    if (seatIsAi(state, controller)) {
      return { tapped: true, aiScry: true, log: `${card.name} enters tapped; ${labelFor(controller)} scries 1.` };
    }
    return {
      tapped: true,
      request: { type: 'scrySurveil', mode: 'scry', controller, cardName: card.name, instanceId: card.instanceId }
    };
  }

  // Surveil land (surveil 1)
  if (isSurveilLand(card)) {
    if (seatIsAi(state, controller)) {
      return { tapped: true, aiSurveil: true, log: `${card.name} enters tapped; ${labelFor(controller)} surveils 1.` };
    }
    return {
      tapped: true,
      request: { type: 'scrySurveil', mode: 'surveil', controller, cardName: card.name, instanceId: card.instanceId }
    };
  }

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
    if (answer === 'pay' && !isLifeLocked(updated, seat) && updated[zoneKey(seat, 'Life')] >= 2) {
      updated = applyMutations(updated, [{ type: 'CHANGE_LIFE', target: seat, amount: -2 }], seat);
      updated[fieldKey] = (updated[fieldKey] || []).map(c =>
        c.instanceId === request.instanceId ? { ...c, tapped: false } : c);
      updated.logHistory.push(`${WHO} pays 2 life; "${request.cardName}" enters untapped.`);
    } else {
      updated.logHistory.push(`"${request.cardName}" enters tapped.`);
    }
  }

  if (request.type === 'karooBounce') {
    const handKey = zoneKey(seat, 'Hand');
    const target = (updated[fieldKey] || []).find(c =>
      c.instanceId === answer && (c.typeLine || '').toLowerCase().includes('land') &&
      c.instanceId !== request.instanceId);
    if (target) {
      updated[fieldKey] = updated[fieldKey].filter(c => c.instanceId !== target.instanceId);
      updated[handKey] = [...(updated[handKey] || []), { ...target, tapped: false }];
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
