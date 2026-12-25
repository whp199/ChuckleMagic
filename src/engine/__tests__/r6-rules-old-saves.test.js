// A match saved by version 0.101.0 with two control effects on one creature. That version noted on the creature only the
// latest Aura, or an Aura without saying that it is one. Loading the match changes nobody's control: the effect that
// began last still decides (CR 613.7), and the one before it when that ends (CR 611.2, 613.1b).
import { describe, it, expect } from 'vitest';
import { card, idOf, table, SEATS } from './r5-zones.fixture';
import { applyMutations } from '../mutations';
import { matchReadAgain } from '../savedAbilities';
import { runStateBasedActions } from '../sba';

const GIANT = 'Hill Giant';
const holder = s => SEATS.filter(seat => s[`${seat}Battlefield`].some(c => c.name === GIANT)).join();
const loaded = s => runStateBasedActions(matchReadAgain(JSON.parse(JSON.stringify(s))));
const leaves = (s, name) => runStateBasedActions(applyMutations(s, [{ type: 'MOVE_CARD', cardId: idOf(s, name), to: 'graveyard' }], 'ai'));

/** The Giant of the third computer seat under `first` of the first one and `then` of the second, who has it. */
const saved = (first, then, noted) => {
  const giant = card(GIANT, 'ai3', { enteredAt: 1 });
  const by = (name, seat, enteredAt) => card(name, seat, { enteredAt, ...(name === 'Sower of Temptation' ? {} : { attachedTo: giant.instanceId }) });
  const a = by(first, 'ai', 502), b = by(then, 'ai2', 503);
  return table({ ai: { bf: [a] }, ai2: { bf: [b, { ...giant, ...noted(a, b) }] } });
};

describe('a creature under two control effects in a match of 0.101.0', () => {
  it('two Auras: the later one keeps it, and the older one has it when that leaves', () => {
    const s = loaded(saved('Control Magic', 'Mind Control', (a, b) => ({ controlSourceId: b.instanceId })));
    expect([holder(s), holder(leaves(s, 'Control Magic')), holder(leaves(s, 'Mind Control'))]).toEqual(['ai2', 'ai2', 'ai']);
    expect(holder(leaves(leaves(s, 'Mind Control'), 'Control Magic'))).toBe('ai3');
    expect(s.logHistory.join('\n')).not.toMatch(/gains control/);
  });

  it('an Aura and then Sower of Temptation: she keeps it while she stays, then the Aura has it', () => {
    const s = loaded(saved('Control Magic', 'Sower of Temptation', (a, b) => ({ controlEffects: [{ controller: 'ai3', base: true },
      { controller: 'ai', endOfTurn: false, sourceId: a.instanceId, sourceEnteredAt: 502, requiresSourceControl: true },
      { controller: 'ai2', sourceId: b.instanceId, sourceEnteredAt: 503, requiresSourceControl: false }] })));
    expect([holder(s), holder(leaves(s, 'Control Magic')), holder(leaves(s, 'Sower of Temptation'))]).toEqual(['ai2', 'ai2', 'ai']);
  });
});
