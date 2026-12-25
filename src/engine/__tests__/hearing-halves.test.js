// "Whenever X or Y": two events, each of which triggers alone (CR 603.2). The
// half the engine reads works without the other, which is said to be missing.
import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { tellUntoldTriggers } from '../untoldTriggers';
import { card, table, move, die, raise, stacked, settle } from './hearing-cards';

const triggers = name => compileAbilities(card(name)).filter(a => a.kind === 'triggered').map(a => [a.trigger, !!a.unreadTrigger]);

describe('one half of a trigger with two events', () => {
  it('Dreadhound: a creature that dies, and a creature card milled', () => {
    expect(triggers('Dreadhound')).toEqual([['When this creature enters', false], ['Whenever a creature dies', false],
      ['Whenever a creature card is put into a graveyard from a library', false]]);
    const giant = card('Hill Giant'), s = table({ aiBattlefield: [card('Dreadhound'), giant] });
    const died = die(s, giant.instanceId);
    expect(stacked(died)).toEqual(['Dreadhound']);
    expect(settle(died).playerLife).toBe(39);
    const mill = top => settle(runStateBasedActions(applyMutations(table({ aiBattlefield: [card('Dreadhound')], aiLibrary: [card(top), card('Island')] }), [{ type: 'MILL', controller: 'ai', amount: 1 }], 'ai', { tokensData: { availableTokens: [] } }))).playerLife;
    expect([mill('Hill Giant'), mill('Forest')]).toEqual([39, 40]);
  });
  it('Case File Auditor: looks at six cards as it enters', () => {
    const auditor = card('Case File Auditor');
    const s = move(table({ aiHand: [auditor], aiLibrary: Array.from({ length: 6 }, () => card('Island')) }), auditor.instanceId, 'battlefield');
    expect(s.stack.map(i => i.card.ability.trigger)).toEqual(['When this creature enters']);
  });
  it('Surrak, Elusive Hunter: a creature you control becomes a target, for an opponent only', () => {
    const giant = card('Hill Giant'), theirs = card('Hill Giant', 'player');
    const s = table({ aiBattlefield: [card('Surrak, Elusive Hunter'), giant], playerBattlefield: [theirs], aiLibrary: [card('Island')] });
    const aimed = (by, at = giant, seat = 'ai') => raise(s, 'becameTarget', at, seat, { sourceSide: by, stackItemId: 'spell', isSpell: true });
    expect(stacked(aimed('player'))).toEqual(['Surrak, Elusive Hunter']);
    expect(settle(aimed('player')).aiHand).toHaveLength(1);
    const read = s => s.stack.filter(i => !i.card.ability.unreadTrigger).length;
    expect([aimed('player'), aimed('ai'), aimed('player', theirs, 'player')].map(read)).toEqual([1, 0, 0]);
  });
  it('the half that is not read is told, in its own words, and the card is not fully served', () => {
    const s = tellUntoldTriggers(table({ playerBattlefield: [card('Case File Auditor', 'player')], seats: { player: { kind: 'human' }, ai: { kind: 'human' } } }));
    const told = s.logHistory.join('\n');
    expect(told).toMatch(/Case File Auditor/);
    expect((s.unreadNotices || []).length).toBe(1);
    expect(told).not.toMatch(/When this creature enters/);
  });
  it('words that bind both events keep the whole trigger together', () => {
    expect(triggers('Champions of the Shoal').map(t => t[0])).toContain('Whenever this creature enters or becomes tapped');
  });
});
