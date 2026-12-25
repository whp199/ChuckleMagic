// Triggers on an attack, a hit or a discard whose subject is described in more
// words than the event bus knew, and a spell's own cast.
import { describe, it, expect } from 'vitest';
import { hasKeywordWithStatics } from '../../services/rules';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { card, table, fire, settle, find, resolveTop, human } from './trigger-effects.fixture';

const library = seat => ['Forest', 'Plains', 'Swamp'].map(name => card(name, seat));
const hit = (state, subject, at = 'ai') => fire(state, { type: 'combatDamageToPlayer', controller: subject.owner, subject, payload: { damage: 2, defender: at } });
const attack = (state, subject, at = 'ai') => fire(state, { type: 'attack', controller: subject.owner, subject, defender: at, batchSize: 1, payload: { attackerId: subject.instanceId, defender: at } });

describe('a trigger hears every subject its words describe (CR 603.2)', () => {
  const hunt = (bears, person) => { const s = table({ playerBattlefield: [card('Bred for the Hunt'), bears], playerLibrary: library('player') }); return hit(person ? human(s, 'player') : s, bears); };
  it('Bred for the Hunt: a creature with a +1/+1 counter, and a person may decline', () => {
    const s = hunt(card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }), true);
    expect(resolveTop(s).requests.map(r => r.type)).toEqual(['mayGate']);
    expect(settle(hunt(card('Grizzly Bears', 'player', { counters: { '+1/+1': 1 } }))).playerHand).toHaveLength(1);
  });
  it('but not one without a counter, nor another player\'s', () => {
    expect(hunt(card('Grizzly Bears')).stack).toEqual([]);
    const theirs = card('Grizzly Bears', 'ai', { counters: { '+1/+1': 1 } });
    expect(hit(table({ playerBattlefield: [card('Bred for the Hunt')], aiBattlefield: [theirs] }), theirs, 'player').stack).toEqual([]);
  });
  it.each([['a Zombie token of power 6', { isToken: true, power: '6' }, true], ['a Zombie token of power 5', { isToken: true, power: '5' }, false], ['a Zombie card of power 6', { power: '6' }, false]])(
    'Dreadhorde Invasion and %s', (_, over, gains) => {
      const zombie = card('Walking Corpse', 'player', { attacking: true, ...over });
      const s = settle(attack(table({ playerBattlefield: [card('Dreadhorde Invasion'), zombie] }), zombie));
      expect(hasKeywordWithStatics(find(s, zombie.instanceId), 'lifelink', computeStatics(s))).toBe(gains);
    });
  it('Asari Captain: a lone Goblin Warrior gets +1/+0 for each Samurai or Warrior', () => {
    const piker = card('Goblin Piker', 'player', { attacking: true, typeLine: 'Creature — Goblin Warrior' });
    const s = settle(attack(table({ playerBattlefield: [card('Asari Captain'), piker] }), piker));
    expect(effectiveStats(s, find(s, piker.instanceId)).power).toBe(4);
  });
  it('Tergrid: a permanent card an opponent discards', () => {
    const discard = (name, seat) => { const gone = card(name, seat);
      return settle(fire(table({ playerBattlefield: [card('Tergrid, God of Fright')], [`${seat}Graveyard`]: [gone] }), { type: 'discard', controller: seat, subject: gone, payload: {} })); };
    expect(discard('Grizzly Bears', 'ai').playerBattlefield.map(c => c.name)).toContain('Grizzly Bears');
    expect(discard('Divination', 'ai').aiGraveyard.map(c => c.name)).toEqual(['Divination']);
    expect(discard('Grizzly Bears', 'player').playerGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
});

describe('a permanent spell does not hear its own casting (CR 113.6)', () => {
  const cast = (state, subject) => emitEvent(state, { type: 'cast', controller: 'player', subject, payload: {} }, {}).state;
  it('The Endstone draws for the next spell, not for itself', () => {
    const endstone = card('The Endstone');
    expect(settle(cast(table({ playerLibrary: library('player') }), endstone)).playerHand).toEqual([]);
    expect(settle(cast(table({ playerBattlefield: [endstone], playerLibrary: library('player') }), card('Divination'))).playerHand).toHaveLength(1);
  });
});

describe('creatures described by what is on them (CR 700.6, 700.9)', () => {
  const bears = card('Grizzly Bears');
  const worn = (name, owner = 'player') => card(name, owner, { attachedTo: bears.instanceId });
  const board = (source, subject = bears, extra = [], theirs = []) => table({ playerBattlefield: [card(source), subject, ...extra], aiBattlefield: theirs });
  const tramples = s => hasKeywordWithStatics(find(s, bears.instanceId), 'trample', computeStatics(s));
  it('"Modified creatures you control have trample" (Kodama of the West Tree)', () => {
    expect(tramples(board('Kodama of the West Tree'))).toBe(false);
    expect(tramples(board('Kodama of the West Tree', { ...bears, counters: { charge: 1 } }))).toBe(true);
    expect(tramples(board('Kodama of the West Tree', bears, [worn('Bonesplitter')]))).toBe(true);
    expect(tramples(board('Kodama of the West Tree', bears, [worn('Pacifism')]))).toBe(true);
    // An Aura another player controls is no modification.
    expect(tramples(board('Kodama of the West Tree', bears, [], [worn('Pacifism', 'ai')]))).toBe(false);
  });
  it('"Enchanted creatures you control get +2/+2" (A Tale for the Ages)', () => {
    const power = s => effectiveStats(s, find(s, bears.instanceId)).power;
    expect([power(board('A Tale for the Ages')), power(board('A Tale for the Ages', bears, [worn('Pacifism')]))]).toEqual([2, 4]);
    expect([power(board('Stone Haven Outfitter')), power(board('Stone Haven Outfitter', bears, [card('Bonesplitter')]))]).toEqual([2, 2]);
  });
  it('"Historic creatures you control have flying" (On the Shoulders of Giants)', () => {
    const has = subject => { const s = board('On the Shoulders of Giants', { ...subject, instanceId: bears.instanceId }); return hasKeywordWithStatics(find(s, bears.instanceId), 'flying', computeStatics(s)); };
    expect([has(bears), has(card('Memnite')), has({ ...bears, typeLine: 'Legendary Creature — Bear' })]).toEqual([false, true, true]);
  });
});
