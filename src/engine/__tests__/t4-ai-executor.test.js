// 0.3.2 T4 (roadmap R7) — the extracted AI action executor.
//
// Every one of these eight action types has been in the game since 0.2.x and
// not one had a direct test, because the switch was buried inside a
// setGameState callback inside an async queue inside Tabletop.jsx. That is the
// whole argument for the extraction, so the tests come first in the file.
//
// The executor runs AFTER validateAiAction, so it trusts the normalized
// fields (`action.side`, `action.target`) exactly as the component did.

import { describe, it, expect } from 'vitest';
import { applyAiAction } from '../aiExecutor';
import { createEmptyManaPool } from '../../services/gameEngine';

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: createEmptyManaPool(),
  aiManaPool: createEmptyManaPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: true },
  aiCommandZone: { commander: null, taxCount: 0, inZone: true },
  stack: [], logHistory: [],
  currentPhase: 'main1', activePlayer: 'ai', turnNumber: 1,
  landsPlayedThisTurn: 0,
  ...over
});

const forest = (over = {}) => ({
  instanceId: 'ai_land_1', owner: 'ai', name: 'Forest',
  typeLine: 'Basic Land — Forest', rulesText: '{T}: Add {G}.',
  tapped: false, counters: {}, ...over
});

const bear = (over = {}) => ({
  instanceId: 'ai_bear_1', owner: 'ai', name: 'Grizzly Bears',
  typeLine: 'Creature — Bear', power: 2, toughness: 2, manaCost: '{1}{G}', cmc: 2,
  rulesText: '', tapped: false, summoningSickness: false, counters: {}, ...over
});

describe('TAP_CARD', () => {
  it('taps a land and floats the mana it produced', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [forest()] }),
      { type: 'TAP_CARD', cardId: 'ai_land_1', addMana: 'G' }, {});

    expect(res.state.aiBattlefield[0].tapped).toBe(true);
    expect(res.state.aiManaPool.G).toBe(1);
    expect(res.state.aiBattlefield[0].floatingFrom.G).toBe(1);
    expect(res.shouldPause).toBe(false);
  });

  it('taps without mana when no colour is named', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [forest()] }),
      { type: 'TAP_CARD', cardId: 'ai_land_1' }, {});

    expect(res.state.aiBattlefield[0].tapped).toBe(true);
    expect(res.state.aiManaPool.G).toBe(0);
  });

  // 0.7.15 ZM — the amount was hardcoded to 1, for both the float and the pool.
  // Measured across four Sol Ring taps in one real game (debug-2026-08-31T03-05-02,
  // entries 860, 1174, 1403, 1592): the pool never once reached C:2 and the log
  // said "floats {C}". It does not break PAYMENT, because the solver re-derives
  // production when it pays — but the floated total is what `shouldHoldUp` and
  // every prompt builder read, so the AI has been under-counting its own mana.
  it('floats what the source actually MAKES, not one', () => {
    const solRing = {
      instanceId: 'ai_sol', owner: 'ai', name: 'Sol Ring', typeLine: 'Artifact',
      rulesText: '{T}: Add {C}{C}.', tapped: false, counters: {}
    };
    const res = applyAiAction(baseState({ aiBattlefield: [solRing] }),
      { type: 'TAP_CARD', cardId: 'ai_sol', addMana: 'C' }, {});
    expect(res.state.aiManaPool.C).toBe(2);
    expect(res.state.aiBattlefield[0].floatingFrom.C).toBe(2);
    expect(res.state.logHistory.join('\n')).toMatch(/floats \{C\}\{C\} mana/);
  });

  it('a single-mana source is unchanged', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [forest()] }),
      { type: 'TAP_CARD', cardId: 'ai_land_1', addMana: 'G' }, {});
    expect(res.state.aiManaPool.G).toBe(1);
  });

  it('mana behind a COST or a sacrifice is not floated for free', () => {
    // An unpaid activation cannot create mana, including the old fallback pip.
    const gated = {
      instanceId: 'ai_gate', owner: 'ai', name: 'Gated Rock', typeLine: 'Artifact',
      rulesText: '{2}, {T}: Add {C}{C}{C}.', tapped: false, counters: {}
    };
    const res = applyAiAction(baseState({ aiBattlefield: [gated] }),
      { type: 'TAP_CARD', cardId: 'ai_gate', addMana: 'C' }, {});
    expect(res.state.aiManaPool.C).toBe(0);
  });

  it('is a no-op for a card that is not on the AI battlefield', () => {
    const before = baseState({ aiBattlefield: [forest()] });
    const res = applyAiAction(before, { type: 'TAP_CARD', cardId: 'nope', addMana: 'G' }, {});
    expect(res.state.aiBattlefield[0].tapped).toBe(false);
    expect(res.state.aiManaPool.G).toBe(0);
  });
});

