// 0.6.2 G4 — modal TRIGGERED and ACTIVATED abilities.
//
// Modal spells have worked since 0.5.2 D1. The same clause on an ability was
// compiled as three unrelated unreadable lines, because the header only ever
// matched on its own ("Choose one —") and an ability prints its condition
// first ("Whenever you cast a spell, choose one —").
//
// SIZED BEFORE BUILDING, and the measurement inverted the plan's premise:
// there are four modal abilities across the seven shipped decks and only ONE
// has modes the compiler can read — Hullbreaker Horror. The other three are
// each blocked on a mode effect, not on the plumbing. And Hullbreaker's first
// mode targets a SPELL, which nothing could select, so the plumbing alone
// would have landed nothing at all.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, modalAbilityClause, modalAbilityTargetSpecs,
  soleModalClause, modalChoiceRange
} from '../abilities';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';

const HULLBREAKER = 'Flash\nThis creature can\'t be countered.\nSpells your opponents cast can\'t be countered.\nWhenever you cast a spell, choose one —\n• Return target spell you don\'t control to its owner\'s hand.\n• Return target nonland permanent to its owner\'s hand.';
const PRIMARIS = 'When this creature enters, choose one —\n• Executioner Round — Destroy target creature.\n• Hyperfrag Round — Creatures target player controls get -2/-2 until end of turn.';
const SHADOWSAGE = 'When this creature enters, choose one —\n• Each opponent loses X life, where X is the greatest number of creatures you control that have a creature type in common.\n• You gain X life, where X is the greatest number of creatures you control that have a creature type in common.';
const TECTONIC = 'Whenever this creature attacks or becomes the target of a spell an opponent controls, choose one —\n• This creature deals 3 damage to each opponent.\n• Exile the top two cards of your library. Choose one of them. Until the end of your next turn, you may play that card.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `g4_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  power: over.power ?? '7', toughness: over.toughness ?? '8',
  counters: 0, tapped: false, cmc: over.cmc ?? 7, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 1,
  ...over
});

const hullbreaker = (over = {}) =>
  card('Hullbreaker Horror', 'Creature — Elemental Octopus', { rulesText: HULLBREAKER, ...over });

const modalOf = (c) => compileAbilities(c).map(modalAbilityClause).find(Boolean) || null;

const triggerItem = (original, controller, over = {}) => ({
  instanceId: 'g4_item',
  card: { ...original, isTrigger: true, originalCard: original, typeLine: 'Triggered Ability' },
  controller,
  triggerContext: { eventType: 'cast', subject: card('Opt', 'Instant', { instanceId: 'g4_cast' }) },
  countered: false,
  ...over
});

// ------------------------------------------------------------------ the shape

