// "Put a +1/+1 counter on each creature you control. Untap those creatures."
// (Virtue of Loyalty): instructions are followed in the order written (CR 608.2c),
// and "those creatures" are the ones the sentence before spoke of.
import { describe, it, expect } from 'vitest';
import { table, card, named, settle } from './r5-blind.fixture';
import { progressPhase } from '../../services/gameEngine';
import { fireUpkeepEndTriggers } from '../mutations';
import { phaseTriggerEventFor } from '../phases';

const endStep = s => { const n = progressPhase({ ...s, currentPhase: 'main2' }); return settle(fireUpkeepEndTriggers(n, phaseTriggerEventFor(n.currentPhase), n.activePlayer).state); };
const tired = (name, seat = 'ai') => card(name, seat, { tapped: true });
const seen = (s, seat, name) => { const c = named(s, seat, name)[0]; return [c.tapped, c.counters['+1/+1'] || 0]; };

describe('Virtue of Loyalty', () => {
  const after = (extra = []) => endStep(table({ ai: { bf: ['Virtue of Loyalty', tired('Hill Giant'), 'Grizzly Bears', tired('Forest'), ...extra] }, player: { bf: [tired('Hill Giant', 'player')] } }));
  it('untaps the creatures that got the counters', () => {
    expect(seen(after(), 'ai', 'Hill Giant')).toEqual([false, 1]);
    expect(seen(after(), 'ai', 'Grizzly Bears')).toEqual([false, 1]);
  });
  it('but no land, and no creature of another player', () => {
    expect(seen(after(), 'ai', 'Forest')).toEqual([true, 0]);
    expect(seen(after(), 'player', 'Hill Giant')).toEqual([true, 0]);
  });
  it('and also when no counter can be put on them (CR 609.3)', () => {
    expect(seen(after(['Solemnity']), 'ai', 'Hill Giant')).toEqual([false, 0]);
  });
});
