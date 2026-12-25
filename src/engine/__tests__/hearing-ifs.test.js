// "When …, if <condition>, …": without the condition the ability does not
// trigger at all, and it is asked again as it resolves (CR 603.4).
import { describe, it, expect } from 'vitest';
import { card, table, move, raise, stacked, settle } from './hearing-cards';

const entered = (name, field) => { const c = card(name); return move(table({ aiHand: [c], aiBattlefield: field, aiLibrary: [card('Island')] }), c.instanceId, 'battlefield'); };

describe('a condition read with the effect behind it', () => {
  it('Garruk\'s Uprising: a creature with power 4 or greater, as it enters and as it resolves', () => {
    expect(stacked(entered("Garruk's Uprising", [card('Hill Giant')]))).toEqual([]);
    const s = entered("Garruk's Uprising", [card('Shivan Dragon')]);
    expect(stacked(s)).toEqual(["Garruk's Uprising"]);
    expect(settle(s).aiHand).toHaveLength(1);
    expect(settle({ ...s, aiBattlefield: s.aiBattlefield.filter(c => c.name !== 'Shivan Dragon') }).aiHand).toHaveLength(0);
  });
  it('Dwynen\'s Elite: ANOTHER Elf', () => {
    expect([[], [card('Hill Giant')], [card('Llanowar Elves')]].map(field => stacked(entered("Dwynen's Elite", field)).length)).toEqual([0, 0, 1]);
  });
  it('Inventors\' Fair: three artifacts at its controller\'s upkeep', () => {
    const upkeep = n => settle(raise(table({ aiBattlefield: [card("Inventors' Fair"), ...Array.from({ length: n }, () => card('Memnite'))] }), 'upkeep', null));
    expect(upkeep(2)).toMatchObject({ aiLife: 40 });
    expect(upkeep(2).logHistory.join(' ')).not.toMatch(/Inventors/);
    expect(upkeep(3).aiLife).toBe(41);
  });
  it('Complex Automaton: seven permanents of any kind', () => {
    const upkeep = n => { const c = card('Complex Automaton'); return settle(raise(table({ aiBattlefield: [c, ...Array.from({ length: n }, () => card('Memnite'))] }), 'upkeep', null)).aiHand.length; };
    expect([upkeep(5), upkeep(6)]).toEqual([0, 1]);
  });
  it('Loyal Apprentice: only with its controller\'s commander there', () => {
    const combat = over => stacked(raise(table({ aiBattlefield: [card('Loyal Apprentice'), card('Hill Giant', 'ai', over)] }), 'beginCombat', null));
    expect([combat({}), combat({ isCommander: true })]).toEqual([[], ['Loyal Apprentice']]);
  });
});

// The parts of an effect happen in the order they are written (CR 608.2c).
describe('"… Then if …" asks what the part before it left', () => {
  it('Leinore, Autumn Sovereign: three different powers with the counter, not without it', () => {
    const drawn = pick => {
      const field = [card('Leinore, Autumn Sovereign'), card('Hill Giant'), card('Hill Giant')];
      const s = raise(table({ aiBattlefield: field, aiLibrary: [card('Island')] }), 'beginCombat', null);
      return settle({ ...s, stack: s.stack.map(i => ({ ...i, targetCardId: field[pick].instanceId })) }).aiHand.length;
    };
    expect([drawn(0), drawn(1)]).toEqual([0, 1]);
  });
});
