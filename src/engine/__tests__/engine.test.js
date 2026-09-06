import { describe, it, expect } from 'vitest';
import { applyMutations, enterBattlefield, fireUpkeepEndTriggers } from '../mutations';
import { resolveScriptedItem, resolveWithFallback } from '../resolution';
import { matchEffect, getEffectTargetSpec } from '../effects';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `c_${name.replace(/\W/g, '')}_${Math.random().toString(36).slice(2, 6)}`,
  name,
  typeLine: over.typeLine || 'Instant',
  rulesText: over.rulesText || '',
  power: over.power ?? null,
  toughness: over.toughness ?? null,
  cmc: over.cmc ?? 2,
  counters: 0,
  tapped: false,
  ...over
});

const stackItem = (c, controller = 'player', over = {}) => ({
  instanceId: `stack_${c.instanceId}`,
  card: c,
  controller,
  targetCardId: null,
  countered: false,
  ...over
});

const baseState = (over = {}) => ({
  playerLibrary: [], playerHand: [], playerBattlefield: [], playerGraveyard: [], playerExile: [],
  aiLibrary: [], aiHand: [], aiBattlefield: [], aiGraveyard: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  stack: [],
  logHistory: [],
  ...over
});

describe('effects registry matching', () => {
  it('matches the migrated whitelist cards', () => {
    ['Counterspell', 'Cultivate', 'Brainstorm', 'Whelming Wave', 'Beast Within',
      'Putrefy', 'Abrupt Decay', 'Heroic Intervention', 'Overwhelming Stampede',
      'Elvish Promenade'].forEach(name => {
      expect(matchEffect(card(name)), name).toBeTruthy();
    });
    expect(matchEffect(card('Lightning Bolt'))).toBeNull();
    expect(matchEffect({ ...card('Cultivate'), isTrigger: true })).toBeNull();
  });

  it('exposes target specs for removal', () => {
    expect(getEffectTargetSpec(card('Beast Within'))).toBeTruthy();
    expect(getEffectTargetSpec(card('Putrefy')).legal(card('Bear', { typeLine: 'Creature — Bear' }))).toBe(true);
    expect(getEffectTargetSpec(card('Putrefy')).legal(card('Forest', { typeLine: 'Basic Land — Forest' }))).toBe(false);
    expect(getEffectTargetSpec(card('Abrupt Decay')).legal(card('Big', { typeLine: 'Creature', cmc: 5 }))).toBe(false);
  });
});

