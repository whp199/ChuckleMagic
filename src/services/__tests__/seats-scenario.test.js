// The four-seat series, step 1C — scenarios, the debug capture and the save
// slot understand extra seats, and a two-seat spec mints exactly what it
// always did.
//
// A pod spec (`seats: [...]`) loads with every per-seat key for every seat,
// the four side-keyed trackers seeded per seat, `turnOrder` and the seat
// records; `attacking: '<seatId>'` stamps the defending player; the capture
// (`toScenario`) round-trips all of it. A two-section spec loads with no
// `turnOrder`, no `seats` and no `attackingPlayer` — §0.4 M10: at two seats
// the sole opponent IS the defender and no stored board needs a stamp — and
// captures to exactly the keys it always has. `summarizeState` keeps its
// `{player, ai}` maps and adds `seats.<extra>` only past two seats;
// `matchPersistence` round-trips a four-seat state untouched (no migration).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  get length() { return store.size; },
  key: (i) => [...store.keys()][i]
};

// Real Scryfall-shaped data, keyed by name, exactly as y2-scenario.test.js
// mocks it. Anything else resolves to a placeholder.
const CARDS = {
  'Grizzly Bears': {
    name: 'Grizzly Bears', typeLine: 'Creature — Bear', manaCost: '{1}{G}',
    power: 2, toughness: 2, rulesText: '', cmc: 2
  },
  'Llanowar Elves': {
    name: 'Llanowar Elves', typeLine: 'Creature — Elf Druid', manaCost: '{G}',
    power: 1, toughness: 1, rulesText: '{T}: Add {G}.', cmc: 1
  },
  'Wall of Omens': {
    name: 'Wall of Omens', typeLine: 'Creature — Wall', manaCost: '{1}{W}',
    power: 0, toughness: 4, rulesText: 'Defender\nWhen Wall of Omens enters, draw a card.', cmc: 2
  },
  'Deathrite Shaman': {
    name: 'Deathrite Shaman', typeLine: 'Creature — Elf Shaman', manaCost: '{B/G}',
    power: 1, toughness: 2, rulesText: '', cmc: 1
  },
  'Yavimaya Elder': {
    name: 'Yavimaya Elder', typeLine: 'Creature — Human Druid', manaCost: '{1}{G}{G}',
    power: 2, toughness: 1, rulesText: 'When Yavimaya Elder dies, you may search your library for up to two basic land cards, reveal them, put them into your hand, then shuffle.\n{2}, Sacrifice Yavimaya Elder: Draw a card.', cmc: 3
  },
  'Forest': { name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '({T}: Add {G}.)', cmc: 0 },
  'Plains': { name: 'Plains', typeLine: 'Basic Land — Plains', rulesText: '({T}: Add {W}.)', cmc: 0 },
  'Swamp': { name: 'Swamp', typeLine: 'Basic Land — Swamp', rulesText: '({T}: Add {B}.)', cmc: 0 }
};

vi.mock('../scryfall', () => ({
  fetchCardDetails: vi.fn(async (name) => CARDS[name] || {
    name, typeLine: 'Unknown', rulesText: 'Card details could not be retrieved.', cmc: 0
  }),
  fetchTokenDetails: vi.fn(async () => null)
}));

const { loadScenario, toScenario } = await import('../scenario');
const { summarizeState, recordDecks, setDebugCapture, snapshot } = await import('../debugLog');
const { saveMatch, loadMatch, clearMatch } = await import('../matchPersistence');
const { seatsOf, liveSeats, defaultDefender, isEliminated, allOf } = await import('../../engine/seats');
const { opponentOf } = await import('../../engine/priorityCore');
const { defenderOf, attackersAimedAt } = await import('../../engine/attackers');
const { hasTurnBasedAction } = await import('../../engine/stops');

const DIR = fileURLToPath(new URL('../../../scenarios/', import.meta.url));
const readSpec = (file) => JSON.parse(readFileSync(path.join(DIR, file), 'utf8'));
const names = (cards) => (cards || []).map(c => c.name);

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
// Every per-seat key the loader writes.
const SUFFIXES = ['Hand', 'Battlefield', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
  'CommandZone', 'DeckedOut', 'MulliganCount', 'MulliganState'];
