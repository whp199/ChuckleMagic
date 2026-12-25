// The mirror — a game state seen from another chair (0.8.0 S2; wave-0 0B: a
// transposition of any two seats).
//
// Everything that decides FOR an AI reads the `ai*` half of the state and
// writes `ai` into controllers, owners and stamps: the practice actor
// (`generateDummyActions`), the prompt builder, the validator, the executor.
// One seat's worth of that code exists. Rather than teach it a seat parameter
// (~800 lines in the executor alone, and a validator that says "the AI's hand"
// in every refusal), an AI in ANY other chair is served by relabelling the
// state: `viewFor(state, seat)` exchanges the labels `seat` and `ai`
// everywhere, the AI machinery acts as `ai` on that view, and `fromView`
// (the same call) exchanges them back. In the view the acting seat IS `ai`;
// every other seat keeps its id. For `ai` the view is the state itself (the
// same reference); for `player` it is exactly the 0.8.0 mirror, which is why
// `mirrorState`/`mirrorAction`/`mirrorLogLine` survive as aliases of the
// (player, ai) pair and every importer is unchanged.
//
// `swapSeats(state, a, b)` is a GENERIC rewrite, never a table for one pair:
//   1. top-level per-seat keys — a key exactly equal to `${a}${S}` or
//      `${b}${S}` for a suffix S in SIDE_PREFIXES is renamed to the other
//      seat's key. Anchored on the whole key, so under the pair (ai, ai2)
//      `aiLife` ↔ `ai2Life` and `ai2Battlefield` is never read as
//      `ai` + `2Battlefield`. Depth 0 only, as always.
//   2. seat-keyed maps at depth 0 (SIDE_KEYED_MAPS) — the keys `a` ↔ `b`;
//      every other key untouched. MAP KEYS BELOW DEPTH 0 ARE NEVER SWAPPED:
//      the walker cannot tell a seat-keyed map from any other object once it
//      is nested, so every per-seat structure below depth 0 (the answers of a
//      multi-audience request, the standings of `gameOver`, a per-seat record
//      on a card) is an ARRAY of `{seat, …}` records with `seat` under a value
//      key — never `{player: …, ai: …}`. The s2b-transposition test walks its
//      fixture and refuses a nested seat-keyed object.
//   3. seat-valued fields (SIDE_VALUE_KEYS), anywhere — a string value `a` ↔
//      `b`; an array under such a key is mapped elementwise (`turnOrder`,
//      `remainingSeats`, `among`, `affected`). The legacy capitalised tokens
//      of the CHANGE_LIFE vocabulary: for the (player, ai) pair exactly the
//      0.8.0 table (`Player` ↔ `AI`, `PLAYER` → `AI`); for any other pair
//      `Player`/`PLAYER` and `AI` map to LOWERCASE seat ids on the way back —
//      an `'AI'` target the machinery wrote in ai2's view un-swaps to `'ai2'`,
//      never to the real `ai` seat.
//   4. instance ids, anywhere (values and object keys) — a string starting
//      with `${a}_` or `${b}_` gets the other prefix: the exact prefix WITH the
//      underscore, so `ai_` and `ai2_` never collide (`ai2_cmd_x` ↔ `ai_cmd_x`
//      under (ai, ai2); `player_cmd_x` ↔ `ai2_cmd_x` under (player, ai2)).
//   5. zone-key strings, anywhere (values and object keys) — a string exactly
//      equal to `${a}${S}` / `${b}${S}` (`zone: 'ai2Graveyard'`, `zones`,
//      `libKey`, `castFrom`, an `exiledFromZones` map's keys) is relabelled.
//      So is a string that is exactly a seat's label (`attachedToName: 'AI2'`
//      on a Curse, the name of a player among the targets of divided damage).
//   6. everything else is untouched: `logHistory` (text; `swapLogLine` serves
//      the prompt builder separately), `opponentId` (a persona name), `'draw'`,
//      `'all'`, `'both'`, every string that is none of the above. A seat's name
//      or label INSIDE a longer string is not seen: keep it in a field.
//
// Rules 3–5 make the transposition its own inverse for lowercase tokens —
// `swapSeats(swapSeats(s, a, b), a, b)` equals `s` for every pair — which is
// what the s2b-transposition test pins on a four-seat state carrying every
// registered field.
//
// Two things the rewrite refuses to do. (a) It never runs for anything but two
// seat ids: `a` and `b` must both match SEAT_ID_RE, or the state comes back
// untouched (the same reference). The phase automation computes
// `viewFor(state, turnSeat)` with `turnSeat` null when no AI is on the turn
// (§8.3), and a pair built from null would rename every `ai*` key to `null*`
// and every `ai_` id to `null_` — a state with no `aiBattlefield`, silently.
// (b) Its lookup tables have no prototype: a string node equal to an
// Object.prototype property name (`'constructor'`, `'toString'`,
// `'__proto__'`, a card called "Valueof"…) is a string, never the inherited
// function a plain `{}` table would hand back.
//
// THE REGISTRATION RULE: a new seat-valued field goes into
// SIDE_VALUE_KEYS, a new depth-0 seat-keyed map into SIDE_KEYED_MAPS, a new
// per-seat state key into SIDE_PREFIXES, in the SAME commit that introduces
// it, with that test's fixture extended. An unregistered field is what the
// `blocksDeclaredBy.ai` deadlock looks like: a flag written in ai2's view
// landing on the real `ai` seat. vitest.seat-names.js looks for one in every
// table the tests put through the engine, and fails the test that wrote it.
//
// This module imports nothing. SIDE_PREFIXES is a copy of `SEAT_SUFFIXES` in
// seats.js (the seat vocabulary, 0A) — kept here rather than imported so the
// mirror stays dependency-free; the s2b-transposition test asserts the two
// lists are equal.

