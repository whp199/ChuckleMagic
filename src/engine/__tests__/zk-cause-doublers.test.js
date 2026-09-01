// 0.7.21 ZK — "If <a cause> causes a triggered ability of a permanent you
// control to trigger, that ability triggers an additional time."
//
// Panharmonicon (an artifact or creature entering), Teysa Karlov (a creature
// dying), Wulfgar of Icewind Dale (a creature attacking), Felix Five-Boots (a
// creature you control dealing combat damage to a player), Yarok (a permanent
// entering). The 0.5.1 trigger-count funnel (`extraTriggerTimes`, applied at
// every emission site) only knew the Throne, which keys on the LISTENER; this
// family keys on the EVENT, so the funnel receives the event now.

import { describe, it, expect } from 'vitest';
import { extraTriggerTimes, causeDoublerOf, hasReplacementEffect } from '../replacements';
import { enterBattlefield, applyMutations } from '../mutations';
import { emitEvent } from '../events';

const PANHARMONICON = (side) => ({ instanceId: `${side}_pan`, owner: side, name: 'Panharmonicon', typeLine: 'Artifact', counters: 0,
  rulesText: 'If an artifact or creature entering the battlefield causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.' });
const TEYSA = (side) => ({ instanceId: `${side}_teysa`, owner: side, name: 'Teysa Karlov', typeLine: 'Legendary Creature — Human Advisor', counters: 0, power: '2', toughness: '4',
  rulesText: 'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.\nCreature tokens you control have vigilance and lifelink.' });
const FELIX = { instanceId: 'player_felix', owner: 'player', name: 'Felix Five-Boots', typeLine: 'Legendary Creature — Ogre Rogue', counters: 0, power: '4', toughness: '4',
  rulesText: 'Menace, ward {2}\nIf a creature you control dealing combat damage to a player causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.' };
// Synthetic listeners, one per event, each a readable draw.
const enterDrawer = (side) => ({ instanceId: `${side}_ed`, owner: side, name: 'Enter Drawer', typeLine: 'Enchantment', counters: 0,
  rulesText: 'Whenever another creature you control enters, draw a card.' });
const dieDrawer = (side) => ({ instanceId: `${side}_dd`, owner: side, name: 'Die Drawer', typeLine: 'Enchantment', counters: 0,
  rulesText: 'Whenever a creature you control dies, draw a card.' });
const bear = (id, side) => ({ instanceId: `${side}_${id}`, owner: side, name: `Bear ${id}`, typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', counters: 0 });
const lib = (side, n) => Array.from({ length: n }, (_, i) => ({ instanceId: `${side}_lib${i}`, owner: side, name: `Card ${i}`, typeLine: 'Instant', rulesText: '' }));
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: lib('player', 6), aiLibrary: lib('ai', 6), playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], turnNumber: 4, activePlayer: 'player', ...over
});

describe('ZK — the reader', () => {
  it('keys each printing on its event and subject', () => {
    expect(causeDoublerOf(PANHARMONICON('player'))).toEqual({ event: 'etb', types: ['artifact', 'creature'], yours: false });
    expect(causeDoublerOf(TEYSA('player'))).toEqual({ event: 'dies', types: ['creature'], yours: false });
    expect(causeDoublerOf(FELIX)).toEqual({ event: 'combatDamageToPlayer', types: ['creature'], yours: true });
    expect(causeDoublerOf({ rulesText: 'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.' })).toBeNull();
    expect(hasReplacementEffect(PANHARMONICON('player'))).toBe(true);
  });
  it('extraTriggerTimes counts a doubler only for its event, on its own side', () => {
    const s = state({ playerBattlefield: [PANHARMONICON('player'), enterDrawer('player')] });
    const etb = { type: 'etb', controller: 'player', subject: bear('a', 'player') };
    expect(extraTriggerTimes(s, enterDrawer('player'), 'player', etb)).toBe(1);
    expect(extraTriggerTimes(s, enterDrawer('player'), 'player', { ...etb, type: 'dies' })).toBe(0);
    expect(extraTriggerTimes(s, enterDrawer('player'), 'player', { ...etb, subject: { ...bear('l', 'player'), typeLine: 'Land' } })).toBe(0);
    expect(extraTriggerTimes(s, enterDrawer('ai'), 'ai', etb)).toBe(0);
    expect(extraTriggerTimes(s, enterDrawer('player'), 'player', null)).toBe(0);
  });
});

describe('ZK — on the bus', () => {
  it('Panharmonicon: a creature entering makes the enters trigger draw twice; without it, once', () => {
    const withIt = enterBattlefield(state({ playerBattlefield: [PANHARMONICON('player'), enterDrawer('player')] }), bear('a', 'player'), 'player', {});
    expect(withIt.playerHand).toHaveLength(2);
    expect(withIt.logHistory.join('\n')).toMatch(/"Enter Drawer" triggers an additional time/);
    const without = enterBattlefield(state({ playerBattlefield: [enterDrawer('player')] }), bear('a', 'player'), 'player', {});
    expect(without.playerHand).toHaveLength(1);
  });
  it('Teysa doubles a death trigger and leaves an enters trigger alone', () => {
    const s = state({ playerBattlefield: [TEYSA('player'), dieDrawer('player'), enterDrawer('player'), bear('a', 'player')] });
    const died = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'player_a', to: 'graveyard' }], 'player', {});
    expect(died.playerHand).toHaveLength(2);
    const entered = enterBattlefield(s, bear('b', 'player'), 'player', {});
    expect(entered.playerHand).toHaveLength(1);
  });
  it('the opponent\'s Panharmonicon does not double my triggers', () => {
    const s = enterBattlefield(state({ aiBattlefield: [PANHARMONICON('ai')], playerBattlefield: [enterDrawer('player')] }), bear('a', 'player'), 'player', {});
    expect(s.playerHand).toHaveLength(1);
  });
  it('Felix doubles only a creature YOU control connecting', () => {
    const drawer = { instanceId: 'player_cd', owner: 'player', name: 'Connect Drawer', typeLine: 'Enchantment', counters: 0,
      rulesText: 'Whenever a creature you control deals combat damage to a player, draw a card.' };
    const s = state({ playerBattlefield: [FELIX, drawer, bear('a', 'player')] });
    const mine = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'player', subject: bear('a', 'player'), payload: { damage: 2 } }, {});
    expect(mine.state.playerHand).toHaveLength(2);
  });
});
