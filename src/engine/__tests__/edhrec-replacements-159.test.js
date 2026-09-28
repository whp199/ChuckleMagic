// EDHREC cluster 159 — counter, token and entry-counter replacements: Winding
// Constrictor (every kind, and the controller as a player), Benevolent Hydra
// ("another"), Primal Vigor (every player's tokens and creatures), Lae'zel
// (the putter, on their own permanents or themselves), Vorinclex's halving of
// an opponent's counters, Chatterfang's "that many" Squirrels, Stridehangar
// Automaton's extra Thopter, Divine Visitation's Angels, and the "enters with
// an additional +1/+1 counter" family printed on another permanent (Giada,
// Arwen, Renata, Dragonstorm Globe, Grumgully). Every oracle string is real
// Scryfall text (fixtures/edhrec-replacements-159.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-replacements-159.json';
import { fourSeatState, perm } from './deckd.fixture';
import { applyMutations, enterBattlefield } from '../mutations';
import { collectReplacements, hasReplacementEffect, entryCounterGrantOf } from '../replacements';
import { playerCountersOf } from '../playerCounters';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { tokensData: {} };
const mutate = (s, muts, side = 'player') => applyMutations(s, muts, side, ctx);
const counter = (cardId, amount = 1, counterType = '+1/+1') => ({ type: 'ADD_COUNTER', cardId, amount, counterType });
const countersOn = (s, id) => Object.values(s).filter(Array.isArray).flat().find(c => c?.instanceId === id)?.counters || {};
const goat = (controller, amount = 1) => ({ type: 'CREATE_TOKEN', controller, amount, name: 'Goat Token', typeLine: 'Token Creature — Goat', power: '0', toughness: '1', color: 'white' });
const treasure = (controller, amount = 1) => ({ type: 'CREATE_TOKEN', controller, amount, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', power: null, toughness: null, color: null });
const tokensOf = (s, side) => (s[`${side}Battlefield`] || []).filter(c => c.isToken).map(c => c.name.replace(/ Token$/, '')).sort();
const enter = (s, c, side) => { const r = enterBattlefield(s, c, side, {}); return r.state ?? r; };

describe('the sentence readers', () => {
  it('own every line of the family', () => {
    for (const name of ['Winding Constrictor', 'Primal Vigor', 'Lae\'zel, Vlaakith\'s Champion', 'Chatterfang, Squirrel General',
      'Stridehangar Automaton', 'Divine Visitation', 'Giada, Font of Hope', 'Arwen, Weaver of Hope', 'Renata, Called to the Hunt',
      'Dragonstorm Globe', 'Benevolent Hydra', 'Grumgully, the Generous']) {
      const c = card(name, 'player');
      const lines = c.rulesText.split('\n').filter(line => /would|enters with an additional|additional \+1\/\+1 counters/i.test(line) && !/^This creature enters with X/i.test(line));
      expect(lines.length, name).toBeGreaterThan(0);
      lines.forEach(line => expect(hasReplacementEffect({ ...c, rulesText: line }), `${name}: ${line}`).toBe(true));
    }
    const vorinclex = card('Vorinclex, Monstrous Raider', 'player');
    expect(hasReplacementEffect({ ...vorinclex, rulesText: vorinclex.rulesText.split('\n')[2] })).toBe(true);
  });
  it('reads the entry grants and refuses a subject that is no creature type', () => {
    expect(entryCounterGrantOf('Each other Angel you control enters with an additional +1/+1 counter on it for each Angel you already control.'))
      .toMatchObject({ other: true, type: 'angel', perType: 'angel' });
    expect(entryCounterGrantOf('Each other creature you control enters with a number of additional +1/+1 counters on it equal to Arwen\'s toughness.'))
      .toMatchObject({ other: true, type: null, stat: 'toughness' });
    expect(entryCounterGrantOf('Each Dragon you control enters with an additional +1/+1 counter on it.')).toMatchObject({ other: false, type: 'dragon' });
    expect(entryCounterGrantOf('Each other non-Human creature you control enters with an additional +1/+1 counter on it.')).toMatchObject({ type: 'human', nonType: true });
    expect(entryCounterGrantOf('Each other artifact you control enters with an additional +1/+1 counter on it.')).toBe(null);
    expect(entryCounterGrantOf('Each other creature you control enters with a number of additional +1/+1 counters on it.')).toBe(null);
  });
});

describe('counter replacements', () => {
  it('Winding Constrictor: one more of every kind on an artifact or creature you control, and on its controller', () => {
    const snake = card('Winding Constrictor', 'player'), bear = card('Grizzly Bears', 'player'), theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [snake, bear], aiBattlefield: [theirs] });
    expect(countersOn(mutate(s, [counter(bear.instanceId)]), bear.instanceId)).toEqual({ '+1/+1': 2 });
    // Every kind: a -1/-1 counter on the 2/3 Constrictor itself becomes two.
    expect(countersOn(mutate(s, [counter(snake.instanceId, 1, '-1/-1')]), snake.instanceId)['-1/-1']).toBe(2);
    expect(countersOn(mutate(s, [counter(theirs.instanceId)]), theirs.instanceId)).toEqual({ '+1/+1': 1 });
    const own = mutate(s, [{ type: 'ADD_PLAYER_COUNTER', target: 'player', counterType: 'experience', amount: 1 }]);
    expect(playerCountersOf(own, 'player').experience).toBe(2);
    const poison = mutate(s, [{ type: 'ADD_PLAYER_COUNTER', target: 'ai', counterType: 'poison', amount: 1 }]);
    expect(playerCountersOf(poison, 'ai').poison).toBe(1);
  });
  it('Winding Constrictor and Hardened Scales stack additively: one counter becomes three', () => {
    const bear = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Winding Constrictor', 'player'), card('Hardened Scales', 'player'), bear] });
    expect(countersOn(mutate(s, [counter(bear.instanceId)]), bear.instanceId)).toEqual({ '+1/+1': 3 });
  });
  it('Benevolent Hydra: another creature, not itself', () => {
    const hydra = card('Benevolent Hydra', 'player'), bear = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [hydra, bear] });
    expect(countersOn(mutate(s, [counter(bear.instanceId, 2)]), bear.instanceId)).toEqual({ '+1/+1': 3 });
    expect(countersOn(mutate(s, [counter(hydra.instanceId, 2)]), hydra.instanceId)).toEqual({ '+1/+1': 2 });
  });
  it('Primal Vigor: every player\'s tokens and every creature\'s +1/+1 counters, and nothing else', () => {
    const theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [card('Primal Vigor', 'player')], aiBattlefield: [theirs] });
    expect(tokensOf(mutate(s, [goat('ai')], 'ai'), 'ai')).toEqual(['Goat', 'Goat']);
    expect(tokensOf(mutate(s, [treasure('player')]), 'player')).toEqual(['Treasure', 'Treasure']);
    expect(countersOn(mutate(s, [counter(theirs.instanceId)], 'ai'), theirs.instanceId)).toEqual({ '+1/+1': 2 });
    expect(countersOn(mutate(s, [counter(theirs.instanceId, 1, '-1/-1')], 'ai'), theirs.instanceId)['-1/-1']).toBe(1);
  });
  it('Lae\'zel: the putter\'s counters on their own creature or on themselves, not an opponent\'s', () => {
    const bear = card('Grizzly Bears', 'player'), theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [card('Lae\'zel, Vlaakith\'s Champion', 'player'), bear], aiBattlefield: [theirs] });
    expect(countersOn(mutate(s, [counter(bear.instanceId)]), bear.instanceId)).toEqual({ '+1/+1': 2 });
    expect(countersOn(mutate(s, [counter(theirs.instanceId)]), theirs.instanceId)).toEqual({ '+1/+1': 1 });
    // An opponent putting a counter on Lae'zel's controller's creature is not "you".
    expect(countersOn(mutate(s, [counter(bear.instanceId)], 'ai'), bear.instanceId)).toEqual({ '+1/+1': 1 });
    const self = mutate(s, [{ type: 'ADD_PLAYER_COUNTER', target: 'player', counterType: 'experience', amount: 1 }]);
    expect(playerCountersOf(self, 'player').experience).toBe(2);
    const other = mutate(s, [{ type: 'ADD_PLAYER_COUNTER', target: 'ai', counterType: 'poison', amount: 1 }]);
    expect(playerCountersOf(other, 'ai').poison).toBe(1);
  });
  it('Vorinclex: an opponent\'s counters are halved, rounded down; its controller\'s doubled — starting loyalty too', () => {
    const bear = card('Grizzly Bears', 'ai'), mine = card('Grizzly Bears', 'player');
    const s = fourSeatState({ playerBattlefield: [card('Vorinclex, Monstrous Raider', 'player'), mine], aiBattlefield: [bear] });
    expect(countersOn(mutate(s, [counter(bear.instanceId, 3)], 'ai'), bear.instanceId)).toEqual({ '+1/+1': 1 });
    expect(countersOn(mutate(s, [counter(bear.instanceId, 1)], 'ai'), bear.instanceId)['+1/+1'] || 0).toBe(0);
    expect(countersOn(mutate(s, [counter(mine.instanceId, 3)]), mine.instanceId)).toEqual({ '+1/+1': 6 });
    const theirWalker = card('Liliana of the Veil', 'ai'), myWalker = card('Liliana of the Veil', 'player');
    expect(countersOn(enter(s, theirWalker, 'ai'), theirWalker.instanceId).loyalty).toBe(1);
    expect(countersOn(enter(s, myWalker, 'player'), myWalker.instanceId).loyalty).toBe(6);
  });
});