/** The per-seat state-key suffixes: `${seat}${suffix}`. = seats.js SEAT_SUFFIXES. */
export const SIDE_PREFIXES = [
  'Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
  'CommandZone', 'MulliganState', 'MulliganCount', 'DeckedOut', 'StartLife',
  'DeckList', 'CmdInstance', 'CommanderCard', 'Lib',
  // 0.8.4 S18 — phasing's holding zones.
  'PhasedOut'
];

/** Top-level maps keyed by seat: { player: …, ai: …, ai2: … }. Depth 0 only. */
export const SIDE_KEYED_MAPS = new Set([
  'commanderDamage', 'lifeLostThisTurn', 'lifeGainedThisTurn', 'drawsThisTurn', 'damageToPlayersThisTurn', 'spellsCastThisTurn',
  // EDHREC cluster 65 — the seat's casts by name this game (Approach of the Second Sun).
  'spellsCastThisGame', 'upkeepsBegun',
  // EDHREC cluster 66 — the seat's "no maximum hand size for the rest of the game" (Sea Gate Restoration).
  'noMaximumHandSize',
  // EDHREC — tokens created / attackers declared this turn (Idol of Oblivion, Minas Tirith).
  'tokensCreatedThisTurn', 'attackedWithThisTurn',
  // EDHREC cluster 310 — the energy paid or lost this turn (Izzet Generatorium).
  'energySpentThisTurn',
  // EDHREC — the seat's next-spell shield (Mistrise Village) and the turn's
  // flash permission (Borne Upon a Wind). Silence's lock is a LIST of
  // `{seat, …}` records, swapped through SIDE_VALUE_KEYS.
  'nextSpellUncounterable', 'uncounterableThisTurn', 'nextSpellImprovise', 'flashThisTurn',
  // EDHREC cluster 385 — a seat's token doublers this turn (Kaya, Geist Hunter).
  'tokenMultipliersThisTurn',
  'extraLandDrops', 'seats', 'startingLife', 'cityBlessing',
  // EDHREC cluster 553 — a seat's enduring story (engine/storied.js).
  'enduringStory',
  // EDHREC cluster 555 — a seat's dungeon, its venture marker's room and the
  // dungeons it completed, and its ventures this turn (engine/venture.js).
  'dungeons', 'venturesThisTurn',
  // 0.8.4 S18 — a player's protection from everything / locked life total.
  'playerProtection', 'playerCounters',
  // wave-0 0B — which attacked seats have declared their blocks (2C/4A write it).
  'blocksDeclaredBy',
  // EDHREC cluster 153 — a seat's pending turn skips (Eater of Days).
  'turnSkips',
  // How far a seat's own turn count is from the round (extra and skipped turns; phases.js).
  'turnCountShift',
  // EDHREC cluster 188 — the turn of a seat's first equip (Bruenor, Forge Anew).
  'equipsActivatedTurn',
  // EDHREC cluster 231 — the turn a seat last activated an exhaust ability (Elvish Refueler).
  'exhaustActivatedTurn',
  // EDHREC cluster 232 — a seat's speed (start your engines!).
  'speed',
  // EDHREC cluster 371 — the turn's entries under each seat's control, which
  // an engine seat's activation reads through its view (Lilypad Village,
  // Diamond City).
  'entriesThisTurn',
  // EDHREC cluster 530 — the turn's creature deaths under each seat's control
  // (cluster 290's ledger), which an engine seat weighing Season of Loss's
  // draw reads through its view.
  'creatureDeathsBySeatThisTurn',
  // EDHREC cluster 534 — the spells each seat cast during the previous turn
  // (the older Werewolves' "last turn"; services/gameEngine.js keeps it).
  'spellsCastLastTurn',
  // EDHREC cluster 541 — the turn's noncombat damage by source colour per
  // seat (Temple of Power), and the seats that descended this turn (Brass's
  // Tunnel-Grinder): an engine seat's activation and trigger read both
  // through its view.
  'noncombatDamageByColorThisTurn', 'descendedThisTurn',
  // The cards put into each seat's graveyard this turn, the seats that searched
  // their library, and those an opponent countered a creature spell of (altCosts.js).
  'cardsBuriedThisTurn', 'librariesSearchedThisTurn', 'creatureSpellCounteredThisTurn',
  // What each seat did this turn: a permanent that left (revolt), lands that
  // entered, cards discarded, loyalty abilities activated, and the monarchy a
  // seat's combat damage takes over (monarch.js).
  'permanentLeftThisTurn', 'landsEnteredThisTurn', 'discardsThisTurn', 'loyaltyActivationsThisTurn', 'combatMonarchThisTurn'
]);

