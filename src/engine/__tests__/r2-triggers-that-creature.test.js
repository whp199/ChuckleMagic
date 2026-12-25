import { describe, it, expect } from 'vitest';
import { card, fire, names, settle, table } from './r2-triggers.fixture';

describe('"that creature" after a sacrifice', () => {
  it.each(['Grave Peril', 'Flame-Kin War Scout'])('%s is sacrificed and gets the creature that entered', name => {
    const giant = card('Hill Giant', 'ai2');
    const s = settle(fire(table({ ai: { bf: [name] }, ai2: { bf: [giant, 'Grizzly Bears'] } }), { type: 'etb', controller: 'ai2', subject: giant }));
    expect([names(s, 'ai', 'gy'), names(s, 'ai2', 'gy'), names(s, 'ai2', 'bf')]).toEqual([[name], ['Hill Giant'], ['Grizzly Bears']]);
  });
  it('a black creature does not wake Grave Peril', () => {
    const scavengers = card('Vampire Nighthawk', 'ai2');
    expect(fire(table({ ai: { bf: ['Grave Peril'] }, ai2: { bf: [scavengers] } }), { type: 'etb', controller: 'ai2', subject: scavengers }).stack).toEqual([]);
  });
});

describe('"blocks or becomes blocked by a creature … that creature"', () => {
  const meet = (name, attacks) => {
    const a = card(name, 'ai', attacks ? { attacking: true } : { blocking: true }), giant = card('Hill Giant', 'ai2');
    const s = table({ ai: { bf: [a] }, ai2: { bf: [giant] } });
    return settle(attacks ? fire(s, { type: 'block', controller: 'ai2', subject: giant, payload: { attackerId: a.instanceId } })
      : fire(fire(s, { type: 'block', controller: 'ai', subject: a, payload: { attackerId: giant.instanceId } }), { type: 'blocksThat', controller: 'ai2', subject: giant, payload: { blockerId: a.instanceId } }));
  };
  it.each([true, false])('Assembled Alphas hurts the creature it met and its controller (attacking: %s)', attacks => {
    const s = meet('Assembled Alphas', attacks);
    expect([names(s, 'ai2', 'gy'), s.ai2Life, names(s, 'ai', 'bf')]).toEqual([['Hill Giant'], 37, ['Assembled Alphas']]);
  });
  it('Inferno Elemental hurts the creature alone', () => {
    const s = meet('Inferno Elemental', true);
    expect([names(s, 'ai2', 'gy'), s.ai2Life]).toEqual([['Hill Giant'], 40]);
  });
});
