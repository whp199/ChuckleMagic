// "Target X and all other X with the same name as that X" and "… and all Equipment attached to it":
// one target (CR 115.1), and everything the rest of the sentence names goes with it.
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, named, resolveSpell } from './r2-effects-table.fixture';
import { compileAbilities } from '../abilities';

const rings = (hand, over = {}) => table({ ai: { hand, bf: ['Sol Ring'] }, ai2: { bf: ['Sol Ring', 'Sol Ring', 'Mind Stone', 'Hill Giant'], hand: ['Lightning Bolt', 'Disenchant'] }, ai3: { bf: ['Sol Ring'] }, ...over });
const board = s => ['ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'Battlefield').filter(n => n === 'Sol Ring').length);
const at = (s, spell) => cast(s, spell, { targets: [s.ai2Battlefield[0].instanceId] });

describe('all others with the same name', () => {
  it.each([['Maelstrom Pulse', [0, 0, 0]], ['Echoing Ruin', [0, 0, 0]], ['Banishment', [1, 0, 0]], ['Deputy of Detention', [1, 0, 1]]])('%s', (spell, left) => {
    const z = at(rings([spell]), spell);
    expect([board(z), names(z, 'ai2', 'Battlefield').slice(-2)]).toEqual([left, ['Mind Stone', 'Hill Giant']]);
  });
  it('what Deputy of Detention took comes back when it leaves', () => {
    const z = at(rings(['Deputy of Detention']), 'Deputy of Detention');
    expect(names(z, 'ai2', 'Exile')).toEqual(['Sol Ring', 'Sol Ring']);
    const back = resolveSpell(z, 'Lightning Bolt', { targetCardId: named(z, 'ai', 'Deputy of Detention')[0].instanceId }, 'ai2');
    expect([board(back), names(back, 'ai2', 'Exile')]).toEqual([[1, 2, 1], []]);
  });
  it('Legions to Ashes takes only tokens of that player along', () => {
    const s = rings(['Legions to Ashes']);
    s.ai2Battlefield[1] = { ...s.ai2Battlefield[1], isToken: true };
    s.ai3Battlefield[0] = { ...s.ai3Battlefield[0], isToken: true };
    expect([board(at(s, 'Legions to Ashes')), board(at(rings(['Legions to Ashes']), 'Legions to Ashes'))]).toEqual([[1, 0, 1], [1, 1, 1]]);
  });
  it('a face-down creature has no name to share (CR 708.2a)', () => {
    const s = table({ ai: { hand: ['Maelstrom Pulse'] }, ai2: { bf: ['Hill Giant', 'Hill Giant'] } });
    s.ai2Battlefield[1] = { ...s.ai2Battlefield[1], isFaceDown: true, faceDown: true };
    expect(at(s, 'Maelstrom Pulse').ai2Battlefield).toHaveLength(1);
  });
});

describe('the name a permanent has now', () => {
  // Witness Protection: "... named Legitimate Businessperson. (It loses all other ... names.)"
  it.each([[0, []], [1, ['Hill Giant', 'Witness Protection']], [2, ['Hill Giant']]])('Maelstrom Pulse on one of three Hill Giants, %i of them protected', (n, left) => {
    const s = table({ ai: { hand: ['Maelstrom Pulse'] }, ai2: { bf: ['Hill Giant', 'Hill Giant', 'Hill Giant'] } });
    for (let i = 0; i < n; i++) s.ai2Battlefield.push(card('Witness Protection', 'ai2', { attachedTo: s.ai2Battlefield[i].instanceId }));
    const z = cast(s, 'Maelstrom Pulse', { targets: [s.ai2Battlefield[n === 1 ? 1 : 0].instanceId] });
    expect(names(z, 'ai2', 'Battlefield')).toEqual(left);
  });
});

describe('Soul Nova', () => {
  it('exiles the attacker and the Equipment on it, and nothing else', () => {
    const s = table({ ai: { hand: ['Soul Nova'] }, ai2: { bf: ['Hill Giant', 'Mind Stone', 'Bonesplitter'] } }, { currentPhase: 'declareAttackers', activePlayer: 'ai2' });
    s.ai2Battlefield[0] = { ...s.ai2Battlefield[0], attacking: true, defender: 'ai' };
    s.ai2Battlefield.push(card('Bonesplitter', 'ai2', { attachedTo: s.ai2Battlefield[0].instanceId }));
    const z = resolveSpell(s, 'Soul Nova', { targetCardId: s.ai2Battlefield[0].instanceId });
    expect([names(z, 'ai2', 'Battlefield'), names(z, 'ai2', 'Exile').sort()]).toEqual([['Mind Stone', 'Bonesplitter'], ['Bonesplitter', 'Hill Giant']]);
  });
});

describe('a choice printed behind the target', () => {
  it.each([['Sigurd, Jarl of Ravensthorpe', /lore counter on target Saga/]])('%s says that the line is not read', (name, text) => {
    const ability = compileAbilities(card(name)).find(a => text.test(a.raw));
    expect(ability.effects.some(e => e.kind === 'unparsed')).toBe(true);
  });
  it('a plain counter on a target Saga is read', () => {
    const ability = compileAbilities({ ...card('Sigurd, Jarl of Ravensthorpe'), rulesText: '{1}: Put a lore counter on target Saga you control.' })[0];
    expect(ability.effects.map(e => e.kind)).toEqual(['counter']);
  });
});