// The four side-keyed trackers, one entry per seat.
const TRACKERS = ['commanderDamage', 'lifeLostThisTurn', 'damageToPlayersThisTurn', 'spellsCastThisTurn'];

const podSpec = (over = {}) => ({
  name: 'pod', turn: 7, phase: 'declareAttackers', activePlayer: 'player', priority: 'player',
  seats: [
    { id: 'ai2', personaId: 'liliana' },
    { id: 'ai3', personaId: 'chandra', eliminated: { reason: 'life', turn: 9 } }
  ],
  player: {
    life: 33,
    battlefield: [
      { name: 'Grizzly Bears', attacking: 'ai2', tapped: true },
      { name: 'Llanowar Elves', attacking: 'ai', tapped: true },
      'Forest'
    ],
    hand: ['Forest']
  },
  ai: { life: 40, battlefield: ['Deathrite Shaman'] },
  ai2: { life: 25, battlefield: ['Wall of Omens'], graveyard: ['Plains'], mana: { W: 1 } },
  ai3: { life: 0 },
  stack: [{ card: 'Llanowar Elves', controller: 'ai2' }],
  ...over
});

beforeEach(() => { store.clear(); vi.clearAllMocks(); });

describe('1C — a pod spec loads with every seat', () => {
  it('writes every per-seat key, the four trackers and the seating for four seats', async () => {
    const { state, warnings } = await loadScenario(podSpec());
    expect(warnings).toEqual([]);
    SEATS.forEach(seat => SUFFIXES.forEach(suffix => {
      expect(state, `${seat}${suffix}`).toHaveProperty(`${seat}${suffix}`);
    }));
    TRACKERS.forEach(map => expect(Object.keys(state[map]).sort()).toEqual([...SEATS].sort()));
    expect(state.commanderDamage).toEqual({ player: {}, ai: {}, ai2: {}, ai3: {} });
    expect(state.spellsCastThisTurn.ai3).toEqual({ all: 0, noncreature: 0 });
    expect(state.turnOrder).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(seatsOf(state)).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(state.seats).toEqual({
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: null },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9 } }
    });
    expect(liveSeats(state)).toEqual(['player', 'ai', 'ai2']);
    expect(isEliminated(state, 'ai3')).toBe(true);
    // The sections landed on their own seats, owner stamped per seat.
    expect(names(state.ai2Battlefield)).toEqual(['Wall of Omens']);
    expect(state.ai2Battlefield[0].owner).toBe('ai2');
    expect(state.ai2Battlefield[0].instanceId).toMatch(/^ai2_/);
    expect(names(state.ai2Graveyard)).toEqual(['Plains']);
    expect(state.ai2ManaPool.W).toBe(1);
    expect(state.ai2Life).toBe(25);
    expect(state.ai3Life).toBe(0);
    expect(state.ai3MulliganState).toBe('kept');
    expect(allOf(state, 'Battlefield').map(c => c.owner)).toEqual(['player', 'player', 'player', 'ai', 'ai2']);
  });

  it('an extra seat with no section has empty zones and 40 life; a seat entry may set its life', async () => {
    const { state } = await loadScenario({
      name: 't', seats: [{ id: 'ai2' }, { id: 'ai3', life: 12 }], player: {}, ai: {}
    });
    expect(state.ai2Battlefield).toEqual([]);
    expect(state.ai2Hand).toEqual([]);
    expect(state.ai2Library).toEqual([]);
    expect(state.ai2Life).toBe(40);
    expect(state.ai2CommandZone).toEqual({ commander: null, taxCount: 0, inZone: true });
    expect(state.ai3Life).toBe(12);
    expect(state.seats.ai3).toEqual({ kind: 'ai', personaId: null });
  });

  it('activePlayer, priority and a stack controller may name any seat of the spec', async () => {
    const { state } = await loadScenario(podSpec({ activePlayer: 'ai2', priority: 'ai3' }));
    expect(state.activePlayer).toBe('ai2');
    expect(state.priorityPlayer).toBe('ai3');
    expect(state.stack[0].controller).toBe('ai2');
    expect(state.stack[0].card.owner).toBe('ai2');
    expect(state.stack[0].card.instanceId).toMatch(/^ai2_/);
    // ai2's declaration: the attackers sit on the PLAYER's field, so ai2 has made none.
    expect(state.attackersDeclared).toBe(false);
  });

  it('a loaded trigger carries its compiled effect and actual source/controller', async () => {
    const { state } = await loadScenario({name:'loaded-trigger',seats:[{id:'ai2'}],activePlayer:'ai',
      ai2:{battlefield:['Wall of Omens'],library:['Forest']},
      stack:[{card:'Wall of Omens',controller:'ai2',etbTrigger:true}]});
    const item=state.stack[0];
    expect(item.card.ability.effects).toMatchObject([{kind:'draw',amount:1}]);
    expect(item.card.originalCard).toBe(state.ai2Battlefield[0]);
    expect(item.triggerContext.subjectController).toBe('ai2');
  });

  it('a seat entry for player or ai overrides the default record; an unknown id or a human ai2 warns', async () => {
    const { state, warnings } = await loadScenario({
      name: 't',
      seats: [{ id: 'player', kind: 'ai', personaId: 'vraska' }, { id: 'ai', personaId: 'jace' }, { id: 'ai2', kind: 'human' }, { id: 'nope' }],
      player: {}, ai: {}
    });
    expect(state.seats.player).toEqual({ kind: 'ai', personaId: 'vraska' });
    expect(state.seats.ai).toEqual({ kind: 'ai', personaId: 'jace' });
    expect(state.seats.ai2).toEqual({ kind: 'ai', personaId: null });
    expect(state.turnOrder).toEqual(['player', 'ai', 'ai2']);
    expect(warnings.join('\n')).toMatch(/"nope" is not a seat id/);
    expect(warnings.join('\n')).toMatch(/"ai2" cannot be human/);
  });

  it('firstSeat rotates the turn order; an explicit turnOrder is honoured; a bad one is ignored with a warning', async () => {
    const rotated = await loadScenario(podSpec({ firstSeat: 'ai2' }));
    expect(rotated.state.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(rotated.warnings).toEqual([]);

    const explicit = await loadScenario(podSpec({ turnOrder: ['ai3', 'player', 'ai2', 'ai'] }));
    expect(explicit.state.turnOrder).toEqual(['ai3', 'player', 'ai2', 'ai']);

    const both = await loadScenario(podSpec({ turnOrder: ['ai3', 'player', 'ai2', 'ai'], firstSeat: 'ai2' }));
    expect(both.state.turnOrder).toEqual(['ai2', 'ai', 'ai3', 'player']);

    const bad = await loadScenario(podSpec({ turnOrder: ['ai3', 'player'] }));
    expect(bad.state.turnOrder).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(bad.warnings.join('\n')).toMatch(/turnOrder/);

    const unknownFirst = await loadScenario(podSpec({ firstSeat: 'ai9' }));
    expect(unknownFirst.state.turnOrder).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(unknownFirst.warnings.join('\n')).toMatch(/firstSeat/);
  });
});

