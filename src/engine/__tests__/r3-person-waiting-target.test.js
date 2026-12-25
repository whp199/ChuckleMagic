// A person's triggered ability waits for its target. If there is a legal one
// it takes one (CR 603.3d): Esc and Cancel may not leave it out, unless the
// words are "up to one" or "you may".
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { card, table, fires, resolve, names } from './r3-person.fixture';
import { targetStillOwed } from '../waitingTarget';

const CHAPTER = { type: 'sagaChapter', payload: { previousLore: 0 } };
const rabbit = () => card('Of Herbs and Stewed Rabbit', 'player', { counters: { lore: 1 } });
const owed = (name, zones = {}, event = {}) => {
  const s = table({ player: { bf: [name === 'Of Herbs and Stewed Rabbit' ? rabbit() : name, 'Forest'], ...zones.player }, ai: { bf: ['Grizzly Bears', 'Sol Ring'], ...zones.ai } });
  return targetStillOwed(s, fires(s, name, event).item);
};

describe('a trigger that must be given its target', () => {
  it.each([
    ['Ravenous Chupacabra'], // "destroy target creature an opponent controls"
    ['Archaeomancer', { player: { gy: ['Shock'] } }], // "return target instant or sorcery card from your graveyard"
    ['Badgermole Cub'], // the keyword stands for "target land you control"
    ['Badgermole'],
    ['Dimension X Pizzasaur'] // the "up to one target" is that of its "When you do" (CR 603.12)
  ])('%s cannot go without one', (name, zones) => {
    expect(owed(name, zones)).toBeTruthy();
  });
  it.each([
    ['Skyclave Apparition'], // "up to one target nonland, nontoken permanent"
    ['Reclamation Sage'], // "you may destroy target artifact or enchantment"
    ['Noxious Gearhulk'], // "you may destroy another target creature"
    ['Of Herbs and Stewed Rabbit', {}, CHAPTER] // "on up to one target creature"
  ])('%s may go without one', (name, zones, event) => {
    expect(owed(name, zones, event)).toBeNull();
  });
  it('nothing legal to take: nothing is owed', () => {
    expect(owed('Ravenous Chupacabra', { ai: { bf: ['Sol Ring'] } })).toBeNull();
  });
  it('both ways out of the targeting mode ask first', () => {
    const table = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const cancel = table.slice(table.indexOf('const cancelTargeting = '), table.indexOf('const onKey = (e) => { if (e.key === \'Escape\') cancelTargeting(); };'));
    expect(cancel.length).toBeGreaterThan(200);
    expect(cancel.indexOf('targetStillOwed(')).toBeGreaterThan(-1);
    expect(cancel.indexOf('targetStillOwed(')).toBeLessThan(cancel.indexOf('setTargeting(null)'));
    expect(table).toContain('onClick={cancelTargeting}');
    expect(table).not.toContain('onClick={() => setTargeting(null)}');
  });
});

describe('a trigger that goes without its "up to one" target', () => {
  it('still does the rest: Of Herbs and Stewed Rabbit makes its Food, with a creature there or not', () => {
    for (const bf of [[rabbit(), 'Grizzly Bears'], [rabbit()]]) {
      const s = table({ player: { bf } }), done = resolve(fires(s, 'Of Herbs and Stewed Rabbit', CHAPTER), { skipTargeting: true }).state;
      expect(names(done.playerBattlefield).some(n => /^Food/.test(n))).toBe(true);
      expect(done.playerBattlefield.find(c => c.name === 'Grizzly Bears')?.counters?.['+1/+1'] || 0).toBe(0);
    }
  });
  it('still does the rest: Persistent Constrictor costs that opponent 1 life', () => {
    const s = table({ player: { bf: ['Persistent Constrictor'] }, ai: { bf: ['Grizzly Bears'] } }, { activePlayer: 'ai' });
    const done = resolve(fires(s, 'Persistent Constrictor', { type: 'upkeep', controller: 'ai', subject: null }), { skipTargeting: true }).state;
    expect(done.aiLife).toBe(39);
    expect(done.aiBattlefield[0].counters['-1/-1'] || 0).toBe(0);
    expect(done.logHistory.some(l => /no target chosen/.test(l))).toBe(true);
    expect(done.logHistory.some(l => /declined/.test(l))).toBe(false);
  });
  it('is asked for the target all the same while one could be taken', () => {
    const s = table({ player: { bf: [rabbit(), 'Grizzly Bears'] } });
    expect(resolve(fires(s, 'Of Herbs and Stewed Rabbit', CHAPTER)).handled).toBe(false);
  });
});

describe('a trigger without a target on a card that aims elsewhere', () => {
  it('Zacama\'s "untap all lands you control" is read by its own words, not by its {2}{G} ability', () => {
    const s = table({ player: { bf: [card('Zacama, Primal Calamity', 'player', { wasCast: true })] }, ai: { bf: ['Sol Ring'] } });
    const { item } = fires(s, 'Zacama, Primal Calamity');
    expect(item.card.ability.raw).toMatch(/^When Zacama enters/);
    expect(targetStillOwed(s, item)).toBeNull();
    const asks = readFileSync('src/components/Tabletop.jsx', 'utf8').split('\n').find(l => l.includes('gain control of)\\s+(up to one'));
    expect(asks).toContain('.test(card.ability?.raw || card.originalCard?.rulesText');
  });
});
