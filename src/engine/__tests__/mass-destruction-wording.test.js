// 0.102 — which permanents "destroy all …" takes: both halves of a sentence,
// a lower limit on mana value, planeswalkers.
import { describe, it, expect } from 'vitest';
import { card, table, cast, drain, where } from './zone-changes.fixture';

const board = () => {
  const mine = { bear: card('Grizzly Bears'), wurm: card('Craw Wurm'), ring: card('Sol Ring'), walker: card('Garruk Wildspeaker', 'ai', { counters: { loyalty: 3 } }) };
  const theirs = { bear: card('Grizzly Bears', 'ai2'), wurm: card('Craw Wurm', 'ai2'), golem: card('Stone Golem', 'ai2'), walker: card('Garruk Wildspeaker', 'ai2', { counters: { loyalty: 3 } }) };
  return { mine, theirs, s: table({ aiBattlefield: Object.values(mine), ai2Battlefield: Object.values(theirs) }) };
};
const dead = (name, extra) => {
  const { mine, theirs, s } = board(), after = drain(cast(s, 'ai', card(name), extra));
  const gone = side => Object.keys(side).filter(k => where(after, side[k])[0]?.endsWith('Graveyard'));
  return [gone(mine), gone(theirs)];
};

describe('what "destroy all" takes', () => {
  it('In Garruk’s Wake: creatures and planeswalkers, only those you don’t control', () => {
    expect(dead("In Garruk's Wake")).toEqual([[], ['bear', 'wurm', 'golem', 'walker']]);
  });
  it('Austere Command: mana value 3 or less, mana value 4 or greater, artifacts', () => {
    expect(dead('Austere Command', { chosenModes: [2, 3] })).toEqual([['bear', 'wurm'], ['bear', 'wurm', 'golem']]);
    expect(dead('Austere Command', { chosenModes: [0, 3] })).toEqual([['wurm', 'ring'], ['wurm', 'golem']]);
    expect(dead('Austere Command', { chosenModes: [0, 2] })).toEqual([['bear', 'ring'], ['bear', 'golem']]);
  });
  it('Ritual of Soot: the upper limit still holds', () => {
    expect(dead('Ritual of Soot')).toEqual([['bear'], ['bear']]);
  });
  it('Brotherhood’s End: 3 damage to each creature and each planeswalker, or the small artifacts', () => {
    expect(dead("Brotherhood's End", { chosenModes: [0] })).toEqual([['bear', 'walker'], ['bear', 'walker']]);
    expect(dead("Brotherhood's End", { chosenModes: [1] })).toEqual([['ring'], []]);
  });
  it('a colour is no creature type: Mass Calcify spares the white creature, Perish takes only the green ones (CR 105.2)', () => {
    const lion = card('Savannah Lions', 'ai2'), golem = card('Stone Golem', 'ai2'), bear = card('Grizzly Bears', 'ai2');
    const after = name => { const s = drain(cast(table({ ai2Battlefield: [lion, golem, bear] }), 'ai', card(name))); return [lion, golem, bear].filter(c => where(s, c)[0] === 'ai2Battlefield').map(c => c.name); };
    expect([after('Mass Calcify'), after('Perish')]).toEqual([['Savannah Lions'], ['Savannah Lions', 'Stone Golem']]);
  });
});