describe('CAST_SPELL', () => {
  it('pays real mana, taps real sources, and pauses for the stack', () => {
    const state = baseState({
      aiHand: [bear()],
      aiBattlefield: [forest({ instanceId: 'ai_l1' }), forest({ instanceId: 'ai_l2' })]
    });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_bear_1' }, {});

    expect(res.state.stack).toHaveLength(1);
    expect(res.state.stack[0].card.name).toBe('Grizzly Bears');
    expect(res.state.stack[0].controller).toBe('ai');
    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(res.shouldPause).toBe(true);
  });

  it('BLOCKS the cast when the mana is not actually there', () => {
    // The model's claim that it can pay is ignored; the solver decides.
    const state = baseState({ aiHand: [bear()], aiBattlefield: [forest()] });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_bear_1' }, {});

    expect(res.state.stack).toHaveLength(0);
    expect(res.state.aiHand).toHaveLength(1);
    // 0.51.0 fix pass 2 — the refusal is handed back as `notes`, not logged publicly.
    expect(res.notes.some(l => /\[Validator\] Blocked AI casting/.test(l))).toBe(true);
    expect(res.state.logHistory.some(l => /\[Validator\]/.test(l))).toBe(false);
    expect(res.shouldPause).toBe(false);
  });

  it('skips payment entirely in sandbox mode', () => {
    const state = baseState({ aiHand: [bear()] });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_bear_1' }, { sandboxMode: true });

    expect(res.state.stack).toHaveLength(1);
    expect(res.shouldPause).toBe(true);
  });

  it('casts the commander from the command zone and bumps the tax', () => {
    const cmd = bear({ instanceId: 'ai_cmd_1', name: 'AI Commander', isCommander: true });
    const state = baseState({
      aiCommandZone: { commander: cmd, taxCount: 0, inZone: true }
    });
    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_cmd_1' }, { sandboxMode: true });

    expect(res.state.aiCommandZone.inZone).toBe(false);
    expect(res.state.aiCommandZone.taxCount).toBe(1);
    expect(res.state.stack[0].isCommander).toBe(true);
  });

  it('a target on a permanent spell that has no cast-time target is kept as its entry hint, not carried as a target', () => {
    // Round-3 game (2026-09-18) — carried as a target, a stray id fizzled
    // Angel of Finality itself into the graveyard; the id a model seat names
    // on such a cast is the ENTRY trigger's, and rides the card as a hint.
    const state = baseState({ aiHand: [bear()] });
    const res = applyAiAction(state,
      { type: 'CAST_SPELL', cardId: 'ai_bear_1', targetCardId: 'player_x' }, { sandboxMode: true });
    expect(res.state.stack[0].targetCardId).toBeNull();
    expect(res.state.stack[0].card.entryTargetHint).toBe('player_x');
  });
});

