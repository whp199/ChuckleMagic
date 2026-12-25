// What counters do by the rules alone: shield counters (CR 122.1c), and +1/+1
// with -1/-1 counters on one permanent (CR 704.5q).
import { describe, it, expect } from 'vitest';
import { table, card, cast, settle, idOf, named, names, size } from './play-table.fixture';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { resolveCombatDamageStep } from '../combatDamage';

const shielded = (owner, n = 1, name = 'Grizzly Bears') => card(name, owner, { counters: { shield: n } });
const counters = (s, seat, name) => named(s, seat, name)[0]?.counters;

describe('a shield counter', () => {
  it('is put on by Boon of Safety and takes the next damage whole, once', () => {
    let s = cast(table({ ai: { bf: ['Grizzly Bears'], hand: ['Boon of Safety'], lib: ['Forest'] } }), 'Boon of Safety', { targets: ['Grizzly Bears'] });
    expect(counters(s, 'ai', 'Grizzly Bears')).toEqual({ shield: 1 });
    s = cast({ ...s, aiHand: [card('Shock'), card('Shock')], pendingLookRequest: null }, 'Shock', { targets: ['Grizzly Bears'] });
    expect([counters(s, 'ai', 'Grizzly Bears').shield || 0, named(s, 'ai', 'Grizzly Bears')[0].damageMarked || 0]).toEqual([0, 0]);
    expect(names(cast(s, 'Shock', { targets: ['Grizzly Bears'] }), 'ai', 'Graveyard')).toContain('Grizzly Bears');
  });
  it('is there as Disciplined Duelist enters', () => {
    expect(counters(cast(table({ ai: { hand: ['Disciplined Duelist'] } }), 'Disciplined Duelist'), 'ai', 'Disciplined Duelist')).toEqual({ shield: 1 });
  });
  it('is removed instead of destroying the permanent, one at a time', () => {
    const s = cast(table({ ai: { hand: ['Beast Within'] }, ai2: { bf: [shielded('ai2', 2, 'Sol Ring')] } }), 'Beast Within', { targets: ['Sol Ring'] });
    expect([counters(s, 'ai2', 'Sol Ring'), names(s, 'ai2', 'Battlefield').length]).toEqual([{ shield: 1 }, 2]);
  });
  it('spares the creature a sweep would destroy, not one that is exiled', () => {
    const s = cast(table({ ai: { hand: ['Wrath of God'], bf: ['Craw Wurm'] }, ai2: { bf: [shielded('ai2')] } }), 'Wrath of God');
    expect([names(s, 'ai', 'Battlefield'), counters(s, 'ai2', 'Grizzly Bears')]).toEqual([[], {}]);
    const t = cast(table({ ai: { hand: ['Swords to Plowshares'] }, ai2: { bf: [shielded('ai2')] } }), 'Swords to Plowshares', { targets: ['Grizzly Bears'] });
    expect(names(t, 'ai2', 'Exile')).toEqual(['Grizzly Bears']);
  });
  it('is lost once to all the combat damage of one step', () => {
    let s = table({ ai: { bf: [shielded('ai', 2, 'Craw Wurm')] }, ai2: { bf: ['Grizzly Bears', 'Hill Giant'] } });
    const [wurm] = s.aiBattlefield, blockers = s.ai2Battlefield;
    s = { ...s, currentPhase: 'combat_damage', aiBattlefield: [{ ...wurm, attacking: true, attackingPlayer: 'ai2', tapped: true, blockedBy: blockers.map(c => c.instanceId) }],
      ai2Battlefield: blockers.map(c => ({ ...c, blocking: wurm.instanceId })) };
    const after = resolveCombatDamageStep(s, { tokensData: {} });
    expect([counters(after, 'ai', 'Craw Wurm').shield, named(after, 'ai', 'Craw Wurm')[0].damageMarked || 0]).toEqual([1, 0]);
  });
});

describe('+1/+1 and -1/-1 counters on one permanent', () => {
  it('leave in pairs, and the size stays', () => {
    const s = runStateBasedActions(table({ ai: { bf: [card('Craw Wurm', 'ai', { counters: { '+1/+1': 3, '-1/-1': 1, charge: 1 } }), card('Grizzly Bears', 'ai', { counters: { '+1/+1': 1, '-1/-1': 1 } })] } }));
    expect([counters(s, 'ai', 'Craw Wurm'), size(s, 'Craw Wurm'), counters(s, 'ai', 'Grizzly Bears')]).toEqual([{ '+1/+1': 2, charge: 1 }, '8/6', {}]);
  });
});

describe('"for each +1/+1 counter on it" of one that has left', () => {
  // CR 608.2h — last known information: the counters it had as it left.
  it.each([['Toothy, Imaginary Friend', 'hand'], ['Bloodtracker', 'exile'], ['Bloodtracker', 'graveyard']])('%s to the %s', (name, to) => {
    const t = table({ ai: { bf: [card(name, 'ai', { counters: { '+1/+1': 2 } })], lib: ['Forest', 'Forest', 'Forest'] } });
    const s = settle(applyMutations(t, [{ type: 'MOVE_CARD', cardId: idOf(t, name), to, controller: 'ai' }], 'ai', { tokensData: { availableTokens: [] }, forceStackTriggers: true }));
    expect(names(s, 'ai', 'Hand').filter(n => n === 'Forest')).toHaveLength(2);
  });
});
