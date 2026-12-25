// "The number of …" is counted when its own instruction is followed, after
// everything printed before it (CR 608.2c, 608.2h).
import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { table, card, cast, size, names, named } from './r2-effects-table.fixture';

const LIB = ['Island', 'Island', 'Island', 'Island', 'Island'];
const at = (name, own = {}, theirs = {}) => table({ ai: { ...own, hand: [name, ...(own.hand || [])], lib: own.lib || LIB }, ai2: { bf: ['Craw Wurm'], ...theirs } });

describe('a count after what changes it', () => {
  it.each([
    ['Tidy Conclusion', ['Ornithopter', 'Sol Ring'], 'Ornithopter', 41],
    ['Tidy Conclusion', ['Ornithopter', 'Sol Ring'], 'Craw Wurm', 42],
    ['Aerial Assault', [card('Serra Angel', 'ai', { tapped: true }), 'Wind Drake'], 'Serra Angel', 41]
  ])('%s with %j: %s destroyed', (name, bf, target, life) => expect(cast(at(name, { bf }), name, { targets: [target] }).aiLife).toBe(life));
  it('Deadly Embrace counts the creature it destroys', () => {
    expect(names(cast(at('Deadly Embrace'), 'Deadly Embrace', { targets: ['Craw Wurm'] }), 'ai', 'Hand')).toEqual(['Island']);
  });
  it('Commence the Endgame counts the cards it drew', () => {
    const s = cast(at('Commence the Endgame', { hand: ['Sol Ring'] }), 'Commence the Endgame');
    expect(s.aiBattlefield.map(c => c.counters['+1/+1'])).toEqual([3]);
  });
  it('Bumi\'s Feast Lecture counts the Food it made', () => {
    expect(size(cast(at("Bumi's Feast Lecture", { bf: ['Forest'] }), "Bumi's Feast Lecture", { targets: ['Forest'] }), 'Forest')).toBe('2/2');
  });
  it('Peer Past the Veil counts the cards it discarded', () => {
    expect(names(cast(at('Peer Past the Veil', { hand: ['Sol Ring', 'Hill Giant'], gy: ['Forest'] }), 'Peer Past the Veil'), 'ai', 'Hand')).toHaveLength(3);
  });
  it('Moldgraf Millipede counts the cards it milled', () => {
    const s = cast(at('Moldgraf Millipede', { lib: ['Hill Giant', 'Grizzly Bears', 'Forest', 'Island'] }), 'Moldgraf Millipede');
    expect(size(s, 'Moldgraf Millipede')).toBe('4/4');
  });
  it('Fortifying Draught and Nightmare\'s Thirst count the life they gain', () => {
    expect(size(cast(at('Fortifying Draught'), 'Fortifying Draught', { targets: ['Craw Wurm'] }), 'Craw Wurm')).toBe('8/6');
    expect(size(cast(at("Nightmare's Thirst"), "Nightmare's Thirst", { targets: ['Craw Wurm'] }), 'Craw Wurm')).toBe('5/3');
  });
  it('Essence Pulse too, once', () => expect(size(cast(at('Essence Pulse'), 'Essence Pulse'), 'Craw Wurm')).toBe('4/2'));
});

describe('"the number of counters on it"', () => {
  // CR 608.2h: the target as it was before it left.
  it.each([[3, 43], [0, 40]])('Flay Essence on a creature with %i', (n, life) => {
    const s = cast(at('Flay Essence', {}, { bf: [card('Craw Wurm', 'ai2', { counters: n ? { '+1/+1': n } : {} })] }), 'Flay Essence', { targets: ['Craw Wurm'] });
    expect([s.aiLife, named(s, 'ai2', 'Craw Wurm')]).toEqual([life, []]);
  });
});

describe('an X defined in other words', () => {
  const mode = (state, name, targets, chosenModes) => cast(state, name, { targets, chosenModes });
  it('Collision Course counts creatures and Vehicles, each once', () => {
    const s = table({ ai: { hand: ['Collision Course'], bf: ['Grizzly Bears', "Smuggler's Copter", 'Sol Ring'] }, ai2: { bf: ['Craw Wurm', 'Hill Giant'] } });
    expect(named(mode(s, 'Collision Course', ['Craw Wurm'], [0]), 'ai2', 'Craw Wurm')[0].damageMarked).toBe(2);
  });
  it('Chainer\'s Torment: a token as big as half the life, and the same X as damage', () => {
    // CR 107.3i: one X in the whole ability; the damage does not make it smaller.
    const saga = compileAbilities(card("Chainer's Torment")).find(a => a.stage?.n === 3);
    const s = table({ ai: { life: 31 } });
    const made = applyMutations(s, toMutations(saga, { controller: 'ai', state: s, sourceCard: card("Chainer's Torment") }), 'ai');
    expect([made.aiLife, made.aiBattlefield.map(c => size(made, c.name))]).toEqual([15, ['16/16']]);
  });
  it('one nobody reads is not read', () => {
    expect(JSON.stringify(compileAbilities(card('Mount Velus Manticore')))).toContain('"kind":"unparsed"');
    expect(JSON.stringify(compileAbilities(card('Collision Course')))).not.toContain('"kind":"unparsed"');
  });
});