describe('1C — the defending player per attacker', () => {
  it('attacking: "<seatId>" stamps attackingPlayer and marks the declaration made', async () => {
    const { state, warnings } = await loadScenario(podSpec());
    expect(warnings).toEqual([]);
    const [bears, elves] = state.playerBattlefield;
    expect(bears.attacking).toBe(true);
    expect(bears.attackingPlayer).toBe('ai2');
    expect(elves.attacking).toBe(true);
    expect(elves.attackingPlayer).toBe('ai');
    expect(state.attackersDeclared).toBe(true);
  });

  it('in a pod a bare `attacking: true` is read as the first LIVE opponent in turn order, with a warning', async () => {
    const { state, warnings } = await loadScenario(podSpec({
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true }] },
      ai: { battlefield: [{ name: 'Deathrite Shaman', attacking: true }] },
      // ai3 is eliminated: it is never the default.
      ai2: { battlefield: [{ name: 'Wall of Omens', attacking: true }] }
    }));
    expect(state.playerBattlefield[0].attackingPlayer).toBe('ai');
    expect(state.aiBattlefield[0].attackingPlayer).toBe('ai2');
    expect(state.ai2Battlefield[0].attackingPlayer).toBe('player');
    expect(warnings.filter(w => /no defending player named/.test(w))).toHaveLength(3);
    expect(warnings.join('\n')).toMatch(/read as attacking AI \(write `"attacking": "ai"`/);
  });

  it('a seat id that is the attacker\'s own seat or not at the table warns and takes the pod default', async () => {
    const { state, warnings } = await loadScenario(podSpec({
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: 'player' }, { name: 'Llanowar Elves', attacking: 'ai7' }] }
    }));
    expect(state.playerBattlefield[0].attackingPlayer).toBe('ai');
    expect(state.playerBattlefield[1].attackingPlayer).toBe('ai');
    expect(warnings.join('\n')).toMatch(/its own seat/);
    expect(warnings.join('\n')).toMatch(/not a seat of this scenario/);
  });

  it('a departed defender is the author\'s call — the stamp is kept verbatim', async () => {
    const { state, warnings } = await loadScenario(podSpec({
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: 'ai3' }] }
    }));
    expect(state.playerBattlefield[0].attackingPlayer).toBe('ai3');
    expect(warnings).toEqual([]);
  });

  it('a two-section spec stamps NOTHING — the sole opponent is the defender (§0.4 M10)', async () => {
    const { state, warnings } = await loadScenario({
      name: 't', phase: 'declareAttackers', activePlayer: 'player',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true }] },
      ai: { battlefield: ['Wall of Omens'] }
    });
    expect(state.playerBattlefield[0].attacking).toBe(true);
    expect(state.playerBattlefield[0]).not.toHaveProperty('attackingPlayer');
    expect(state.attackersDeclared).toBe(true);
    expect(warnings).toEqual([]);
    // A seat id in a two-section spec that names the one opponent still stamps
    // (harmless and explicit); one that names nobody at the table is dropped.
    const named = await loadScenario({
      name: 't', player: { battlefield: [{ name: 'Grizzly Bears', attacking: 'ai' }, { name: 'Llanowar Elves', attacking: 'ai2' }] }, ai: {}
    });
    expect(named.state.playerBattlefield[0].attackingPlayer).toBe('ai');
    expect(named.state.playerBattlefield[1]).not.toHaveProperty('attackingPlayer');
    expect(named.state.playerBattlefield[1].attacking).toBe(true);
    expect(named.warnings.join('\n')).toMatch(/the stamp is dropped/);
  });

  it('multi-attacker-blocks.json — the M10 pin: no stamp anywhere, the sole-opponent rule names the defender', async () => {
    const { state } = await loadScenario(readSpec('multi-attacker-blocks.json'));
    expect(state.turnOrder).toBeUndefined();
    expect(allOf(state, 'Battlefield').every(c => c.attackingPlayer === undefined)).toBe(true);
    expect(state.aiBattlefield.filter(c => c.attacking)).toHaveLength(3);
    // The sole-opponent rule is `defaultDefender` (seats.js) — the same seat
    // `opponentOf` names — and 2C's `defenderOf` reads it for every unstamped
    // attacker, so the human's blockers window opens on all three (§0.4 M10:
    // the deadlock a stored defender could have introduced for every 0.8.x
    // save and scenario mid-combat). The AI is attacking here, so nothing is
    // aimed at IT and it owes no window.
    expect(defaultDefender(state, 'ai')).toBe('player');
    expect(defaultDefender(state, 'ai')).toBe(opponentOf('ai'));
    state.aiBattlefield.filter(c => c.attacking).forEach(c => expect(defenderOf(state, c, 'ai')).toBe('player'));
    expect(attackersAimedAt(state, 'player').map(c => c.name)).toEqual(['Harald, King of Skemfar', 'Deathrite Shaman', 'Grave Titan']);
    expect(attackersAimedAt(state, 'ai')).toEqual([]);
    expect(hasTurnBasedAction(state, 'player')).toBe(true);
    expect(hasTurnBasedAction(state, 'ai')).toBe(false);
  });
});

