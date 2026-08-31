// 0.3.0 R3 — the AI can activate abilities.
//
// The property that matters: the model chooses an abilityId from a list the
// compiler derived from the card's own oracle text. It cannot describe an
// ability, invent a cost, or name an effect. Everything below is written to
// fail if that stops being true.

import { describe, it, expect } from 'vitest';
import { validateAiAction } from '../aiValidation';
import { generateDummyActions } from '../dummyAi';
import { activatableAbilities } from '../../engine/abilities';
import { autoCostChoices } from '../../engine/abilityCosts';
import { resolveScriptedItem } from '../../engine/resolution';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Elf',
  manaCost: over.manaCost ?? '{G}',
  cmc: over.cmc ?? 1,
  power: over.power ?? '1',
  toughness: over.toughness ?? '1',
  rulesText: over.rulesText || '',
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiCommandZone: { commander: null, inZone: false, taxCount: 0 },
  stack: [], logHistory: [], activePlayer: 'ai',
  currentPhase: 'main1', turnNumber: 3, landsPlayedThisTurn: 1,
  ...over
});

const engine = (over = {}) => card('Whirling Engine', {
  instanceId: 'e1', typeLine: 'Artifact', power: null, toughness: null,
  rulesText: '{T}: Draw a card.', ...over
});

