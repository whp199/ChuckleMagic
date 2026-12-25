// What an ability does later, or only once something has become true.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, named, names, resolveSpell, settle, size } from './r2-effects-table.fixture';
import { fireUpkeepEndTriggers } from '../mutations';
import { phaseTriggerEventFor } from '../phases';
import { hasReplacementEffect } from '../replacements';
import { compileAbilities } from '../abilities';

const endStep = s => { const n = { ...s, currentPhase: 'end' }; return settle(fireUpkeepEndTriggers(n, phaseTriggerEventFor('end'), n.activePlayer).state); };

describe('Inferno of the Star Mounts', () => {
  it('deals 20 damage when its power becomes 20, not a pump earlier', () => {
    const at = pumped => {
      const s = table({ ai: { bf: ['Inferno of the Star Mounts'] } });
      s.aiBattlefield = s.aiBattlefield.map(c => ({ ...c, tempPower: pumped }));
      return activate(s, 'Inferno of the Star Mounts', /gets/);
    };
    const lost = s => 120 - s.playerLife - s.ai2Life - s.ai3Life;
    expect([[12, lost(at(12))], [13, lost(at(13))], size(at(0), 'Inferno of the Star Mounts')]).toEqual([[12, 0], [13, 20], '7/6']);
  });
});

describe('at the beginning of the next end step', () => {
  it('Dragon Mask: the creature it pumped goes to its owner\'s hand, the Mask stays', () => {
    const s = table({ ai: { bf: ['Dragon Mask', 'Craw Wurm', 'Hill Giant'] } });
    const pumped = activate(s, 'Dragon Mask', /gets/, { targets: ['Craw Wurm'] });
    expect([size(pumped, 'Craw Wurm'), names(pumped, 'ai', 'Hand')]).toEqual(['8/6', []]);
    const z = endStep(pumped);
    expect([names(z, 'ai', 'Hand'), names(z, 'ai', 'Battlefield')]).toEqual([['Craw Wurm'], ['Dragon Mask', 'Hill Giant']]);
  });
  it.each([
    ['Rienne, Angel of Rebirth', 'Jasmine Boreal', ['Jasmine Boreal']],
    ['Rienne, Angel of Rebirth', 'Craw Wurm', []],
    ['The Locust God', 'The Locust God', ['The Locust God']],
  ])('%s, when %s dies', (source, dies, back) => {
    const s = table({ ai: { bf: [...new Set([source, dies])] }, ai2: { hand: ['Murder'] } }, { activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const dead = resolveSpell(s, 'Murder', { targetCardId: s.aiBattlefield.find(c => c.name === dies).instanceId }, 'ai2');
    expect([names(dead, 'ai', 'Graveyard'), names(endStep(dead), 'ai', 'Hand')]).toEqual([[dies], back]);
  });
});

describe('Psychic Drain', () => {
  it('mills the X that was paid', () => {
    const s = cast(table({ ai: { hand: ['Psychic Drain'] }, ai2: { lib: ['Forest', 'Shock', 'Island'] } }), 'Psychic Drain', { targets: ['ai2'], xValue: 2 });
    expect([names(s, 'ai2', 'Graveyard'), names(s, 'ai2', 'Library'), s.aiLife]).toEqual([['Forest', 'Shock'], ['Island'], 42]);
  });
});

describe('a replacement that lasts a turn is none before it is made', () => {
  it('Brad Boimler does not add counters by being there, and says that the line is not read', () => {
    const boimler = card('Brad Boimler, Eager Ensign', 'ai');
    expect([hasReplacementEffect(boimler), compileAbilities(boimler).find(a => a.kind === 'triggered').effects.some(e => e.kind === 'unparsed')]).toEqual([false, true]);
    const s = table({ ai: { hand: ['Burst of Strength'], bf: ['Brad Boimler, Eager Ensign', 'Craw Wurm'] } });
    expect(size(cast(s, 'Burst of Strength', { targets: ['Craw Wurm'] }), 'Craw Wurm')).toBe('7/5');
    const hardened = table({ ai: { hand: ['Burst of Strength'], bf: ['Hardened Scales', 'Craw Wurm'] } });
    expect(size(cast(hardened, 'Burst of Strength', { targets: ['Craw Wurm'] }), 'Craw Wurm')).toBe('8/6');
  });
});

describe('Electric Seaweed', () => {
  // CR 603.7: "until end of turn, whenever another creature dies, …" is a delayed trigger, made as the creature enters.
  it('deals nothing as it enters and says that the line is not read; a later death is not heard as its own trigger', () => {
    const s = cast(table({ ai: { hand: ['Electric Seaweed'], bf: ['Hill Giant'] } }), 'Electric Seaweed');
    expect([named(s, 'ai', 'Hill Giant')[0].damageMarked || 0, s.unread]).toEqual([0, 'Electric Seaweed']);
    const later = cast(table({ ai: { hand: ['Murder'], bf: ['Electric Seaweed', 'Hill Giant'] } }), 'Murder', { targets: ['Hill Giant'] });
    expect([names(later, 'ai', 'Battlefield'), later.unread, later.stack.length]).toEqual([['Electric Seaweed'], undefined, 0]);
  });
});
