// 0.3.0 R4 — compiled triggered abilities.
//
// triggers.js's named entries become exact OVERRIDES; a card's own oracle text
// supplies the rest. The rung sits between them and the enactor, so anything
// unreadable still falls through exactly as before — silence is the safe
// answer, and the token guards below are where that principle earns its keep.

import { describe, it, expect } from 'vitest';
import {
  triggerEventOf, triggerScopeOf, triggerMatches,
  matchTriggeredAbilities, compiledTriggerMutations
} from '../abilityTriggers';
import { compileAbilities, parseTokenSpec } from '../abilities';
import { emitEvent } from '../events';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Human',
  manaCost: over.manaCost ?? '{1}',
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
  playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

const trig = (c) => compileAbilities(c).find(a => a.kind === 'triggered');

describe('R4 — reading the trigger condition', () => {
  it('maps conditions to event kinds, most specific first', () => {
    expect(triggerEventOf('Whenever a land enters the battlefield under your control')).toBe('landfall');
    expect(triggerEventOf('At the beginning of your upkeep')).toBe('upkeep');
    expect(triggerEventOf('At the beginning of each end step')).toBe('endStep');
    expect(triggerEventOf('Whenever Lathril deals combat damage to a player')).toBe('combatDamageToPlayer');
    expect(triggerEventOf('Whenever another creature you control dies')).toBe('dies');
    expect(triggerEventOf('Whenever an opponent casts a spell')).toBe('cast');
    expect(triggerEventOf('Whenever Hero of Bladehold attacks')).toBe('attack');
    expect(triggerEventOf('When this creature enters')).toBe('etb');
    expect(triggerEventOf('Whenever the moon is gibbous')).toBeNull();
  });

  it('reads whose events a condition listens to', () => {
    const c = card('Aesi, Tyrant of Gyre Strait');
    expect(triggerScopeOf('Whenever an opponent casts a spell', c)).toBe('opponent');
    expect(triggerScopeOf('Whenever another creature you control dies', c)).toBe('ownSide');
    expect(triggerScopeOf('Whenever a creature dies', c)).toBe('any');
    // Short-name self reference: "Aesi" for "Aesi, Tyrant of Gyre Strait"
    expect(triggerScopeOf('When Aesi enters', c)).toBe('self');
    expect(triggerScopeOf('When Aesi, Tyrant of Gyre Strait enters', c)).toBe('self');
  });

  it('splits the condition at the right comma despite a comma in the card name', () => {
    // "Whenever Lathril, Blade of the Elves deals combat damage to a player, …"
    // must not split after "Whenever Lathril".
    const lathril = card('Lathril, Blade of the Elves', {
      rulesText: 'Whenever Lathril, Blade of the Elves deals combat damage to a player, you gain 2 life.'
    });
    const ability = trig(lathril);
    expect(ability.trigger).toBe('Whenever Lathril, Blade of the Elves deals combat damage to a player');
    expect(ability.effectText).toBe('you gain 2 life.');
    expect(triggerEventOf(ability.trigger)).toBe('combatDamageToPlayer');
  });
});

