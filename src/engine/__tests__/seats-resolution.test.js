// Wave-1 1E — resolution rungs read their CONTROLLER's zones and fork on
// `seatIsHuman` (the four-seat series, §12 step 1E; §0.4 M6 for the life
// targets).
//
// Before this step every rung in resolution.js was two-seat by construction:
// `controller === 'player'` decided whether to ask or to decide, and the AI
// arm then read `aiHand`, `aiManaPool`, `aiGraveyard` … BY NAME. A third seat
// (`ai2`) resolving a pay-gate would have paid from `ai`'s pool and discarded
// from `ai`'s hand, and a `player` seat an AI plays would have been asked a
// question nobody was there to answer. Now every zone key is
// `zoneKey(controller, …)`, every fork is `seatIsHuman(state, controller)`,
// every AI arm stamps `controller` on the batch it hands the applier, and
// every log label is `labelFor(seat)`.
//
// WHAT IS PINNED WHERE. The applier (mutations.js) is step 1A's file in this
// wave and routes a third seat's DISCARD / MOVE_CARD / EXILE_TOP by the
// two-seat template until 1A merges; a third seat's DRAW goes through
// gameEngine.js `drawCards`, which is wave-2 step 2A's file and stays
// `side === 'player' ? 'playerLibrary' : 'aiLibrary'` on the WHOLE
// integrated wave-1 tree. So this file pins three things:
//
//   1. what resolution.js WRITES itself — the pool, the taps, the look-pick
//      and tutor moves, the log lines, the requests — on applied state;
//   2. the BATCH resolution.js hands the applier — every mutation names the
//      controller (`controller: 'ai2'`, `from: 'ai2'`), seen through a
//      pass-through spy on `applyMutations`;
//   3. the fully applied four-seat state, in a block that runs only once the
//      applier routes seats (probed at load, never assumed) — green on the
//      integrated wave-1 tree, skipped on this step's branch alone — with the
//      DRAW-dependent pins behind a SECOND probe of their own, so they wait
//      for 2A instead of failing the wave-1 merge.
//
// Every oracle string is real Scryfall text. The two-seat regressions at the
// end deep-equal results captured from the pre-step module.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { applyMutations } from '../mutations';

vi.mock('../mutations', async (importOriginal) => {
  const real = await importOriginal();
  // A pass-through: the applier still applies; the spy records what
  // resolution.js (and whoever else imports this module) handed it.
  return { ...real, applyMutations: vi.fn((...args) => real.applyMutations(...args)) };
});

/** Every mutation handed to the applier since the last `mockClear`, in order. */
const handed = () => applyMutations.mock.calls.flatMap(call => call[1] || []);

/**
 * Does the applier route a third seat's zones yet (wave-1 step 1A)? Probed on
 * a DISCARD for `ai2`: the two-seat applier reads `aiHand` (empty here) and
 * leaves `ai2Hand` alone; the seat-routing applier empties it.
 */
const APPLIER_ROUTES_SEATS = (() => {
  const probe = applyMutations(
    { ai2Hand: [{ instanceId: 'ai2_probe', owner: 'ai2', name: 'Probe', typeLine: 'Instant', rulesText: '' }],
      aiHand: [], ai2Graveyard: [], aiGraveyard: [], logHistory: [] },
    [{ type: 'DISCARD', controller: 'ai2', amount: 1 }], 'ai2', {});
  return (probe.ai2Hand || []).length === 0;
})();

/**
 * Does the applier route a third seat's DRAW yet? DRAW_CARDS is applied
 * through gameEngine.js `drawCards` (wave-2 step 2A's file, not 1A's), so on
 * the integrated wave-1 tree `ai2`'s draw still comes off `aiLibrary` into
 * `aiHand`. Probed on its own: a one-card `ai2Library` that reaches `ai2Hand`.
 * Guarded because the two-seat template is asked to draw from an EMPTY
 * `aiLibrary` here (a decking log line, never a throw — but never assumed).
 */
const APPLIER_ROUTES_DRAWS = (() => {
  try {
    const probe = applyMutations(
      { ai2Library: [{ instanceId: 'ai2_probe_top', owner: 'ai2', name: 'Probe', typeLine: 'Instant', rulesText: '' }],
        ai2Hand: [], aiLibrary: [], aiHand: [], playerLibrary: [], playerHand: [], logHistory: [] },
      [{ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 }], 'ai2', {});
    return (probe.ai2Hand || []).length === 1 && (probe.ai2Library || []).length === 0;
  } catch {
    return false;
  }
})();

// ───────────────────────────────────────────────────────────────── fixtures

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];
const pool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/** Four seats in turn order, the human at `player`, `ai2` active. */
const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai2', turnNumber: 3
  };
  for (const seat of SEATS) {
    for (const zone of ZONES) s[`${seat}${zone}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = pool();
  }
  return { ...s, ...over };
};

/** The two-seat state every existing rung test builds. */
const twoSeatState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerManaPool: pool(), aiManaPool: pool(),
  playerLife: 40, aiLife: 40, stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `${over.owner || 'ai2'}_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'ai2',
  name, typeLine, rulesText, counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});
const creature = (name, over = {}) => card(name, 'Creature — Bear', '', { power: 2, toughness: 2, ...over });
const filler = (seat, n, typeLine = 'Sorcery') => Array.from({ length: n }, (_, i) =>
  card(`${seat} filler ${i}`, typeLine, '', { owner: seat, instanceId: `${seat}_f${i}`, cmc: 1 }));