describe('resolveScriptedItem', () => {
  it('fizzles countered spells to the graveyard', () => {
    const spell = card('Cultivate', { typeLine: 'Sorcery' });
    const item = stackItem(spell, 'player', { countered: true });
    const result = resolveScriptedItem(baseState({ stack: [item] }), item);
    expect(result.handled).toBe(true);
    expect(result.state.stack).toHaveLength(0);
    expect(result.state.playerGraveyard.map(c => c.name)).toEqual(['Cultivate']);
  });

  it('counterspell counters the spell beneath it', () => {
    const threat = stackItem(card('Shipbreaker Kraken', { typeLine: 'Creature — Kraken' }), 'ai');
    const counter = stackItem(card('Counterspell'), 'player');
    const state = baseState({ stack: [threat, counter] });
    const result = resolveScriptedItem(state, counter);
    expect(result.handled).toBe(true);
    const remaining = result.state.stack;
    expect(remaining).toHaveLength(0);
    expect(result.state.aiGraveyard).toHaveLength(1);
    // The counterspell itself went to the graveyard (fallback placement)
    expect(result.state.playerGraveyard.map(c => c.name)).toEqual(['Counterspell']);
  });

  it('player ramp search yields a search request without mutating', () => {
    const spell = card('Cultivate', { typeLine: 'Sorcery' });
    const item = stackItem(spell, 'player');
    const result = resolveScriptedItem(baseState({ stack: [item] }), item);
    expect(result.handled).toBe(true);
    expect(result.requests?.[0].type).toBe('search');
    expect(result.state).toBeUndefined();
  });

  it('AI ramp search moves a basic to the battlefield tapped and shuffles', () => {
    const forest = card('Forest', { typeLine: 'Basic Land — Forest' });
    const spell = card('Rampant Growth', { typeLine: 'Sorcery' });
    const item = stackItem(spell, 'ai');
    const state = baseState({ stack: [item], aiLibrary: [forest] });
    const result = resolveScriptedItem(state, item);
    expect(result.handled).toBe(true);
    expect(result.state.aiBattlefield.map(c => c.name)).toEqual(['Forest']);
    expect(result.state.aiBattlefield[0].tapped).toBe(true);
    expect(result.state.aiLibrary).toHaveLength(0);
    expect(result.state.aiGraveyard.map(c => c.name)).toEqual(['Rampant Growth']);
  });

  it('AI brainstorm draws 3 and puts 2 back on top', () => {
    const library = ['A', 'B', 'C', 'D'].map(n => card(n, { typeLine: 'Sorcery', cmc: 9 }));
    const spell = card('Brainstorm');
    const item = stackItem(spell, 'ai');
    const state = baseState({ stack: [item], aiLibrary: library });
    const result = resolveScriptedItem(state, item);
    expect(result.handled).toBe(true);
    // 4 - 3 drawn + 2 back = 3 in library; hand net +1
    expect(result.state.aiLibrary).toHaveLength(3);
    expect(result.state.aiHand).toHaveLength(1);
  });

  it('whelming wave bounces non-sea-monsters on both sides', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const kraken = card('Kraken', { typeLine: 'Creature — Kraken' });
    const token = card('Elf Warrior', { typeLine: 'Token Creature — Elf Warrior', isToken: true });
    const spell = card('Whelming Wave', { typeLine: 'Sorcery' });
    const item = stackItem(spell, 'ai');
    const state = baseState({
      stack: [item],
      playerBattlefield: [bear, token],
      aiBattlefield: [kraken]
    });
    const result = resolveScriptedItem(state, item);
    expect(result.state.playerBattlefield).toHaveLength(0);
    expect(result.state.aiBattlefield.map(c => c.name)).toEqual(['Kraken']);
    expect(result.state.playerHand.map(c => c.name)).toEqual(['Bear']); // token dissolved
  });

  it('beast within destroys the stored target and grants a Beast', () => {
    const land = card('Command Tower', { typeLine: 'Land' });
    const spell = card('Beast Within');
    const item = stackItem(spell, 'player', { targetCardId: land.instanceId });
    const state = baseState({ stack: [item], aiBattlefield: [land] });
    const result = resolveScriptedItem(state, item);
    expect(result.state.aiBattlefield.some(c => c.name === 'Command Tower')).toBe(false);
    expect(result.state.aiBattlefield.some(c => (c.name || '').toLowerCase().includes('beast'))).toBe(true);
    expect(result.state.aiGraveyard.map(c => c.name)).toContain('Command Tower');
  });

  it('heroic intervention grants hexproof/indestructible flags', () => {
    const bear = card('Bear', { typeLine: 'Creature — Bear' });
    const spell = card('Heroic Intervention');
    const item = stackItem(spell, 'player');
    const state = baseState({ stack: [item], playerBattlefield: [bear] });
    const result = resolveScriptedItem(state, item);
    const buffed = result.state.playerBattlefield[0];
    expect(buffed.hexproof).toBe(true);
    expect(buffed.indestructible).toBe(true);
  });

  it('overwhelming stampede buffs by greatest power', () => {
    const big = card('Big', { typeLine: 'Creature', power: '5', toughness: '5' });
    const small = card('Small', { typeLine: 'Creature', power: '1', toughness: '1' });
    const spell = card('Overwhelming Stampede', { typeLine: 'Sorcery' });
    const item = stackItem(spell, 'player');
    const state = baseState({ stack: [item], playerBattlefield: [big, small] });
    const result = resolveScriptedItem(state, item);
    result.state.playerBattlefield.forEach(c => {
      expect(c.tempPower).toBe(5);
      expect(c.hasTrampleStatus).toBe(true);
    });
  });

  it('plain permanents enter the battlefield and fire registry ETBs', () => {
    const forest1 = card('Forest', { typeLine: 'Basic Land — Forest' });
    const avenger = card('Avenger of Zendikar', { typeLine: 'Creature — Elemental' });
    const item = stackItem(avenger, 'player');
    const state = baseState({ stack: [item], playerBattlefield: [forest1] });
    const result = resolveScriptedItem(state, item);
    expect(result.handled).toBe(true);
    expect(result.state.playerBattlefield.some(c => c.name === 'Avenger of Zendikar')).toBe(true);
    // one Plant per land
    expect(result.state.playerBattlefield.filter(c => (c.name || '').includes('Plant'))).toHaveLength(1);
  });

  it('returns handled:false for unknown non-permanents and triggers', () => {
    const item = stackItem(card('Lightning Bolt'), 'ai');
    expect(resolveScriptedItem(baseState({ stack: [item] }), item).handled).toBe(false);
    const trig = stackItem(card('X ETB Trigger', { isTrigger: true, typeLine: 'Triggered Ability' }), 'ai');
    expect(resolveScriptedItem(baseState({ stack: [trig] }), trig).handled).toBe(false);
  });
});

describe('resolveWithFallback', () => {
  it('places permanents on the battlefield and spells in the graveyard', () => {
    const creature = card('Bear', { typeLine: 'Creature — Bear' });
    const item = stackItem(creature, 'ai');
    const next = resolveWithFallback(baseState({ stack: [item] }), item);
    expect(next.aiBattlefield.map(c => c.name)).toEqual(['Bear']);

    const spell = stackItem(card('Lightning Bolt'), 'player');
    const next2 = resolveWithFallback(baseState({ stack: [spell] }), spell);
    expect(next2.playerGraveyard.map(c => c.name)).toEqual(['Lightning Bolt']);
  });
});