describe('token replacements', () => {
  it('Chatterfang: that many Squirrels beside them; under Doubling Season both halves double', () => {
    const s = fourSeatState({ playerBattlefield: [card('Chatterfang, Squirrel General', 'player')] });
    expect(tokensOf(mutate(s, [goat('player', 2)]), 'player')).toEqual(['Goat', 'Goat', 'Squirrel', 'Squirrel']);
    const squirrel = mutate(s, [treasure('player')]).playerBattlefield.find(c => c.name === 'Squirrel Token');
    expect(squirrel).toMatchObject({ typeLine: 'Token Creature — Squirrel', power: 1, toughness: 1 });
    const both = fourSeatState({ playerBattlefield: [card('Chatterfang, Squirrel General', 'player'), card('Doubling Season', 'player')] });
    expect(tokensOf(mutate(both, [goat('player')]), 'player')).toEqual(['Goat', 'Goat', 'Squirrel', 'Squirrel']);
    // An opponent's tokens are not Chatterfang's business.
    expect(tokensOf(mutate(s, [goat('ai')], 'ai'), 'ai')).toEqual(['Goat']);
  });
  it('Stridehangar Automaton: a flying Thopter beside artifact tokens only', () => {
    const s = fourSeatState({ playerBattlefield: [card('Stridehangar Automaton', 'player')] });
    const done = mutate(s, [treasure('player', 2)]);
    expect(tokensOf(done, 'player')).toEqual(['Thopter', 'Treasure', 'Treasure']);
    const thopter = done.playerBattlefield.find(c => c.name === 'Thopter Token');
    expect(thopter.typeLine).toBe('Token Artifact Creature — Thopter');
    expect(thopter.rulesText).toMatch(/flying/);
    expect(tokensOf(mutate(s, [goat('player')]), 'player')).toEqual(['Goat']);
  });
  it('Divine Visitation: creature tokens become 4/4 Angels with flying and vigilance; a Treasure stays a Treasure', () => {
    const s = fourSeatState({ playerBattlefield: [card('Divine Visitation', 'player')] });
    const done = mutate(s, [goat('player', 2), treasure('player')]);
    expect(tokensOf(done, 'player')).toEqual(['Angel', 'Angel', 'Treasure']);
    expect(done.playerBattlefield.find(c => c.name === 'Angel Token')).toMatchObject({ power: 4, toughness: 4 });
    expect(done.playerBattlefield.find(c => c.name === 'Angel Token').rulesText).toMatch(/flying and vigilance/);
    expect(tokensOf(mutate(s, [goat('ai')], 'ai'), 'ai')).toEqual(['Goat']);
  });
  it('the collected records', () => {
    const s = fourSeatState({ playerBattlefield: ['Chatterfang, Squirrel General', 'Stridehangar Automaton', 'Divine Visitation', 'Primal Vigor'].map(n => card(n, 'player')) });
    expect(collectReplacements(s).filter(r => r.event === 'token').map(r => [r.source, r.mode])).toEqual([
      ['Chatterfang, Squirrel General', 'extraThatMany'], ['Stridehangar Automaton', 'extra'], ['Divine Visitation', 'replaceRecipe'], ['Primal Vigor', 'multiply']
    ]);
  });
});

