// 0.102 — shield counters (CR 122.1c): damage to the permanent is prevented and
// a destruction by an effect replaced, one counter each time. The counter was
// put on and did nothing.
import { describe, it, expect } from 'vitest';
import { card, table, cast, drain, live, where, mutate } from './zone-changes.fixture';
import { resolveCombatDamageStep } from '../combatDamage';
import { runStateBasedActions } from '../sba';

const shields = (s, c) => live(s, c)?.counters?.shield || 0;
const guarded = (n = 1, over = {}) => card('Grizzly Bears', 'ai2', { counters: { shield: n }, ...over });
const fight = (attacker, blocker) => { attacker.attacking = true; attacker.attackingPlayer = 'ai2'; attacker.blockedBy = [blocker.instanceId]; blocker.blocking = attacker.instanceId;
  let s = table({ currentPhase: 'combatDamage', blocksDeclared: true, aiBattlefield: [attacker], ai2Battlefield: [blocker] });
  do s = runStateBasedActions(resolveCombatDamageStep(s, {}, {}), {}); while (s.pendingCombatDamage); // first strike damage, then the rest
  return s; };

describe('shield counters', () => {
  it('Dapper Shieldmate enters with one; Murder takes the counter, a second Murder the creature', () => {
    const mate = card('Dapper Shieldmate');
    let s = drain(cast(table(), 'ai', mate));
    expect(shields(s, mate)).toBe(1);
    s = drain(cast(s, 'ai2', card('Murder', 'ai2'), { targetCardId: mate.instanceId }));
    expect([where(s, mate), shields(s, mate)]).toEqual([['aiBattlefield'], 0]);
    s = drain(cast(s, 'ai2', card('Murder', 'ai2'), { targetCardId: mate.instanceId }));
    expect(where(s, mate)).toEqual(['aiGraveyard']);
  });
  it('Day of Judgment: the shielded creature stays, its neighbour does not', () => {
    const safe = guarded(2), bear = card('Grizzly Bears', 'ai2'), s = drain(cast(table({ ai2Battlefield: [safe, bear] }), 'ai', card('Day of Judgment')));
    expect([where(s, safe), shields(s, safe), where(s, bear)]).toEqual([['ai2Battlefield'], 1, ['ai2Graveyard']]);
  });
  it('damage is prevented whatever its size, and one counter goes', () => {
    const bear = guarded(), bolt = s => drain(cast(s, 'ai', card('Lightning Bolt'), { targetCardId: bear.instanceId }));
    const once = bolt(table({ ai2Battlefield: [bear] }));
    expect([where(once, bear), shields(once, bear), live(once, bear).damageMarked || 0]).toEqual([['ai2Battlefield'], 0, 0]);
    expect(where(bolt(once), bear)).toEqual(['ai2Graveyard']);
  });
  it('combat damage too; a double striker gets through on its second hit', () => {
    const spider = card('Giant Spider'), bear = guarded(), s = fight(spider, bear);
    expect([where(s, bear), shields(s, bear), live(s, spider).damageMarked]).toEqual([['ai2Battlefield'], 0, 2]);
    const twice = (power, n) => { const b = guarded(n), after = fight(card('Fencing Ace', 'ai', { power }), b); return [where(after, b), shields(after, b)]; };
    expect(twice('2', 1)).toEqual([['ai2Graveyard'], 0]);
    expect(twice('2', 2)).toEqual([['ai2Battlefield'], 0]);
  });
  it('sacrifice, exile and return are no destruction', () => {
    for (const to of ['graveyard', 'exile', 'hand']) { const bear = guarded(), s = mutate(table({ ai2Battlefield: [bear] }), [{ type: 'MOVE_CARD', cardId: bear.instanceId, to }]);
      expect(where(s, bear)).toEqual([`ai2${to[0].toUpperCase()}${to.slice(1)}`]); }
  });
});
