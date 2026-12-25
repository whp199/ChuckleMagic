// "He gains …", "It gains …", "It becomes …" behind another instruction: whom
// the pronoun is about (CR 608.2c).
import { describe, it, expect } from 'vitest';
import { table, card, activate, cast, size, has, named, line, human, idOf, settle } from './r2-effects-table.fixture';

const words = ['trample', 'menace', 'haste', 'vigilance', 'indestructible', 'shroud'];
const now = (s, name) => [size(s, name), ...words.filter(k => has(s, name, k))].join(' ');

describe('the creature that says it is meant', () => {
  it.each([
    ['Bosco, Just a Bear', ['Food'], /Sacrifice a Food/, '6/6 trample'],
    ['Edgar, Ancient Bloodlord', ['Grizzly Bears'], /Sacrifice another/, '3/4 menace'],
    ['Metalhead', ['Sol Ring'], /Sacrifice another/, '5/5 menace haste'],
    ['Hercules, Prince of Power', [], /Power-up/, '4/4 haste vigilance indestructible'],
    ['Migloz, Maze Crusher', [], /Remove an oil counter/, '4/4 menace vigilance']
  ])('%s', (name, paid, text, after) => {
    const food = { ...card('Sol Ring', 'ai'), name: 'Food Token', typeLine: 'Artifact Token — Food', rulesText: '', isToken: true };
    const s = table({ ai: { bf: [card(name, 'ai', { counters: { oil: 5 } }), ...paid.map(n => (n === 'Food' ? food : n))] }, ai2: { bf: ['Hill Giant'] } });
    const done = activate(s, name, text);
    expect(now(done, name)).toBe(after);
    expect(now(done, 'Hill Giant')).toBe('3/3');
  });
  it('Benthicore and Icehide Troll', () => {
    const wizards = [1, 2].map(n => ({ ...card('Fugitive Wizard', 'ai'), name: `Merfolk ${n}`, typeLine: 'Creature — Merfolk Wizard' }));
    const untapped = activate(table({ ai: { bf: [card('Benthicore', 'ai', { tapped: true }), ...wizards] } }), 'Benthicore', /Untap this/);
    expect([now(untapped, 'Benthicore'), named(untapped, 'ai', 'Benthicore')[0].tapped]).toEqual(['5/5 shroud', false]);
    const troll = activate(table({ ai: { bf: ['Icehide Troll', ...Array(2).fill('Snow-Covered Forest')] } }), 'Icehide Troll', /\{S\}\{S\}/);
    expect([now(troll, 'Icehide Troll'), named(troll, 'ai', 'Icehide Troll')[0].tapped]).toEqual(['4/3 indestructible', true]);
  });
});

describe('"It becomes …" of a land that was the target', () => {
  it('Koth of the Hammer: the Mountain, for the turn', () => {
    const s = activate(table({ ai: { bf: [card('Koth of the Hammer', 'ai', { counters: { loyalty: 3 } }), card('Mountain', 'ai', { tapped: true })] } }),
      'Koth of the Hammer', /Untap target Mountain/, { targets: ['Mountain'] });
    expect([size(s, 'Mountain'), named(s, 'ai', 'Mountain')[0].tapped]).toEqual(['4/4', false]);
    expect(line(s, 'Koth of the Hammer')).not.toMatch(/Creature/);
  });
  it('Tendril of the Mycotyrant: the land, which keeps its counters', () => {
    const s = activate(table({ ai: { bf: ['Tendril of the Mycotyrant', 'Forest'] } }), 'Tendril of the Mycotyrant', /seven/, { targets: ['Forest'] });
    expect([size(s, 'Forest'), line(s, 'Forest'), now(s, 'Tendril of the Mycotyrant')]).toEqual(['7/7', 'Basic Land Creature — Forest Fungus', '2/2']);
  });
});

describe('Vengeful Possession', () => {
  // CR 608.2c: control, untap and haste come before the question.
  it('takes the creature, whatever is answered', () => {
    const at = seat => table({ [seat]: { hand: ['Vengeful Possession', 'Forest'], lib: ['Shock'] }, ai2: { bf: [card('Hill Giant', 'ai2', { tapped: true })] } }, { activePlayer: seat, priorityPlayer: seat });
    const s = cast(at('ai'), 'Vengeful Possession', { targets: ['Hill Giant'] });
    expect([now(s, 'Hill Giant'), named(s, 'ai', 'Hill Giant').map(c => c.tapped)]).toEqual(['3/3 haste', [false]]);
  });
  it('is said to a person together with the question', () => {
    const s = human(table({ player: { hand: [], lib: ['Shock'] }, ai2: { bf: ['Hill Giant'] } }), 'player');
    const spell = card('Vengeful Possession', 'player');
    s.playerHand = [card('Forest', 'player')];
    s.stack = [{ instanceId: 'mine', controller: 'player', targetCardId: idOf(s, 'Hill Giant'), countered: false, card: spell }];
    expect(JSON.stringify(settle(s).requests)).toContain('GAIN_CONTROL');
  });
});
