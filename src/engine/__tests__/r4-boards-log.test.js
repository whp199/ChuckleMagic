// "Put a +1/+1 counter on each creature you control" with a large board, or an
// attack of all of it: the log names the number instead of saying the same for
// every single creature.
import { describe, it, expect } from 'vitest';
import { many, table } from './r4-boards-table.fixture';
import { applyMutations } from '../mutations';
import { declareAttackers } from '../attackers';
import { resolveCombatDamage } from '../../services/combatResolve';

const board = (n, others = []) => table({ ai: { bf: [...others, ...many(n, 'Grizzly Bears')] } });
const place = (s, more = () => ({})) => applyMutations(s, s.aiBattlefield.filter(c => c.name === 'Grizzly Bears')
  .map((c, i) => ({ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: '+1/+1', amount: 1, ...more(i) })), 'ai', {});
const said = (before, after) => after.logHistory.slice(before.logHistory.length);
const counters = s => s.aiBattlefield.filter(c => c.name === 'Grizzly Bears').map(c => c.counters['+1/+1']);

describe('counters on many cards at once', () => {
  it('one line from ten on, and every card has its counter', () => {
    const s = board(40), after = place(s);
    expect(said(s, after)).toEqual(['Placed 1 +1/+1 counter on 40 cards.']);
    expect(counters(after)).toEqual(Array(40).fill(1));
  });
  it('fewer are named one by one', () => {
    const s = board(9);
    expect(said(s, place(s))).toEqual(s.aiBattlefield.map(c => `Placed 1 +1/+1 counter on "${c.name}".`));
  });
  it('another number of them begins a new line', () => {
    const s = board(24);
    expect(said(s, place(s, i => ({ amount: i < 12 ? 1 : 2 })))).toEqual(['Placed 1 +1/+1 counter on 12 cards.', 'Placed 2 +1/+1 counters on 12 cards.']);
  });
  // CR 614.1a: the replacement is said once for the line it belongs to.
  it('what replaces each of them is said once', () => {
    const s = board(15, ['Doubling Season']), lines = said(s, place(s));
    expect(lines).toEqual([expect.stringContaining('"Doubling Season"'), 'Placed 2 +1/+1 counters on 15 cards.']);
  });
  it('what else happened in between stays in the log', () => {
    const s = board(12), one = s.aiBattlefield.map(c => ({ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: '+1/+1', amount: 1 }));
    const lines = said(s, applyMutations(s, one.flatMap(m => [m, { type: 'LOG_MESSAGE', message: 'Something else.' }]), 'ai', {}));
    expect(lines.filter(l => l === 'Something else.')).toHaveLength(12);
    expect(lines).toHaveLength(24);
  });
});

describe('an attack of many creatures', () => {
  const attack = (n) => {
    const s = { ...board(n, ['Craw Wurm']), currentPhase: 'declareAttackers' };
    const { state } = declareAttackers(s, 'ai', s.aiBattlefield.map(c => ({ cardId: c.instanceId, defender: 'player' })), { tokensData: {} });
    return { declared: said(s, state), damage: said(state, resolveCombatDamage({ ...state, currentPhase: 'combatDamage' }).steps[0].state), life: s.playerLife };
  };
  it('names a number for ten or more of one name', () => {
    const { declared, damage } = attack(40);
    expect(declared[0]).toMatch(/^Combat: AI declares attackers: "Craw Wurm"[^,]*, 40 × "Grizzly Bears"[^,]*\.$/);
    expect(damage.filter(l => l.includes('Unblocked'))).toEqual(['Combat: Unblocked "Craw Wurm" deals 6 damage to the defending player.',
      'Combat: Unblocked "Grizzly Bears" deals 2 damage to the defending player. (40 times)']);
  });
  it('and each of them for fewer', () => {
    const { declared, damage } = attack(9);
    expect(declared[0].match(/"Grizzly Bears"/g)).toHaveLength(9);
    expect(damage.filter(l => l.includes('Unblocked "Grizzly Bears"'))).toHaveLength(9);
  });
});
