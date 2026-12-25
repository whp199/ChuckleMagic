// "Tap it": the ability's target, the creature the sentence before it spoke of,
// or the permanent the ability triggered for. Only an untapped permanent can be
// tapped (CR 701.26a), and "when you do" needs it done (CR 603.12).
import { describe, it, expect } from 'vitest';
import { card, table, settle, cast, activate, names, named, size, idOf } from './r2-triggers.fixture';

const tapped = (s, name, seat = 'ai') => named(s, seat, name)[0].tapped;

describe('tap it', () => {
  const drill = (bf = []) => settle(cast(table({ ai: { hand: ['The Fire Nation Drill'] }, ai2: { bf: ['Hill Giant', ...bf] } }), 'The Fire Nation Drill'));
  it('The Fire Nation Drill taps itself and then destroys a creature', () => {
    const s = drill();
    expect([tapped(s, 'The Fire Nation Drill'), names(s, 'ai2', 'gy')]).toEqual([true, ['Hill Giant']]);
  });
  it('entering tapped it can not be tapped, and nothing is destroyed', () => {
    const s = drill(['Frozen Aether']);
    expect([tapped(s, 'The Fire Nation Drill'), names(s, 'ai2', 'gy')]).toEqual([true, []]);
  });
  it('Icehide Troll grows and is tapped', () => {
    const s = settle(activate(table({ ai: { bf: ['Icehide Troll', 'Snow-Covered Mountain', 'Snow-Covered Mountain'] } }), 'Icehide Troll', /Tap it/));
    expect([size(s, 'Icehide Troll'), tapped(s, 'Icehide Troll')]).toEqual(['4/3', true]);
  });
  it('Gyome taps the creature it aims at, not itself', () => {
    const s0 = table({ ai: { bf: ['Gyome, Master Chef', card('Stone Golem', 'ai', { name: 'Food Token', typeLine: 'Token Artifact — Food', isToken: true })] }, ai2: { bf: ['Hill Giant'] } });
    const s = settle(activate(s0, 'Gyome, Master Chef', /Tap it/, { targets: [idOf(s0, 'Hill Giant')] }));
    expect([tapped(s, 'Hill Giant', 'ai2'), tapped(s, 'Gyome, Master Chef')]).toEqual([true, false]);
  });
});
