// CR 101.3: what is impossible in an instruction is not done, the rest is. CR 608.2h: what an effect needs to know of a
// card that is not (or no longer) where it was put is read from what is known of it.
import { describe, it, expect } from 'vitest';
import { cast, idOf, names, table } from './r5-deaths-table.fixture';

const L = table().aiLife;
const reanimate = (spell, { bf = [], theirs = [] } = {}) => {
  const s = table({ ai: { bf, hand: [spell], gy: ['Llanowar Elves'], lib: ['Hill Giant', 'Hill Giant', 'Hill Giant'] }, ai2: { bf: theirs } });
  return cast(s, spell, { targets: [idOf(s, 'Llanowar Elves')] });
};

describe("a creature card that Grafdigger's Cage keeps in the graveyard", () => {
  const cage = { bf: ["Grafdigger's Cage"] };
  it('Reanimate costs its life all the same', () => {
    const s = reanimate('Reanimate', cage);
    expect([s.aiLife, names(s, 'ai', 'Graveyard')]).toEqual([L - 1, ['Llanowar Elves', 'Reanimate']]);
  });
  it('it is still an Elf for Return Upon the Tide', () => {
    expect(names(reanimate('Return Upon the Tide', cage), 'ai', 'Battlefield')).toEqual(["Grafdigger's Cage", 'Elf Warrior Token', 'Elf Warrior Token']);
  });
  it('but it explores nothing (Defossilize)', () => {
    const s = reanimate('Defossilize', cage);
    expect([names(s, 'ai', 'Library').length, names(s, 'ai', 'Battlefield')]).toEqual([3, ["Grafdigger's Cage"]]);
  });
});

it('a creature that dies as it comes back (Elesh Norn) is paid for too', () => {
  const s = reanimate('Reanimate', { theirs: ['Elesh Norn, Grand Cenobite'] });
  expect([s.aiLife, names(s, 'ai', 'Battlefield')]).toEqual([L - 1, []]);
});
it('and one that comes back is paid for once', () => {
  const s = reanimate('Reanimate');
  expect([s.aiLife, names(s, 'ai', 'Battlefield')]).toEqual([L - 1, ['Llanowar Elves']]);
});