/** Fields whose VALUE names a seat (a string, or an array of them), anywhere in the tree. */
export const SIDE_VALUE_KEYS = new Set([
  'spellController',
  'owner', 'controller', 'side', 'by', 'subjectController', 'attachedToPlayer', 'sourceSide', 'affectedPlayer',
  'targetCardId', 'targetCardIds', 'targetId',
  'activePlayer', 'priorityPlayer', 'target', 'tokensFor', 'from', 'duringTurnOf', 'who',
  'thenController', 'affected', 'castBy', 'enchantedPlayer', 'defender', 'attacker',
  'chosenPlayer','playerOptions','replacedControllers',
  'faces',
  // EDHREC cluster 61 — whom a creature attacked this turn (Port Razer);
  // cluster 144 — the players only (Angel of Destiny).
  'attackedSeatsThisTurn', 'attackedPlayersThisTurn',
  // EDHREC cluster 550 — the players attacked in this declare attackers step
  // (`attackedThisStep.attackedSeats`; Heavy Fog).
  'attackedSeats',
  // EDHREC cluster 57 — the gift promise stamped on a cast spell.
  'giftPromised',
  // 0.8.4 S18 — which battlefield a phased-out permanent returns to; who won.
  'phasedOutFrom', 'winner', 'loser', 'all',
  // wave-0 0B — the pod's seat-bearing fields, registered on the day they are
  // born (§0.2 graft 1): the seating order, the stored defender of an attacker
  // and of a proposed attack, the tax listener, the `{seat, …}` records below
  // depth 0, the continuation of a multi-audience request, the player choice,
  // the villainous facing, whose library a look reads, the step owner, the
  // combat pair, the spectating seat — and the draw-step echo the turn wrap
  // stamps (`pendingTurnDrawEvent: <seat>`), which was never swapped before.
  'turnOrder', 'attackingPlayer', 'cantAttackSeats', 'proposedDefender', 'listenerController', 'seat', 'audience',
  'remainingSeats', 'among', 'chosenSeat', 'facing', 'libraryOwner', 'stepOwner', 'attackerSeat',
  'defenderSeat', 'targetSeat', 'monarch', 'spectator', 'pendingTurnDrawEvent',
  // wave-3 3E — the opponent a split search names as its decider ("an
  // opponent chooses one of them": the `search` request's `decidingSeat`,
  // stamped only in a pod). Registered the day it is born (§13.3 rule 3).
  'decidingSeat', 'startingSeat',
  // EDHREC cluster 122 — the seat whose normal turn a chain of extra turns
  // follows (`currentExtraTurn.slotSeat`); the queued turns' `seat`, `by`
  // and `loser` are already registered above.
  'slotSeat',
  // EDHREC cluster 141 — who a damage event hit (a seat, or a permanent's
  // id) and the seat an event named ("that player").
  'damagedId', 'damaged',
  // EDHREC cluster 147 — the players a punisher walk asks (engine/punisher.js).
  'facingSeats',
  // EDHREC cluster 151 — the targeted opponent who splits a search (engine/splitSearch.js).
  'chooserSeat',
  // EDHREC cluster 182 — the seats whose opponents' creatures lose hexproof
  // and shroud this turn (Arcane Lighthouse).
  'hexproofStrippedBy',
  // EDHREC cluster 185 — the controller of the land a Manabarbs trigger saw tapped.
  'tappedSubjectController',
  // EDHREC cluster 239 — the seat that hid a card away (engine/hideaway.js).
  'hiddenBy',
  // EDHREC cluster 541 — the player a Saga's "no maximum hand size for as
  // long as you control this Saga" names (The Great Synthesis).
  'noMaxHandFor',
  // EDHREC cluster 544 — the player protecting a battle (engine/battles.js).
  'protector',
  // EDHREC cluster 555 — the player who has the initiative (engine/initiative.js).
  'initiative',
  // EDHREC cluster 561 — candidateIds may hold bare seat IDs (e.g. epicCopyTarget)
  // as well as card instance IDs (swapString checks P.values first, then swapId).
  'candidateIds',
  // The players a declare attackers step attacked, as its trigger remembers
  // them (Cunning Rhetoric's "attacks you" is asked again as it resolves).
  'defenders',
  // The player a token must attack, the players who can't block a creature
  // this turn, and whose search or life a request settles.
  'mustAttackSeat', 'unblockableBySeats', 'gainController', 'searchedBy',
  // Whose turn an effect waits for or ends with: whose end step brings a card
  // back (The Eternal Wanderer), whose next turn ends a lock, a shield or an
  // emblem (Reflector Mage, Kiora, Vraska), and whom an attack lock protects
  // until then (Orzhov Advokist).
  'endOf', 'until', 'protect',
  // Whose graveyard a spell goes to that waits for another player's cast (Tibalt's Trickery).
  'finishController',
  // Targets as a spell, a trigger or a question about them remembers them. A
  // target may be a player, so the "id" may be a seat.
  'cardId', 'currentId', 'targetIds', 'entryTargetHint', 'answerKey',
  // The players a parked question or instruction still means: who pays, who is
  // left to ask, whose hand is looked through, whom it speaks of, whose
  // discard it waits for, who may not cast.
  'payer', 'remaining', 'handPickSeat', 'subjectSide', 'seats', 'afterDiscardOf', 'lockedSeat',
  // The other players an instruction names: whom a new token or creature
  // attacks, who makes a searching player's choices, whom an Aura is moved
  // to, whom damage or a ward's target belongs to, the other side of a clash.
  'defaultDefender', 'attackingDefender', 'chooser', 'playerId', 'targetSide', 'opponent'
]);

