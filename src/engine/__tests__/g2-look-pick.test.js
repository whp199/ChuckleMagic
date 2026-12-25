// 0.6.2 G2 — look at the top N, take at most one, put the rest on the bottom.
//
// This is NOT the tutor rung wearing a hat. A tutor sees the whole library and
// SHUFFLES afterwards; this sees exactly N cards, and the leftovers go to the
// BOTTOM while everything under them keeps the order it already had. Shuffling
// here would quietly destroy a scry or an Oracle of Mul Daya setup, and the
// player would have no way to tell.
//
// Both cards this milestone names are silent in the HOUSE Elves deck, so the
// baseline moves as well as the precons.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleLookPick, matchesSearchFilter, decisionServedTrigger } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const HARALD = 'Menace (This creature can\'t be blocked except by two or more creatures.)\nWhen Harald enters, look at the top five cards of your library. You may reveal an Elf, Warrior, or Tyvar card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.';
const REJUVENATOR = 'When this creature enters, look at the top five cards of your library. You may put a land card from among them onto the battlefield tapped. Put the rest on the bottom of your library in a random order.';
const CAWL = 'Ultima Founding — {T}, Tap two untapped artifacts you control: Create a 2/2 white Astartes Warrior creature token with vigilance.\nMaster of Machines — {T}, Tap X untapped creatures you control: Look at the top X cards of your library. You may reveal an artifact card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g2_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 1,
  ...over
});

const shapeOf = (rulesText, typeLine = 'Creature — Elf Druid', name = 'Probe') =>
  compileAbilities(card(name, typeLine, { rulesText }))
    .map(soleLookPick).find(Boolean) || null;

// ------------------------------------------------------------------ the shape

describe('G2 — the compiled shape', () => {
  it('reads Elvish Rejuvenator as a land-to-battlefield look-pick', () => {
    expect(shapeOf(REJUVENATOR)).toEqual({
      amount: 5,
      filter: { types: ['land'], basicOnly: false },
      to: 'battlefield', tapped: true, optional: true
    });
  });

  it('reads Harald, including the legend NAME in his filter list', () => {
    const shape = shapeOf(HARALD, 'Legendary Creature — Elf Warrior', 'Harald, King of Skemfar');
    expect(shape).toMatchObject({ amount: 5, to: 'hand', tapped: false, optional: true });
    expect(shape.filter).toEqual({ subtypes: ['elf', 'warrior'], names: ['tyvar'], basicOnly: false });
  });

  it('makes Harald’s three alternatives a disjunction, not a conjunction', () => {
    const { filter } = shapeOf(HARALD, 'Legendary Creature — Elf Warrior', 'Harald, King of Skemfar');
    // "an Elf, Warrior, or Tyvar card" — any ONE of the three qualifies.
    expect(matchesSearchFilter(card('Llanowar Elves', 'Creature — Elf Druid'), filter)).toBe(true);
    expect(matchesSearchFilter(card('Zealous Conscripts', 'Creature — Human Warrior'), filter)).toBe(true);
    expect(matchesSearchFilter(card('Tyvar Kell', 'Legendary Planeswalker — Tyvar'), filter)).toBe(true);
    expect(matchesSearchFilter(card('Sol Ring', 'Artifact'), filter)).toBe(false);
  });

  it('serves the trigger through the decision channel, emitting nothing inline', () => {
    const abilities = compileAbilities(card('Harald, King of Skemfar', 'Legendary Creature — Elf Warrior', { rulesText: HARALD }));
    expect(decisionServedTrigger(abilities.find(a => soleLookPick(a)))).toBe(true);
  });

  // 0.7.19 — the deferral above is paid off: payNonManaCosts now records the
  // tapped ids, so the X HAS a reader. The shape returns a NARROWED second
  // member (amountFromCost), taken only by the activated rung and
  // decisionServedActivated — the numeric member and its trigger rung are
  // untouched, which is what this pin now asserts.
  it('reads Belisarius Cawl as the cost-sized member, never a numeric amount', () => {
    const shape = shapeOf(CAWL, 'Legendary Artifact Creature — Human');
    expect(shape).toMatchObject({ amountFromCost: 'tappedCount', to: 'hand' });
    expect(shape.amount).toBeUndefined();
  });
});

// -------------------------------------------------------------- the AI's turn