describe('G4 — the compiled shape', () => {
  it('compiles a modal trigger as a TRIGGERED ability, not a loose clause', () => {
    const modal = modalOf(hullbreaker());
    expect(modal).toBeTruthy();
    expect(modal.kind, 'the event bus finds triggers by kind').toBe('triggered');
    expect(modal.trigger).toBe('Whenever you cast a spell');
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['bounce'], ['bounce']]);
  });

  it('leaves modal SPELLS exactly where they were', () => {
    // The bare header is still the spell form; a card with a modal ability is
    // not a modal spell and must not be mistaken for one.
    expect(soleModalClause(hullbreaker())).toBeNull();
  });

  it('offers one mode of the two', () => {
    expect(modalChoiceRange(modalOf(hullbreaker()), baseState(), 'player')).toEqual({ min: 1, max: 1 });
  });

  // All-or-nothing per mode, the rule modal spells are held to: the player
  // could have picked the unreadable one. Each of these is blocked on a MODE,
  // not on the plumbing, and each is pinned so it stays honestly refused.
  it('refuses Primaris Eliminator — its second mode is a mass -2/-2', () => {
    expect(modalOf(card('Primaris Eliminator', 'Creature — Astartes Warrior', { rulesText: PRIMARIS }))).toBeNull();
  });

  // 0.7.19 (count-dependent cluster) — THIS TEST ASSERTED A REFUSAL THAT IS NO
  // LONGER TRUE, and it was right to until now: "the greatest number of
  // creatures you control that have a creature type in common" was outside
  // every count vocabulary, so both modes were unreadable and the whole
  // ability had to refuse. That phrase is now a named metric ('tribalMax') in
  // the engine's one count vocabulary, so both modes read and the ability is
  // claimed. Flipped rather than deleted, and the RULE it was guarding — a
  // modal ability is all-or-nothing per mode — is re-pinned by the negative
  // case below, which keeps one mode outside the vocabulary.
  it('claims Skemfar Shadowsage — both modes are a tribal-max count now', () => {
    const modal = modalOf(card('Skemfar Shadowsage', 'Creature — Elf Cleric', { rulesText: SHADOWSAGE }));
    expect(modal).not.toBeNull();
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['life'], ['life']]);
  });

  it('still refuses when ONE mode leaves the count vocabulary', () => {
    // Same card, second mode re-scoped to a count nobody can evaluate from the
    // phrase alone ("your opponents control with power 4 or greater"; a
    // keyword is in the vocabulary since EDHREC cluster 248). All-or-nothing per mode.
    const halfRead = SHADOWSAGE.replace(
      '• You gain X life, where X is the greatest number of creatures you control that have a creature type in common.',
      '• You gain X life, where X is the number of Zombies your opponents control with power 4 or greater.');
    expect(modalOf(card('Skemfar Shadowsage', 'Creature — Elf Cleric', { rulesText: halfRead }))).toBeNull();
  });

  it('refuses Tectonic Giant — its second mode is G1’s shape plus a pick', () => {
    expect(modalOf(card('Tectonic Giant', 'Creature — Elemental Giant', { rulesText: TECTONIC }))).toBeNull();
  });
});

// ------------------------------------------------------------------ the zone

describe('G4 — target zones', () => {
  it('knows a spell lives on the stack and a permanent does not', () => {
    const [spellMode, permanentMode] = modalAbilityTargetSpecs(modalOf(hullbreaker()));
    expect(spellMode).toMatchObject({ zone: 'stack', opponentOnly: true });
    expect(permanentMode).toMatchObject({ zone: 'battlefield', opponentOnly: false });
  });

  it('offers only the opponent’s spells for a stack target', () => {
    const [spellMode] = modalAbilityTargetSpecs(modalOf(hullbreaker()));
    const mine = card('Ponder', 'Sorcery', { instanceId: 'g4_mine' });
    const theirs = card('Counterspell', 'Instant', { instanceId: 'g4_theirs', owner: 'ai' });
    const state = baseState({
      stack: [
        { instanceId: 's1', card: mine, controller: 'player' },
        { instanceId: 's2', card: theirs, controller: 'ai' },
        // An ability on the stack is not a spell and must never be offered.
        { instanceId: 's3', card: { ...card('Some Ability', 'Activated Ability'), isAbility: true }, controller: 'ai' }
      ]
    });
    const legal = legalTargetsForSpec(state, spellMode, hullbreaker(), 'player');
    expect(legal.map(c => c.name)).toEqual(['Counterspell']);
  });

  // The bug this prevents: "spell you don't control" finds no permanent type,
  // so the old filter fell through to its "target permanent" default and would
  // have let this mode bounce anything on the board.
  it('does not offer battlefield permanents for a spell target', () => {
    const [spellMode] = modalAbilityTargetSpecs(modalOf(hullbreaker()));
    const state = baseState({ aiBattlefield: [card('Grizzly Bears', 'Creature — Bear', { owner: 'ai' })] });
    expect(legalTargetsForSpec(state, spellMode, hullbreaker(), 'player')).toEqual([]);
  });

  it('offers both sides’ permanents for an unrestricted permanent target', () => {
    const [, permanentMode] = modalAbilityTargetSpecs(modalOf(hullbreaker()));
    const state = baseState({
      playerBattlefield: [card('Sol Ring', 'Artifact', { instanceId: 'g4_p1' })],
      aiBattlefield: [card('Grizzly Bears', 'Creature — Bear', { instanceId: 'g4_a1', owner: 'ai' })]
    });
    expect(legalTargetsForSpec(state, permanentMode, hullbreaker(), 'player').map(c => c.name).sort())
      .toEqual(['Grizzly Bears', 'Sol Ring']);
  });
});

