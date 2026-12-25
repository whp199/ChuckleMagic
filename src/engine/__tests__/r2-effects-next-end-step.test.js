// "Create a … token … at the beginning of the next end step": a delayed
// trigger, once (CR 603.7), not a token right away.
import { describe, it, expect } from 'vitest';
import { table, activate, cast, settle, size, has } from './r2-effects-table.fixture';
import { fireUpkeepEndTriggers } from '../mutations';
import { phaseTriggerEventFor } from '../phases';
import { progressPhase } from '../../services/gameEngine';

// On to the next step, its triggers put on the stack and resolved.
const on = s => { const n = progressPhase(s), event = phaseTriggerEventFor(n.currentPhase); return settle(event ? fireUpkeepEndTriggers(n, event, n.activePlayer).state : n); };
const until = (s, step, n = 1) => { let y = s; for (let i = 0; i < 80 && n > 0; i += 1) { y = on(y); if (y.currentPhase === step) n -= 1; } return y; };
const LIB = ['Island', 'Island', 'Island', 'Island', 'Island'];
const tokens = s => s.aiBattlefield.filter(c => c.isToken).map(c => c.name);

describe('a token at the next end step', () => {
  it.each([['Giant Caterpillar', 'Butterfly', '1/1'], ['Transluminant', 'Spirit', '1/1']])('%s', (name, token, pt) => {
    const s = activate(table({ ai: { bf: [name], lib: LIB }, ai2: { lib: LIB }, ai3: { lib: LIB }, player: { lib: LIB } }, { currentPhase: 'main1' }), name, /Create/);
    expect([tokens(s), s.aiGraveyard.map(c => c.name)]).toEqual([[], [name]]);
    const end = until(s, 'end'), made = tokens(end)[0];
    expect([tokens(end).length, made.includes(token), size(end, made), has(end, made, 'flying')]).toEqual([1, true, pt, true]);
    expect(tokens(until(end, 'end', 2))).toHaveLength(1);
  });
  it('Rukh Egg, when it dies', () => {
    const s = cast(table({ ai: { hand: ['Murder'], bf: ['Rukh Egg'], lib: LIB } }, { currentPhase: 'main1' }), 'Murder', { targets: ['Rukh Egg'] });
    expect(tokens(s)).toEqual([]);
    expect(size(until(s, 'end'), tokens(until(s, 'end'))[0])).toBe('4/4');
  });
  it('made in an end step, it waits for the next one', () => {
    const s = activate(table({ ai: { bf: ['Transluminant'], lib: LIB }, ai2: { lib: LIB }, ai3: { lib: LIB }, player: { lib: LIB } }, { currentPhase: 'end' }), 'Transluminant', /Create/);
    const next = until(s, 'upkeep');
    expect([tokens(s), tokens(next), tokens(until(next, 'end')).length, tokens(until(next, 'end', 2)).length]).toEqual([[], [], 1, 1]);
  });
});
