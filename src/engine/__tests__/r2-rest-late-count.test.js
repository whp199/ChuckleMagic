// A number is read when the instruction that uses it is carried out (CR 608.2h):
// "discard your hand. Then draw X cards, where X is …" counts what was just discarded.
import { describe, it, expect } from 'vitest';
import { table, cast, card, names, life } from './r2-rest.fixture';

const lib = Array(8).fill('Island');
describe('a count after an instruction that changes it', () => {
  it('Peer Past the Veil counts the card types of the hand it discarded', () => {
    const s = cast(table({ ai: { hand: ['Peer Past the Veil', 'Hill Giant', 'Divination'], lib } }), 'Peer Past the Veil');
    // A creature and a sorcery; the spell itself is still on the stack (CR 608.2n).
    expect(names(s, 'ai', 'Hand')).toEqual(['Island', 'Island']);
  });
  it('Deadly Embrace counts the creature it destroyed', () => {
    const s = cast(table({ ai: { hand: ['Deadly Embrace'], lib }, ai2: { bf: ['Hill Giant'] } }), 'Deadly Embrace', { targets: ['Hill Giant'] });
    expect(names(s, 'ai', 'Hand')).toEqual(['Island']);
  });
  it('… and nothing when that creature cannot be destroyed', () => {
    const s = table({ ai: { hand: ['Deadly Embrace'], lib }, ai2: { bf: ['Darksteel Myr'] } });
    expect(names(cast(s, 'Deadly Embrace', { targets: ['Darksteel Myr'] }), 'ai', 'Hand')).toEqual([]);
  });
  it('Moldgraf Millipede counts the creature cards it milled', () => {
    const s = cast(table({ ai: { hand: ['Moldgraf Millipede'], lib: ['Hill Giant', 'Craw Wurm', 'Island', 'Island'], gy: ['Grizzly Bears'] } }), 'Moldgraf Millipede');
    expect(s.aiBattlefield[0].counters).toMatchObject({ '+1/+1': 3 });
  });
  it('For the Common Good counts the tokens it made', () => {
    const s = cast(table({ ai: { hand: ['For the Common Good'], bf: [card('Hill Giant', 'ai', { isToken: true })] } }), 'For the Common Good', { targets: ['Hill Giant'], xValue: 2 });
    expect(life(s, 'ai')).toBe(43);
  });
});
