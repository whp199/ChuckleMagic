// wave-0 0B — the mirror is a transposition: any seat can sit in the AI chair.
//
// `swapSeats(state, a, b)` exchanges two seat labels everywhere the 0.8.0
// mirror exchanged `player`/`ai`, and leaves every other seat alone;
// `viewFor(state, seat)` puts `seat` in the `ai` chair. These tests pin, on a
// four-seat state that carries EVERY registered field: the involution for
// every pair of seats, the identity for `ai`, the 0.8.0 mirror for `player`,
// the ai2 view field by field, the two deadlock shapes the transposition must
// never produce (a `blocksDeclaredBy` flag or a capitalised life target
// written in ai2's view landing on the real `ai` seat), the label swap of a
// log line, the suffix list shared with seats.js, and the STRUCTURAL rule —
// below depth 0 a per-seat structure is an array of `{seat, …}` records, never
// a seat-keyed map, because map keys below depth 0 are never swapped. Two
// more: the rewrite is TOTAL — anything that is not a pair of seat ids
// (`viewFor(state, null)` on a turn with no AI, §8.3) is "nothing to do" and
// hands the same reference back, never a state with `nullBattlefield` in it —
// and its lookups have no prototype, so a string that happens to be an
// Object.prototype property name (`'constructor'`) stays a string.
//
// A step that adds a seat-valued or seat-keyed field registers it in mirror.js
// AND extends `fourSeatState()` below in the same commit; the coverage test at
// the end fails until it does.

import { describe, it, expect } from 'vitest';
import {
  swapSeats, viewFor, fromView, swapAction, swapLogLine,
  mirrorState, mirrorAction, mirrorLogLine,
  SIDE_PREFIXES, SIDE_KEYED_MAPS, SIDE_VALUE_KEYS
} from '../mirror';
import * as seats from '../seats';
import { initializeGame } from '../../services/gameEngine';

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const PAIRS = [['player', 'ai'], ['player', 'ai2'], ['player', 'ai3'], ['ai', 'ai2'], ['ai', 'ai3'], ['ai2', 'ai3']];

// mirror.js's list at the wave-0 base commit (seventeen: the sixteen of 0.8.0
// plus S18's PhasedOut). seats.js's SEAT_SUFFIXES (0A) is copied from it.
const SUFFIXES_AT_WAVE_0 = [
  'Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
  'CommandZone', 'MulliganState', 'MulliganCount', 'DeckedOut', 'StartLife',
  'DeckList', 'CmdInstance', 'CommanderCard', 'Lib', 'PhasedOut'
];

const card = (seat, id, over = {}) => ({
  instanceId: `${seat}_${id}`, owner: seat, controller: seat, name: `Card ${id}`,
  typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', counters: 0, ...over
});

// Every per-seat key for one seat, with the values a step's fixture overrides.
const perSeat = (seat, over = {}) => ({
  [`${seat}Battlefield`]: [], [`${seat}Hand`]: [], [`${seat}Graveyard`]: [], [`${seat}Exile`]: [],
  [`${seat}Library`]: [card(seat, 'lib1')], [`${seat}Life`]: 40, [`${seat}ManaPool`]: {},
  [`${seat}CommandZone`]: { commander: card(seat, 'cmd_1', { isCommander: true }), taxCount: 0, inZone: true },
  [`${seat}MulliganState`]: 'kept', [`${seat}MulliganCount`]: 0, [`${seat}DeckedOut`]: false,
  [`${seat}StartLife`]: 40, [`${seat}DeckList`]: [{ name: 'Forest', count: 1 }], [`${seat}CmdInstance`]: `${seat}_cmd_1`,
  [`${seat}CommanderCard`]: { name: `Commander of ${seat}`, instanceId: `${seat}_cmd_1` }, [`${seat}Lib`]: 'lib',
  [`${seat}PhasedOut`]: [],
  ...over
});

