import { describe, it, expect } from 'vitest';
import { card, cast, fire, names, settle, table } from './r2-triggers.fixture';

// CR 603.3b: what an instruction wakes goes on the stack once the instruction
// is done; a card drawn in the middle of it was one of the cards it moved.
describe('a draw woken by an entry waits for the rest of the instruction', () => {
  it('They Came from the Pipes: two cards manifested, two put away, then two drawn', () => {
    const pipes = card('They Came from the Pipes');
    const s = settle(fire(table({ ai: { bf: [pipes], lib: ['Hill Giant', 'Forest', 'Serra Angel', 'Island', 'Shock', 'Opt', 'Divination'] } }), { type: 'etb', controller: 'ai', subject: pipes }));
    expect([names(s, 'ai', 'hand'), names(s, 'ai', 'gy'), names(s, 'ai', 'lib')]).toEqual([['Shock', 'Opt'], ['Forest', 'Island'], ['Divination']]);
  });
  it.each(['Elemental Bond', 'The Great Henge'])('Genesis Wave with %s: the drawn card stays in the hand', watcher => {
    const s = settle(cast(table({ ai: { bf: [watcher], hand: ['Genesis Wave'], lib: ['Shock', 'Hill Giant', 'Opt', 'Divination', 'Lava Axe', 'Serra Angel'] } }), 'Genesis Wave', { xValue: 4 }));
    expect([names(s, 'ai', 'hand'), names(s, 'ai', 'gy'), names(s, 'ai', 'lib')]).toEqual([['Lava Axe'], ['Shock', 'Opt', 'Divination', 'Genesis Wave'], ['Serra Angel']]);
  });
});