describe('R3 — ACTIVATE_ABILITY validation', () => {
  it('accepts a real ability on the AI\'s own permanent', () => {
    const c = engine();
    const [ability] = activatableAbilities(c);
    const res = validateAiAction(baseState({ aiBattlefield: [c] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'e1', abilityId: ability.id
    });
    expect(res.ok).toBe(true);
    expect(res.action.abilityId).toBe(ability.id);
  });

  it('rejects a permanent the AI does not control', () => {
    const c = engine();
    const res = validateAiAction(baseState({ playerBattlefield: [c] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'e1', abilityId: 'whatever'
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/not on the AI battlefield/);
  });

  it('rejects a card with no activatable ability', () => {
    const bear = card('Bear', { instanceId: 'b1', rulesText: 'Vigilance' });
    const res = validateAiAction(baseState({ aiBattlefield: [bear] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'b1', abilityId: 'made-up'
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/no activatable ability/);
  });

  it('a hallucinated abilityId cannot pick among several abilities', () => {
    const multi = card('Many Options', {
      instanceId: 'm1', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Draw a card.\n{2}: You gain 3 life.\nPay 4 life: Draw a card.'
    });
    const res = validateAiAction(baseState({ aiBattlefield: [multi] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'm1', abilityId: 'the-really-good-one'
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/matches none of them/);
  });

  it('forgives a wrong id when the card has exactly one ability', () => {
    const c = engine();
    const res = validateAiAction(baseState({ aiBattlefield: [c] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'e1', abilityId: 'wrong'
    });
    expect(res.ok).toBe(true);
    expect(res.action.abilityId).toBe(activatableAbilities(c)[0].id);
  });

  it('enforces the real cost, not whatever the model claims', () => {
    // The model asserts a trivial cost; validation re-reads the card and sees
    // the ability is unpayable because the permanent is already tapped.
    const c = engine({ tapped: true });
    const [ability] = activatableAbilities(c);
    const res = validateAiAction(baseState({ aiBattlefield: [c] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'e1', abilityId: ability.id,
      payMana: {}, cost: 'free', effect: 'I win the game'
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/already tapped/);
  });

  it('refuses a sacrifice cost the AI cannot actually pay', () => {
    const outlet = card('Altar', {
      instanceId: 'a1', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: 'Sacrifice a creature: Draw a card.'
    });
    const [ability] = activatableAbilities(outlet);
    const alone = validateAiAction(baseState({ aiBattlefield: [outlet] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'a1', abilityId: ability.id
    });
    expect(alone.ok).toBe(false);

    const bear = card('Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    const stocked = validateAiAction(baseState({ aiBattlefield: [outlet, bear] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'a1', abilityId: ability.id
    });
    expect(stocked.ok).toBe(true);
  });

  it('blocks a summoning-sick creature\'s {T} ability', () => {
    const dork = card('Fresh Elf', {
      instanceId: 'd1', rulesText: '{T}: Draw a card.', summoningSickness: true
    });
    const [ability] = activatableAbilities(dork);
    const res = validateAiAction(baseState({ aiBattlefield: [dork] }), {
      type: 'ACTIVATE_ABILITY', cardId: 'd1', abilityId: ability.id
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/summoning sickness/);
  });
});

describe('R3 — cost choices the model proposes', () => {
  const outlet = card('Altar', {
    instanceId: 'a1', typeLine: 'Artifact', power: null, toughness: null,
    rulesText: 'Sacrifice a creature: Draw a card.'
  });

  it('drops an illegal pick and substitutes a legal one', () => {
    const mine = card('My Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    const theirs = card('Their Bear', { instanceId: 'x1', typeLine: 'Creature — Bear' });
    const state = baseState({ aiBattlefield: [outlet, mine], playerBattlefield: [theirs] });
    const [ability] = activatableAbilities(outlet);
    // The model tries to sacrifice the PLAYER's creature
    const chosen = autoCostChoices(state, ability, outlet, 'ai', { 0: ['x1'] });
    expect(chosen[0]).toEqual(['b1']);
  });

  it('honours a legal pick', () => {
    const weak = card('Weak', { instanceId: 'w1', typeLine: 'Creature — Bear', power: '1' });
    const strong = card('Strong', { instanceId: 's1', typeLine: 'Creature — Bear', power: '8' });
    const state = baseState({ aiBattlefield: [outlet, weak, strong] });
    const [ability] = activatableAbilities(outlet);
    expect(autoCostChoices(state, ability, outlet, 'ai', { 0: ['s1'] })[0]).toEqual(['s1']);
  });

  it('defaults to giving up the least valuable creature', () => {
    const weak = card('Weak', { instanceId: 'w1', typeLine: 'Creature — Bear', power: '1' });
    const strong = card('Strong', { instanceId: 's1', typeLine: 'Creature — Bear', power: '8' });
    const state = baseState({ aiBattlefield: [outlet, weak, strong] });
    const [ability] = activatableAbilities(outlet);
    expect(autoCostChoices(state, ability, outlet, 'ai')[0]).toEqual(['w1']);
  });
});

describe('R3 — a compiled ability resolves without an LLM', () => {
  // Found in a live Practice-Mode game: the ability paid its cost and then did
  // nothing, because resolution had no rung for compiled effects and fell
  // through to the enactor, which Practice Mode has no provider for.
  const abilityItem = (source, ability, controller = 'ai') => ({
    instanceId: 'stack1',
    controller,
    isAbility: true,
    card: {
      name: `${source.name} Ability`, typeLine: 'Activated Ability',
      instanceId: `${source.instanceId}_ab`, isAbility: true,
      rulesText: ability.effectText, originalCard: source, ability
    }
  });

  it('applies a draw effect deterministically', () => {
    const eng = engine();
    const [ability] = activatableAbilities(eng);
    const state = baseState({
      aiBattlefield: [eng],
      aiLibrary: [card('Top'), card('Next')],
      aiHand: []
    });
    const res = resolveScriptedItem(state, abilityItem(eng, ability), {});
    expect(res.handled).toBe(true);
    expect(res.state.aiHand).toHaveLength(1);
    expect(res.state.stack).toHaveLength(0);
  });

  it('routes an opponent-facing drain to the player', () => {
    const drain = card('Drain Engine', {
      instanceId: 'dr1', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Each opponent loses 3 life.'
    });
    const [ability] = activatableAbilities(drain);
    const res = resolveScriptedItem(baseState({ aiBattlefield: [drain] }), abilityItem(drain, ability), {});
    expect(res.handled).toBe(true);
    expect(res.state.playerLife).toBe(37);
    expect(res.state.aiLife).toBe(40);
  });

  it('still defers to the enactor when the effect is unreadable', () => {
    const weird = card('Inscrutable', {
      instanceId: 'z2', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Do something entirely novel.'
    });
    const [ability] = activatableAbilities(weird);
    const res = resolveScriptedItem(baseState({ aiBattlefield: [weird] }), abilityItem(weird, ability), {});
    expect(res.handled).toBe(false);
  });
});

describe('R3 — the practice opponent uses its board', () => {
  it('activates a payable ability when it has nothing to cast', () => {
    const eng = engine();
    const res = generateDummyActions(baseState({ aiBattlefield: [eng], aiHand: [] }));
    const act = res.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(act).toBeTruthy();
    expect(act.cardId).toBe('e1');
    expect(act.abilityId).toBe(activatableAbilities(eng)[0].id);
  });

  it('does not activate an ability it cannot pay for', () => {
    const eng = engine({ tapped: true });
    const res = generateDummyActions(baseState({ aiBattlefield: [eng], aiHand: [] }));
    expect(res.actions.some(a => a.type === 'ACTIVATE_ABILITY')).toBe(false);
  });

  it('skips abilities whose effect it cannot read', () => {
    const weird = card('Inscrutable', {
      instanceId: 'z1', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Do something entirely novel.'
    });
    const res = generateDummyActions(baseState({ aiBattlefield: [weird], aiHand: [] }));
    expect(res.actions.some(a => a.type === 'ACTIVATE_ABILITY')).toBe(false);
  });

  it('plans at most one stack-pausing action per cycle', () => {
    const eng = engine();
    const spell = card('Some Spell', { instanceId: 's9', typeLine: 'Sorcery', manaCost: '{G}' });
    const forest = card('Forest', {
      instanceId: 'f1', typeLine: 'Basic Land — Forest', manaCost: '', rulesText: '{T}: Add {G}.'
    });
    const res = generateDummyActions(baseState({
      aiBattlefield: [eng, forest], aiHand: [spell]
    }));
    const pausing = res.actions.filter(a => a.type === 'CAST_SPELL' || a.type === 'ACTIVATE_ABILITY');
    expect(pausing.length).toBeLessThanOrEqual(1);
  });

  it('every action it emits passes the validator', () => {
    const eng = engine();
    const state = baseState({ aiBattlefield: [eng], aiHand: [] });
    generateDummyActions(state).actions
      .filter(a => a.type !== 'PASS_PHASE')
      .forEach(a => expect(validateAiAction(state, a).ok).toBe(true));
  });
});