describe('1C — the capture round-trips a pod and is unchanged at two seats', () => {
  it('toScenario(loadScenario(pod)) carries seats, turnOrder, four sections and attacking: "ai2"', async () => {
    const { state } = await loadScenario(podSpec({ firstSeat: 'ai2' }));
    const spec = toScenario(state, { name: 'captured' });

    expect(spec.seats).toEqual([
      { id: 'ai2', kind: 'ai', personaId: 'liliana' },
      { id: 'ai3', kind: 'ai', personaId: 'chandra', eliminated: { reason: 'life', turn: 9 } },
      { id: 'player', kind: 'human', personaId: null },
      { id: 'ai', kind: 'ai', personaId: null }
    ]);
    expect(spec.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    SEATS.forEach(seat => expect(spec).toHaveProperty(seat));
    expect(spec.player.battlefield).toEqual([
      { name: 'Grizzly Bears', tapped: true, attacking: 'ai2' },
      { name: 'Llanowar Elves', tapped: true, attacking: 'ai' },
      'Forest'
    ]);
    expect(spec.ai2).toEqual({
      life: 25, commander: undefined, commanderTax: undefined, mana: { W: 1 },
      hand: [], battlefield: ['Wall of Omens'], graveyard: ['Plains'], exile: [], library: []
    });
    expect(spec.ai3.life).toBe(0);
    expect(spec.stack).toEqual([{ card: 'Llanowar Elves', controller: 'ai2' }]);
    expect(JSON.stringify(spec)).not.toMatch(/Add \{G\}/);

    // …and the capture reloads to the same table.
    const { state: again, warnings } = await loadScenario(spec);
    expect(warnings).toEqual([]);
    expect(again.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(again.seats).toEqual(state.seats);
    SEATS.forEach(seat => {
      expect(names(again[`${seat}Battlefield`])).toEqual(names(state[`${seat}Battlefield`]));
      expect(again[`${seat}Life`]).toBe(state[`${seat}Life`]);
    });
    expect(again.playerBattlefield.map(c => c.attackingPlayer)).toEqual(['ai2', 'ai', undefined]);
    expect(again.stack[0].controller).toBe('ai2');
  });

  it('toScenario of a two-seat state has EXACTLY the pinned keys — no seats, no turnOrder', async () => {
    const { state } = await loadScenario({
      name: 't', turn: 3, phase: 'main2', activePlayer: 'ai',
      player: { battlefield: [{ name: 'Grizzly Bears', attacking: true }] },
      ai: { hand: ['Forest'] }
    });
    const spec = toScenario(state, { name: 'captured', note: 'n' });
    expect(Object.keys(spec)).toEqual([
      'name', 'note', 'turn', 'phase', 'activePlayer', 'priority', 'passedInSuccession', 'player', 'ai', 'stack'
    ]);
    expect(spec.player.battlefield).toEqual([{ name: 'Grizzly Bears', attacking: true }]);
  });

  it('a two-section spec mints the seatless two-seat state — its key set pinned', async () => {
    const { state } = await loadScenario({ name: 't', player: { battlefield: ['Grizzly Bears'] }, ai: {} });
    expect(state.turnOrder).toBeUndefined();
    expect(state.seats).toBeUndefined();
    expect(seatsOf(state)).toEqual(['player', 'ai']);
    // Every key the loader wrote before this step, plus the three per-turn
    // trackers `initializeGame` seeds (`lifeLostThisTurn`,
    // `damageToPlayersThisTurn`, `spellsCastThisTurn`) — the one addition,
    // and one every reader already defaulted to 0 / {} when absent.
    expect(Object.keys(state).sort()).toEqual([
      'activePlayer', 'aiBattlefield', 'aiCommandZone', 'aiDeckedOut', 'aiExile', 'aiGraveyard', 'aiHand',
      'aiLibrary', 'aiLife', 'aiManaPool', 'aiMulliganCount', 'aiMulliganState', 'attackedWithThisTurn', 'attackersDeclared',
      'commanderDamage', 'currentPhase', 'damageToPlayersThisTurn', 'gameOver', 'hasPlayedLandThisTurn',
      'landsPlayedThisTurn', 'lifeLostThisTurn', 'logHistory', 'mulliganPhase', 'passedInSuccession',
      'playerBattlefield', 'playerCommandZone', 'playerDeckedOut', 'playerExile', 'playerGraveyard',
      'playerHand', 'playerLibrary', 'playerLife', 'playerManaPool', 'playerMulliganCount',
      'playerMulliganState', 'priorityPlayer', 'spellsCastThisTurn', 'stack', 'tokensCreatedThisTurn', 'turnNumber'
    ]);
    expect(state.commanderDamage).toEqual({ player: {}, ai: {} });
    expect(state.lifeLostThisTurn).toEqual({ player: 0, ai: 0 });
    expect(state.damageToPlayersThisTurn).toEqual({ player: 0, ai: 0 });
    expect(state.spellsCastThisTurn).toEqual({ player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } });
  });
});

describe('1C — the debug capture', () => {
  const twoSeatState = () => ({
    turnNumber: 5, currentPhase: 'main1', activePlayer: 'player', priorityPlayer: 'ai', passedInSuccession: 1,
    playerLife: 31, aiLife: 40,
    playerHand: [{ name: 'Forest' }], aiHand: [{ name: 'Swamp' }, { name: 'Counterspell' }],
    playerBattlefield: [{ name: 'Grizzly Bears', tapped: true }], aiBattlefield: [{ name: 'Wall of Omens' }],
    playerGraveyard: [{ name: 'Llanowar Elves' }], aiGraveyard: [],
    playerLibrary: [{ name: 'Forest' }, { name: 'Forest' }], aiLibrary: [{ name: 'Swamp' }],
    playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 }, aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
    stack: [{ instanceId: 'stack_1', controller: 'ai', card: { name: 'Counterspell' }, targetCardId: 'player_x' }],
    gameOver: null
  });

  it('summarizeState keeps the compact two-seat shape with stack identity', () => {
    expect(summarizeState(twoSeatState())).toEqual({
      turn: 5, phase: 'main1', active: 'player', priority: 'ai', passed: 1,
      holding: false, searching: false, brainstorming: false, mulligan: false, gameOver: null,
      life: { player: 31, ai: 40 },
      counts: { pHand: 1, aiHand: 2, pField: 1, aiField: 1, pGrave: 1, aiGrave: 0, pLib: 2, aiLib: 1 },
      mana: { player: { G: 2 }, ai: {} },
      hand: { player: ['Forest'], ai: ['Swamp', 'Counterspell'] },
      graveyard: { player: ['Llanowar Elves'], ai: [] },
      stack: [{ instanceId: 'stack_1', name: 'Counterspell', controller: 'ai', isAbility: false, isTrigger: false, countered: false, target: 'player_x' }],
      board: { player: ['Grizzly Bears (T)'], ai: ['Wall of Omens'] }
    });
  });

  it('summarizeState of a four-seat state adds seats.<extra> and nothing else', async () => {
    const { state } = await loadScenario(podSpec());
    const summary = summarizeState(state);
    expect(summary.life).toEqual({ player: 33, ai: 40 });
    expect(summary.seats).toEqual({
      ai2: { life: 25, hand: [], board: ['Wall of Omens'], graveyard: ['Plains'], mana: { W: 1 }, eliminated: false },
      ai3: { life: 0, hand: [], board: [], graveyard: [], mana: {}, eliminated: true }
    });
    expect(Object.keys(summary.counts)).toEqual(['pHand', 'aiHand', 'pField', 'aiField', 'pGrave', 'aiGrave', 'pLib', 'aiLib']);
    expect(summarizeState(twoSeatState())).not.toHaveProperty('seats');
  });

  it('recordDecks records the extra seats\' libraries only past two seats', async () => {
    setDebugCapture(true);
    recordDecks(twoSeatState());
    const { state } = await loadScenario(podSpec({ ai2: { library: ['Plains', 'Plains'], commander: 'Wall of Omens' } }));
    recordDecks(state);
    const decks = snapshot().entries.filter(e => e.kind === 'decks');
    expect(decks).toHaveLength(2);
    expect(decks[0]).not.toHaveProperty('seats');
    expect(decks[0].player).toEqual({ library: ['Forest', 'Forest'], commander: null });
    expect(decks[1].seats).toEqual({
      ai2: { library: ['Plains', 'Plains'], commander: 'Wall of Omens' },
      ai3: { library: [], commander: null }
    });
    setDebugCapture(false);
  });
});