describe('PLAY_LAND', () => {
  it('puts the land onto the battlefield and counts it', () => {
    const res = applyAiAction(baseState({ aiHand: [forest()] }),
      { type: 'PLAY_LAND', cardId: 'ai_land_1' }, {});

    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Forest']);
    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.landsPlayedThisTurn).toBe(1);
    expect(res.state.hasPlayedLandThisTurn).toBe(true);
  });

  it('blocks a second land in the same turn', () => {
    const state = baseState({ aiHand: [forest()], landsPlayedThisTurn: 1 });
    const res = applyAiAction(state, { type: 'PLAY_LAND', cardId: 'ai_land_1' }, {});

    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.aiHand).toHaveLength(1);
    // 0.51.0 fix pass 2 — the refusal is the seat's own business: handed back
    // as `notes`, never written to the public log (it names a hand card).
    expect(res.notes.some(l => /Rule Violation Blocked/.test(l) && /Forest/.test(l))).toBe(true);
    expect(res.state.logHistory.some(l => /Rule Violation Blocked|Forest/.test(l))).toBe(false);
  });

  it('honours a special land\'s entry behavior — a tapped land enters tapped', () => {
    // Routed through enterBattlefield, so landEntry.js runs (0.3.1 S1).
    const tappedLand = forest({
      instanceId: 'ai_land_2', name: 'Jungle Hollow',
      typeLine: 'Land', rulesText: 'This land enters tapped.\n{T}: Add {B} or {G}.'
    });
    const res = applyAiAction(baseState({ aiHand: [tappedLand] }),
      { type: 'PLAY_LAND', cardId: 'ai_land_2' }, {});

    expect(res.state.aiBattlefield[0].tapped).toBe(true);
  });
});

// The AI taps its lands as separate TAP_CARD actions before it casts, so by
// the time CAST_SPELL runs the mana is FLOATING and the lands are TAPPED. The
// solver counts such a land as a source again (that is the pre-float
// reservation, and it is deliberate — it lets a floated {C} be re-read as {B})
// and the payment has to charge the pool for it. It did not, so the mana was
// spent twice: once as the land, once as the float.
//
// Reported game, turn 3, AI with exactly two lands and three cards' worth of
// spells cast off them.
describe('CAST_SPELL — the AI cannot spend the same mana twice', () => {
  const island = (over = {}) => ({
    instanceId: 'ai_isl_1', owner: 'ai', name: 'Island',
    typeLine: 'Basic Land — Island', rulesText: '{T}: Add {U}.',
    tapped: false, counters: {}, ...over
  });
  const explore = () => ({
    instanceId: 'ai_explore', owner: 'ai', name: 'Explore',
    typeLine: 'Sorcery', manaCost: '{1}{G}', cmc: 2,
    rulesText: 'You may play an additional land this turn.\nDraw a card.'
  });
  const growthSpiral = () => ({
    instanceId: 'ai_spiral', owner: 'ai', name: 'Growth Spiral',
    typeLine: 'Instant', manaCost: '{G}{U}', cmc: 2,
    rulesText: 'Draw a card. You may put a land card from your hand onto the battlefield.'
  });

  const twoLands = () => baseState({
    aiHand: [explore(), growthSpiral()],
    aiBattlefield: [island(), forest({ instanceId: 'ai_for_1' })]
  });

  it('floating {U}{G} then casting Explore for {1}{G} empties the pool', () => {
    let state = twoLands();
    state = applyAiAction(state, { type: 'TAP_CARD', cardId: 'ai_isl_1', addMana: 'U' }, {}).state;
    state = applyAiAction(state, { type: 'TAP_CARD', cardId: 'ai_for_1', addMana: 'G' }, {}).state;
    expect(state.aiManaPool).toMatchObject({ U: 1, G: 1 });

    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_explore' }, {});
    expect(res.state.stack).toHaveLength(1);
    expect(res.state.aiManaPool).toMatchObject({ U: 0, G: 0, C: 0 });
  });

  it('so Growth Spiral is BLOCKED off the same two lands', () => {
    let state = twoLands();
    state = applyAiAction(state, { type: 'TAP_CARD', cardId: 'ai_isl_1', addMana: 'U' }, {}).state;
    state = applyAiAction(state, { type: 'TAP_CARD', cardId: 'ai_for_1', addMana: 'G' }, {}).state;
    state = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_explore' }, {}).state;

    const res = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'ai_spiral' }, {});
    expect(res.state.stack).toHaveLength(1);            // still just Explore
    expect(res.state.aiHand.map(c => c.name)).toContain('Growth Spiral');
    expect(res.notes.some(l => /\[Validator\] Blocked AI casting "Growth Spiral"/.test(l))).toBe(true);   // 0.51.0 fix pass 2 — private
    expect(res.state.logHistory.some(l => /Growth Spiral/.test(l))).toBe(false);
  });

  it('still pays correctly when the AI does NOT pre-tap', () => {
    // The ordinary path, and the one the suite already covered: untapped lands
    // produce new mana and the (empty) pool is untouched.
    const res = applyAiAction(twoLands(), { type: 'CAST_SPELL', cardId: 'ai_explore' }, {});
    expect(res.state.stack).toHaveLength(1);
    expect(res.state.aiBattlefield.every(c => c.tapped)).toBe(true);
    expect(res.state.aiManaPool).toMatchObject({ U: 0, G: 0 });
  });
});