const spellItem = (c, controller, over = {}) => ({
  instanceId: `${c.instanceId}_item`, card: c, controller, targetCardId: null, countered: false, ...over
});
const trigger = (original, controller, eventType, over = {}) => ({
  instanceId: `${original.instanceId}_item`,
  card: {
    name: `${original.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '',
    rulesText: original.rulesText, instanceId: `${original.instanceId}_t`, isTrigger: true, originalCard: original
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: { eventType, subjectName: original.name, subjectController: controller, subject: original, ...over }
});
const resolve = (state, item) => {
  applyMutations.mockClear();
  return resolveScriptedItem({ ...state, stack: [...state.stack, item] }, item, {});
};
const log = (res) => res.state.logHistory.join('\n');

// Real oracle text.
const MIRRORWORKS = "Whenever another nontoken artifact you control enters, you may pay {2}. If you do, create a token that's a copy of that artifact.";
const THRILLING = 'You gain 2 life. Then you may discard two cards. If you do, draw three cards.';
const MYSTIC = 'Flash\nWhen this creature enters, you may counter target spell.';
const AESI = 'Landfall — Whenever a land you control enters, you may draw a card.\nYou may play an additional land on each of your turns.';
const OVERLORD = 'Whenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.';
const SPIRAL = 'Draw a card. You may put a land card from your hand onto the battlefield.';
const KROXA = 'Vigilance, menace, lifelink\nWhenever Kroxa and Kunoros enters or attacks, you may exile five cards from your graveyard. When you do, return target creature card from your graveyard to the battlefield.';
const ETALI = "Whenever Etali attacks, exile the top card of each player's library, then you may cast any number of spells from among those cards without paying their mana costs.";
const HARALD = 'Menace (This creature can\'t be blocked except by two or more creatures.)\nWhen Harald enters, look at the top five cards of your library. You may reveal an Elf, Warrior, or Tyvar card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.';
const DEMONIC = 'Search your library for a card, put that card into your hand, then shuffle.';
const BOLT = 'Lightning Bolt deals 3 damage to any target.';
const MURDER = 'Destroy target creature.';

const solRing = { name: 'Sol Ring', typeLine: 'Artifact', power: null, toughness: null, rulesText: '{T}: Add {C}{C}.', manaCost: '{1}', cmc: 1, color: '' };
const mirrorworksFor = (seat) => trigger(
  card('Mirrorworks', 'Artifact', MIRRORWORKS, { owner: seat, instanceId: `${seat}_mw`, cmc: 5 }),
  seat, 'etb', { subjectName: 'Sol Ring', payload: null, subject: solRing });
const thrillingFor = (seat) => spellItem(card('Thrilling Discovery', 'Sorcery', THRILLING, { owner: seat, instanceId: `${seat}_td` }), seat);
const island = (seat, i) => card(`Island ${i}`, 'Basic Land — Island', '({T}: Add {U}.)', { owner: seat, instanceId: `${seat}_isl${i}`, cmc: 0 });

// ═══════════════════════════════════════════════════════════════ the pay-gate

describe('1E — the pay-gate pays from the CONTROLLER\'s pool, board and hand', () => {
  it('ai2 pays {2} out of ai2\'s pool; ai\'s identical pool is untouched', () => {
    const state = fourSeatState({ ai2ManaPool: { ...pool(), C: 2 }, aiManaPool: { ...pool(), C: 2 } });
    const res = resolve(state, mirrorworksFor('ai2'));
    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    expect(res.state.ai2ManaPool.C).toBe(0);
    expect(res.state.aiManaPool.C).toBe(2);
    expect(log(res)).toMatch(/^AI2 pays \{2\} for "Mirrorworks"\.$/m);
    expect(log(res)).toMatch(/\[Pay-gate\] "Mirrorworks": AI2 pays \(pay \{2\}\)\./);
  });

  it('ai2 taps ai2\'s lands to pay; ai\'s lands stay untapped', () => {
    const state = fourSeatState({
      ai2Battlefield: [island('ai2', 0), island('ai2', 1)],
      aiBattlefield: [island('ai', 0), island('ai', 1)]
    });
    const res = resolve(state, mirrorworksFor('ai2'));
    expect(res.state.ai2Battlefield.filter(c => !c.isToken).every(c => c.tapped)).toBe(true);
    expect(res.state.aiBattlefield.filter(c => !c.isToken).every(c => !c.tapped)).toBe(true);
    // The tap plan was applied for ai2, not for `ai`.
    expect(res.state.ai2Battlefield.filter(c => !c.isToken)).toHaveLength(2);
  });

  it('a discard gate reads ai2\'s hand: three cards there → pays, and the DISCARD names ai2', () => {
    const state = fourSeatState({ ai2Hand: filler('ai2', 3, 'Instant'), ai2Library: filler('ai2', 3), aiLibrary: filler('ai', 3) });
    const res = resolve(state, thrillingFor('ai2'));
    expect(res.handled).toBe(true);
    expect(log(res)).toMatch(/\[Pay-gate\] "Thrilling Discovery": AI2 pays \(discard 2 card\(s\)\)\./);
    expect(handed()).toContainEqual({ type: 'DISCARD', controller: 'ai2', amount: 2 });
    expect(handed().some(m => m.type === 'DRAW_CARDS' && m.controller === 'ai2' && m.amount === 3)).toBe(true);
  });

  it('a discard gate reads ai2\'s hand: empty there (three in ai\'s) → declines', () => {
    const state = fourSeatState({ aiHand: filler('ai', 3, 'Instant') });
    const res = resolve(state, thrillingFor('ai2'));
    expect(log(res)).toMatch(/\[Pay-gate\] "Thrilling Discovery": AI2 declines \(discard 2 card\(s\)\)\./);
    expect(handed().some(m => m.type === 'DISCARD')).toBe(false);
  });

  it('the human seat is asked — the request shape is unchanged', () => {
    const res = resolve(fourSeatState(), thrillingFor('player'));
    expect(res.handled).toBe(true);
    expect(res.requests[0]).toMatchObject({ type: 'payGate', discard: 2, sourceCardName: 'Thrilling Discovery' });
  });

  it('a `player` seat an AI plays (seats map says kind:"ai") takes the policy arm', () => {
    const state = fourSeatState({
      seats: { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'vraska' } },
      playerHand: filler('player', 3, 'Instant'), playerLibrary: filler('player', 3)
    });
    const res = resolve(state, thrillingFor('player'));
    expect(res.requests).toBeUndefined();
    expect(log(res)).toMatch(/\[Pay-gate\] "Thrilling Discovery": PLAYER pays \(discard 2 card\(s\)\)\./);
    expect(handed()).toContainEqual({ type: 'DISCARD', controller: 'player', amount: 2 });
    expect(res.state.playerLife).toBe(42);
    // The DISCARD itself still opens the human's picker for `player` until the
    // applier forks on `seatIsAi` (step 1A) — pinned in the gated block below.
  });
});

// ═══════════════════════════════════════════════════════════════ the may-gate

describe('1E — the may-gate judges the payoff against the CONTROLLER\'s own side', () => {
  const mysticFor = (seat) => trigger(
    card('Frilled Mystic', 'Creature — Elf Lizard Wizard', MYSTIC, { owner: seat, instanceId: `${seat}_mystic`, power: 3, toughness: 2, cmc: 4 }),
    seat, 'etb');
  const spellBelow = (seat) => ({
    instanceId: `${seat}_below`, controller: seat, countered: false,
    card: card('Divination', 'Sorcery', 'Draw two cards.', { owner: seat, instanceId: `${seat}_div`, cmc: 3 })
  });

  it('ai2 declines to counter ai2\'s OWN spell below the trigger', () => {
    const state = fourSeatState({ stack: [spellBelow('ai2')] });
    const res = resolve(state, mysticFor('ai2'));
    expect(log(res)).toMatch(/\[May\] "Frilled Mystic": AI2 declines — you may counter target spell\./);
    expect(res.state.stack.find(i => i.instanceId === 'ai2_below').countered).toBe(false);
  });

  it('ai2 counters ai\'s spell below — another seat\'s spell is not "its own"', () => {
    const state = fourSeatState({ stack: [spellBelow('ai')] });
    const res = resolve(state, mysticFor('ai2'));
    expect(log(res)).toMatch(/\[May\] "Frilled Mystic": AI2 takes it — you may counter target spell\./);
    expect(res.state.stack.find(i => i.instanceId === 'ai_below')).toBeUndefined();
    expect(res.state.aiGraveyard).toHaveLength(1);
  });

  it('the picker payoff reads ai2\'s graveyard: a creature there is returned, and the MOVE_CARD names ai2', () => {
    const overlord = card('Overlord of the Balemurk', 'Enchantment Creature — Avatar Horror', OVERLORD,
      { owner: 'ai2', instanceId: 'ai2_overlord', power: 5, toughness: 5, cmc: 5 });
    const avacyn = card('Avacyn, Angel of Hope', 'Legendary Creature — Angel', '', { owner: 'ai2', instanceId: 'ai2_avacyn', cmc: 8 });
    const state = fourSeatState({
      ai2Battlefield: [overlord], ai2Graveyard: [avacyn],
      ai2Library: filler('ai2', 6), aiLibrary: filler('ai', 6)
    });
    const res = resolve(state, trigger(overlord, 'ai2', 'attack'));
    expect(log(res)).toMatch(/\[May\] "Overlord of the Balemurk": AI2 takes it — returns "Avacyn, Angel of Hope" from its graveyard to its hand\./);
    expect(handed()).toContainEqual({ type: 'MOVE_CARD', cardId: 'ai2_avacyn', to: 'hand', controller: 'ai2' });
    expect(handed()).toContainEqual({ type: 'MILL', controller: 'ai2', amount: 4 });
  });

  it('the picker payoff reads ai2\'s graveyard: the creature in ai\'s graveyard is not offered', () => {
    const overlord = card('Overlord of the Balemurk', 'Enchantment Creature — Avatar Horror', OVERLORD,
      { owner: 'ai2', instanceId: 'ai2_overlord', power: 5, toughness: 5, cmc: 5 });
    const avacyn = card('Avacyn, Angel of Hope', 'Legendary Creature — Angel', '', { owner: 'ai', instanceId: 'ai_avacyn', cmc: 8 });
    const state = fourSeatState({
      ai2Battlefield: [overlord], aiGraveyard: [avacyn],
      ai2Library: filler('ai2', 6), aiLibrary: filler('ai', 6)
    });
    const res = resolve(state, trigger(overlord, 'ai2', 'attack'));
    expect(log(res)).toMatch(/\[May\] "Overlord of the Balemurk": AI2 declines — nothing in its graveyard matches/);
    expect(handed().some(m => m.type === 'MOVE_CARD')).toBe(false);
  });

  it('a plain may for ai2 is taken and the DRAW names ai2', () => {
    const aesi = card('Aesi, Tyrant of Gyre Strait', 'Legendary Creature — Serpent', AESI, { owner: 'ai2', instanceId: 'ai2_aesi', power: 5, toughness: 5, cmc: 6 });
    const forest = card('Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { owner: 'ai2', instanceId: 'ai2_forest', cmc: 0 });
    const state = fourSeatState({ ai2Battlefield: [aesi, forest], ai2Library: filler('ai2', 2), aiLibrary: filler('ai', 2) });
    const res = resolve(state, trigger(aesi, 'ai2', 'landfall', {
      subjectName: 'Forest', subject: { name: 'Forest', typeLine: forest.typeLine, power: null, toughness: null, rulesText: forest.rulesText, manaCost: '', cmc: 0, color: '' }
    }));
    expect(log(res)).toMatch(/\[May\] "Aesi, Tyrant of Gyre Strait": AI2 takes it — you may draw a card\./);
    expect(handed()).toContainEqual({ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 });
  });

  it('the human seat gets the mayGate request; a `player` seat an AI plays decides', () => {
    const asked = resolve(fourSeatState({ stack: [spellBelow('ai')] }), mysticFor('player'));
    expect(asked.requests[0]).toMatchObject({ type: 'mayGate', sourceCardName: 'Frilled Mystic' });

    const seats = { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'vraska' } };
    const decided = resolve(fourSeatState({ seats, stack: [spellBelow('player')] }), mysticFor('player'));
    expect(decided.requests).toBeUndefined();
    expect(log(decided)).toMatch(/\[May\] "Frilled Mystic": PLAYER declines/);
  });
});

// ═══════════════════════════════════════════════════════════════ put-land

describe('1E — put-land reads the CONTROLLER\'s hand', () => {
  const spiralFor = (seat) => spellItem(card('Growth Spiral', 'Instant', SPIRAL, { owner: seat, instanceId: `${seat}_spiral` }), seat);
  const forest = (seat) => card('Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { owner: seat, instanceId: `${seat}_forest`, cmc: 0 });

  it('ai2 puts the Forest from ai2\'s hand, and the MOVE_CARD names ai2', () => {
    const state = fourSeatState({
      ai2Hand: [forest('ai2')], aiHand: [card('Swamp', 'Basic Land — Swamp', '({T}: Add {B}.)', { owner: 'ai', instanceId: 'ai_swamp', cmc: 0 })],
      ai2Library: filler('ai2', 2), aiLibrary: filler('ai', 2)
    });
    const res = resolve(state, spiralFor('ai2'));
    expect(res.handled).toBe(true);
    expect(log(res)).toMatch(/\[Resolve\] "Growth Spiral": AI2 resolves the put-land effect\./);
    expect(log(res)).toMatch(/^AI2 puts "Forest" onto the battlefield\.$/m);
    expect(handed()).toContainEqual({ type: 'MOVE_CARD', cardId: 'ai2_forest', to: 'battlefield', controller: 'ai2' });
    expect(handed()).toContainEqual({ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 });
  });

  it('ai2 with no land in ai2\'s hand puts nothing — the Forest in ai\'s hand is not its own', () => {
    const state = fourSeatState({ aiHand: [forest('ai')], ai2Library: filler('ai2', 2), aiLibrary: filler('ai', 2) });
    const res = resolve(state, spiralFor('ai2'));
    expect(log(res)).toMatch(/^AI2 has no land in hand to put\.$/m);
    expect(handed().some(m => m.type === 'MOVE_CARD')).toBe(false);
  });

  it('the human seat picks from its own hand through the card-pick channel', () => {
    const res = resolve(fourSeatState({ playerHand: [forest('player')] }), spiralFor('player'));
    expect(res.requests[0]).toMatchObject({ type: 'cardPick', zone: 'playerHand', action: 'putToBattlefield' });
  });
});

// ═══════════════════════════════════════════════════════════════ the graveyard gate

describe('1E — the graveyard gate returns from the CONTROLLER\'s graveyard', () => {
  const kroxaFor = (seat) => trigger(
    card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA, { owner: seat, instanceId: `${seat}_kroxa`, power: 6, toughness: 6, cmc: 6 }),
    seat, 'attack');
  const avacyn = (seat) => card('Avacyn, Angel of Hope', 'Legendary Creature — Angel', '', { owner: seat, instanceId: `${seat}_avacyn`, cmc: 8 });

  it('ai2 exiles five of ai2\'s cards and returns the creature; ai\'s graveyard (empty) is not read', () => {
    const state = fourSeatState({ ai2Graveyard: [...filler('ai2', 5), avacyn('ai2')] });
    const res = resolve(state, kroxaFor('ai2'));
    expect(log(res)).toMatch(/AI2 exiles 5 cards/);
    expect(res.state.stack.at(-1).targetCardId).toBe('ai2_avacyn');
    const returned=resolve(res.state,res.state.stack.at(-1));
    expect(returned.handled).toBe(true);
    expect(returned.state.ai2Battlefield.map(c=>c.instanceId)).toEqual(['ai2_avacyn']);
    expect(returned.state.ai2Graveyard).toEqual([]);
    expect(returned.state.aiBattlefield).toEqual([]);
    expect(returned.state.ai2Exile).toHaveLength(5);
  });

  it('ai2 with an empty graveyard declines, even though ai\'s graveyard would qualify', () => {
    const state = fourSeatState({ aiGraveyard: [...filler('ai', 5), avacyn('ai')] });
    const res = resolve(state, kroxaFor('ai2'));
    expect(log(res)).toMatch(/AI2 declines the exile/);
  });

  it('the human seat picks from its own graveyard', () => {
    const state = fourSeatState({ playerGraveyard: [...filler('player', 5), avacyn('player')] });
    const res = resolve(state, kroxaFor('player'));
    expect(res.state.pendingResolutionChoice).toMatchObject({resumeKey:'graveyardExileGate',controller:'player',min:0,max:5,exactOrNone:true});
    expect(res.state.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(state.playerGraveyard.map(c=>c.instanceId));
  });
});

// ═══════════════════════════════════════════════════════════════ Etali

describe('1E — Etali exiles the top card of EVERY live library', () => {
  const etaliFor = (seat) => trigger(
    card('Etali, Primal Storm', 'Legendary Creature — Elder Dinosaur', ETALI, { owner: seat, instanceId: `${seat}_etali`, power: 6, toughness: 6, cmc: 6 }),
    seat, 'attack');
  const exilesOf = () => handed().filter(m => m.type === 'EXILE_TOP');

  it('four seats: four EXILE_TOPs in turn order, the permission ai2\'s', () => {
    const state = fourSeatState();
    for (const seat of SEATS) state[`${seat}Library`] = filler(seat, 2);
    const res = resolve(state, etaliFor('ai2'));
    expect(res.state.pendingResolutionCast).toBeNull();
    expect(res.state.stack).toHaveLength(4);
    expect(res.state.stack.every(i => i.controller === 'ai2')).toBe(true);
    expect(exilesOf().map(m => m.from)).toEqual(['player', 'ai', 'ai2', 'ai3']);
    expect(exilesOf().every(m => m.amount === 1)).toBe(true);
  });

  it('an eliminated seat has no library to exile from (CR 800.4a)', () => {
    const state = fourSeatState();
    state.seats = { ...state.seats, ai3: { ...state.seats.ai3, eliminated: { reason: 'life', turn: 2, sweep: 1, by: null } } };
    resolve(state, etaliFor('ai2'));
    expect(exilesOf().map(m => m.from)).toEqual(['player', 'ai', 'ai2']);
  });

  it('two seats: exactly the two mutations of today, in today\'s order', () => {
    const state = twoSeatState({ playerLibrary: filler('player', 1), aiLibrary: filler('ai', 1) });
    const res = resolve(state, etaliFor('ai'));
    expect(exilesOf().map(m => m.from)).toEqual(['player', 'ai']);
    expect(res.state.playerExile).toHaveLength(0);
    expect(res.state.aiExile).toHaveLength(0);
    expect(res.state.stack).toHaveLength(2);
  });
});

// ═══════════════════════════════════════════════════════════════ look-pick, tutor

describe('1E — a third seat\'s look-pick and tutor write THAT seat\'s zones', () => {
  it('Harald for ai2 looks at ai2\'s library and puts the Elf into ai2\'s hand', () => {
    const harald = card('Harald, King of Skemfar', 'Legendary Creature — Elf Warrior', HARALD, { owner: 'ai2', instanceId: 'ai2_harald', power: 3, toughness: 2, cmc: 3 });
    const elf = card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.', { owner: 'ai2', instanceId: 'ai2_elf', cmc: 1 });
    const state = fourSeatState({
      ai2Library: [...filler('ai2', 2), elf, ...filler('ai2', 4).map((c, i) => ({ ...c, instanceId: `ai2_g${i}` }))],
      aiLibrary: [card('Llanowar Elves', 'Creature — Elf Druid', '{T}: Add {G}.', { owner: 'ai', instanceId: 'ai_elf', cmc: 1 })]
    });
    const item = {
      instanceId: 'ai2_harald_item',
      card: { ...harald, isTrigger: true, originalCard: harald, typeLine: 'Triggered Ability' },
      controller: 'ai2', triggerContext: { eventType: 'etb' }, countered: false
    };
    const res = resolve(state, item);
    expect(res.handled).toBe(true);
    expect(res.state.ai2Hand.map(c => c.instanceId)).toEqual(['ai2_elf']);
    expect(res.state.ai2Library).toHaveLength(6);
    expect(res.state.aiLibrary.map(c => c.instanceId)).toEqual(['ai_elf']);
    expect(res.state.aiHand).toEqual([]);
    expect(log(res)).toMatch(/^AI2 looks at the top 5 card\(s\) of their library \("Harald, King of Skemfar"\)\.$/m);
    expect(log(res)).toMatch(/^AI2 puts "Llanowar Elves" into their hand; the rest go to the bottom in a random order\.$/m);
  });

  it('Demonic Tutor cast by ai2 searches ai2\'s library and the spell reaches ai2\'s graveyard', () => {
    const tutor = card('Demonic Tutor', 'Sorcery', DEMONIC, { owner: 'ai2', instanceId: 'ai2_tutor' });
    const state = fourSeatState({
      ai2Library: [creature('Grizzly Bears', { owner: 'ai2', instanceId: 'ai2_bears', cmc: 2 }), creature('Big Thing', { owner: 'ai2', instanceId: 'ai2_big', cmc: 7 })],
      aiLibrary: [creature('Bigger Thing', { owner: 'ai', instanceId: 'ai_bigger', cmc: 9 })]
    });
    const res = resolve(state, spellItem(tutor, 'ai2'));
    expect(res.handled).toBe(true);
    expect(res.state.ai2Hand.map(c => c.instanceId)).toEqual(['ai2_big']);
    expect(res.state.ai2Library.map(c => c.instanceId)).toEqual(['ai2_bears']);
    expect(res.state.ai2Graveyard.map(c => c.instanceId)).toEqual(['ai2_tutor']);
    expect(res.state.aiLibrary.map(c => c.instanceId)).toEqual(['ai_bigger']);
    expect(res.state.aiHand).toEqual([]);
    expect(log(res)).toMatch(/^AI2 searches their library and puts a card into their hand\.$/m);
    expect(log(res)).toMatch(/^AI2 shuffles their library\.$/m);
  });

  it('the human seat\'s tutor is a search request addressed to `player`', () => {
    const tutor = card('Demonic Tutor', 'Sorcery', DEMONIC, { owner: 'player', instanceId: 'player_tutor' });
    const res = resolve(fourSeatState({ playerLibrary: filler('player', 2) }), spellItem(tutor, 'player'));
    expect(res.requests[0]).toMatchObject({ type: 'search', who: 'player', cardFilter: { any: true } });
  });

  it('a `player` seat an AI plays tutors by policy against playerLibrary', () => {
    const seats = { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'vraska' } };
    const tutor = card('Demonic Tutor', 'Sorcery', DEMONIC, { owner: 'player', instanceId: 'player_tutor' });
    const state = fourSeatState({ seats, playerLibrary: [creature('Big Thing', { owner: 'player', instanceId: 'player_big', cmc: 7 })] });
    const res = resolve(state, spellItem(tutor, 'player'));
    expect(res.requests).toBeUndefined();
    expect(res.state.playerHand.map(c => c.instanceId)).toEqual(['player_big']);
    expect(log(res)).toMatch(/^PLAYER searches their library and puts a card into their hand\.$/m);
  });
});

// ═══════════════════════════════════════════════════════════════ targets anywhere

describe('1E — a target on ANY seat\'s battlefield is seen', () => {
  it('legalTargetsForSpec walks every seat\'s battlefield', () => {
    const state = fourSeatState({
      playerBattlefield: [creature('P Bear', { owner: 'player', instanceId: 'player_bear' })],
      aiBattlefield: [creature('A Bear', { owner: 'ai', instanceId: 'ai_bear' })],
      ai3Battlefield: [creature('C Bear', { owner: 'ai3', instanceId: 'ai3_bear' })]
    });
    const spec = { legal: (c) => /creature/i.test(c.typeLine || ''), hint: 'creature', zone: 'battlefield', ownSideOnly: false, opponentOnly: false };
    const source = card('Probe', 'Instant', '', { owner: 'ai2', instanceId: 'ai2_probe_src' });
    expect(legalTargetsForSpec(state, spec, source, 'ai2').map(c => c.instanceId)).toEqual(['player_bear', 'ai_bear', 'ai3_bear']);
  });

  it('a removal spell aimed at ai3\'s creature does not fizzle; one aimed at nothing does', () => {
    const state = fourSeatState({ ai3Battlefield: [creature('C Bear', { owner: 'ai3', instanceId: 'ai3_bear' })] });
    const murder = card('Murder', 'Instant', MURDER, { owner: 'ai2', instanceId: 'ai2_murder' });
    const hit = resolve(state, spellItem(murder, 'ai2', { targetCardId: 'ai3_bear' }));
    expect(hit.handled).toBe(true);
    expect(log(hit)).not.toMatch(/\[Fizzle\]/);
    const miss = resolve(state, spellItem(murder, 'ai2', { targetCardId: 'nobody_here' }));
    expect(log(miss)).toMatch(/\[Fizzle\] "Murder" resolves with no legal targets/);
  });
});

// ═══════════════════════════════════════════════════════════════ life targets

describe('1E — the any-target menu writes LOWERCASE seat ids (§0.4 M6)', () => {
  const bolt = (seat) => card('Lightning Bolt', 'Instant', BOLT, { owner: seat, instanceId: `${seat}_bolt`, manaCost: '{R}', cmc: 1 });

  it('the human\'s Bolt at two seats: today\'s labels, lowercase targets', () => {
    const state = twoSeatState({ aiBattlefield: [creature('Bear a', { owner: 'ai', instanceId: 'ai_a' })] });
    const res = resolve(state, spellItem(bolt('player'), 'player'));
    const req = res.requests[0];
    expect(req).toMatchObject({ type: 'chooseOne', who: 'player' });
    expect(req.labels).toEqual(['Deal 3 to the AI', 'Deal 3 to "Bear a"', 'Deal 3 to yourself']);
    expect(req.optionMutations[0][0]).toMatchObject({ type: 'CHANGE_LIFE', target: 'ai', amount: -3, isDamage: true });
    expect(req.optionMutations[2][0]).toMatchObject({ type: 'CHANGE_LIFE', target: 'player', amount: -3, isDamage: true });
  });

  it('the menu order is keyed on the seat id, not on turnOrder\'s direction: the AI\'s board first, whichever seat took the first turn', () => {
    const boards = {
      aiBattlefield: [creature('Bear a', { owner: 'ai', instanceId: 'ai_a' })],
      playerBattlefield: [creature('Bear p', { owner: 'player', instanceId: 'player_p' })]
    };
    const labelsFor = (state) => resolve(state, spellItem(bolt('player'), 'player')).requests[0].labels;
    const pinned = ['Deal 3 to the AI', 'Deal 3 to "Bear a"', 'Deal 3 to "Bear p"', 'Deal 3 to yourself'];
    expect(labelsFor(twoSeatState(boards))).toEqual(pinned);                                   // no turnOrder — today's state
    expect(labelsFor(twoSeatState({ ...boards, turnOrder: ['player', 'ai'] }))).toEqual(pinned);
    expect(labelsFor(twoSeatState({ ...boards, turnOrder: ['ai', 'player'] }))).toEqual(pinned);   // the AI took the first turn
  });

  it('ai2\'s Bolt: the life target is a seat id, never a capitalised token', () => {
    // At this wave "the opponent" is still the one-opponent collapse (3E makes
    // it chooseOpponent); what is pinned here is the SPELLING of the target.
    const res = resolve(fourSeatState(), spellItem(bolt('ai2'), 'ai2'));
    const life = handed().find(m => m.type === 'CHANGE_LIFE');
    expect(life).toBeTruthy();
    expect(life.target).toMatch(/^(player|ai\d*)$/);
    expect(life.sourceSide).toBe('ai2');
    expect(log(res)).toMatch(/\[Stack Resolve\] "Lightning Bolt": AI2 deals 3 to /);
  });
});

// ═══════════════════════════════════════════════════════════════ two-seat regression

describe('1E — two-seat regression: the pay-gate and the may-gate for `ai` deep-equal the pre-step results', () => {
  // The expected states below were captured by running the PRE-step
  // resolution.js on these exact inputs; every byte, log lines included.
  const c2 = (name, typeLine, rulesText, over = {}) => ({
    instanceId: over.instanceId || `s1e_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
    name, typeLine, rulesText, counters: 0, tapped: false, ...over
  });

  it('Thrilling Discovery for ai: gains 2, discards two, draws three', () => {
    const td = c2('Thrilling Discovery', 'Sorcery', THRILLING, { instanceId: 's1e_td', cmc: 2 });
    const item = { instanceId: 's1e_pg', card: td, controller: 'ai', targetCardId: null, countered: false };
    const hand = ['a', 'b', 'c'].map((n, i) => c2(`Hand ${n}`, 'Instant', '', { instanceId: `s1e_h${i}`, cmc: i + 1 }));
    const lib = ['x', 'y', 'z'].map((n, i) => c2(`Lib ${n}`, 'Instant', '', { instanceId: `s1e_l${i}`, cmc: 3 }));
    const res = resolveScriptedItem(twoSeatState({ aiHand: hand, aiLibrary: lib, stack: [item] }), item, {});
    expect(res).toEqual({
      handled: true,
      state: twoSeatState({
        // EDHREC cluster 242 — a discarded card remembers the turn (mayhem).
        aiGraveyard: [{ ...hand[2], discardedTurn: 3 }, { ...hand[1], discardedTurn: 3 }, td],
        aiHand: [hand[0], ...lib.map(c => ({ ...c, drawnAtTurn: 3 }))],
        aiLibrary: [], aiLife: 42, stack: [], drawsThisTurn:{ai:3}, lifeGainedThisTurn: { ai: 2 },
        // EDHREC cluster 284 — the turn's discards, per seat (The Raven Man).
        discardsThisTurn: { ai: 2 },
        // ... and which cards went to each graveyard (Ravenous Trap).
        cardsBuriedThisTurn: { ai: ['s1e_h2', 's1e_h1', 's1e_td'] },
        logHistory: [
          '[Pay-gate] "Thrilling Discovery": AI pays (discard 2 card(s)).',
          'AI life total changes by +2 (New: 42 HP).',
          'AI discards 2 card(s): "Hand c", "Hand b".',
          'AI draws 3 cards.',
          '"Thrilling Discovery" resolves and moves to Graveyard.'
        ]
      })
    });
  });

  it('Aesi\'s landfall for ai: the may is taken and a card is drawn', () => {
    const aesi = c2('Aesi, Tyrant of Gyre Strait', 'Legendary Creature — Serpent', AESI, { instanceId: 's1e_aesi', power: 5, toughness: 5, cmc: 6 });
    const forest = c2('Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { instanceId: 's1e_forest', cmc: 0 });
    const item = trigger(aesi, 'ai', 'landfall', {
      subjectName: 'Forest', subject: { name: 'Forest', typeLine: forest.typeLine, power: null, toughness: null, rulesText: forest.rulesText, manaCost: '', cmc: 0, color: '' }
    });
    item.instanceId = 's1e_item_s1e_aesi';
    const lib = ['x', 'y'].map((n, i) => c2(`Lib ${n}`, 'Instant', '', { instanceId: `s1e_ml${i}`, cmc: 3 }));
    const res = resolveScriptedItem(twoSeatState({ aiBattlefield: [aesi, forest], aiLibrary: lib, stack: [item] }), item, {});
    expect(res).toEqual({
      handled: true,
      state: twoSeatState({
        aiBattlefield: [aesi, forest], aiHand: [{ ...lib[0], drawnAtTurn: 3 }], aiLibrary: [lib[1]], stack: [], drawsThisTurn:{ai:1},
        logHistory: [
          '[May] "Aesi, Tyrant of Gyre Strait": AI takes it — you may draw a card.',
          'AI draws a card.',
          '[Ability/Trigger] "Aesi, Tyrant of Gyre Strait Trigger" resolves and is removed from the Stack.'
        ]
      })
    });
  });

  it('Frilled Mystic for ai: declines against its own spell, counters the player\'s', () => {
    const mystic = c2('Frilled Mystic', 'Creature — Elf Lizard Wizard', MYSTIC, { instanceId: 's1e_mystic', power: 3, toughness: 2, cmc: 4 });
    const own = { instanceId: 's1e_own_spell', controller: 'ai', countered: false,
      card: c2('Divination', 'Sorcery', 'Draw two cards.', { instanceId: 's1e_div', cmc: 3 }) };
    const yours = { instanceId: 's1e_your_spell', controller: 'player', countered: false,
      card: c2('Overrun', 'Sorcery', 'Creatures you control get +3/+3 and gain trample until end of turn.', { owner: 'player', instanceId: 's1e_overrun', cmc: 5 }) };
    const item = trigger(mystic, 'ai', 'etb');
    item.instanceId = 's1e_item_s1e_mystic';

    const declined = resolveScriptedItem(twoSeatState({ aiBattlefield: [mystic], stack: [own, item] }), item, {});
    expect(declined).toEqual({
      handled: true,
      state: twoSeatState({
        aiBattlefield: [mystic], stack: [own],
        logHistory: [
          '[May] "Frilled Mystic": AI declines — you may counter target spell.',
          '[Ability/Trigger] "Frilled Mystic Trigger" resolves and is removed from the Stack.'
        ]
      })
    });

    const taken = resolveScriptedItem(twoSeatState({ aiBattlefield: [mystic], stack: [yours, item] }), item, {});
    expect(taken).toEqual({
      handled: true,
      state: twoSeatState({
        aiBattlefield: [mystic], stack: [], playerGraveyard: [yours.card],
        cardsBuriedThisTurn: { player: ['s1e_overrun'] },
        logHistory: [
          '[May] "Frilled Mystic": AI takes it — you may counter target spell.',
          '"Overrun" is countered and leaves the stack for its owner’s graveyard.',
          '[Ability/Trigger] "Frilled Mystic Trigger" resolves and is removed from the Stack.'
        ]
      })
    });
  });
});

