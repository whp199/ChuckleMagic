// CR 603.10a: what triggers on leaving, and how often, is read on the table as it was before the departure.
import { describe, it, expect } from 'vitest';
import { cast, table } from './r5-deaths-table.fixture';

const lives = s => ['ai', 'ai2', 'ai3', 'player'].map(seat => s[`${seat}Life`]);
const [L] = lives(table());
const drained = mine => [L + mine, L - mine, L - mine, L - mine];

describe('a batch watcher', () => {
  it('Great Fierce Bee hears the whole batch it left with, and none from the graveyard', () => {
    // "Whenever one or more other creatures die, scry 1."
    const scries = (zones, spell) => cast(table({ ai: { hand: [spell], lib: ['Forest', 'Forest'], ...zones } }), spell).logHistory.filter(l => /^\[Scry\]/.test(l)).length;
    expect([scries({ bf: ['Great Fierce Bee', 'Hill Giant'] }, 'Wrath of God'), scries({ bf: ['Great Fierce Bee', 'Hill Giant'] }, 'Blasphemous Act'),
      scries({ bf: ['Hill Giant'], gy: ['Great Fierce Bee'] }, 'Living Death')]).toEqual([1, 1, 0]);
  });
});

// CR 603.2d: the doubler is asked for on the table the deaths were seen on.
describe('trigger doublers that die in the same moment', () => {
  it.each([['Teysa Karlov', 'Blasphemous Act'], ['Teysa Karlov', 'Wrath of God'], ['Drivnod, Carnage Dominus', 'Wrath of God']])('%s, %s: every death triggers twice', (doubler, spell) => {
    expect(lives(cast(table({ ai: { bf: [doubler, 'Zulaport Cutthroat', 'Hill Giant'], hand: [spell] } }), spell))).toEqual(drained(6));
  });
  it('Teysa alone dies: twice', () => {
    expect(lives(cast(table({ ai: { bf: ['Teysa Karlov', 'Zulaport Cutthroat'], hand: ['Murder'] } }), 'Murder', { targets: ['Teysa Karlov'] }))).toEqual(drained(2));
  });
  it('a creature\'s own death trigger too (Doomed Traveler), but not after Teysa is gone', () => {
    const both = cast(table({ ai: { bf: ['Teysa Karlov', 'Doomed Traveler'], hand: ['Wrath of God'] } }), 'Wrath of God');
    const later = cast(cast(table({ ai: { bf: ['Teysa Karlov', 'Doomed Traveler'], hand: ['Murder', 'Lightning Bolt'] } }), 'Murder', { targets: ['Teysa Karlov'] }),
      'Lightning Bolt', { targets: ['Doomed Traveler'] });
    expect([both.aiBattlefield.length, later.aiBattlefield.length]).toEqual([2, 1]);
  });
  it('an opponent\'s Teysa doubles nothing of mine', () => {
    expect(lives(cast(table({ ai: { bf: ['Zulaport Cutthroat'], hand: ['Wrath of God'] }, ai2: { bf: ['Teysa Karlov'] } }), 'Wrath of God'))).toEqual(drained(1));
  });
  it('Hushbringer silences the deaths it shares', () => {
    expect(lives(cast(table({ ai: { bf: ['Hushbringer', 'Zulaport Cutthroat', 'Hill Giant'], hand: ['Blasphemous Act'] } }), 'Blasphemous Act'))).toEqual(drained(0));
  });
});