describe('enters with additional counters', () => {
  it('Renata: each other creature you control, one counter; not an opponent\'s', () => {
    const s = fourSeatState({ playerBattlefield: [card('Renata, Called to the Hunt', 'player')] });
    const bear = card('Grizzly Bears', 'player');
    expect(countersOn(enter(s, bear, 'player'), bear.instanceId)).toEqual({ '+1/+1': 1 });
    const theirs = card('Grizzly Bears', 'ai');
    expect(countersOn(enter(s, theirs, 'ai'), theirs.instanceId)['+1/+1'] || 0).toBe(0);
  });
  it('Giada: one counter for each Angel already controlled, on Angels only', () => {
    const s = fourSeatState({ playerBattlefield: [card('Giada, Font of Hope', 'player'), card('Serra Angel', 'player')] });
    const angel = card('Serra Angel', 'player'), bear = card('Grizzly Bears', 'player');
    expect(countersOn(enter(s, angel, 'player'), angel.instanceId)).toEqual({ '+1/+1': 2 });
    expect(countersOn(enter(s, bear, 'player'), bear.instanceId)['+1/+1'] || 0).toBe(0);
  });
  it('Arwen: counters equal to her toughness, through Hardened Scales', () => {
    const arwen = card('Arwen, Weaver of Hope', 'player');
    const s = fourSeatState({ playerBattlefield: [arwen] });
    const bear = card('Grizzly Bears', 'player');
    expect(countersOn(enter(s, bear, 'player'), bear.instanceId)).toEqual({ '+1/+1': Number(arwen.toughness) });
    const scales = fourSeatState({ playerBattlefield: [arwen, card('Hardened Scales', 'player')] });
    expect(countersOn(enter(scales, bear, 'player'), bear.instanceId)).toEqual({ '+1/+1': Number(arwen.toughness) + 1 });
  });
  it('Dragonstorm Globe: Dragons only; Grumgully: non-Humans only', () => {
    const s = fourSeatState({ playerBattlefield: [card('Dragonstorm Globe', 'player')] });
    const dragon = card('Shivan Dragon', 'player'), bear = card('Grizzly Bears', 'player');
    expect(countersOn(enter(s, dragon, 'player'), dragon.instanceId)).toEqual({ '+1/+1': 1 });
    expect(countersOn(enter(s, bear, 'player'), bear.instanceId)['+1/+1'] || 0).toBe(0);
    const g = fourSeatState({ playerBattlefield: [card('Grumgully, the Generous', 'player')] });
    const elf = card('Llanowar Elves', 'player'), human = perm('player', 'human', 'Human Soldier', 'Creature — Human Soldier', { power: '1', toughness: '1' });
    expect(countersOn(enter(g, elf, 'player'), elf.instanceId)).toEqual({ '+1/+1': 1 });
    expect(countersOn(enter(g, human, 'player'), human.instanceId)['+1/+1'] || 0).toBe(0);
  });
});