describe('DECLARE_ATTACK', () => {
  it('marks the attacker and taps it', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [bear()] }),
      { type: 'DECLARE_ATTACK', cardId: 'ai_bear_1' }, {});

    expect(res.state.aiBattlefield[0].attacking).toBe(true);
    expect(res.state.aiBattlefield[0].tapped).toBe(true);
  });

  it('does not tap a vigilant attacker', () => {
    const vigilant = bear({ rulesText: 'Vigilance' });
    const res = applyAiAction(baseState({ aiBattlefield: [vigilant] }),
      { type: 'DECLARE_ATTACK', cardId: 'ai_bear_1' }, {});

    expect(res.state.aiBattlefield[0].attacking).toBe(true);
    expect(res.state.aiBattlefield[0].tapped).toBe(false);
  });

  it('records a planeswalker as the attack target (0.3.0 R5)', () => {
    const walker = {
      instanceId: 'player_pw_1', owner: 'player', name: 'Teferi',
      typeLine: 'Legendary Planeswalker — Teferi', counters: { loyalty: 4 }
    };
    const res = applyAiAction(
      baseState({ aiBattlefield: [bear()], playerBattlefield: [walker] }),
      { type: 'DECLARE_ATTACK', cardId: 'ai_bear_1', target: 'player_pw_1' }, {});

    expect(res.state.aiBattlefield[0].attackingWalkerId).toBe('player_pw_1');
    // 0.7.20 ZC — the declaration line comes from engine/attackers.js now,
    // shared with the player's path, and names the walker the same way there.
    expect(res.state.logHistory.some(l => /declares attackers: "Grizzly Bears" → attacking "Teferi"/.test(l))).toBe(true);
  });

  it('ignores a target that is not a planeswalker', () => {
    const res = applyAiAction(
      baseState({ aiBattlefield: [bear()], playerBattlefield: [bear({ instanceId: 'player_b', owner: 'player' })] }),
      { type: 'DECLARE_ATTACK', cardId: 'ai_bear_1', target: 'player_b' }, {});

    expect(res.state.aiBattlefield[0].attackingWalkerId).toBeUndefined();
  });
});

describe('CHANGE_LIFE', () => {
  it('damages the player', () => {
    const res = applyAiAction(baseState(), { type: 'CHANGE_LIFE', target: 'Player', amount: -5 }, {});
    expect(res.state.playerLife).toBe(35);
  });

  it('heals the AI', () => {
    const res = applyAiAction(baseState({ aiLife: 20 }), { type: 'CHANGE_LIFE', target: 'AI', amount: 6 }, {});
    expect(res.state.aiLife).toBe(26);
  });

  it('floors a life total at zero rather than going negative', () => {
    const res = applyAiAction(baseState({ playerLife: 3 }), { type: 'CHANGE_LIFE', target: 'Player', amount: -10 }, {});
    expect(res.state.playerLife).toBe(0);
  });
});