// A four-seat table mid-combat, ai3 already out (the plan's §2.2 fragment,
// with every registered field given a value that would show a missed swap).
const fourSeatState = () => ({
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null, spectating: false },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana', lastAttackedBy: { seat: 'player', turn: 16 } },
    ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'commander', turn: 13, sweep: 1, by: 'ai_cmd_1' } }
  },
  activePlayer: 'player', priorityPlayer: 'ai2', passedInSuccession: 1, turnNumber: 4, holdingPriority: false,
  currentPhase: 'declareBlockers', attackersDeclared: true,
  blocksDeclaredBy: { ai2: true }, cityBlessing:{ai2:true}, enduringStory:{ai3:true}, blocksDeclared: false,
  // EDHREC cluster 555 — a seat's dungeon record (keyed by seat) and the initiative's holder.
  dungeons: { ai2: { dungeon: 'Undercity', room: 'Forge', entry: 1, completed: ['Tomb of Annihilation'] } }, initiative: 'ai2', venturesThisTurn: { ai2: 1 },
  pendingTurnDrawEvent: 'ai2',
  // 4D fourth fix pass — the ids of the objects the human's spell stops were
  // spent on this turn. Not a seat-valued or seat-keyed field, so it needs no
  // registration: rule 4 relabels an instance id ANYWHERE, values included,
  // and this pins that a bare array of them at depth 0 is one of those places.
  spellStopIds: ['ai2_s1', 'player_s2'],
  ...perSeat('player', {
    playerLife: 31,
    playerBattlefield: [
      card('player', 'k', { isCommander: true, attacking: true, attackingPlayer: 'ai2', attackedSeatsThisTurn: ['ai2'], attackedPlayersThisTurn: ['ai2'], attackingWalkerId: null, blockedBy: ['ai2_q'], oncePerTurn: { player_k: '4:1' } }),
      card('player', 't', { attacking: true, attackingPlayer: 'ai', proposedAttack: true, proposedDefender: 'ai3', proposedWalkerId: null, attachedTo: 'player_k' })
    ],
    playerHand: [card('player', 'h', { castPermission: { by: 'ai2', zone: 'graveyard', from: 'ai2Exile' } })],
    playerGraveyard: [card('player', 'g')],
    playerPhasedOut: [card('player', 'ph', { phasedOut: true, phasedOutFrom: 'player' })],
    playerManaPool: { G: 1 }
  }),
  ...perSeat('ai', {
    aiBattlefield: [card('ai', 'curse', { typeLine: 'Enchantment — Aura Curse', attachedToPlayer: 'ai2', enchantedPlayer: 'ai2', castBy: 'ai', tokensFor: 'ai3' })],
    aiGraveyard: [card('ai', 'g1')],
    aiCommandZone: { commander: card('ai', 'cmd_1', { isCommander: true }), taxCount: 2, inZone: false }
  }),
  ...perSeat('ai2', {
    ai2Life: 18,
    ai2Battlefield: [card('ai2', 'q', { blocking: 'player_k', castPermission: { by: 'ai', zone: 'exile' }, exiledFromZones: { ai2Graveyard: ['ai2_g1'], playerGraveyard: [] } })],
    ai2Graveyard: [card('ai2', 'g1')],
    ai2Exile: [card('player', 'x', { controller: 'ai2', castPermission: { by: 'ai2', zone: 'exile', from: 'playerLibrary' } })],
    ai2ManaPool: { B: 2 }
  }),
  ...perSeat('ai3', {
    ai3Life: 0, ai3DeckedOut: true, ai3MulliganCount: 1,
    ai3Battlefield: [card('ai3', 'z', { attachedTo: 'ai3_cmd_1', cantAttackSeats: ['player', 'ai2'] })]
  }),
  commanderDamage: { player: {}, ai: {}, ai2: { player_cmd_1: 7 }, ai3: { ai_cmd_1: 21 } },
  lifeLostThisTurn: { player: 0, ai: 0, ai2: 5, ai3: 0 },
  drawsThisTurn: { player: 1, ai: 0, ai2: 2, ai3: 4 },
  lifeGainedThisTurn: { player: 2, ai: 0, ai2: 6, ai3: 0 },
  damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 5, ai3: 0 },
  spellsCastThisTurn: { player: { all: 1, noncreature: 0 }, ai: { all: 0, noncreature: 0 }, ai2: { all: 0, noncreature: 0 }, ai3: { all: 0, noncreature: 0 } },
  // EDHREC cluster 65 — the seats' casts by name this game (Approach of the Second Sun).
  spellsCastThisGame: { player: { 'Approach of the Second Sun': 1 }, ai: {}, ai2: { 'Lightning Bolt': 2 }, ai3: {} },
  // EDHREC cluster 66 — the seats with no maximum hand size for the rest of the game (Sea Gate Restoration).
  noMaximumHandSize: { ai2: true },
  turnSkips: { ai2: 2 },
  // A seat's own turn count against the round (Starting Town).
  turnCountShift: { ai3: 1 },
  // EDHREC cluster 188 — the turn of a seat's first equip (Bruenor).
  equipsActivatedTurn: { ai3: 9 },
  // EDHREC cluster 231 — the turn a seat last activated an exhaust ability (Elvish Refueler).
  exhaustActivatedTurn: { ai2: 7 },
  // EDHREC cluster 232 — a seat's speed (start your engines!).
  speed: { ai3: { level: 2, raisedTurn: 6 } },
  // EDHREC cluster 371 — the turn's entries under each seat's control.
  entriesThisTurn: { ai2: [{ instanceId: 'frog_1', name: 'Spore Frog', typeLine: 'Creature — Frog' }] },
  // EDHREC cluster 530 — the turn's creature deaths under each seat's control (Season of Loss).
  creatureDeathsBySeatThisTurn: { ai2: 2, ai3: 1 },
  // EDHREC cluster 534 — the previous turn's casts per seat, day or night,
  // and what the untap step's check turned (ids only, for the upkeep to raise).
  spellsCastLastTurn: { player: 0, ai: 2, ai2: 0, ai3: 1 },
  dayNight: 'night',
  dayNightTurned: { changed: true, transformed: ['ai2_wolf_1', 'ai_wolf_2'] },
  // EDHREC cluster 541 — the turn's noncombat damage by source colour, and who descended.
  noncombatDamageByColorThisTurn: { ai2: { red: 4 }, ai3: { red: 1, green: 2 } },
  descendedThisTurn: { ai: true, ai3: true },
  cardsBuriedThisTurn: { ai: ['ai_c1'], ai2: ['ai2_c1', 'ai2_c2'] },
  librariesSearchedThisTurn: { ai2: true },
  creatureSpellCounteredThisTurn: { ai: true },
  // EDHREC — the turn's tokens and attackers (Idol of Oblivion, Minas Tirith).
  tokensCreatedThisTurn: { player: 0, ai: 1, ai2: 0, ai3: 0 },
  attackedWithThisTurn: { player: 2, ai: 0, ai2: 0, ai3: 0 },
  // EDHREC cluster 310 — the energy each seat paid or lost this turn.
  energySpentThisTurn: { player: 0, ai: 4, ai2: 0, ai3: 1 },
  // EDHREC — the next-spell shield, the turn's flash permission, the turn's cast locks.
  nextSpellUncounterable: { ai2: 'Mistrise Village' },
  // EDHREC cluster 174 — the turn's shield (Domri, Veil of Summer).
  uncounterableThisTurn: { ai2: [{ types: ['creature'], source: 'Domri, Anarch of Bolas' }] },
  // EDHREC cluster 385 — a seat's token doublers this turn (Kaya, Geist Hunter).
  tokenMultipliersThisTurn: { ai3: [{ factor: 2, source: 'Kaya, Geist Hunter' }] },
  nextSpellImprovise: { ai3: 'Archway of Innovation' },
  upkeepsBegun: { player: 2, ai: 3, ai2: 4, ai3: 5 },
  faces: ['player','ai2','ai3'],
  flashThisTurn: { player: 'Borne Upon a Wind' },
  castLockThisTurn: [{ seat: 'ai3', scope: 'spells', source: 'Silence' }],
  extraLandDrops: { ai2: 1 },
  startingLife: { player: 40, ai: 40, ai2: 40, ai3: 40 },
  playerProtection: { ai2: { everything: true, lifeLocked: false, source: 'ai2_tp' } },
  playerCounters: {ai2:{poison:3},player:{experience:2}},
  // What each seat did this turn: revolt, lands, discards, loyalty abilities,
  // and the monarchy its combat damage takes over.
  permanentLeftThisTurn: { ai2: true },
  landsEnteredThisTurn: { ai: 1, ai3: 2 },
  discardsThisTurn: { ai2: 3 },
  loyaltyActivationsThisTurn: { ai3: 1 },
  combatMonarchThisTurn: { ai2: { turn: 9, sourceName: null } },
  // EDHREC cluster 122 — the extra turn in progress and the waiting ones.
  currentExtraTurn: { id: 'xt_1', seat: 'ai3', by: 'ai2', slot: 22, slotSeat: 'ai2', index: 1 },
  extraTurns: [{ id: 'xt_2', seat: 'player', by: 'ai3' }],
  // EDHREC cluster 542 — the waiting additional phases, the untap step's
  // tally and the rules of an additional combat.
  extraPhases: [{ phase: 'beginning', after: 'main2', source: 'Sphinx of the Second Sun', controller: 'ai2' }],
  untapStepUntaps: { seat: 'ai3', count: 2 },
  combatRules: { mustAttackIds: ['ai2_wurm'], cantAttack: { ids: ['ai2_wurm'], seat: 'player' }, source: "Illusionist's Gambit" },
  stack: [{
    instanceId: 'stack_1', controller: 'ai2', card: card('ai2', 'fp', { typeLine: 'Instant' }), targetCardId: 'player_k', targetCardIds: ['player_k', 'ai3'], modeTargets:[{mode:1,targetId:'ai3'}],
    triggerContext: { eventType: 'etb', subjectController: 'ai3', stepOwner: 'ai3', subject: card('ai3', 's'), payload: { affectedPlayer: 'ai3', damagedId: 'ai3', damaged: 'ai3' } },
    mutations: [{ type: 'CHANGE_LIFE', target: 'ai3', amount: -2 }, { type: 'DESTROY_ALL', filter: { side: 'ai3' } }],
    tokensFor: 'ai2', thenController: 'ai', affected: ['ai', 'ai3'], duringTurnOf: 'ai2', sourceSide: 'ai2',
    castBy: 'ai2', defender: 'ai3', attacker: 'player', attackerSeat: 'player', defenderSeat: 'ai3', targetSeat: 'ai3', monarch: 'ai2', who: 'ai2',
    chosenPlayer:'ai3',playerOptions:['player','ai3'],replacedControllers:['player','ai2'],
    giftPromised:'ai3',
    facing: 'ai3', from: 'ai2Graveyard', by: 'ai2', loser: 'ai3',
    // wave-3 3E — the split search's deciding opponent (a `search` request field).
    decidingSeat: 'ai', startingSeat: 'ai2', spellController: 'ai2',
    // EDHREC cluster 147 — a punisher walk's players.
    facingSeats: ['ai', 'ai3'],
    // EDHREC cluster 151 — the targeted opponent who splits a search.
    chooserSeat: 'ai3',
    // EDHREC cluster 182 — the seats stripping hexproof this turn (Arcane Lighthouse).
    hexproofStrippedBy: ['ai2', 'player'],
    // EDHREC cluster 185 — whose land a Manabarbs trigger saw tapped.
    tappedSubjectController: 'ai3',
    // EDHREC cluster 239 — the seat that hid a card away.
    hiddenBy: 'ai2',
    // EDHREC cluster 541 — the player a Saga's lifted maximum hand size names (The Great Synthesis).
    noMaxHandFor: 'ai2',
    // EDHREC cluster 544 — the player protecting a battle.
    protector: 'ai3',
    // EDHREC cluster 550 — the players attacked in a declare attackers step.
    attackedSeats: ['ai3', 'player'],
    // The players attacked, as a declare attackers trigger remembers them; the
    // player a token must attack; the players who can't block a creature; the
    // seat whose life or search a request settles.
    defenders: ['ai2', 'player'], mustAttackSeat: 'ai3', unblockableBySeats: ['ai', 'ai3'], gainController: 'ai2', searchedBy: 'ai3',
    // Whose turn an effect waits for, whom an attack lock protects, whose
    // graveyard a delayed spell goes to.
    endOf: 'ai2', until: 'ai3', protect: 'ai2', finishController: 'ai3',
    // Targets that may be a player, as spells, triggers and questions keep them.
    fixedTargetRefs: [{ cardId: 'ai3', enteredAt: null }, { cardId: 'ai2_q', enteredAt: 4 }],
    currentId: 'ai2', targetIds: ['ai2_q', 'player'], entryTargetHint: 'ai3', answerKey: 'ai2',
    // The players a parked question or instruction still means.
    payer: 'ai2', remaining: ['ai3', 'player'], handPickSeat: 'ai2', subjectSide: 'ai3', seats: ['ai2', 'ai3'],
    afterDiscardOf: 'ai2', lockedSeat: 'ai3',
    defaultDefender: 'ai2', attackingDefender: 'ai3', chooser: 'ai2', playerId: 'ai3', targetSide: 'ai2', opponent: 'ai3'
  }],
  pendingCardPick: {
    type: 'cardPick', zone: 'ai2Graveyard', zones: ['ai2Graveyard', 'aiGraveyard'], candidateIds: ['ai2_g1', 'ai_g1'],
    count: 1, min: 0, action: 'reanimate', side: 'player', who: 'player', pickId: 'pick_1'
  },
  pendingKeepSacrifice: {
    side: 'player', keep: 1, audience: 'ai2', remainingSeats: ['ai3', 'player'],
    answers: [{ seat: 'ai', answer: ['ai_curse'] }], resumeKey: 'keepSacrifice', controller: 'ai2', mode: 'simultaneous'
  },
  pendingPlayerChoice: {
    type: 'choosePlayer', who: 'player', purpose: 'drain', among: ['ai2', 'ai3'], chosenSeat: 'ai2',
    resumeKey: 'compiledAudience', payload: { atom: { kind: 'life', who: 'opponent', scope: 'target' }, rest: [{ type: 'CHANGE_LIFE', target: 'player', amount: 2 }] },
    controller: 'player'
  },
  pendingLookRequest: { side: 'ai3', libraryOwner: 'ai2', count: 3 },
  pendingDiscardRequest: { side: 'ai3', count: 1 },
  pendingTaxRequests: [{ listenerController: 'ai2', side: 'player', cardId: 'player_h', amount: 1, sourceName: 'Rhystic Study' }],
  pendingLandRequests: [], pendingWardRequests: [],
  delayedTriggers: [{ controller: 'ai3', at: 'nextEndStep', cardId: 'ai3_s' }],
  table: { spectator: 'player' },
  gameOver: {
    winner: 'ai2', reason: 'life', detail: null, loser: 'ai3',
    standings: [
      { seat: 'ai2', place: 1 }, { seat: 'player', place: 2 }, { seat: 'ai', place: 3, reason: 'concede' },
      { seat: 'ai3', place: 4, reason: 'commander', detail: { commanderId: 'ai_cmd_1', owner: 'ai', name: 'Commander of ai' } }
    ]
  },
  opponentId: 'jace', mulliganPhase: false,
  logHistory: ['Combat: PLAYER declares attackers: "Card k" → attacking AI2, "Card t" → attacking AI.', 'AI2 is declaring blockers.']
});