describe('G2 — the side with no picker', () => {
  const trigger = (rulesText, name) => {
    const original = card(name, 'Creature — Elf Druid', { rulesText, owner: 'ai' });
    return {
      instanceId: 'g2_item',
      card: { ...original, isTrigger: true, originalCard: original, typeLine: 'Triggered Ability' },
      controller: 'ai',
      triggerContext: { eventType: 'etb' },
      countered: false
    };
  };

  const aiLib = () => [
    card('Mountain', 'Basic Land — Mountain', { owner: 'ai', instanceId: 'g2_mt', cmc: 0 }),
    card('Grizzly Bears', 'Creature — Bear', { owner: 'ai', instanceId: 'g2_gb', cmc: 2 }),
    card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'g2_fo', cmc: 0 }),
    card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'g2_sr', cmc: 1 }),
    card('Ancestral Recall', 'Instant', { owner: 'ai', instanceId: 'g2_ar', cmc: 1 }),
    // The sixth card is UNDER the five looked at and must not move.
    card('Black Lotus', 'Artifact', { owner: 'ai', instanceId: 'g2_bl', cmc: 0 })
  ];

  it('takes a land onto the battlefield tapped and bottoms the other four', () => {
    const item = trigger(REJUVENATOR, 'Elvish Rejuvenator');
    const { handled, state } = resolveScriptedItem(
      baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    expect(handled).toBe(true);
    const land = state.aiBattlefield.find(c => /land/i.test(c.typeLine));
    expect(land, 'a land was put onto the battlefield').toBeTruthy();
    expect(land.tapped).toBe(true);
    expect(state.aiLibrary).toHaveLength(5);
    expect(state.aiHand).toHaveLength(0);
  });

  // The card underneath the looked-at five is the whole point: this is not a
  // shuffle, and everything below the window keeps its position.
  it('leaves the cards under the window exactly where they were', () => {
    const item = trigger(REJUVENATOR, 'Elvish Rejuvenator');
    const { state } = resolveScriptedItem(baseState({ aiLibrary: aiLib(), stack: [item] }), item, {});
    // Mountain is taken (first legal land, none on the battlefield yet), so the
    // four leftovers go under Black Lotus in some order.
    expect(state.aiLibrary[0].name, 'the sixth card is now on top').toBe('Black Lotus');
    expect(state.aiLibrary.slice(1).map(c => c.name).sort())
      .toEqual(['Ancestral Recall', 'Forest', 'Grizzly Bears', 'Sol Ring']);
  });

  it('takes nothing when the window holds no legal card, and still bottoms them', () => {
    const item = trigger(REJUVENATOR, 'Elvish Rejuvenator');
    const landless = [
      card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'g2_a', cmc: 1 }),
      card('Grizzly Bears', 'Creature — Bear', { owner: 'ai', instanceId: 'g2_b', cmc: 2 }),
      card('Black Lotus', 'Artifact', { owner: 'ai', instanceId: 'g2_c', cmc: 0 })
    ];
    const { state } = resolveScriptedItem(baseState({ aiLibrary: landless, stack: [item] }), item, {});
    expect(state.aiBattlefield).toHaveLength(0);
    expect(state.aiLibrary).toHaveLength(3);
    expect(state.logHistory.join('\n')).toMatch(/finds nothing/i);
  });

  it('puts Harald’s find into hand rather than onto the battlefield', () => {
    const item = trigger(HARALD, 'Harald, King of Skemfar');
    const lib = [
      card('Sol Ring', 'Artifact', { owner: 'ai', instanceId: 'g2_h1', cmc: 1 }),
      card('Llanowar Elves', 'Creature — Elf Druid', { owner: 'ai', instanceId: 'g2_h2', cmc: 1 }),
      card('Mountain', 'Basic Land — Mountain', { owner: 'ai', instanceId: 'g2_h3', cmc: 0 })
    ];
    const { state } = resolveScriptedItem(baseState({ aiLibrary: lib, stack: [item] }), item, {});
    expect(state.aiHand.map(c => c.name)).toEqual(['Llanowar Elves']);
    expect(state.aiBattlefield).toHaveLength(0);
    expect(state.aiLibrary).toHaveLength(2);
  });

  it('prefers a land it does not already have on the battlefield', () => {
    const item = trigger(REJUVENATOR, 'Elvish Rejuvenator');
    const state = baseState({
      aiBattlefield: [card('Mountain', 'Basic Land — Mountain', { owner: 'ai', instanceId: 'g2_onfield' })],
      aiLibrary: [
        card('Mountain', 'Basic Land — Mountain', { owner: 'ai', instanceId: 'g2_m2', cmc: 0 }),
        card('Forest', 'Basic Land — Forest', { owner: 'ai', instanceId: 'g2_f2', cmc: 0 })
      ],
      stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Forest', 'Mountain']);
  });
});

// ------------------------------------------------------------- the player's

describe('G2 — the side with a picker', () => {
  it('raises a lookPick request instead of choosing for the player', () => {
    const original = card('Harald, King of Skemfar', 'Legendary Creature — Elf Warrior', { rulesText: HARALD });
    const item = {
      instanceId: 'g2_p',
      card: { ...original, isTrigger: true, originalCard: original, typeLine: 'Triggered Ability' },
      controller: 'player',
      triggerContext: { eventType: 'etb' },
      countered: false
    };
    const res = resolveScriptedItem(
      baseState({ playerLibrary: [card('Llanowar Elves', 'Creature — Elf Druid')], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toHaveLength(1);
    expect(res.requests[0]).toMatchObject({
      type: 'lookPick', who: 'player', amount: 5,
      destination: 'hand', tapped: false, optional: true,
      sourceCardName: 'Harald, King of Skemfar'
    });
    // The library must NOT have been touched — the player has not answered yet.
    expect(res.state).toBeUndefined();
  });
});