describe('ADD_COUNTER', () => {
  it('adds to the AI\'s own creature', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [bear()] }),
      { type: 'ADD_COUNTER', cardId: 'ai_bear_1', side: 'ai', amount: 2 }, {});
    expect(res.state.aiBattlefield[0].counters['+1/+1']).toBe(2);
  });

  it('uses the side the validator resolved, not a guess', () => {
    const theirs = bear({ instanceId: 'player_b', owner: 'player' });
    const res = applyAiAction(baseState({ playerBattlefield: [theirs] }),
      { type: 'ADD_COUNTER', cardId: 'player_b', side: 'player', counterType: 'stun', amount: 1 }, {});
    expect(res.state.playerBattlefield[0].counters.stun).toBe(1);
  });

  it('defaults to one +1/+1 counter', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [bear()] }),
      { type: 'ADD_COUNTER', cardId: 'ai_bear_1', side: 'ai' }, {});
    expect(res.state.aiBattlefield[0].counters['+1/+1']).toBe(1);
  });
});

describe('ACTIVATE_ABILITY', () => {
  const sacOutlet = {
    instanceId: 'ai_outlet', owner: 'ai', name: 'Blood Altar',
    typeLine: 'Artifact', manaCost: '{2}', cmc: 2,
    rulesText: 'Sacrifice a creature: Draw a card.',
    tapped: false, summoningSickness: false, counters: {}
  };

  it('re-derives the ability from the card and puts it on the stack', () => {
    const state = baseState({ aiBattlefield: [sacOutlet, bear()] });
    const res = applyAiAction(state, { type: 'ACTIVATE_ABILITY', cardId: 'ai_outlet' }, {});

    expect(res.state.stack).toHaveLength(1);
    expect(res.state.stack[0].isAbility).toBe(true);
    expect(res.state.stack[0].card.originalCard.instanceId).toBe('ai_outlet');
    expect(res.shouldPause).toBe(true);
  });

  it('pays the sacrifice cost for real, so the creature actually dies', () => {
    const state = baseState({ aiBattlefield: [sacOutlet, bear()] });
    const res = applyAiAction(state, { type: 'ACTIVATE_ABILITY', cardId: 'ai_outlet' }, {});

    expect(res.state.aiBattlefield.find(c => c.instanceId === 'ai_bear_1')).toBeUndefined();
    expect(res.state.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_bear_1']);
  });

  it('is a no-op when the source is not on the AI battlefield', () => {
    const res = applyAiAction(baseState(), { type: 'ACTIVATE_ABILITY', cardId: 'nope' }, {});
    expect(res.state.stack).toHaveLength(0);
    expect(res.shouldPause).toBe(false);
  });

  it('equip announces its target on the stack before attaching', () => {
    const sword = {
      instanceId: 'ai_sword', owner: 'ai', name: 'Bonesplitter',
      typeLine: 'Artifact — Equipment', manaCost: '{1}', cmc: 1,
      rulesText: 'Equipped creature gets +2/+0.\nEquip {1}',
      tapped: false, counters: {}
    };
    const state = baseState({
      aiBattlefield: [sword, bear()],
      aiManaPool: { ...createEmptyManaPool(), C: 5 }
    });
    const res = applyAiAction(state, { type: 'ACTIVATE_ABILITY', cardId: 'ai_sword', targetCardId:'ai_bear_1' }, {});

    expect(res.state.stack).toHaveLength(1);
    expect(res.state.stack[0].targetCardId).toBe('ai_bear_1');
    expect(res.state.aiBattlefield.find(c => c.instanceId === 'ai_sword').attachedTo).toBeUndefined();
    expect(res.shouldPause).toBe(true);
  });
});

describe('MOVE_ZONE', () => {
  it('discards from hand to graveyard', () => {
    const res = applyAiAction(baseState({ aiHand: [bear()] }),
      { type: 'MOVE_ZONE', cardId: 'ai_bear_1', from: 'hand', to: 'graveyard' }, {});

    expect(res.state.aiHand).toHaveLength(0);
    expect(res.state.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_bear_1']);
  });

  it('exiles from the battlefield', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [bear()] }),
      { type: 'MOVE_ZONE', cardId: 'ai_bear_1', from: 'battlefield', to: 'exile' }, {});

    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.aiExile).toHaveLength(1);
  });

  it('sends a PLAYER-owned card the AI controls back to its owner (T2)', () => {
    const stolen = bear({ instanceId: 'player_b', owner: 'player' });
    const res = applyAiAction(baseState({ aiBattlefield: [stolen] }),
      { type: 'MOVE_ZONE', cardId: 'player_b', from: 'battlefield', to: 'graveyard' }, {});

    expect(res.state.playerGraveyard).toHaveLength(1);
    expect(res.state.aiGraveyard).toHaveLength(0);
  });
});