// ---------------------------------------------------------------------------
// The 0.8.0 mirror, verbatim (mirror.js at the wave-0 base commit), as the
// reference for the two-seat regression: on a two-seat state that carries
// none of the fields this step newly registers, the transposition of
// (player, ai) must equal it byte for byte.
const LEGACY = (() => {
  const TOP_KEY_MAP = (() => {
    const m = {};
    SUFFIXES_AT_WAVE_0.forEach(p => { m[`player${p}`] = `ai${p}`; m[`ai${p}`] = `player${p}`; });
    return m;
  })();
  const MAPS = new Set(['commanderDamage', 'lifeLostThisTurn', 'lifeGainedThisTurn', 'damageToPlayersThisTurn', 'spellsCastThisTurn', 'extraLandDrops', 'seats', 'startingLife', 'playerProtection']);
  const VALUE_KEYS = new Set([
    'owner', 'controller', 'side', 'by', 'subjectController', 'attachedToPlayer', 'sourceSide',
    'activePlayer', 'priorityPlayer', 'target', 'tokensFor', 'from', 'duringTurnOf', 'who',
    'thenController', 'affected', 'castBy', 'enchantedPlayer', 'defender', 'attacker',
    'phasedOutFrom', 'winner', 'loser', 'all'
  ]);
  const SWAP_VALUE = { player: 'ai', ai: 'player', Player: 'AI', AI: 'Player', PLAYER: 'AI' };
  const swapId = (id) => {
    if (typeof id !== 'string') return id;
    if (id.startsWith('player_')) return `ai_${id.slice(7)}`;
    if (id.startsWith('ai_')) return `player_${id.slice(3)}`;
    return id;
  };
  const swapNode = (node, key = null, depth = 0) => {
    if (typeof node === 'string') {
      if (VALUE_KEYS.has(key) && SWAP_VALUE[node]) return SWAP_VALUE[node];
      return swapId(node);
    }
    if (Array.isArray(node)) return node.map(v => swapNode(v, key, depth + 1));
    if (node && typeof node === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        if (depth === 0 && TOP_KEY_MAP[k]) { out[TOP_KEY_MAP[k]] = swapNode(v, k, depth + 1); continue; }
        if (depth === 0 && MAPS.has(k) && v && typeof v === 'object' && !Array.isArray(v)) {
          const m = {};
          for (const [side, val] of Object.entries(v)) m[SWAP_VALUE[side] || side] = swapNode(val, side, depth + 1);
          out[k] = m;
          continue;
        }
        out[swapId(k)] = swapNode(v, k, depth + 1);
      }
      return out;
    }
    return node;
  };
  return {
    mirrorState: (state) => (state ? swapNode(state, null, 0) : state),
    mirrorAction: (action) => swapNode(action, null, 1),
    mirrorLogLine: (line) => String(line || '')
      .replace(/\bPLAYER\b/g, '@@A@@').replace(/\bAI\b/g, 'PLAYER').replace(/@@A@@/g, 'AI')
      .replace(/\bthe player\b/gi, '@@B@@').replace(/\bthe AI\b/g, 'the player').replace(/@@B@@/g, 'the AI')
  };
})();

// The s2-mirror fixture (two seats, every 0.8.0 side-bearing field), plus the
// S18 fields, and nothing this step newly registers.
const twoSeatState = () => ({
  playerBattlefield: [card('player', 'a', { attachedTo: 'player_b', castPermission: { by: 'player', zone: 'graveyard' } }), card('player', 'b')],
  aiBattlefield: [card('ai', 'x', { blocking: 'player_a', blockedBy: [] })],
  playerHand: [card('player', 'h')], aiHand: [], playerGraveyard: [], aiGraveyard: [card('ai', 'g')],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerPhasedOut: [card('player', 'ph', { phasedOutFrom: 'player' })], aiPhasedOut: [],
  playerLife: 30, aiLife: 40, playerManaPool: { G: 1 }, aiManaPool: {},
  playerCommandZone: { inZone: true, commander: card('player', 'cmd') }, aiCommandZone: { inZone: false, commander: null },
  activePlayer: 'player', priorityPlayer: 'ai', turnNumber: 4, currentPhase: 'main1',
  commanderDamage: { player: { ai_cmd: 3 }, ai: {} }, lifeLostThisTurn: { player: 2, ai: 0 }, extraLandDrops: { player: 1 },
  playerProtection: { player: { everything: true } },
  stack: [{ instanceId: 'stack_1', controller: 'player', card: card('player', 's'), targetCardId: 'ai_x', triggerContext: { eventType: 'etb', subjectController: 'ai' },
    mutations: [{ type: 'CHANGE_LIFE', target: 'Player', amount: -3 }, { type: 'CHANGE_LIFE', target: 'AI', amount: -1 }] }],
  pendingDiscardRequest: { side: 'player', count: 1 },
  seats: { player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } },
  gameOver: { winner: 'ai', loser: 'player', reason: 'life', detail: null },
  opponentId: 'jace', logHistory: ['PLAYER casts "Card s".']
});

