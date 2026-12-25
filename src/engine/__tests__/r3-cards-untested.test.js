// Two repairs that had no test of their own.
import { describe, it, expect } from 'vitest';
import { table, card, activate, cast, named, play, size } from './r3-cards-table.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { transformFace } from '../transform';

describe('Damage that waits for something is not dealt at once', () => {
  const read = name => compileAbilities(card(name)).flatMap(a => a.effects || []);
  // CR 603.12: "When you discard a card this way, …" is a reflexive ability;
  // its target is chosen when it triggers, not when the ability is activated.
  it('Serum-Core Chimera asks for no target and deals no damage yet', () => {
    const s = table({ ai: { bf: [card('Serum-Core Chimera', 'ai', { counters: { oil: 3 } })], hand: ['Forest', 'Shock'], lib: ['Forest'] }, player: { bf: ['Hill Giant'] } });
    const r = activate(s, 'Serum-Core Chimera', /^Remove three/);
    expect(r.unread).toBe('Serum-Core Chimera');
    expect(named(r, 'player', 'Hill Giant')[0].damageMarked || 0).toBe(0);
    expect(triggerTargetSpec(compileAbilities(card('Serum-Core Chimera'))[2])).toBeFalsy();
  });
  it.each(['Serum-Core Chimera', 'Glacial Dragonhunt', 'Keranos, God of Storms', 'Searing Blood', 'Electric Seaweed'])('%s: the later damage is no instruction of its own', name => {
    expect(read(name).filter(e => /damage/i.test(e.raw || '') && /^(?:until end of turn, )?when/i.test(e.raw || '') && e.kind !== 'unparsed')).toEqual([]);
  });
  it('and damage now is still dealt now', () => {
    const s = cast(table({ ai: { hand: ['Shock'] }, player: { bf: ['Hill Giant'] } }), 'Shock', { targets: ['Hill Giant'] });
    expect(named(s, 'player', 'Hill Giant')[0].damageMarked).toBe(2);
  });
});

describe('A creature that fights itself', () => {
  // CR 701.14c: it deals damage to itself equal to twice its power, once.
  const night = (more, over = { toughness: '9' }) => {
    const predator = { ...transformFace(card('Daybreak Ranger // Nightfall Predator'), 1), ...over };
    return { s: table({ ai: { bf: [predator, ...more] }, player: { bf: ['Craw Wurm'] } }), id: predator.instanceId };
  };
  const fight = ({ s, id }, target = id) => { const p = s.aiBattlefield.find(c => c.instanceId === id);
    return play(s, { type: 'ACTIVATE_ABILITY', cardId: id, targetCardId: target, abilityId: compileAbilities(p).find(a => a.kind === 'activated').id }); };
  const marked = (r, id) => r.aiBattlefield.find(c => c.instanceId === id)?.damageMarked;
  it('is dealt damage a single time', () => {
    const counter = { toughness: '19', counters: { '+1/+1': 1 } };
    const plain = night([]), gisela = night(['Gisela, Blade of Goldnight'], counter), rite = night(['Rite of Passage']);
    expect(marked(fight(plain), plain.id)).toBe(8);
    // "prevent half that damage, rounded up": 5 of one hit of 10, not 3 of each of two hits of 5.
    expect(marked(fight(gisela), gisela.id)).toBe(5);
    // "Whenever a creature you control is dealt damage, put a +1/+1 counter on it."
    expect(size(fight(rite), rite.id)).toBe('5/10');
  });
  it('and another creature and it are dealt damage once each', () => {
    const rite = night(['Rite of Passage']), r = fight(rite, rite.s.playerBattlefield[0].instanceId);
    expect([marked(r, rite.id), size(r, rite.id), r.playerBattlefield.length]).toEqual([6, '5/10', 0]);
  });
});