describe('executor contract', () => {
  it('never mutates the state it was handed', () => {
    const state = baseState({ aiBattlefield: [forest()] });
    const snapshot = JSON.stringify(state);
    applyAiAction(state, { type: 'TAP_CARD', cardId: 'ai_land_1', addMana: 'G' }, {});
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('reports fired triggers as toasts instead of calling the UI', () => {
    // A player-side cast trigger fires on the AI's cast; the executor stays
    // pure and hands the message back for the component to display.
    const rhystic = {
      instanceId: 'player_r1', owner: 'player', name: 'Cast Watcher',
      typeLine: 'Enchantment',
      rulesText: 'Whenever an opponent casts a spell, draw a card.',
      counters: {}
    };
    const res = applyAiAction(
      baseState({ aiHand: [bear()], playerBattlefield: [rhystic], playerLibrary: [forest({ instanceId: 'player_l1', owner: 'player' })] }),
      { type: 'CAST_SPELL', cardId: 'ai_bear_1' }, { sandboxMode: true });

    expect(Array.isArray(res.toasts)).toBe(true);
    res.toasts.forEach(t => {
      expect(typeof t.message).toBe('string');
      expect(t.kind).toBe('trigger');
    });
  });

  it('returns the state unchanged for an unrecognized action type', () => {
    const state = baseState({ aiBattlefield: [forest()] });
    const res = applyAiAction(state, { type: 'NOT_A_REAL_ACTION' }, {});
    expect(res.state.aiBattlefield).toHaveLength(1);
    expect(res.shouldPause).toBe(false);
  });
});

// 0.5.1 — found by the architecture review: this verb is an inline applier
// that predates the CR 614 layer (which sits in front of applyMutations'
// switch), so the AI's counters skipped Doubling Season and Hardened Scales
// in live games. dummyAi never emits the verb, which is why Practice Mode
// never caught it — the same blind-spot class as 0.4.0's dropped
// ACTIVATE_ABILITY. Both oracle strings are real Scryfall text.
describe('ADD_COUNTER meets the replacement layer (0.5.1)', () => {
  const HARDENED_SCALES =
    'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.';
  const scales = () => ({
    instanceId: 'ai_hs', name: 'Hardened Scales', typeLine: 'Enchantment',
    rulesText: HARDENED_SCALES, counters: {}, owner: 'ai'
  });

  it('the AI\'s own Hardened Scales adds one to the AI\'s counter placement', () => {
    const res = applyAiAction(baseState({ aiBattlefield: [scales(), bear()] }),
      { type: 'ADD_COUNTER', cardId: 'ai_bear_1', side: 'ai', amount: 1 }, {});
    const bearAfter = res.state.aiBattlefield.find(c => c.instanceId === 'ai_bear_1');
    expect(bearAfter.counters['+1/+1']).toBe(2);
    expect(res.state.logHistory.join(' ')).toMatch(/\[Replacement\]/);
  });

  it('the PLAYER\'s Hardened Scales applies when the AI puts a counter on the player\'s creature', () => {
    const theirs = bear({ instanceId: 'player_b', owner: 'player' });
    const playerScales = { ...scales(), instanceId: 'p_hs', owner: 'player' };
    const res = applyAiAction(baseState({ playerBattlefield: [playerScales, theirs] }),
      { type: 'ADD_COUNTER', cardId: 'player_b', side: 'player', amount: 1 }, {});
    expect(res.state.playerBattlefield.find(c => c.instanceId === 'player_b').counters['+1/+1']).toBe(2);
  });
});