// ---------------------------------------------------------------------------
const isSeatKeyed = (o) => { const ks = Object.keys(o); return ks.length > 0 && ks.every(k => SEATS.includes(k)); };
// Every object below the state's direct children whose key set is a non-empty
// subset of the seat ids — the shape the transposition cannot swap.
const nestedSeatKeyed = (node, depth = 0, path = '$') => {
  const hits = [];
  if (Array.isArray(node)) node.forEach((v, i) => hits.push(...nestedSeatKeyed(v, depth + 1, `${path}[${i}]`)));
  else if (node && typeof node === 'object') {
    if (depth >= 2 && isSeatKeyed(node)) hits.push(path);
    for (const [k, v] of Object.entries(node)) hits.push(...nestedSeatKeyed(v, depth + 1, `${path}.${k}`));
  }
  return hits;
};
const allKeys = (node, acc = new Set()) => {
  if (Array.isArray(node)) node.forEach(v => allKeys(v, acc));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { acc.add(k); allKeys(v, acc); }
  return acc;
};

describe('0B — swapSeats is an involution for every pair of a four-seat table', () => {
  it('(i) swapping the same pair twice gives the state back, for every pair, and never mutates the input', () => {
    const s = fourSeatState();
    for (const [a, b] of PAIRS) {
      expect(swapSeats(swapSeats(s, a, b), a, b), `pair ${a}/${b}`).toEqual(fourSeatState());
      expect(swapSeats(s, a, b), `pair ${a}/${b} is symmetric`).toEqual(swapSeats(s, b, a));
      expect(swapSeats(s, a, b), `pair ${a}/${b} changes something`).not.toEqual(s);
    }
    expect(s).toEqual(fourSeatState());
  });
  it('the same reference back when there is nothing to do', () => {
    const s = fourSeatState();
    expect(swapSeats(s, 'ai2', 'ai2')).toBe(s);
    expect(swapSeats(null, 'player', 'ai')).toBeNull();
    expect(swapSeats(undefined, 'player', 'ai2')).toBeUndefined();
    expect(viewFor(undefined, 'player')).toBeUndefined();
  });
  it('(ii) viewFor(s, "ai") is the identity — the same reference', () => {
    const s = fourSeatState();
    expect(viewFor(s, 'ai')).toBe(s);
    expect(fromView(s, 'ai')).toBe(s);
  });
  it('(iii) viewFor(s, "player") is exactly the 0.8.0 mirror, and fromView is the same call', () => {
    const s = fourSeatState();
    expect(viewFor(s, 'player')).toEqual(mirrorState(s));
    expect(fromView).toBe(viewFor);
    expect(fromView(viewFor(s, 'player'), 'player')).toEqual(s);
    expect(fromView(viewFor(s, 'ai3'), 'ai3')).toEqual(s);
  });
});

describe('0B — the transposition is total: anything but two seat ids is nothing to do', () => {
  // What the phase automation will pass (§8.3: `turnSeat` is null when no AI
  // is on the turn), what a caller might pass by mistake, and the tokens that
  // LOOK like seats but are not ids (the capitalised CHANGE_LIFE vocabulary,
  // an id prefix, a zone key).
  const NOT_A_SEAT = [null, undefined, '', 'AI', 'Player', 'PLAYER', 'ai_', 'ai2Battlefield', 'foo', 'ai-2', ' ai', 0, 2, true, {}, ['ai']];

  it('viewFor(s, null) is the same reference — never a state with nullBattlefield and no aiBattlefield', () => {
    const s = fourSeatState();
    for (const bad of NOT_A_SEAT) {
      const v = viewFor(s, bad);
      expect(v, `viewFor(s, ${JSON.stringify(bad)})`).toBe(s);
      expect(v.aiBattlefield).toBe(s.aiBattlefield);
      expect(Object.keys(v).filter(k => /^(null|undefined)/.test(k))).toEqual([]);
      expect(fromView(s, bad)).toBe(s);
    }
    expect(s).toEqual(fourSeatState());
  });
  it('on a real initialized game: viewFor(state, null) keeps every ai* key and every ai_ id where it is', () => {
    const deck = (prefix) => Array.from({ length: 40 }, (_, i) => ({
      name: `${prefix} Card ${i}`, typeLine: 'Creature — Bear', manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', rulesText: '', imageUrl: ''
    }));
    const s = initializeGame(deck('P'), deck('A'), null, null);
    expect(s.aiBattlefield).toBeDefined();
    expect(s.aiLibrary.length).toBeGreaterThan(0);
    const v = viewFor(s, null);
    expect(v).toBe(s);
    expect(v.aiBattlefield).toBeDefined();
    expect('nullBattlefield' in v).toBe(false);
    expect(v.aiLibrary.every(c => c.instanceId.startsWith('ai_'))).toBe(true);
    expect(v.activePlayer).toBe(s.activePlayer);
    // the seats that ARE ids still rotate into the chair
    expect(viewFor(s, 'player').aiLibrary.every(c => c.instanceId.startsWith('ai_') && c.owner === 'ai')).toBe(true);
    expect(viewFor(s, 'player').aiLibrary.map(c => c.name)).toEqual(s.playerLibrary.map(c => c.name));
    expect(viewFor(s, 'ai2').ai2Library.map(c => c.name)).toEqual(s.aiLibrary.map(c => c.name));
    expect(viewFor(s, 'ai2').aiLibrary).toBeUndefined();
  });
  it('swapSeats, swapAction and swapLogLine hand the input back for a non-seat on either side', () => {
    const s = fourSeatState();
    const action = { type: 'CAST_SPELL', cardId: 'ai_h', target: 'ai2_x', zone: 'aiGraveyard' };
    const line = 'AI is declaring blockers. AI2 passes priority.';
    for (const bad of NOT_A_SEAT) {
      const label = JSON.stringify(bad);
      expect(swapSeats(s, bad, 'ai'), `swapSeats(s, ${label}, 'ai')`).toBe(s);
      expect(swapSeats(s, 'ai2', bad), `swapSeats(s, 'ai2', ${label})`).toBe(s);
      expect(swapSeats(s, bad, bad), `swapSeats(s, ${label}, ${label})`).toBe(s);
      expect(swapAction(action, bad, 'ai'), `swapAction(a, ${label}, 'ai')`).toBe(action);
      expect(swapAction(action, 'player', bad), `swapAction(a, 'player', ${label})`).toBe(action);
      // `labelOf(null)` would be the empty label and `\b\b` matches at every word boundary
      expect(swapLogLine(line, bad, 'ai'), `swapLogLine(line, ${label}, 'ai')`).toBe(line);
      expect(swapLogLine(line, 'ai2', bad), `swapLogLine(line, 'ai2', ${label})`).toBe(line);
    }
    expect(swapAction(null, 'player', 'ai')).toBeNull();
    expect(swapAction(undefined, 'ai2', 'ai')).toBeUndefined();
    expect(swapLogLine(undefined, null, 'ai')).toBe('');
  });
  it('a seat id the fixture does not carry is still a seat: ai4 and ai10 swap in and out', () => {
    const s = fourSeatState();
    const t = swapSeats(s, 'ai', 'ai10');
    expect(t.ai10Life).toBe(40);
    expect(t.aiLife).toBeUndefined();
    expect(t.ai10Battlefield.map(c => c.instanceId)).toEqual(['ai10_curse']);
    expect(t.turnOrder).toEqual(['player', 'ai10', 'ai2', 'ai3']);
    expect(t.seats.ai3.eliminated.by).toBe('ai10_cmd_1');
    expect(swapSeats(t, 'ai10', 'ai')).toEqual(s);
    expect(viewFor(viewFor(s, 'ai4'), 'ai4')).toEqual(s);
    expect(swapLogLine('AI attacks AI10. AI1 passes.', 'ai', 'ai10')).toBe('AI10 attacks AI. AI1 passes.');
  });
});