describe('1C — the save slot needs no migration', () => {
  it('a four-seat state saves and loads through matchPersistence as identity', async () => {
    delete globalThis.window;
    const { state } = await loadScenario(podSpec({ firstSeat: 'ai2' }));
    expect((await saveMatch(state)).ok).toBe(true);
    const loaded = await loadMatch();
    expect(loaded).toEqual(state);
    expect(loaded.turnOrder).toEqual(['ai2', 'ai3', 'player', 'ai']);
    expect(loaded.seats.ai3.eliminated).toEqual({ reason: 'life', turn: 9 });
    expect(loaded.playerBattlefield[0].attackingPlayer).toBe('ai2');
    await clearMatch();
  });
});

describe('1C — the three pod fixtures load', () => {
  it('pod-three-seats.json: player, ai, ai2 mid main1, a creature per seat', async () => {
    const { state, warnings } = await loadScenario(readSpec('pod-three-seats.json'));
    expect(warnings).toEqual([]);
    expect(state.turnOrder).toEqual(['player', 'ai', 'ai2']);
    expect(state.seats.ai2).toEqual({ kind: 'ai', personaId: 'liliana' });
    expect(state.currentPhase).toBe('main1');
    expect(state.activePlayer).toBe('player');
    ['player', 'ai', 'ai2'].forEach(seat => {
      expect(state[`${seat}Battlefield`].some(c => /creature/i.test(c.typeLine))).toBe(true);
      expect(state[`${seat}Hand`]).toHaveLength(1);
    });
  });

  it('pod-three-seats-combat.json: the player\'s declaration, one attacker per opponent, a blocker on each', async () => {
    const { state, warnings } = await loadScenario(readSpec('pod-three-seats-combat.json'));
    expect(warnings).toEqual([]);
    expect(state.currentPhase).toBe('declareAttackers');
    expect(state.activePlayer).toBe('player');
    expect(state.attackersDeclared).toBe(true);
    const attackers = state.playerBattlefield.filter(c => c.attacking);
    expect(attackers.map(c => c.attackingPlayer).sort()).toEqual(['ai', 'ai2']);
    expect(attackers.every(c => c.tapped)).toBe(true);
    ['ai', 'ai2'].forEach(seat => {
      expect(state[`${seat}Battlefield`].some(c => /creature/i.test(c.typeLine) && !c.tapped)).toBe(true);
    });
  });

  it('pod-four-seats.json: four seats, ai3 eliminated with empty zones and 0 life', async () => {
    const { state, warnings } = await loadScenario(readSpec('pod-four-seats.json'));
    expect(warnings).toEqual([]);
    expect(state.turnOrder).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(liveSeats(state)).toEqual(['player', 'ai', 'ai2']);
    expect(state.seats.ai3.eliminated).toEqual({ reason: 'life', turn: 31, sweep: 1, by: null });
    expect(state.ai3Life).toBe(0);
    expect(state.ai3Battlefield).toEqual([]);
    expect(state.ai3Hand).toEqual([]);
    expect(state.ai3Library).toEqual([]);
    expect(state.activePlayer).toBe('ai');
  });
});