// `SEAT_ID_RE` of seats.js, duplicated so the mirror imports nothing. Only a
// pair of seat ids is ever swapped; anything else is "nothing to do".
const SEAT_ID_RE = /^(player|ai\d*)$/;
const isSeatId = (v) => typeof v === 'string' && SEAT_ID_RE.test(v);
const isPair = (a, b) => a !== b && isSeatId(a) && isSeatId(b);

// A lookup table with NO prototype, so `table['constructor']` is undefined
// rather than Object — every string in the tree is looked up in one of these.
const table = (entries) => Object.assign(Object.create(null), entries);

// The 0.8.0 value table for the (player, ai) pair, verbatim: the capitalised
// CHANGE_LIFE tokens swap as capitalised tokens, `PLAYER` reads as `AI`.
const LEGACY_VALUES = table({ player: 'ai', ai: 'player', Player: 'AI', AI: 'Player', PLAYER: 'AI' });

const isLegacyPair = (a, b) => (a === 'player' && b === 'ai') || (a === 'ai' && b === 'player');

// Everything a pair needs, computed once per (a, b). Only reached through
// `isPair`, so `a` and `b` are two distinct seat ids here.
const pairs = new Map();
const pairFor = (a, b) => {
  const id = `${a}|${b}`;
  const known = pairs.get(id);
  if (known) return known;
  const legacy = isLegacyPair(a, b);
  const seats = table({ [a]: b, [b]: a });
  const values = legacy ? LEGACY_VALUES : table(seats);
  if (!legacy) {
    // Rule 3's table for any other pair: the capitalised tokens name the
    // human's or the AI's seat and come back as LOWERCASE ids.
    const forPlayer = a === 'player' ? b : b === 'player' ? a : null;
    const forAi = a === 'ai' ? b : b === 'ai' ? a : null;
    if (forPlayer) { values.Player = forPlayer; values.PLAYER = forPlayer; }
    if (forAi) values.AI = forAi;
  }
  const keys = table();
  SIDE_PREFIXES.forEach(s => { keys[`${a}${s}`] = `${b}${s}`; keys[`${b}${s}`] = `${a}${s}`; });
  keys[labelOf(a)] = labelOf(b);
  keys[labelOf(b)] = labelOf(a);
  const pair = { a, b, legacy, values, mapKeys: legacy ? LEGACY_VALUES : seats, keys, aPrefix: `${a}_`, bPrefix: `${b}_`, cards: new WeakMap() };
  pairs.set(id, pair);
  return pair;
};