describe('0B — the walker\'s lookups have no prototype', () => {
  // Every string in the tree is looked up in the pair's tables (rules 3–5),
  // and a plain `{}` table answers `table['constructor']` with Object. A card
  // named "Constructor" is not in the database, but the rewrite must not turn
  // a string into a function that JSON.stringify then drops.
  const PROTO_NAMES = ['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString'];
  const protoState = () => ({
    // depth-0 keys named like the prototype's members, and a seat-keyed map with such a key
    constructor: { x: 1 }, hasOwnProperty: 'toString', valueOf: ['__proto__'],
    commanderDamage: { constructor: { x_cmd_1: 1 }, toString: {} },
    stack: [{
      instanceId: 'stack_1',
      card: { name: 'constructor', rulesText: 'valueOf', toString: 'hasOwnProperty', typeLine: '__proto__' },
      // under value keys, where rule 3's table is consulted first
      target: 'valueOf', controller: 'hasOwnProperty', who: '__proto__', side: 'constructor', affected: PROTO_NAMES,
      // under a nested key named like a prototype member
      isPrototypeOf: { propertyIsEnumerable: 'toLocaleString' }
    }],
    pendingCardPick: { zone: 'constructor', zones: PROTO_NAMES }
  });

  it('a string equal to an Object.prototype property name is a string, under every pair, as a value and as a key', () => {
    const s = protoState();
    for (const [a, b] of PAIRS) {
      const t = swapSeats(s, a, b);
      expect(t, `pair ${a}/${b}`).toEqual(protoState());
      expect(typeof t.stack[0].card.name).toBe('string');
      expect(t.stack[0].card.name).toBe('constructor');
      for (const v of [t.stack[0].target, t.stack[0].controller, t.stack[0].who, t.stack[0].side, t.hasOwnProperty, t.pendingCardPick.zone]) expect(typeof v).toBe('string');
      expect(t.stack[0].affected.every(v => typeof v === 'string')).toBe(true);
      expect(Object.keys(t).sort()).toEqual(Object.keys(s).sort());
      expect(Object.keys(t.commanderDamage).sort()).toEqual(['constructor', 'toString']);
      expect(JSON.parse(JSON.stringify(t))).toEqual(JSON.parse(JSON.stringify(s)));
    }
    for (const seat of SEATS) expect(viewFor(s, seat)).toEqual(protoState());
    expect(mirrorState(s)).toEqual(protoState());
    expect(swapAction({ type: 'CAST_SPELL', cardId: 'constructor', target: 'toString', zone: '__proto__' }, 'ai2', 'ai'))
      .toEqual({ type: 'CAST_SPELL', cardId: 'constructor', target: 'toString', zone: '__proto__' });
    expect(mirrorAction({ type: 'CHANGE_LIFE', target: 'constructor', amount: -1 })).toEqual({ type: 'CHANGE_LIFE', target: 'constructor', amount: -1 });
  });
  it('such a name beside real seat tokens: the tokens swap, the name stays', () => {
    const s = { stack: [{ controller: 'ai2', target: 'constructor', card: { instanceId: 'ai2_c', name: 'toString', owner: 'ai2' } }] };
    expect(swapSeats(s, 'ai2', 'ai')).toEqual({ stack: [{ controller: 'ai', target: 'constructor', card: { instanceId: 'ai_c', name: 'toString', owner: 'ai' } }] });
  });
});