describe('R4 — scoping decides who fires', () => {
  const listener = card('Watcher', { instanceId: 'w1' });
  const theirs = card('Their Bear', { instanceId: 'x1', typeLine: 'Creature — Bear' });
  const mine = card('My Bear', { instanceId: 'm1', typeLine: 'Creature — Bear' });

  it('"you control" fires only on your own side', () => {
    const c = card('Watcher', {
      instanceId: 'w1', rulesText: 'Whenever another creature you control dies, you gain 1 life.'
    });
    const ability = trig(c);
    expect(triggerMatches(ability, c, 'dies', {
      controller: 'player', subjectController: 'player', subject: mine
    })).toBe(true);
    expect(triggerMatches(ability, c, 'dies', {
      controller: 'player', subjectController: 'ai', subject: theirs
    })).toBe(false);
  });

  it('"an opponent" fires only on the other side — the generic Rhystic shape', () => {
    const c = card('Nosy Wizard', {
      instanceId: 'n1', rulesText: 'Whenever an opponent casts a spell, draw a card.'
    });
    const ability = trig(c);
    expect(triggerMatches(ability, c, 'cast', {
      controller: 'player', subjectController: 'ai', subject: theirs
    })).toBe(true);
    expect(triggerMatches(ability, c, 'cast', {
      controller: 'player', subjectController: 'player', subject: mine
    })).toBe(false);
  });

  it('"another" excludes the listener itself', () => {
    const c = card('Watcher', {
      instanceId: 'w1', rulesText: 'Whenever another creature dies, you gain 1 life.'
    });
    const ability = trig(c);
    expect(triggerMatches(ability, c, 'dies', {
      controller: 'player', subjectController: 'player', subject: listener
    })).toBe(false);
    expect(triggerMatches(ability, c, 'dies', {
      controller: 'player', subjectController: 'player', subject: mine
    })).toBe(true);
  });

  it('a subject type word gates the subject', () => {
    const c = card('Land Watcher', {
      instanceId: 'l1', rulesText: 'Whenever another creature dies, you gain 1 life.'
    });
    const ability = trig(c);
    const forest = card('Forest', { instanceId: 'f1', typeLine: 'Basic Land — Forest' });
    expect(triggerMatches(ability, c, 'dies', {
      controller: 'player', subjectController: 'player', subject: forest
    })).toBe(false);
  });

  it('a self trigger only fires for its own card', () => {
    const c = card('Selfish', {
      instanceId: 's1', rulesText: 'When Selfish dies, you gain 3 life.'
    });
    const ability = trig(c);
    expect(triggerMatches(ability, c, 'dies', { controller: 'player', subject: c })).toBe(true);
    expect(triggerMatches(ability, c, 'dies', { controller: 'player', subject: mine })).toBe(false);
  });

  it('the wrong event never matches', () => {
    const c = card('Drawer', { instanceId: 'd1', rulesText: 'When Drawer enters, draw a card.' });
    expect(matchTriggeredAbilities(c, 'etb', { controller: 'player', subject: c })).toHaveLength(1);
    expect(matchTriggeredAbilities(c, 'dies', { controller: 'player', subject: c })).toHaveLength(0);
  });
});

describe('R4 — token clauses we refuse to compile', () => {
  it('parses a plain token with power, toughness, subtype and keywords', () => {
    expect(parseTokenSpec('create a 2/2 blue Drake creature token with flying')).toMatchObject({
      amount: 1, power: 2, toughness: 2, subtype: 'Drake', color: 'blue', keywords: 'flying'
    });
    expect(parseTokenSpec('create two 1/1 white Soldier creature tokens')).toMatchObject({
      amount: 2, power: 1, toughness: 1, subtype: 'Soldier'
    });
  });

  it('refuses a token with no subtype rather than naming one "1/1"', () => {
    expect(parseTokenSpec('create a 1/1 token')).toBeNull();
  });

  it('carries a printed token name through (Koma\'s Coil)', () => {
    // Koma, Cosmos Serpent — real Scryfall wording
    expect(parseTokenSpec("create a 3/3 blue Serpent creature token named Koma's Coil")).toMatchObject({
      amount: 1, power: 3, toughness: 3, subtype: 'Serpent', color: 'blue', name: "Koma's Coil"
    });
  });

  it('a named token with a rider the applier cannot honour still refuses', () => {
    expect(parseTokenSpec("create a 3/3 blue Serpent creature token named Koma's Coil that's tapped")).toBeNull();
  });

  it('refuses riders the applier cannot honour', () => {
    // Hero of Bladehold — tokens arrive tapped and attacking
    expect(parseTokenSpec('create two 1/1 white Soldier creature tokens that are tapped and attacking')).toBeNull();
    // Scute Swarm — a copy, not a vanilla token
    expect(parseTokenSpec("create a token that's a copy of Scute Swarm")).toBeNull();
  });

  it('refuses a clause creating two DIFFERENT tokens', () => {
    // Wurmcoil Engine — deathtouch half and lifelink half
    expect(parseTokenSpec(
      'create a 3/3 colorless Phyrexian Wurm artifact creature token with deathtouch and a 3/3 colorless Phyrexian Wurm artifact creature token with lifelink'
    )).toBeNull();
  });

  // EDHREC cluster 154 — the sentence is read one level up, as a group of
  // two tokens (parseTokenSpec alone still refuses it, above), so Wurmcoil's
  // trigger mints both Wurms.
  it('the two-token sentence is read as a group, so Wurmcoil mints both Wurms', () => {
    const wurmcoil = card('Wurmcoil Engine', {
      instanceId: 'wc1', typeLine: 'Artifact Creature — Phyrexian Wurm',
      rulesText: 'Deathtouch, lifelink\nWhen Wurmcoil Engine dies, create a 3/3 colorless Phyrexian Wurm artifact creature token with deathtouch and a 3/3 colorless Phyrexian Wurm artifact creature token with lifelink.'
    });
    const minted = compiledTriggerMutations(wurmcoil, 'dies', {
      controller: 'player', subjectController: 'player', subject: wurmcoil
    }).filter(m => m.type === 'CREATE_TOKEN');
    expect(minted.map(m => m.rulesText).sort()).toEqual([
      '3/3 colorless Phyrexian Wurm creature token with deathtouch.', '3/3 colorless Phyrexian Wurm creature token with lifelink.']);
  });
});