// Rule 4. Only strings that BEGIN with `${seat}_` change, and nothing but an
// instance id does (card names, rules text and log lines never start with
// `player_` or `ai2_`). That covers id-valued fields (`attachedTo`,
// `blocking`, an action's `cardId`), id lists (`blockedBy`, `cardIds`) and
// id-KEYED maps (commander damage per commander, once-per-turn stamps)
// without a list of field names to forget.
const swapId = (id, P) => {
  if (id.startsWith(P.aPrefix)) return `${P.bPrefix}${id.slice(P.aPrefix.length)}`;
  if (id.startsWith(P.bPrefix)) return `${P.aPrefix}${id.slice(P.bPrefix.length)}`;
  return id;
};

const TURN_STAMP = /^(\d+):(player|ai\d*)(?=:|$)/;

// Rules 3, 5 and 4, in that order, for one string node under `key`.
const swapString = (s, key, P) => {
  // A turn's stamp ("5:ai2", "5:ai2:upkeep"): whose turn, where the seating
  // gives no number for it (`phaseTriggersFiredFor`, a card's
  // `oncePerTurnFired`, `chosenTriggerModes`).
  const first = s.charCodeAt(0);
  if (first >= 48 && first <= 57) return s.replace(TURN_STAMP, (_, turn, side) => `${turn}:${P.values[side] || side}`);
  if (SIDE_VALUE_KEYS.has(key)) {
    const v = P.values[s];
    if (v !== undefined) {
      if (P.values[v] !== s) oneWay = true;
      return v;
    }
  }
  const zone = P.keys[s];
  if (zone) return zone;
  return swapId(s, P);
};

// Rules 5 and 4 for an object key below depth 0 (depth 0 handles rule 1 first).
const swapKey = (k, P) => P.keys[k] || swapId(k, P);