// ═══════════════════════════════════════════════════════════════ 1E ⨯ 1A

describe.skipIf(!APPLIER_ROUTES_SEATS)('1E ⨯ 1A — the batches applied through a seat-routing applier land in ai2\'s zones', () => {
  // Runs once mutations.js routes a third seat (wave-1 step 1A); on the 1E
  // branch alone the probe at the top of this file says no and the block is
  // skipped rather than failing for a reason that is not this file's.
  // Braces on purpose: `mockClear()` returns the mock, and a function returned
  // from `beforeEach` is run as a TEARDOWN — i.e. the applier called with no
  // state after every test.
  beforeEach(() => { applyMutations.mockClear(); });

  // Distinct ids for a seat's hand and library, so a card that moved between
  // them can be told from one that never moved.
  const lib = (seat, n) => filler(seat, n).map((c, i) => ({ ...c, name: `${seat} lib ${i}`, instanceId: `${seat}_l${i}` }));
  const ids = (cards) => cards.map(c => c.instanceId);
  const discardState = () => fourSeatState({
    ai2Hand: filler('ai2', 3, 'Instant'), ai2Library: lib('ai2', 3),
    aiHand: filler('ai', 3, 'Instant'), aiLibrary: lib('ai', 3)
  });

  it('the discard pay-gate: ai2 discards two of ITS OWN into ITS OWN graveyard; ai\'s hand is untouched', () => {
    const res = resolve(discardState(), thrillingFor('ai2'));
    // Two of ai2's three instants left its hand for its graveyard (the spell
    // itself lands there too — resolution.js's own `toGrave`).
    expect(ids(res.state.ai2Graveyard).filter(id => /^ai2_f\d$/.test(id))).toHaveLength(2);
    expect(ids(res.state.ai2Hand).filter(id => /^ai2_f\d$/.test(id))).toHaveLength(1);
    expect(ids(res.state.ai2Graveyard)).toContain('ai2_td');
    expect(ids(res.state.aiHand).filter(id => /^ai_f\d$/.test(id))).toHaveLength(3);
    expect(res.state.aiGraveyard).toEqual([]);
    expect(res.state.playerHand).toEqual([]);
    // (The gain's target is the compiler's — abilities.js, step 1B — so the
    // life totals are not pinned here.)
  });

  it.skipIf(!APPLIER_ROUTES_DRAWS)('… and draws three of ITS OWN — once a third seat\'s draw is routed (gameEngine.js drawCards, step 2A)', () => {
    const res = resolve(discardState(), thrillingFor('ai2'));
    expect(res.state.ai2Hand).toHaveLength(4);
    expect(ids(res.state.ai2Hand).filter(id => /^ai2_l\d$/.test(id))).toEqual(['ai2_l0', 'ai2_l1', 'ai2_l2']);
    expect(res.state.ai2Library).toEqual([]);
    expect(res.state.aiHand).toHaveLength(3);
    expect(res.state.aiLibrary).toHaveLength(3);
  });

  it('a `player` seat an AI plays discards by the shed heuristic, no picker', () => {
    const seats = { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'vraska' } };
    const state = fourSeatState({ seats, playerHand: filler('player', 3, 'Instant'), playerLibrary: filler('player', 3) });
    const res = resolve(state, thrillingFor('player'));
    expect(res.state.pendingDiscardRequest ?? null).toBeNull();
    expect(res.state.playerHand).toHaveLength(4);
    expect(res.state.playerLibrary).toHaveLength(0);
  });

  const putLandState = () => fourSeatState({
    ai2Hand: [card('Forest', 'Basic Land — Forest', '({T}: Add {G}.)', { owner: 'ai2', instanceId: 'ai2_forest', cmc: 0 })],
    ai2Library: lib('ai2', 2), aiLibrary: lib('ai', 2)
  });
  const spiral = () => spellItem(card('Growth Spiral', 'Instant', SPIRAL, { owner: 'ai2', instanceId: 'ai2_spiral' }), 'ai2');

  it('put-land: the Forest leaves ai2\'s hand for ai2\'s battlefield', () => {
    const res = resolve(putLandState(), spiral());
    expect(ids(res.state.ai2Battlefield)).toEqual(['ai2_forest']);
    expect(ids(res.state.ai2Hand)).not.toContain('ai2_forest');
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.playerBattlefield).toEqual([]);
  });

  it.skipIf(!APPLIER_ROUTES_DRAWS)('put-land: the pre-atom draw comes off ai2\'s library into ai2\'s hand — once a third seat\'s draw is routed (2A)', () => {
    const res = resolve(putLandState(), spiral());
    expect(ids(res.state.ai2Hand)).toEqual(['ai2_l0']);
    expect(ids(res.state.ai2Library)).toEqual(['ai2_l1']);
    expect(ids(res.state.aiLibrary)).toEqual(['ai_l0', 'ai_l1']);
    expect(res.state.aiHand).toEqual([]);
  });

  it('the graveyard gate: five of ai2\'s cards to ai2\'s exile, the creature to ai2\'s battlefield', () => {
    const avacyn = card('Avacyn, Angel of Hope', 'Legendary Creature — Angel', '', { owner: 'ai2', instanceId: 'ai2_avacyn', cmc: 8 });
    const kroxa = card('Kroxa and Kunoros', 'Legendary Creature — Elder Giant Dog', KROXA, { owner: 'ai2', instanceId: 'ai2_kroxa', power: 6, toughness: 6, cmc: 6 });
    const state = fourSeatState({ ai2Battlefield: [kroxa], ai2Graveyard: [...filler('ai2', 5), avacyn] });
    const paid = resolve(state, trigger(kroxa, 'ai2', 'attack'));
    expect(paid.state.ai2Battlefield.map(c=>c.instanceId)).toEqual(['ai2_kroxa']);
    const res = resolve(paid.state,paid.state.stack.at(-1));
    expect(res.state.ai2Exile).toHaveLength(5);
    expect(res.state.ai2Battlefield.map(c => c.instanceId)).toEqual(['ai2_kroxa', 'ai2_avacyn']);
    expect(res.state.ai2Graveyard).toEqual([]);
    expect(res.state.aiExile).toEqual([]);
  });

  it('Etali: the top of all four libraries is exiled, castable by ai2', () => {
    const state = fourSeatState();
    for (const seat of SEATS) state[`${seat}Library`] = filler(seat, 2);
    const etali = card('Etali, Primal Storm', 'Legendary Creature — Elder Dinosaur', ETALI, { owner: 'ai2', instanceId: 'ai2_etali', power: 6, toughness: 6, cmc: 6 });
    const res = resolve(state, trigger(etali, 'ai2', 'attack'));
    for (const seat of SEATS) {
      expect(res.state[`${seat}Exile`]).toHaveLength(0);
      expect(res.state[`${seat}Library`]).toHaveLength(1);
      expect(res.state.stack.some(i => i.card.owner === seat && i.controller === 'ai2')).toBe(true);
    }
  });
});
