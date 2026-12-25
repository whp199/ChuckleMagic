// CR 606.4: the cost of a loyalty ability is counters put on the planeswalker (or taken off). What changes or watches
// counters being put sees them, but a cost is no effect (CR 118.1): "if an effect would put …" leaves them alone.
import { describe, it, expect } from 'vitest';
import { activate, card, table } from './r5-deaths-table.fixture';

const FIVE = ['Forest', 'Forest', 'Forest', 'Forest', 'Forest'];
const jace = (over = {}) => card('Jace Beleren', 'ai', { counters: { loyalty: 3 }, ...over });
const setup = (mine, theirs = []) => table({ ai: { bf: [jace(), ...mine], lib: FIVE }, ai2: { bf: theirs, lib: FIVE }, ai3: { lib: FIVE }, player: { lib: FIVE } });
const loyalty = s => s.aiBattlefield.find(c => c.name === 'Jace Beleren').counters.loyalty;
const plusTwo = (mine, theirs) => activate(setup(mine, theirs), 'Jace Beleren', /each player draws a card/i);

describe('the +2 of Jace Beleren at 3 loyalty', () => {
  it.each([
    ['alone', [], [], 5],
    ['Vorinclex, Monstrous Raider: twice that many', ['Vorinclex, Monstrous Raider'], [], 7],
    ["an opponent's Vorinclex: half", [], ['Vorinclex, Monstrous Raider'], 4],
    ["Lae'zel: that many plus one", ["Lae'zel, Vlaakith's Champion"], [], 6],
    ["an opponent's Lae'zel: nothing", [], ["Lae'zel, Vlaakith's Champion"], 5],
    ['Doubling Season speaks of effects', ['Doubling Season'], [], 5],
    ['Doubling Season beside Vorinclex', ['Doubling Season', 'Vorinclex, Monstrous Raider'], [], 7]
  ])('%s', (_, mine, theirs, after) => { expect(loyalty(plusTwo(mine, theirs))).toBe(after); });
  it('All Will Be One sees the counters put', () => {
    const s = plusTwo(['All Will Be One']);
    expect(s.logHistory.filter(l => /All Will Be One/.test(l)).length).toBeGreaterThan(0);
  });
  it('and the −1 is taken off as printed', () => {
    const s = activate(setup(['Vorinclex, Monstrous Raider', 'All Will Be One']), 'Jace Beleren', /target player draws a card/i, { targets: ['ai'] });
    expect([loyalty(s), s.logHistory.filter(l => /All Will Be One/.test(l)).length]).toEqual([2, 0]);
  });
});

it("Devoted Druid's -1/-1 counter is a cost too: Doubling Season does not kill the Druid, Vorinclex does", () => {
  const druid = more => activate(table({ ai: { bf: [card('Devoted Druid', 'ai', { tapped: true }), ...more] } }), 'Devoted Druid', /untap/i).aiBattlefield
    .filter(c => c.name === 'Devoted Druid').map(c => [c.tapped, c.counters['-1/-1']]);
  expect([druid(['Doubling Season']), druid(['Vorinclex, Monstrous Raider'])]).toEqual([[[false, 1]], []]);
});