// A card is swapped once per pair. Every view used to be made of new card
// objects, and whatever is remembered per card object (what it prints,
// abilities.js; a lane's memo) was worked out again for each view: two fifths
// of all that a four-seat match allocated. A card is never written on in place
// (statics.js relies on the same), so a view can show the same object every
// time, and the way back can give the card it was made from. The way back is
// remembered only where it is exact: a capitalised token (rule 3) comes back
// as another one, and `oneWay` is how a swapped string says so. What names
// neither seat inside a card, and a card that names neither, stays the same object.
let oneWay = false;
const swapCard = (card, depth, P) => {
  const known = P.cards.get(card);
  if (known) {
    if (P.cards.get(known) !== card) oneWay = true;
    return known;
  }
  const outer = oneWay;
  oneWay = false;
  const out = swapObject(card, depth, P, true);
  P.cards.set(card, out);
  if (!oneWay) P.cards.set(out, card);
  oneWay ||= outer;
  return out;
};

const swapNode = (node, key, depth, P, inCard = false) => {
  // A human's profile is free text, never a seat id or a zone reference, and
  // neither is a log line (rule 6).
  if (key === 'profile' || key === 'logHistory') return node;
  if (typeof node === 'string') return swapString(node, key, P);
  if (Array.isArray(node)) {
    const out = node.map(v => swapNode(v, key, depth + 1, P, inCard));
    return inCard && out.every((v, i) => v === node[i]) ? node : out;
  }
  if (node && typeof node === 'object') return depth > 0 && node.instanceId ? swapCard(node, depth, P) : swapObject(node, depth, P, inCard);
  return node;
};

// A part of a card with another value in it keeps the shape it had: an object
// put together key by key is several times slower to go through, and the
// readings that are remembered per card go through all of it (rememberedReads.js).
const swapInCard = (node, depth, P) => {
  let out = node;
  for (const k of Object.keys(node)) {
    if (swapKey(k, P) !== k) return null;
    const value = swapNode(node[k], k, depth + 1, P, true);
    if (value === node[k]) continue;
    if (out === node) out = { ...node };
    out[k] = value;
  }
  return out;
};

const swapObject = (node, depth, P, inCard = false) => {
  const kept = inCard && depth > 0 ? swapInCard(node, depth, P) : null;
  if (kept) return kept;
  const out = {};
  let same = inCard;
  for (const [k, v] of Object.entries(node)) {
    if (depth === 0 && P.keys[k]) { out[P.keys[k]] = swapNode(v, k, depth + 1, P); continue; }
    if (depth === 0 && SIDE_KEYED_MAPS.has(k) && v && typeof v === 'object' && !Array.isArray(v)) {
      const m = {};
      for (const [seat, val] of Object.entries(v)) m[P.mapKeys[seat] || seat] = swapNode(val, seat, depth + 1, P);
      out[k] = m;
      continue;
    }
    const key = swapKey(k, P), value = swapNode(v, k, depth + 1, P, inCard);
    same &&= key === k && value === v;
    out[key] = value;
  }
  return same ? node : out;
};

/**
 * The same game with the labels of seats `a` and `b` exchanged everywhere;
 * every other seat untouched. Its own inverse for lowercase tokens. The same
 * reference back when there is nothing to do: `a === b`, no state, or either
 * of `a`/`b` not a seat id (`null`, `undefined`, `''`, `'AI'`, `'Player'`).
 */
export const swapSeats = (state, a, b) => {
  if (!state || !isPair(a, b)) return state;
  return swapNode(state, null, 0, pairFor(a, b));
};

/**
 * The game as the AI machinery must see it to act for `seat`: `seat` sits in
 * the `ai` chair. The identity — the same reference — for `ai` and for
 * anything that is not a seat id (a turn with no AI on it passes `null`); the
 * 0.8.0 mirror for `player`; a two-label transposition for any other seat.
 */
export const viewFor = (state, seat) => swapSeats(state, seat, 'ai');

/** A view written by the machinery, translated back for the real state — the same call. */
export const fromView = viewFor;

