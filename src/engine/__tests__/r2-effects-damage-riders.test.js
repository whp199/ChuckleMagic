// Damage to a target and what the text does besides: damage to its controller
// or to itself in the same sentence, and the paragraphs behind it.
// CR 608.2c — a spell or ability does everything it says, in the order written.
import { describe, it, expect } from 'vitest';
import { table, cast, activate, allowed, named, names, human, settle } from './r2-effects-table.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';

const wurm = s => named(s, 'ai2', 'Craw Wurm')[0]?.damageMarked;
const with2 = (name, targets, more = {}) => cast(table({ ai: { hand: [name], bf: ['Grizzly Bears', 'Stone Golem'], lib: ['Forest', 'Forest'] }, ai2: { bf: ['Craw Wurm', 'Hill Giant'] } }), name, { targets, ...more });

describe('"N damage to any target and M damage to you"', () => {
  it.each([['Char', 4, 2], ['Psionic Blast', 4, 2]])('%s', (name, n, own) => {
    const face = with2(name, ['ai2']), creature = with2(name, ['Craw Wurm']);
    expect([face.ai2Life, face.aiLife]).toEqual([40 - n, 40 - own]);
    expect([names(creature, 'ai2', 'Graveyard'), creature.ai2Life, creature.aiLife]).toEqual([['Craw Wurm'], 40, 40 - own]);
  });
  it('Orcish Cannonade deals both and draws', () => {
    const s = with2('Orcish Cannonade', ['Craw Wurm']);
    expect([wurm(s), s.aiLife, names(s, 'ai', 'Hand')]).toEqual([2, 37, ['Forest']]);
  });
  it('Harsh Sustenance counts the creatures for the damage and for the life', () => {
    const s = with2('Harsh Sustenance', ['Craw Wurm']);
    expect([wurm(s), s.aiLife]).toEqual([2, 42]);
  });
  it.each([['Fireslinger', 1, 1], ['Orcish Artillery', 2, 3], ['Goblin Artillery', 2, 3], ['Orcish Cannoneers', 2, 3], ['Brothers of Fire', 1, 1]])('%s, activated', (name, n, own) => {
    const at = targets => activate(table({ ai: { bf: [name, 'Mountain'] }, ai2: { bf: ['Craw Wurm'] } }), name, /any target/, { targets });
    expect([wurm(at(['Craw Wurm'])), at(['Craw Wurm']).aiLife]).toEqual([n, 40 - own]);
    expect([at(['ai2']).ai2Life, at(['ai2']).aiLife]).toEqual([40 - n, 40 - own]);
  });
  it('Reckless Embermage hurts itself, not its controller', () => {
    const s = activate(table({ ai: { bf: ['Reckless Embermage'] }, ai2: { bf: ['Craw Wurm'] } }), 'Reckless Embermage', /any target/, { targets: ['Craw Wurm'] });
    expect([wurm(s), named(s, 'ai', 'Reckless Embermage')[0].damageMarked, s.aiLife]).toEqual([1, 1, 40]);
  });
  it('a person announces the target (CR 602.2b), and nothing is legal without one', () => {
    const s = human(table({ ai: { bf: ['Fireslinger'] } }), 'player'), slinger = s.aiBattlefield[0];
    expect(triggerTargetSpec(compileAbilities(slinger)[0], slinger)).toMatchObject({ zone: 'damageTargets' });
    expect(allowed(s, { type: 'ACTIVATE_ABILITY', cardId: slinger.instanceId, abilityId: compileAbilities(slinger)[0].id })).toBe(false);
  });
});

describe('damage to a player and to that player\'s creatures', () => {
  it('Radiating Lightning, Chandra\'s Fury', () => {
    const lightning = with2('Radiating Lightning', ['ai2']), fury = with2('Chandra\'s Fury', ['ai2']);
    for (const [s, n] of [[lightning, 3], [fury, 4]]) {
      expect([s.ai2Life, wurm(s), named(s, 'ai2', 'Hill Giant')[0].damageMarked]).toEqual([40 - n, 1, 1]);
      expect([s.aiLife, s.ai3Life, named(s, 'ai', 'Grizzly Bears')[0].damageMarked || 0]).toEqual([40, 40, 0]);
    }
  });
  it('Hail Storm: every attacker, you, and your creatures', () => {
    const t = table({ ai: { hand: ['Hail Storm'], bf: ['Stone Golem'] }, ai2: { bf: ['Craw Wurm', 'Hill Giant'] } });
    t.ai2Battlefield[0].attacking = true;
    const s = cast(t, 'Hail Storm');
    expect([wurm(s), named(s, 'ai2', 'Hill Giant')[0].damageMarked || 0, named(s, 'ai', 'Stone Golem')[0].damageMarked, s.aiLife, s.ai2Life]).toEqual([2, 0, 1, 39, 40]);
  });
});

describe('the paragraph behind "deals N damage to any target"', () => {
  it.each([['Zap', 1], ['Ember Shot', 3], ['Playful Shove', 1]])('%s draws a card', (name, n) => {
    const creature = with2(name, ['Craw Wurm']), face = with2(name, ['ai2']);
    expect([wurm(creature), names(creature, 'ai', 'Hand')]).toEqual([n, ['Forest']]);
    expect([face.ai2Life, names(face, 'ai', 'Hand')]).toEqual([40 - n, ['Forest']]);
  });
  it('Choco-Comet makes its Bird, also for no damage at all', () => {
    expect(named(with2('Choco-Comet', ['Craw Wurm'], { xValue: 2 }), 'ai', 'Bird Token').length).toBe(1);
    expect(named(with2('Choco-Comet', ['ai2'], { xValue: 0 }), 'ai', 'Bird Token').length).toBe(1);
  });
  it('Flare draws at the next upkeep, not at once', () => {
    const s = with2('Flare', ['ai2']);
    expect([s.ai2Life, names(s, 'ai', 'Hand')]).toEqual([39, []]);
    expect(s.delayedDraws).toMatchObject([{ who: 'ai', amount: 1 }]);
  });
  // CR 608.2b — with its only target gone the spell does nothing at all.
  it('and does nothing when the target is gone', () => {
    const t = table({ ai: { hand: ['Zap'], lib: ['Forest'] } }), zap = t.aiHand[0];
    const s = settle({ ...t, aiHand: [], stack: [{ instanceId: 'z', controller: 'ai', targetCardId: 'gone', countered: false, card: zap }] });
    expect([names(s, 'ai', 'Hand'), names(s, 'ai', 'Graveyard')]).toEqual([[], ['Zap']]);
  });
});
