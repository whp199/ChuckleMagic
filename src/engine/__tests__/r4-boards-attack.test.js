// The attackers of one declaration tap together (CR 508.1f), and what hears it
// is asked once for all of them. Each of them is still heard.
import { describe, it, expect } from 'vitest';
import { human, many, card, table } from './r4-boards-table.fixture';
import { declareAttackers } from '../attackers';
import { runStateBasedActions } from '../sba';

const attack = (s, cards) => runStateBasedActions(declareAttackers({ ...s, currentPhase: 'declareAttackers' }, 'ai',
  cards.map(c => ({ cardId: c.instanceId, defender: 'player' })), { tokensData: {} }).state);
const heard = (s, name) => s.stack.filter(item => (item.card.originalCard?.name || item.card.name).includes(name)).length;

describe('"Whenever a Dwarf you control becomes tapped"', () => {
  const magda = (over = {}) => card('Magda, Brazen Outlaw', 'ai', over);
  it('hears every attacking Dwarf, and Magda herself', () => {
    const board = [magda(), ...many(3, 'Dwarven Grunt'), ...many(2, 'Grizzly Bears')];
    expect(heard(attack(table({ ai: { bf: board } }), board), 'Magda')).toBe(4);
  });
  it('but no Bears', () => {
    const bears = many(3, 'Grizzly Bears');
    expect(heard(attack(table({ ai: { bf: [magda(), ...bears] } }), bears), 'Magda')).toBe(0);
  });
  it('nor a Dwarf that attacks without tapping (CR 702.20b)', () => {
    const awake = card('Dwarven Grunt', 'ai', { rulesText: 'Mountainwalk\nVigilance', keywords: ['Mountainwalk', 'Vigilance'] }), other = card('Dwarven Grunt');
    expect(heard(attack(table({ ai: { bf: [magda(), awake, other] } }), [awake, other]), 'Magda')).toBe(1);
  });
  // CR 508.1i: the price is paid after the choice, for each of them.
  it('hears them as well when each has to be paid for', () => {
    const dwarves = many(2, 'Dwarven Grunt'), s = table({ ai: { bf: [magda(), ...dwarves, ...many(4, 'Forest')] }, player: { bf: ['Archangel of Tithes'] } });
    const after = attack(human(s, 'player'), dwarves);
    expect([after.aiBattlefield.filter(c => c.attacking).length, heard(after, 'Magda')]).toEqual([2, 2]);
  });
});