/** An AI action decided on a view (or any node below the state root), translated for the real state. Total, like `swapSeats`. */
export const swapAction = (action, a, b) => (!action || !isPair(a, b) ? action : swapNode(action, null, 1, pairFor(a, b)));

// `labelFor` of seats.js, duplicated so the mirror imports nothing.
const labelOf = (seat) => String(seat || '').toUpperCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A log line as the view's reader would see it — the labels of `a` and `b`
 * exchanged as whole words (`\bAI\b` never matches inside `AI2`; the word
 * boundary sits before the digit) — for a prompt built on a view. Text only;
 * never written back to the state — EXCEPT through `chairUpdate`
 * (services/tableSeats.js), which relabels the lines a seat's view just wrote
 * and writes them back to `logHistory`. That is the path that makes a
 * mistranslation a game-log defect rather than a prompt wart.
 *
 * The two-seat prose `the player` / `the AI` is swapped as prose by the
 * (player, ai) pair, exactly as 0.8.0 did. Under any OTHER pair only the
 * label TOKENS move (`AI` → `AI2`), which relabels `the AI` correctly because
 * the article is ordinary text either side of the token.
 *
 * KNOWN OPEN, pod-only, carried to wave 5 — `the player` is NOT relabelled
 * under a non-legacy pair naming `player`, e.g. (ai2, player), which is the
 * pair the auto-answer builds (`chairView(real, seat, 'player')`,
 * components/Tabletop.jsx). `\bPLAYER\b` is case-SENSITIVE, so the lower-case
 * prose survives and names the human seat, which did not act. It is not
 * fixable here: the real cause is that `theSeat` (engine/resolution.js) gives
 * `player` and `ai` a PROSE form and every other seat a LABEL, so a pod line
 * mixes two vocabularies — and a pair where one seat has two surface forms
 * and the other has one admits NO involution, whichever way it is mapped.
 * The fix is to make `theSeat` emit labels in a pod, which moves pod log
 * strings broadly and wants its own step.
 *
 * The line as it is for anything but two seat ids (`labelOf(null)` would be
 * the empty label, and `\b\b` matches everywhere).
 */
