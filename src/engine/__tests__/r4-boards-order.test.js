// CR 603.3b: a player orders the abilities of their own that trigger at once.
// Which of six hundred equal ones goes first is no question.
import { describe, it, expect } from 'vitest';
import { human, landTable, many, playLand } from './r4-boards-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';

const landed = (n, others = []) => playLand(human(landTable(n, 'Scute Swarm', { seat: 'player', others }), 'player'), 'player');
const names = s => s.stack.map(item => item.card.originalCard.name);
const offered = s => s.pendingResolutionChoice?.cards.map(c => c.name);
const pick = (s, name) => answerResolutionChoice(s, [s.pendingResolutionChoice.cards.find(c => c.name.startsWith(name)).instanceId], { tokensData: {} });
const swarms = n => Array(n).fill('Scute Swarm');

describe('ordering your own simultaneous triggers', () => {
  it.each([2, 9, 40])('%i of the same trigger ask nothing', n => {
    const s = landed(n);
    expect([names(s), s.pendingResolutionChoice || null]).toEqual([swarms(n), null]);
  });
  it('another one among them is a question, in which each kind is offered once', () => {
    const s = landed(4, ['Jaddi Offshoot']);
    expect(offered(s)).toHaveLength(2);
    expect(offered(s)).toEqual(expect.arrayContaining(['Scute Swarm Landfall Trigger (one of 4)', 'Jaddi Offshoot Landfall Trigger']));
    expect(names(pick(s, 'Jaddi')).at(-1)).toBe('Jaddi Offshoot');
  });
  it('a long run is offered as a whole as well', () => {
    const s = landed(40, ['Jaddi Offshoot']);
    expect(offered(s).filter(name => name.startsWith('Scute'))).toEqual(['Scute Swarm Landfall Trigger (one of 40)', 'Scute Swarm Landfall Trigger (all 40)']);
    const all = pick(s, 'Scute Swarm Landfall Trigger (all');
    expect([names(all), all.pendingResolutionChoice || null]).toEqual([['Jaddi Offshoot', ...swarms(40)], null]);
  });
  it('and the other one can still go in between', () => {
    let s = pick(landed(40, ['Jaddi Offshoot']), 'Scute Swarm Landfall Trigger (one');
    s = pick(s, 'Jaddi');
    expect([names(s), s.pendingResolutionChoice || null]).toEqual([[...swarms(39), 'Jaddi Offshoot', 'Scute Swarm'], null]);
  });
  it('no trigger is lost or doubled on the way', () => {
    const s = landed(12, ['Jaddi Offshoot', ...many(3, 'Grazing Gladehart', 'player')]), before = s.stack.map(i => i.instanceId).sort();
    let after = pick(s, 'Scute Swarm Landfall Trigger (all');
    while (after.pendingResolutionChoice) after = answerResolutionChoice(after, [after.pendingResolutionChoice.cards[0].instanceId], { tokensData: {} });
    expect(after.stack.map(i => i.instanceId).sort()).toEqual(before);
  });
});