describe('applyMutations extensions', () => {
  it('COUNTER_STACK_ITEM immediately removes the spell to its owner’s graveyard', () => {
    const item = stackItem(card('Cultivate', { typeLine: 'Sorcery' }), 'ai');
    const next = applyMutations(baseState({ stack: [item] }),
      [{ type: 'COUNTER_STACK_ITEM', stackItemId: item.instanceId }], 'player', {});
    expect(next.stack).toHaveLength(0);
    expect(next.aiGraveyard.map(c=>c.name)).toEqual(['Cultivate']);
  });

  it('GRANT_TEMP applies buffs and flags to listed cards only', () => {
    const a = card('A', { typeLine: 'Creature' });
    const b = card('B', { typeLine: 'Creature' });
    const next = applyMutations(baseState({ playerBattlefield: [a, b] }),
      [{ type: 'GRANT_TEMP', cardIds: [a.instanceId], tempPower: 2, tempToughness: 2, flags: ['indestructible'] }],
      'player', {});
    expect(next.playerBattlefield[0].tempPower).toBe(2);
    expect(next.playerBattlefield[0].indestructible).toBe(true);
    expect(next.playerBattlefield[1].tempPower || 0).toBe(0);
  });

  it('MOVE_CARD never files a resolving trigger/ability into a zone', () => {
    // Regression: an enactor MOVE_CARD on a combat trigger dropped the
    // (physically non-existent) trigger card into the graveyard.
    const trig = { instanceId: 'trg1', name: 'Nightveil Combat Trigger', typeLine: 'Triggered Ability', isTrigger: true };
    const state = baseState({ stack: [{ instanceId: 'si1', card: trig, controller: 'player', isTrigger: true }] });
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: 'trg1', to: 'graveyard' }], 'player', {});
    expect(next.playerGraveyard).toHaveLength(0);
    expect(next.aiGraveyard).toHaveLength(0);
    expect(next.stack).toHaveLength(0);
  });

  it('enterBattlefield fires landfall for lands', () => {
    const aesi = card('Aesi, Tyrant of Gyre Strait', { typeLine: 'Legendary Creature — Serpent' });
    const island = card('Island', { typeLine: 'Basic Land — Island' });
    const library = [card('Top', { typeLine: 'Sorcery' })];
    const state = baseState({ aiBattlefield: [aesi], aiLibrary: library, aiHand: [] });
    const next = enterBattlefield(state, island, 'ai', {});
    // Aesi landfall: AI draws a card
    expect(next.aiHand).toHaveLength(1);
    expect(next.aiBattlefield.some(c => c.name === 'Island')).toBe(true);
  });
});

describe('phase-trigger matching (N4)', () => {
  it('matches "the enchanted player\'s upkeep" phrasing and stacks it', () => {
    const curse = card('Curse of Unbinding', {
      typeLine: 'Enchantment — Aura Curse',
      rulesText: "At the beginning of the enchanted player's upkeep, that player mills a card."
    });
    const { stacked } = fireUpkeepEndTriggers(baseState({ playerBattlefield: [curse] }), 'upkeep', 'player', {});
    expect(stacked).toContain('Curse of Unbinding');
  });

  it('an unknown "your upkeep" trigger goes on the stack (not silently dropped)', () => {
    const sen = card('Sen Triplets', {
      typeLine: 'Legendary Artifact Creature — Human Wizard',
      rulesText: 'At the beginning of your upkeep, choose target opponent. This turn, that player plays with their hand revealed and can\'t cast spells or activate abilities.'
    });
    const { state, stacked } = fireUpkeepEndTriggers(baseState({ playerBattlefield: [sen] }), 'upkeep', 'player', {});
    expect(stacked).toContain('Sen Triplets');
    expect(state.stack.length).toBe(1);
  });
});

describe('interactive land entry (N5 via enterBattlefield)', () => {
  it('a scry land entering under the player emits a scrySurveil request and enters tapped', () => {
    const temple = card('Temple of Enlightenment', {
      typeLine: 'Land',
      rulesText: 'Temple of Enlightenment enters the battlefield tapped. When Temple of Enlightenment enters, scry 1.'
    });
    const next = enterBattlefield(baseState(), temple, 'player', {});
    const onField = next.playerBattlefield.find(c => c.name === 'Temple of Enlightenment');
    expect(onField).toBeTruthy();
    expect(onField.tapped).toBe(true);
    expect((next.pendingLandRequests || [])[0]?.type).toBe('scrySurveil');
    expect((next.pendingLandRequests || [])[0]?.mode).toBe('scry');
    // Regression: the entry text must NOT also stack a generic ETB trigger —
    // the landEntry engine owns this land's entry behavior.
    expect(next.stack).toHaveLength(0);
  });
});