describe('0B — the ai2 view, field by field', () => {
  const s = fourSeatState();
  const v = viewFor(s, 'ai2');

  it('(iv) the per-seat keys: the real ai2 half sits under ai*, the real ai half under ai2*, ai3* untouched', () => {
    expect(v.aiLife).toBe(18);
    expect(v.ai2Life).toBe(40);
    expect(v.aiManaPool).toEqual({ B: 2 });
    expect(v.ai2ManaPool).toEqual({});
    expect(v.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_q']);
    expect(v.ai2Battlefield.map(c => c.instanceId)).toEqual(['ai2_curse']);
    expect(v.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_g1']);
    expect(v.ai2Graveyard.map(c => c.instanceId)).toEqual(['ai2_g1']);
    expect(v.ai2CommandZone).toEqual({ commander: card('ai2', 'cmd_1', { isCommander: true }), taxCount: 2, inZone: false });
    expect(v.aiCommandZone.taxCount).toBe(0);
    expect(v.aiCmdInstance).toBe('ai_cmd_1');
    expect(v.ai2CmdInstance).toBe('ai2_cmd_1');
    expect(v.aiCommanderCard).toEqual({ name: 'Commander of ai2', instanceId: 'ai_cmd_1' });
    expect(v.ai3Life).toBe(0);
    expect(v.ai3DeckedOut).toBe(true);
    expect(v.ai3Battlefield).toEqual(s.ai3Battlefield.map(c => ({ ...c, cantAttackSeats: ['player', 'ai'] })));
    expect(v.ai3CommandZone).toEqual(s.ai3CommandZone);
    expect(v.playerLife).toBe(31);
    expect(Object.keys(v).sort()).toEqual(Object.keys(s).sort());
  });
  it('(iv) ids: ai_ and ai2_ prefixes exchanged everywhere, ai3_ and player_ untouched', () => {
    expect(v.aiBattlefield[0]).toMatchObject({ instanceId: 'ai_q', owner: 'ai', controller: 'ai', blocking: 'player_k' });
    expect(v.aiBattlefield[0].castPermission).toEqual({ by: 'ai2', zone: 'exile' });
    expect(v.aiBattlefield[0].exiledFromZones).toEqual({ aiGraveyard: ['ai_g1'], playerGraveyard: [] });
    expect(v.ai2Battlefield[0]).toMatchObject({ instanceId: 'ai2_curse', owner: 'ai2', controller: 'ai2', attachedToPlayer: 'ai', enchantedPlayer: 'ai', castBy: 'ai2', tokensFor: 'ai3' });
    expect(v.playerBattlefield[0].blockedBy).toEqual(['ai_q']);
    expect(v.playerBattlefield[0].oncePerTurn).toEqual({ player_k: '4:1' });
    expect(v.playerBattlefield[1].attachedTo).toBe('player_k');
    expect(v.aiExile[0]).toMatchObject({ instanceId: 'player_x', owner: 'player', controller: 'ai' });
    expect(v.aiExile[0].castPermission).toEqual({ by: 'ai', zone: 'exile', from: 'playerLibrary' });
    expect(v.ai3Battlefield[0].attachedTo).toBe('ai3_cmd_1');
    expect(v.seats.ai3.eliminated.by).toBe('ai2_cmd_1');
    expect(v.commanderDamage).toEqual({ player: {}, ai2: {}, ai: { player_cmd_1: 7 }, ai3: { ai2_cmd_1: 21 } });
    expect(v.playerProtection).toEqual({ ai: { everything: true, lifeLocked: false, source: 'ai_tp' } });
    expect(v.gameOver.standings[3].detail).toEqual({ commanderId: 'ai2_cmd_1', owner: 'ai2', name: 'Commander of ai' });
  });
  it('(iv) the seat-valued fields: turnOrder keeps its positions, the acting seat reads as ai', () => {
    expect(v.turnOrder).toEqual(['player', 'ai2', 'ai', 'ai3']);
    expect(v.activePlayer).toBe('player');
    expect(v.priorityPlayer).toBe('ai');
    expect(v.pendingTurnDrawEvent).toBe('ai');
    expect(v.playerBattlefield[0].attackingPlayer).toBe('ai');
    expect(v.playerBattlefield[1].attackingPlayer).toBe('ai2');
    expect(v.playerBattlefield[1].proposedDefender).toBe('ai3');
    expect(v.playerHand[0].castPermission).toEqual({ by: 'ai', zone: 'graveyard', from: 'aiExile' });
    expect(v.seats).toEqual({
      player: { kind: 'human', personaId: null, spectating: false },
      ai2: { kind: 'ai', personaId: 'jace' },
      ai: { kind: 'ai', personaId: 'liliana', lastAttackedBy: { seat: 'player', turn: 16 } },
      ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'commander', turn: 13, sweep: 1, by: 'ai2_cmd_1' } }
    });
    expect(v.blocksDeclaredBy).toEqual({ ai: true });
    expect(v.lifeLostThisTurn).toEqual({ player: 0, ai2: 0, ai: 5, ai3: 0 });
    expect(v.damageToPlayersThisTurn).toEqual({ player: 0, ai2: 0, ai: 5, ai3: 0 });
    expect(v.extraLandDrops).toEqual({ ai: 1 });
    expect([v.dungeons, v.initiative, v.venturesThisTurn]).toEqual([{ ai: s.dungeons.ai2 }, 'ai', { ai: 1 }]);
    expect(v.spellsCastThisTurn).toEqual(s.spellsCastThisTurn);
    expect(v.startingLife).toEqual(s.startingLife);
    expect(v.stack[0]).toMatchObject({
      controller: 'ai', targetCardId: 'player_k', tokensFor: 'ai', thenController: 'ai2', affected: ['ai2', 'ai3'],
      duringTurnOf: 'ai', sourceSide: 'ai', castBy: 'ai', defender: 'ai3', attacker: 'player', attackerSeat: 'player',
      defenderSeat: 'ai3', who: 'ai', facing: 'ai3', from: 'aiGraveyard', by: 'ai', loser: 'ai3',
      decidingSeat: 'ai2', spellController: 'ai', facingSeats: ['ai2', 'ai3']
    });
    expect(v.stack[0].card.instanceId).toBe('ai_fp');
    // A bare array of instance ids at depth 0 (4D's `spellStopIds`) is rule 4
    // like any other id, and the involution above covers it for every pair.
    expect(v.spellStopIds).toEqual(['ai_s1', 'player_s2']);
    expect(v.stack[0].triggerContext).toEqual({ eventType: 'etb', subjectController: 'ai3', stepOwner: 'ai3', subject: card('ai3', 's'), payload: { affectedPlayer: 'ai3', damagedId: 'ai3', damaged: 'ai3' } });
    expect(v.stack[0].mutations).toEqual(s.stack[0].mutations);
    expect(v.pendingKeepSacrifice).toEqual({
      side: 'player', keep: 1, audience: 'ai', remainingSeats: ['ai3', 'player'],
      answers: [{ seat: 'ai2', answer: ['ai2_curse'] }], resumeKey: 'keepSacrifice', controller: 'ai', mode: 'simultaneous'
    });
    expect(v.pendingPlayerChoice).toMatchObject({ among: ['ai', 'ai3'], chosenSeat: 'ai', controller: 'player', who: 'player' });
    expect(v.pendingPlayerChoice.payload).toEqual(s.pendingPlayerChoice.payload);
    expect(v.pendingLookRequest).toEqual({ side: 'ai3', libraryOwner: 'ai', count: 3 });
    expect(v.pendingDiscardRequest).toEqual({ side: 'ai3', count: 1 });
    expect(v.pendingTaxRequests[0]).toMatchObject({ listenerController: 'ai', side: 'player', cardId: 'player_h' });
    expect(v.delayedTriggers).toEqual(s.delayedTriggers);
    expect(v.table).toEqual({ spectator: 'player' });
    expect(v.gameOver).toMatchObject({ winner: 'ai', loser: 'ai3' });
    expect(v.gameOver.standings.map(r => r.seat)).toEqual(['ai', 'player', 'ai2', 'ai3']);
  });
  it('(iv) zone-key strings: zone, zones and candidate ids read as the view\'s piles', () => {
    expect(v.pendingCardPick).toEqual({
      type: 'cardPick', zone: 'aiGraveyard', zones: ['aiGraveyard', 'ai2Graveyard'], candidateIds: ['ai_g1', 'ai2_g1'],
      count: 1, min: 0, action: 'reanimate', side: 'player', who: 'player', pickId: 'pick_1'
    });
  });
  it('(iv) untouched: the log text and the persona', () => {
    expect(v.logHistory).toEqual(s.logHistory);
    expect(v.opponentId).toBe('jace');
  });
  it('the ai3 view leaves the ai2 seat alone', () => {
    const w = viewFor(s, 'ai3');
    expect(w.ai2Life).toBe(18);
    // ai2's pile keeps its key, ids and owner; what its card SAYS about the
    // real `ai` seat (castPermission.by) reads as ai3, the label ai wears there
    expect(w.ai2Battlefield.map(c => c.instanceId)).toEqual(['ai2_q']);
    expect(w.ai2Battlefield[0]).toMatchObject({ owner: 'ai2', controller: 'ai2', blocking: 'player_k', castPermission: { by: 'ai3', zone: 'exile' } });
    expect(w.ai2Battlefield[0].exiledFromZones).toEqual(s.ai2Battlefield[0].exiledFromZones);
    expect(w.aiLife).toBe(0);
    expect(w.ai3Life).toBe(40);
    expect(w.turnOrder).toEqual(['player', 'ai3', 'ai2', 'ai']);
    expect(w.seats.ai.eliminated).toEqual({ reason: 'commander', turn: 13, sweep: 1, by: 'ai3_cmd_1' });
    expect(w.playerBattlefield[1].proposedDefender).toBe('ai');
    expect(w.pendingKeepSacrifice.remainingSeats).toEqual(['ai', 'player']);
  });
});

