// "At the beginning of the next end step": which object the words "it", "that card" and "that creature" mean (CR 603.7c, 608.2h).
import { describe, it, expect } from 'vitest';
import { table, cast, activate, settle, names, endStep, said } from './r2-rest.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';

describe('Dragon Mask', () => {
  it('returns the creature it pumped to hand, and stays itself', () => {
    const used = activate(table({ ai: { bf: ['Dragon Mask', 'Hill Giant'] } }), 'Dragon Mask', /Target/, { targets: ['Hill Giant'] }), s = endStep(used);
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Hand')]).toEqual([['Dragon Mask'], ['Hill Giant']]);
    expect(said(used)).toMatch(/"Hill Giant" returns to its owner's hand at the beginning of the next end step/);
  });
});

describe('The Guardian of Forever', () => {
  it('returns the creature sacrificed for it (CR 608.2h)', () => {
    const start = table({ ai: { bf: ['The Guardian of Forever', 'Hill Giant'] } });
    const used = activate(start, 'The Guardian of Forever', /Sacrifice/, { costChoices: { 1: [start.aiBattlefield[1].instanceId] } });
    expect(names(used, 'ai', 'Graveyard')).toEqual(['Hill Giant']);
    expect(names(endStep(used), 'ai', 'Battlefield')).toEqual(['The Guardian of Forever', 'Hill Giant']);
  });
});

describe('In Thrall to the Pit', () => {
  const steal = more => endStep(cast(table({ ai: { hand: ['In Thrall to the Pit'] }, ai2: { bf: ['Hill Giant'] } }), 'In Thrall to the Pit', { targets: ['Hill Giant'], ...more }));
  it('kicked, the creature is sacrificed at the next end step (CR 702.33d)', () => {
    const s = steal({ kicked: true });
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Graveyard')]).toEqual([[], ['Hill Giant']]);
  });
  it('not kicked, it is not', () => { expect(names(steal(), 'ai', 'Battlefield')).toEqual(['Hill Giant']); });
});

describe('Rienne, Angel of Rebirth', () => {
  it('returns another multicolored creature that died, not a Hill Giant and not herself', () => {
    const start = table({ ai: { bf: ['Rienne, Angel of Rebirth', 'Hypersonic Dragon', 'Hill Giant'] } });
    const s = endStep(settle(applyMutations(start, start.aiBattlefield.slice(1).map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })), 'ai', {})));
    expect([names(s, 'ai', 'Hand'), names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Battlefield')]).toEqual([['Hypersonic Dragon'], ['Hill Giant'], ['Rienne, Angel of Rebirth']]);
  });
});

it('The Scarab God still returns itself', () => {
  const dies = { triggered: compileAbilities({ name: 'The Scarab God', typeLine: 'Legendary Creature — God', rulesText: "When The Scarab God dies, return it to its owner's hand at the beginning of the next end step." })[0] };
  expect(dies.triggered.effects[0].kind).toBe('delayedReturnSelfToHand');
});
