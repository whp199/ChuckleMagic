import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { resolveScriptedItem } from '../resolution';
import { compiledSpellTargetSpec } from '../abilities';
import { getEffectTargetSpec } from '../effects';
import { candidatesFor } from '../abilityCosts';

describe('The Flesh Is Weak', () => {
  it.each(seats)('%s’s 1/1 dies before the counter trigger resolves; survivors become artifacts', side => {
    const s = podState(); s.activePlayer = side;
    s[`${side}Battlefield`] = [creature('small', { owner: side, power: '1', toughness: '1' }),
      creature('survivor', { owner: side, power: '2', toughness: '2' }), card('Sol Ring', side)];
    const other = seats.find(x => x !== side);
    s[`${other}Battlefield`] = [creature('opponent', { owner: other, power: '2', toughness: '2' }), card('Solemn Simulacrum', other)];
    const spell = { instanceId: 'flesh-spell', card: card('The Flesh Is Weak', side), controller: side };
    s.stack = [spell];
    const before = resolveScriptedItem(s, spell, {}).state;
    expect(before[`${side}Battlefield`].some(c => c.instanceId === 'small')).toBe(false);
    expect(before[`${side}Graveyard`].some(c => c.instanceId === 'small')).toBe(true);
    expect(before.stack).toHaveLength(1);
    const survivor = before[`${side}Battlefield`].find(c => c.instanceId === 'survivor');
    expect(effectiveStats(before, survivor).toughness).toBe(1);
    expect(effectiveTypeLine(survivor, computeStatics(before))).not.toContain('Artifact');
    const resolved = resolveScriptedItem(before, before.stack[0], {});
    expect(resolved.handled).toBe(true);
    const done = resolved.state;
    const augmented = done[`${side}Battlefield`].find(c => c.instanceId === 'survivor');
    expect(augmented.counters['+1/+1']).toBe(1);
    expect(effectiveTypeLine(augmented, computeStatics(done))).toContain('Artifact');
    expect(effectiveStats(done, augmented).toughness).toBe(3);
    expect(effectiveStats(done, done[`${other}Battlefield`][0]).toughness).toBe(1);
    expect(effectiveStats(done, done[`${other}Battlefield`][1]).toughness).toBe(2);
  });

  it('recomputes the type and shrink after counters are removed, and removal of the source ends both effects', () => {
    const s = podState();
    s.ai2Battlefield = [card('The Flesh Is Weak'), creature('bear', { owner: 'ai2', power: '3', toughness: '3', counters: { '+1/+1': 1 } })];
    expect(effectiveTypeLine(s.ai2Battlefield[1], computeStatics(s))).toContain('Artifact');
    const noCounter = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: 'bear', counterType: '+1/+1', amount: -1 }], 'ai2');
    const bear = noCounter.ai2Battlefield[1];
    expect(effectiveTypeLine(bear, computeStatics(noCounter))).not.toContain('Artifact');
    expect(effectiveStats(noCounter, bear).toughness).toBe(2);
    const gone = applyMutations(noCounter, [{ type: 'MOVE_CARD', cardId: s.ai2Battlefield[0].instanceId, to: 'graveyard' }], 'ai2');
    expect(effectiveStats(gone, gone.ai2Battlefield[0]).toughness).toBe(3);
  });

  it('counts the new artifacts for Bronze Guardian and artifact anthem effects without changing printed types', () => {
    const s = podState();
    const bear = creature('bear', { owner: 'ai2', typeLine: 'Creature — Bear', counters: { '+1/+1': 1 } });
    s.ai2Battlefield = [card('The Flesh Is Weak'), card('Bronze Guardian'), card('Sol Ring'), bear,
      { instanceId: 'anthem', owner: 'ai2', name: 'Tempered Steel', typeLine: 'Enchantment', rulesText: 'Artifact creatures you control get +2/+2.' }];
    expect(effectiveStats(s, s.ai2Battlefield[1]).power).toBe(5); // three artifacts + anthem
    expect(effectiveStats(s, bear).power).toBe(6); // 3 + counter + anthem
    expect(bear.typeLine).toBe('Creature — Bear');
  });

  it('phasing out the source turns off the type and shrinking effects', () => {
    const s = podState();
    s.ai2Battlefield = [card('The Flesh Is Weak', 'ai2', { phasedOut: true }), creature('bear', { owner: 'ai2', counters: { '+1/+1': 1 } })];
    expect(effectiveTypeLine(s.ai2Battlefield[1], computeStatics(s))).not.toContain('Artifact');
    expect(effectiveStats(s, s.ai2Battlefield[1]).power).toBe(4);
  });

  it('makes affected creatures legal artifact targets and artifact sacrifices, and rechecks the type on resolution', () => {
    const s = podState();
    const bear = creature('bear', { owner: 'ai2', counters: { '+1/+1': 1 } });
    s.ai2Battlefield = [card('The Flesh Is Weak'), bear];
    const shatter = { name: 'Shatter', instanceId: 'shatter', owner: 'player', typeLine: 'Instant', manaCost: '{1}{R}', rulesText: 'Destroy target artifact.' };
    const st = computeStatics(s);
    expect(compiledSpellTargetSpec(shatter).legal(bear, st)).toBe(true);
    expect(getEffectTargetSpec(shatter).legal(bear, st)).toBe(true);
    expect(candidatesFor(s, 'ai2', { kind: 'sacrifice', filter: 'artifact' }, card('Osgir, the Reconstructor')).map(c => c.instanceId)).toEqual(['bear']);
    const item = { instanceId: 'spell', card: shatter, controller: 'player', targetCardId: 'bear' };
    const destroyed = resolveScriptedItem({ ...s, stack: [item] }, item, {}).state;
    expect(destroyed.ai2Graveyard.some(c => c.instanceId === 'bear')).toBe(true);
    const noSource = { ...s, ai2Battlefield: [bear], stack: [item] };
    const fizzled = resolveScriptedItem(noSource, item, {}).state;
    expect(fizzled.ai2Battlefield).toEqual([bear]);
    expect(fizzled.logHistory.some(line => line.includes('[Fizzle]'))).toBe(true);
  });
});
