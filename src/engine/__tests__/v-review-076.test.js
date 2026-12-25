// 0.7.6 review follow-through — six defects the whole-diff pass found, each
// executably confirmed against the real modules before it was fixed.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, needsVariableTargets } from '../abilities';
import { graveyardTargetSpec, zoneTargetCandidates } from '../zoneTargets';
import { matchEffect, getEffectTargetSpec } from '../effects';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import {resolveScriptedItem} from '../resolution';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `vr_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Human', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 2, toughness: over.toughness ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

describe('review — a variable-target ABILITY does not make its card uncastable', () => {
  it('Perpetual Timepiece stays castable (its clause is an activated ability)', () => {
    expect(needsVariableTargets(card('Perpetual Timepiece', {
      typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{T}: Mill two cards.\n{2}, Exile this artifact: Shuffle any number of target cards from your graveyard into your library.'
    }))).toBe(false);
  });

  it('Ancient Brass Dragon stays castable (its clause is a trigger)', () => {
    expect(needsVariableTargets(card('Ancient Brass Dragon', {
      typeLine: 'Legendary Creature — Dragon',
      rulesText: 'Flying\nWhenever this creature deals combat damage to a player, roll a d20. Put any number of target creature cards with total mana value X or less from graveyards onto the battlefield under your control, where X is the result.'
    }))).toBe(false);
  });

  it('Launch the Fleet — the SPELL — is still refused', () => {
    expect(needsVariableTargets(card('Launch the Fleet', {
      typeLine: 'Sorcery', power: null, toughness: null,
      rulesText: 'Strive — This spell costs {1} more to cast for each target beyond the first.\nUntil end of turn, any number of target creatures each gain "Whenever this creature attacks, create a 1/1 white Soldier creature token that\'s tapped and attacking."'
    }))).toBe(true);
  });
});

describe('review — buildRemovalSpec reads whole words, and only refuses zone TARGETS', () => {
  it('"nonland permanent" is targetable again (Meteor Golem)', () => {
    const wrapper = {
      name: 'Meteor Golem Trigger', typeLine: 'Triggered Ability', isTrigger: true,
      instanceId: 'vr_mg_t', rulesText: 'When this creature enters, destroy target nonland permanent an opponent controls.',
      originalCard: card('Meteor Golem', { typeLine: 'Artifact Creature — Golem' })
    };
    const spec = getEffectTargetSpec(wrapper);
    expect(spec).toBeTruthy();
    expect(spec.legal(card('Grizzly Bears', { typeLine: 'Creature — Bear' }))).toBe(true);
    expect(spec.legal(card('Forest', { typeLine: 'Basic Land — Forest' }))).toBe(false);
  });

  // CR 115.1 — the target is a card in the graveyard, asked for there.
  it('a card in a zone is aimed at in that zone and is never a permanent (Izzet Chemister)', () => {
    const chemister = card('Izzet Chemister', { typeLine: 'Creature — Goblin Wizard', owner: 'ai', rulesText: 'Haste\n{R}, {T}: Exile target instant or sorcery card from your graveyard.' });
    const wrapper = { name: 'Chemister Ability', typeLine: 'Activated Ability', isAbility: true, instanceId: 'vr_ic_a', rulesText: 'Exile target instant or sorcery card from your graveyard.', originalCard: chemister };
    expect(getEffectTargetSpec(wrapper)).toBeNull();
    const spell = card('Divination', { typeLine: 'Sorcery', owner: 'ai' }), bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', owner: 'ai' });
    const spec = graveyardTargetSpec(compileAbilities(chemister).find(a => a.kind === 'activated'));
    expect(zoneTargetCandidates(baseState({ aiBattlefield: [chemister], aiGraveyard: [spell, bear] }), spec, 'ai').map(c => c.name)).toEqual(['Divination']);
  });
});

describe('review — a targeted trigger keeps its target prompt', () => {
  it('Reclamation Sage\'s ETB is NOT claimed by generic-removal', () => {
    const sage = card('Reclamation Sage', {
      typeLine: 'Creature — Elf Shaman',
      rulesText: 'When this creature enters, you may destroy target artifact or enchantment.'
    });
    const res = emitEvent(baseState({ playerBattlefield: [sage] }),
      { type: 'etb', controller: 'player', subject: sage }, {});
    const item = (res.state.stack || []).find(i => /Reclamation Sage/.test(i.card?.name || ''));
    expect(item).toBeTruthy();
    expect(matchEffect(item.card)?.id).not.toBe('generic-removal');
  });
});

describe('review — cardsExiled credits only the side that lost cards', () => {
  const LAELIA = 'Haste\nWhenever Laelia attacks, exile the top card of your library. You may play that card this turn.\nWhenever one or more cards are put into exile from your library and/or your graveyard, put a +1/+1 counter on Laelia.';
  it('a both-sides graveyard exile with one empty graveyard gives one counter', () => {
    const mine = card('Laelia, the Blade Reforged', { instanceId: 'vr_l1', typeLine: 'Legendary Creature — Spirit Warrior', rulesText: LAELIA });
    const theirs = card('Laelia, the Blade Reforged', { owner: 'ai', instanceId: 'vr_l2', typeLine: 'Legendary Creature — Spirit Warrior', rulesText: LAELIA });
    const state = baseState({
      playerBattlefield: [mine], aiBattlefield: [theirs],
      playerGraveyard: [card('Dead A', { instanceId: 'vr_da' }), card('Dead B', { instanceId: 'vr_db' })],
      aiGraveyard: []
    });
    const stacked = applyMutations(state, [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' }], 'player', {});
    expect(stacked.stack).toHaveLength(1);
    const next=resolveScriptedItem(stacked,stacked.stack[0]).state;
    const p = next.playerBattlefield.find(c => c.instanceId === 'vr_l1');
    const a = next.aiBattlefield.find(c => c.instanceId === 'vr_l2');
    expect(p.counters?.['+1/+1'] ?? p.counters).toBe(1);
    expect(a.counters?.['+1/+1'] ?? a.counters ?? 0).toBe(0);
  });
});

describe('review — a token entering respects a listener\'s TYPE restriction', () => {
  it('a Treasure token does not feed Marwyn\'s Elf trigger', () => {
    const marwyn = card('Marwyn, the Nurturer', {
      typeLine: 'Legendary Creature — Elf Druid',
      rulesText: 'Whenever another Elf you control enters, put a +1/+1 counter on Marwyn, the Nurturer.'
    });
    const next = applyMutations(baseState({ playerBattlefield: [marwyn] }), [{
      type: 'CREATE_TOKEN', controller: 'player', name: 'Treasure',
      typeLine: 'Token Artifact — Treasure', amount: 2, custom: true,
      rulesText: '{T}, Sacrifice this token: Add one mana of any color.'
    }], 'player', {});
    const after = next.playerBattlefield.find(c => c.instanceId === marwyn.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters ?? 0).toBe(0);
  });

  it('…but an Elf token still does', () => {
    const marwyn = card('Marwyn, the Nurturer', {
      typeLine: 'Legendary Creature — Elf Druid',
      rulesText: 'Whenever another Elf you control enters, put a +1/+1 counter on Marwyn, the Nurturer.'
    });
    const next = applyMutations(baseState({ playerBattlefield: [marwyn] }), [{
      type: 'CREATE_TOKEN', controller: 'player', name: 'Elf Warrior',
      typeLine: 'Token Creature — Elf Warrior', power: 1, toughness: 1, amount: 2, custom: true
    }], 'player', {});
    const after = next.playerBattlefield.find(c => c.instanceId === marwyn.instanceId);
    expect(after.counters?.['+1/+1'] ?? after.counters).toBe(2);
  });
});