export const swapLogLine = (line, a, b) => {
  const s = String(line || '');
  if (!isPair(a, b)) return s;
  if (isLegacyPair(a, b)) {
    // Triage pass, 0.9.2 — the PROSE is taken out of the line BEFORE the
    // labels are swapped, which is what the non-legacy branch below has
    // always done with `@@P@@`. This branch used to swap the labels first
    // and the prose second, so each pass fed the other: `the AI` became
    // `the PLAYER` (pass 1), which the prose pass then read as `the player`
    // and turned back into `the AI` — a no-op — and `the PLAYER` was swapped
    // TWICE and arrived inverted. Both are reachable at TWO seats, in the
    // shipped "let an AI play my seat" mode: `chairUpdate`
    // (services/tableSeats.js) relabels every line a seat's view writes and
    // WRITES IT BACK to the state, so a mistranslated line is what the game
    // log then says. Observed live in `davros-villainous-ai-facing`, where
    // 4B worked around it one rung at a time (`theSeat`, engine/resolution.js);
    // this closes it for every line. It restored the property the mirror is
    // defined by — its own inverse — for the SEATS. It did not restore it for
    // the article's case, which is the paragraph below.
    // Both prose forms are matched case-insensitively, which is what this
    // branch already did for `the player` alone: a line that opens a sentence
    // with "The AI …" is the same prose, and 0.8.0 answered "The player …"
    // with the lower-case "the AI" for exactly that reason.
    //
    // SECOND fix pass, 0.9.2 — and the ARTICLE'S CASE now survives the swap.
    // The triage pass's message claimed "the function is its own inverse
    // again"; the adversarial rules review found the two shapes where it was
    // not. `swapLogLine('The AI shrugs at the player.')` returned 'the player
    // shrugs at the AI.' — correct seats, but the sentence lost its opening
    // capital, and a second pass could never put it back, so the line never
    // returned to its own bytes. Sentence-initial prose is REACHABLE at two
    // seats: engine/resolution.js builds `const Who = { player: 'You', ai:
    // 'The AI' }[…]` and pushes "`${Who}` mills N; …" straight into
    // `logHistory`, which `chairUpdate` then relabels IN PLACE for a chair an
    // AI is playing. Cost was one letter's case — no rules consequence — but
    // the involution is the property this whole module is defined by, and a
    // claim about it should be true rather than nearly true.
    //
    // The placeholder carries the case of the ARTICLE only (`@@Bc@@` for a
    // capitalised `The`), because the article is the only token whose case
    // varies in anything the engine emits: `the AI` / `The AI` / `the player`
    // / `The player`. The rest still normalises — a line SHOUTING "THE AI"
    // comes back "The player", and no caller writes one. So the involution
    // holds for every line this engine can produce, which is the honest
    // scope; it is not a general case-preserving transform.
    const cased = (tag) => (m) => (m[0] === 'T' ? `@@${tag}c@@` : `@@${tag}@@`);
    return s
      .replace(/\bthe player\b/gi, cased('B')).replace(/\bthe AI\b/gi, cased('P'))
      .replace(/\bPLAYER\b/g, '@@A@@').replace(/\bAI\b/g, 'PLAYER').replace(/@@A@@/g, 'AI')
      .replace(/@@Bc@@/g, 'The AI').replace(/@@B@@/g, 'the AI')
      .replace(/@@Pc@@/g, 'The player').replace(/@@P@@/g, 'the player');
  }
  const A = labelOf(a);
  const B = labelOf(b);
  // FIRST fix pass, 0.9.2 — the `\bthe AI\b` prose guard that used to stand
  // here is GONE, and its absence is the fix. It was a no-op for every pair
  // it was safe for and wrong for the only pair it did anything to:
  //
  //   · a pair naming neither seat `ai` — (PLAYER, AI2), (AI2, AI3) — never
  //     has bare `AI` in A or B, so `the AI` was never at risk. Protecting it
  //     changed nothing. (`\bAI\b` does not match inside `AI2`: the word
  //     boundary sits before the digit.)
  //   · a pair naming `ai` — (AI, AI2), and every pod AI decision is one of
  //     these, because a deciding seat's view puts it in the `ai` CHAIR
  //     (services/tableSeats.js `chairUpdate`, `aiHasResponseWindow`) — needs
  //     `the AI` swapped, because in a pod that string is not two-seat prose
  //     at all: it is `theSeat('ai')` (engine/resolution.js), the LABEL form
  //     for the seat `ai`, exactly as `theSeat('ai2')` is `AI2`.
  //
  // So the guard's only effect was to freeze a label. `chairUpdate` writes the
  // relabelled line BACK to logHistory, so a villainous-choice line ai2 wrote
  // in the ai chair came back naming the real `ai` — a seat that did not act.
  // That is the same `davros-villainous-ai-facing` failure 4B worked around a
  // rung at a time; the triage pass closed the LEGACY branch and left this one.
  // Worse, the guard destroyed identity: a first pass turning `AI2` into `AI`
  // made the second pass protect it, so `swapLogLine` was not its own inverse
  // for any pair naming `ai` and the `ai2` identity was lost permanently.
  // Provably inert at TWO seats: `viewFor` only ever builds (player, ai) —
  // the legacy branch above — or (ai, ai), which `isPair` rejects.
  return s
    .replace(new RegExp(`\\b${escapeRe(A)}\\b`, 'g'), '@@A@@')
    .replace(new RegExp(`\\b${escapeRe(B)}\\b`, 'g'), A)
    .replace(/@@A@@/g, B);
};

/** The same game, seen from the other seat of a two-seat table — the (player, ai) transposition. Its own inverse. */
export const mirrorState = (state) => swapSeats(state, 'player', 'ai');

/** An AI action decided on the mirror, translated back for the real state. */
export const mirrorAction = (action) => swapAction(action, 'player', 'ai');

/** A log line as the other seat of a two-seat table would read it — PLAYER and AI swapped. */
export const mirrorLogLine = (line) => swapLogLine(line, 'player', 'ai');