describe('0B — what is written in a view lands on the right real seat', () => {
  it('(v) a blocksDeclaredBy flag written as `ai` in the ai2 view un-swaps to the real ai2 (the 0.4.0 W4 / 0.7.20 deadlock shape)', () => {
    const s = fourSeatState();
    const v = viewFor(s, 'ai2');
    const written = { ...v, blocksDeclaredBy: { ...v.blocksDeclaredBy, ai: true }, blocksDeclared: false };
    const back = fromView(written, 'ai2');
    expect(back.blocksDeclaredBy).toEqual({ ai2: true });
    expect({ ...back, blocksDeclaredBy: null }).toEqual({ ...s, blocksDeclaredBy: null });
    // two attacked seats have declared in the view: neither lands on the real `ai`
    expect(fromView({ ...v, blocksDeclaredBy: { ai: true, player: true } }, 'ai2').blocksDeclaredBy).toEqual({ ai2: true, player: true });
  });
  it('(vi) a capitalised CHANGE_LIFE target un-swaps to a LOWERCASE id under any pair but (player, ai)', () => {
    const item = (target) => ({ stack: [{ instanceId: 'stack_9', controller: 'ai', mutations: [{ type: 'CHANGE_LIFE', target, amount: -3 }] }] });
    const target = (state, a, b) => swapSeats(state, a, b).stack[0].mutations[0].target;
    // written in ai2's view: `AI` is the acting seat, ai2 in the real state
    expect(target(item('AI'), 'ai2', 'ai')).toBe('ai2');
    expect(target(item('Player'), 'ai2', 'ai')).toBe('Player');
    expect(target(item('PLAYER'), 'ai2', 'ai')).toBe('PLAYER');
    // the human's seat under a pair that moves it
    expect(target(item('Player'), 'player', 'ai2')).toBe('ai2');
    expect(target(item('PLAYER'), 'player', 'ai2')).toBe('ai2');
    expect(target(item('AI'), 'player', 'ai2')).toBe('AI');
    // a pair that names neither token's seat
    expect(target(item('AI'), 'ai2', 'ai3')).toBe('AI');
    expect(target(item('Player'), 'ai2', 'ai3')).toBe('Player');
    // the (player, ai) pair keeps the 0.8.0 table verbatim
    expect(target(item('AI'), 'player', 'ai')).toBe('Player');
    expect(target(item('Player'), 'player', 'ai')).toBe('AI');
    expect(target(item('PLAYER'), 'player', 'ai')).toBe('AI');
    // an action decided on the view, translated back
    expect(swapAction({ type: 'CHANGE_LIFE', target: 'AI', amount: -3 }, 'ai2', 'ai')).toEqual({ type: 'CHANGE_LIFE', target: 'ai2', amount: -3 });
    expect(swapAction({ type: 'CAST_SPELL', cardId: 'ai_h', target: 'ai2_x', zone: 'aiGraveyard' }, 'ai2', 'ai'))
      .toEqual({ type: 'CAST_SPELL', cardId: 'ai2_h', target: 'ai_x', zone: 'ai2Graveyard' });
    expect(swapAction({ type: 'DECLARE_ATTACK', target: 'Player', cardId: 'ai_k' }, 'ai2', 'ai')).toEqual({ type: 'DECLARE_ATTACK', target: 'Player', cardId: 'ai2_k' });
    expect(mirrorAction({ type: 'CHANGE_LIFE', target: 'Player', amount: -3 })).toEqual({ type: 'CHANGE_LIFE', target: 'AI', amount: -3 });
    expect(swapAction({ cardId: 'ai_h' }, 'ai', 'ai')).toEqual({ cardId: 'ai_h' });
  });
  it('arrays under a value key are mapped elementwise', () => {
    expect(swapSeats({ turnOrder: ['ai3', 'player', 'ai', 'ai2'] }, 'ai3', 'ai').turnOrder).toEqual(['ai', 'player', 'ai3', 'ai2']);
    expect(swapSeats({ x: { remainingSeats: ['ai2', 'ai3', 'player'], among: ['ai', 'ai2'] } }, 'player', 'ai2').x)
      .toEqual({ remainingSeats: ['player', 'ai3', 'ai2'], among: ['ai', 'player'] });
    expect(swapSeats({ x: { affected: ['all', 'both', 'draw'] } }, 'player', 'ai2').x).toEqual({ affected: ['all', 'both', 'draw'] });
  });
  it('(vii) swapLogLine exchanges whole-word labels; \\bAI\\b never matches inside AI2; the prose moves only for a pair that NAMES that seat', () => {
    // CHANGED by the first fix pass, 0.9.2 — two expectations here encoded
    // the non-legacy branch's `\bthe AI\b` prose guard, which the adversarial
    // rules review found naming the wrong seat. `the AI` is `theSeat('ai')`,
    // the LABEL form for the seat `ai`, so a pair that names `ai` must move
    // it exactly as it moves the bare token; freezing it made ONE seat read
    // two different ways in one line. Not a 0.8.0 regression — 0.8.0 had no
    // third seat and could not reach this branch. Full reasoning and the
    // still-open `the player` half: engine/__tests__/mirror-legacy-prose.test.js.
    expect(swapLogLine('AI is declaring blockers. AI2 passes priority. the AI', 'ai2', 'ai')).toBe('AI2 is declaring blockers. AI passes priority. the AI2');
    expect(swapLogLine('AI2 attacks AI3. AI passes.', 'ai', 'ai3')).toBe('AI2 attacks AI. AI3 passes.');
    expect(swapLogLine('PLAYER casts "Bolt". AI2 responds. AI passes.', 'player', 'ai2')).toBe('AI2 casts "Bolt". PLAYER responds. AI passes.');
    expect(swapLogLine('AI2 casts "AI Wizard".', 'ai2', 'ai3')).toBe('AI3 casts "AI Wizard".');
    // A pair naming NEITHER seat leaves both prose forms alone — unchanged.
    expect(swapLogLine('the player draws. the AI draws.', 'player', 'ai2')).toBe('the player draws. the AI draws.');
    // …and the second changed expectation: (ai2, ai) names `ai`, so both
    // mentions of that one seat move together. Was 'the AI draws. AI2 draws.'.
    expect(swapLogLine('the AI draws. AI draws.', 'ai2', 'ai')).toBe('the AI2 draws. AI2 draws.');
    // the (player, ai) pair: 0.8.0's mirrorLogLine, prose swap included
    expect(swapLogLine('PLAYER casts "Bolt". AI passes priority.', 'player', 'ai')).toBe('AI casts "Bolt". PLAYER passes priority.');
    expect(swapLogLine('the player draws a card.', 'player', 'ai')).toBe('the AI draws a card.');
    expect(mirrorLogLine('the player draws a card.')).toBe('the AI draws a card.');
    expect(swapLogLine('AI2 passes.', 'ai2', 'ai2')).toBe('AI2 passes.');
    expect(swapLogLine(null, 'ai2', 'ai')).toBe('');
  });
});

describe('0B — the registry', () => {
  it('(viii) SIDE_PREFIXES is the suffix list of the wave-0 base commit, and equals seats.js\'s SEAT_SUFFIXES once 0A lands it', () => {
    expect(SIDE_PREFIXES).toEqual(SUFFIXES_AT_WAVE_0);
    // 0A (a sibling step of the same wave) publishes SEAT_SUFFIXES from
    // seats.js, copied from this list. Until it merges the export is absent
    // and the literal above is the pin; once it exists the two must agree —
    // the tripwire for a suffix added to one list and not the other.
    if (seats.SEAT_SUFFIXES !== undefined) {
      expect([...seats.SEAT_SUFFIXES].sort()).toEqual([...SIDE_PREFIXES].sort());
    }
  });
  it('the fixture carries every registered field, so a registration without a fixture entry fails here', () => {
    const s = fourSeatState();
    const keys = allKeys(s);
    expect([...SIDE_VALUE_KEYS].filter(k => !keys.has(k))).toEqual([]);
    expect([...SIDE_KEYED_MAPS].filter(k => !(k in s))).toEqual([]);
    const missing = [];
    for (const seat of SEATS) for (const suffix of SIDE_PREFIXES) if (!(`${seat}${suffix}` in s)) missing.push(`${seat}${suffix}`);
    expect(missing).toEqual([]);
  });
  it('(ix) the structural rule: below depth 0 no object is keyed by seat ids, and every depth-0 seat-keyed map is registered', () => {
    const s = fourSeatState();
    expect(nestedSeatKeyed(s)).toEqual([]);
    for (const [k, v] of Object.entries(s)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && isSeatKeyed(v)) {
        expect(SIDE_KEYED_MAPS.has(k), `${k} is a seat-keyed map at depth 0 and must be in SIDE_KEYED_MAPS`).toBe(true);
      }
    }
    // the walker sees the shape it refuses
    expect(nestedSeatKeyed({ gameOver: { standings: { ai2: 1, player: 2 } } })).toEqual(['$.gameOver.standings']);
    expect(nestedSeatKeyed({ pendingKeepSacrifice: { answers: [{ ai: ['x'] }] } })).toEqual(['$.pendingKeepSacrifice.answers[0]']);
    expect(nestedSeatKeyed({ commanderDamage: { ai2: { player_cmd_1: 7 } } })).toEqual([]);
    // the pod scenarios (1C's pod-three-seats*.json, pod-four-seats.json) are
    // to be walked here too once they exist — extend this test in that step.
  });
});