describe('R4 — end to end through the event bus', () => {
  it('closes the backlog item: a generic opponent-cast trigger now works', () => {
    // Previously only Rhystic Study worked, via a hand-written registry entry.
    const wizard = card('Nosy Wizard', {
      instanceId: 'n1', typeLine: 'Creature — Human Wizard',
      rulesText: 'Whenever an opponent casts a spell, draw a card.'
    });
    const state = baseState({
      playerBattlefield: [wizard],
      playerLibrary: [card('Top', { typeLine: 'Sorcery' })],
      activePlayer: 'ai'
    });
    const spell = card('AI Spell', { instanceId: 'sp1', typeLine: 'Sorcery' });
    const res = emitEvent(state, { type: 'cast', controller: 'ai', subject: spell }, {});
    expect(res.fired).toContain('Nosy Wizard');
    expect(res.state.playerHand).toHaveLength(1);
    expect(res.state.stack).toHaveLength(0); // no enactor round-trip
  });

  it('does not fire that trigger on its own controller\'s cast', () => {
    const wizard = card('Nosy Wizard', {
      instanceId: 'n1', typeLine: 'Creature — Human Wizard',
      rulesText: 'Whenever an opponent casts a spell, draw a card.'
    });
    const state = baseState({ playerBattlefield: [wizard], playerLibrary: [card('Top')] });
    const spell = card('My Spell', { instanceId: 'sp2', typeLine: 'Sorcery' });
    const res = emitEvent(state, { type: 'cast', controller: 'player', subject: spell }, {});
    expect(res.fired).not.toContain('Nosy Wizard');
    expect(res.state.playerHand).toHaveLength(0);
  });

  it('a named registry entry still wins over the compiled rung', () => {
    // Blood Artist's registry entry drains for 1 and gains 1; the compiled
    // rung must not also fire and double it.
    const artist = card('Blood Artist', {
      instanceId: 'ba1', typeLine: 'Creature — Vampire',
      rulesText: 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const victim = card('Bear', { instanceId: 'v1', typeLine: 'Creature — Bear' });
    const state = baseState({ playerBattlefield: [artist], aiBattlefield: [] });
    const res = emitEvent(state, {
      type: 'dies', controller: 'player', subject: victim
    }, {});
    expect(res.fired).toContain('Blood Artist');
    expect(res.state.aiLife).toBe(39);
    expect(res.state.playerLife).toBe(41);
  });

  it('an unreadable trigger still goes to the enactor', () => {
    const weird = card('Inscrutable Idol', {
      instanceId: 'ii1', typeLine: 'Artifact',
      rulesText: 'At the beginning of your upkeep, do something entirely novel.'
    });
    const state = baseState({ playerBattlefield: [weird] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.stacked).toContain('Inscrutable Idol');
    expect(res.state.stack).toHaveLength(1);
  });

  it('an upkeep draw-and-drain resolves with no enactor', () => {
    const arena = card('Bleak Archive', {
      instanceId: 'bk1', typeLine: 'Enchantment', power: null, toughness: null,
      rulesText: 'At the beginning of your upkeep, you lose 1 life.'
    });
    const state = baseState({ playerBattlefield: [arena] });
    const res = emitEvent(state, { type: 'upkeep', controller: 'player' }, {});
    expect(res.fired).toContain('Bleak Archive');
    expect(res.state.playerLife).toBe(39);
    expect(res.state.stack).toHaveLength(0);
  });
});