// ------------------------------------------------------------------ the rung

describe('G4 — resolving a modal trigger', () => {
  it('asks the player which mode, rather than choosing for them', () => {
    const original = hullbreaker();
    const item = triggerItem(original, 'player');
    const res = resolveScriptedItem(baseState({ playerBattlefield: [original], stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests[0]).toMatchObject({
      type: 'modal', forAbility: true, min: 1, max: 1,
      sourceCardName: 'Hullbreaker Horror'
    });
    expect(res.requests[0].modes).toHaveLength(2);
  });

  it('hands a chosen targeting mode to the ask-flow', () => {
    const original = hullbreaker();
    const item = triggerItem(original, 'player', { chosenModes: [1] });
    const state = baseState({
      playerBattlefield: [original],
      aiBattlefield: [card('Grizzly Bears', 'Creature — Bear', { instanceId: 'g4_bears', owner: 'ai' })],
      stack: [item]
    });
    // handled:false is the established "I need a target, ask the player" reply.
    expect(resolveScriptedItem(state, item, {}).handled).toBe(false);
  });

  it('resolves the mode once the target arrives', () => {
    const original = hullbreaker();
    const bears = card('Grizzly Bears', 'Creature — Bear', { instanceId: 'g4_bears', owner: 'ai' });
    const item = triggerItem(original, 'player', { chosenModes: [1], targetCardId: 'g4_bears' });
    const { state } = resolveScriptedItem(
      baseState({ playerBattlefield: [original], aiBattlefield: [bears], stack: [item] }), item, {});
    expect(state.aiBattlefield).toHaveLength(0);
    expect(state.aiHand.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(state.logHistory.join('\n')).toMatch(/\[Modal\] "Hullbreaker Horror"/);
  });

  it('says so and stops when the chosen mode has no legal target', () => {
    const original = hullbreaker();
    const item = triggerItem(original, 'player', { chosenModes: [0] });   // target a spell
    const { state } = resolveScriptedItem(
      baseState({ playerBattlefield: [original], stack: [item] }), item, {});   // no spells on the stack
    expect(state.stack).toHaveLength(0);
    expect(state.logHistory.join('\n')).toMatch(/no legal .* for the chosen mode/i);
  });

  it('picks a mode it can act on for the side with no prompt', () => {
    const original = hullbreaker({ owner: 'ai' });
    const bears = card('Grizzly Bears', 'Creature — Bear', { instanceId: 'g4_bears2' });
    const item = triggerItem(original, 'ai');
    const { state } = resolveScriptedItem(
      baseState({ aiBattlefield: [original], playerBattlefield: [bears], stack: [item] }), item, {});
    // Mode 0 targets a spell and there are none, so it takes mode 1.
    expect(state.playerHand.map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('returns an opposing spell to hand when one is on the stack', () => {
    const original = hullbreaker({ owner: 'ai' });
    const mySpell = card('Ponder', 'Sorcery', { instanceId: 'g4_ponder' });
    const item = triggerItem(original, 'ai');
    const { state } = resolveScriptedItem(baseState({
      aiBattlefield: [original],
      stack: [{ instanceId: 'g4_sp', card: mySpell, controller: 'player' }, item]
    }), item, {});
    expect(state.playerHand.map(c => c.name)).toEqual(['Ponder']);
    expect(state.stack.some(s => s.card?.name === 'Ponder')).toBe(false);
  });
});