describe('0B — two-seat regression: the (player, ai) transposition is the 0.8.0 mirror', () => {
  it('mirrorState, mirrorAction and mirrorLogLine equal the pre-step implementation byte for byte on the two-seat fixture', () => {
    const s = twoSeatState();
    expect(mirrorState(s)).toEqual(LEGACY.mirrorState(s));
    expect(swapSeats(s, 'player', 'ai')).toEqual(LEGACY.mirrorState(s));
    expect(swapSeats(s, 'ai', 'player')).toEqual(LEGACY.mirrorState(s));
    expect(mirrorState(mirrorState(s))).toEqual(s);
    for (const a of [
      { type: 'CAST_SPELL', cardId: 'ai_h', target: 'player_x' },
      { type: 'CHANGE_LIFE', target: 'Player', amount: -3 },
      { type: 'CHANGE_LIFE', target: 'AI', amount: -3 },
      { type: 'DECLARE_ATTACK', target: 'Player', cardId: 'ai_k', walkerId: 'player_w' },
      { type: 'ACTIVATE_ABILITY', cardId: 'ai_c', targets: ['player_a', 'ai_b'], side: 'ai' }
    ]) expect(mirrorAction(a)).toEqual(LEGACY.mirrorAction(a));
    // TRIAGE PASS, 0.9.2 — two lines LEFT this list, and the assertion they
    // moved to is the next test's third numbered difference. They are the two
    // that carry the prose form `the AI`, which 0.8.0 answered by returning
    // the line UNCHANGED: it swapped the labels first, so `the AI` had already
    // become `the PLAYER` by the time the prose pass ran, and that pass then
    // turned it straight back. Byte-for-byte agreement with a wrong answer is
    // not the property this test is protecting, and `chairUpdate` writes these
    // lines into the game log. Everything else here still agrees exactly.
    for (const line of [
      'PLAYER casts "Bolt". AI passes priority.', 'the player draws a card.',
      'AI: No untapped creatures available to block.', '=== GAME OVER: AI wins (life) ===', 'PLAYER is declaring blockers...', ''
    ]) expect(mirrorLogLine(line)).toBe(LEGACY.mirrorLogLine(line));
  });
  it('the deliberate differences from 0.8.0, named: zone-key strings relabel, and the newly registered fields swap', () => {
    // 1. zone-key strings (`zone`, `zones`, `libKey`, a zone-keyed map's keys) — the hole graft 2 closes
    const pick = { pendingCardPick: { zone: 'aiGraveyard', zones: ['aiGraveyard', 'playerGraveyard'] }, x: { exiledFromZones: { playerExile: ['player_a'] } } };
    expect(LEGACY.mirrorState(pick)).toEqual({ pendingCardPick: { zone: 'aiGraveyard', zones: ['aiGraveyard', 'playerGraveyard'] }, x: { exiledFromZones: { playerExile: ['ai_a'] } } });
    expect(mirrorState(pick)).toEqual({ pendingCardPick: { zone: 'playerGraveyard', zones: ['playerGraveyard', 'aiGraveyard'] }, x: { exiledFromZones: { aiExile: ['ai_a'] } } });
    // 2. the fields this step registers (a look at the opponent's library, the
    //    draw-step echo, the villainous facing, a `{seat}` record)
    const fields = { pendingLookRequest: { side: 'player', libraryOwner: 'ai' }, pendingTurnDrawEvent: 'ai', stack: [{ facing: 'player', answers: [{ seat: 'ai' }] }] };
    expect(LEGACY.mirrorState(fields)).toEqual({ pendingLookRequest: { side: 'ai', libraryOwner: 'ai' }, pendingTurnDrawEvent: 'ai', stack: [{ facing: 'player', answers: [{ seat: 'ai' }] }] });
    expect(mirrorState(fields)).toEqual({ pendingLookRequest: { side: 'ai', libraryOwner: 'player' }, pendingTurnDrawEvent: 'player', stack: [{ facing: 'ai', answers: [{ seat: 'player' }] }] });
    // 3. blocksDeclaredBy is a registered depth-0 map
    expect(mirrorState({ blocksDeclaredBy: { ai: true } })).toEqual({ blocksDeclaredBy: { player: true } });
    // 4. the 0.8.0 tables were plain objects: a value-key string equal to an
    //    Object.prototype property name came back as the inherited FUNCTION
    //    (and a depth-0 key named `constructor` as its source text). Now a string.
    const proto = { constructor: { x: 1 }, stack: [{ target: 'constructor', who: 'toString' }] };
    expect(typeof LEGACY.mirrorState(proto).stack[0].target).toBe('function');
    expect(mirrorState(proto)).toEqual({ constructor: { x: 1 }, stack: [{ target: 'constructor', who: 'toString' }] });
    expect(typeof mirrorState(proto).stack[0].target).toBe('string');
    // 5. a non-seat in the pair is "nothing to do" (the 0.8.0 mirror had no
    //    seat argument to get wrong); see the "total" block above
    // 6. TRIAGE PASS, 0.9.2 — the prose form `the AI` is TRANSLATED. 0.8.0
    //    swapped the labels before the prose, so by the time its prose pass
    //    ran, `the AI` had already become `the PLAYER` and the pass turned it
    //    straight back: the line came out unchanged, still naming the seat it
    //    named on the VIEW. The other prose direction was swapped twice and
    //    arrived inverted. Both are two-seat defects rather than curiosities,
    //    because `chairUpdate` (services/tableSeats.js) writes a view's log
    //    lines back into the state whenever an AI plays the human's chair —
    //    the whole argument, and the applied-state proof, is in
    //    engine/__tests__/mirror-legacy-prose. The prose is taken out first
    //    now, exactly as the non-legacy branch has always done with `@@P@@`.
    expect(LEGACY.mirrorLogLine('the AI draws a card.')).toBe('the AI draws a card.');
    expect(mirrorLogLine('the AI draws a card.')).toBe('the player draws a card.');
    expect(LEGACY.mirrorLogLine('The AI cast "Card s".')).toBe('the AI cast "Card s".');
    // CHANGED by the second fix pass, 0.9.2 — this expectation used to read
    // 'the player cast …', encoding a normalisation the triage pass had
    // inherited from 0.8.0 without meaning to: a sentence-initial `The AI`
    // came back lower-case, so the line could never return to its own bytes
    // and the involution below was true only for the lines it happened to
    // list. The article's case now survives, which is what 0.8.0 never did in
    // EITHER direction (its answer, one line up, does not even swap the seat).
    expect(mirrorLogLine('The AI cast "Card s".')).toBe('The player cast "Card s".');
    // …and the mirror is its own inverse again, which is what defines it —
    // for the capitalised shape too, which is the half that was still broken.
    expect(mirrorLogLine(mirrorLogLine('the AI draws a card.'))).toBe('the AI draws a card.');
    expect(mirrorLogLine(mirrorLogLine('The AI cast "Card s".'))).toBe('The AI cast "Card s".');
  });
  it('a two-seat state is a four-seat state with two seats: a pair naming an absent seat relabels and round-trips', () => {
    const s = twoSeatState();
    const t = swapSeats(s, 'player', 'ai2');
    expect(t.ai2Battlefield.map(c => c.instanceId)).toEqual(['ai2_a', 'ai2_b']);
    expect(t.ai2Battlefield[0].castPermission.by).toBe('ai2');
    expect(t.playerBattlefield).toBeUndefined();
    expect(t.aiBattlefield[0].blocking).toBe('ai2_a');
    expect(t.activePlayer).toBe('ai2');
    expect(t.commanderDamage).toEqual({ ai2: { ai_cmd: 3 }, ai: {} });
    expect(t.seats).toEqual({ ai2: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } });
    expect(t.stack[0].mutations.map(m => m.target)).toEqual(['ai2', 'AI']);
    expect(swapSeats(t, 'player', 'ai2')).toEqual({ ...s, stack: [{ ...s.stack[0], mutations: [{ type: 'CHANGE_LIFE', target: 'player', amount: -3 }, { type: 'CHANGE_LIFE', target: 'AI', amount: -1 }] }] });
  });
});
