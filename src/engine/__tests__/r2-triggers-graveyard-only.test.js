import { describe, it, expect } from 'vitest';
import { card, cast, change, fire, human, names, play, settle, table, waiting } from './r2-triggers.fixture';

const HAND = ['Forest', 'Swamp', 'Grizzly Bears', 'Divination', 'Shock', 'Shock'];
const land = name => s => play(s, { type: 'PLAY_LAND', cardId: s.aiHand.find(c => c.name === name).instanceId });
const move = (from, name) => s => settle(change(s, [{ type: 'MOVE_CARD', cardId: s[from].find(c => c.name === name).instanceId, to: 'graveyard' }]));
const step = type => s => settle(fire(s, { type, controller: 'ai' }));
const WOKEN = [
  ['Bloodghast', land('Forest'), 'bf'], ['Nether Traitor', move('aiBattlefield', 'Hill Giant'), 'bf'], ['Squee, Goblin Nabob', step('upkeep'), 'hand'],
  ['Old One Eye', step('firstMain'), 'hand'], ['Hormagaunt Horde', land('Forest'), 'hand'], ['Veilborn Ghoul', land('Swamp'), 'hand'],
  ['Masked Admirers', s => cast(s, 'Grizzly Bears'), 'hand'], ["Shambling Cie'th", s => cast(s, 'Divination'), 'hand'],
  ['Deathless Knight', s => settle(change(s, [{ type: 'CHANGE_LIFE', target: 'ai', amount: 2 }])), 'hand'], ['Centaur Vinecrasher', move('aiHand', 'Forest'), 'hand']
];
const run = (name, act, zone) => {
  const s = table({ ai: { hand: HAND, lib: ['Forest', 'Forest', 'Forest'], [zone]: [name] } });
  s.aiBattlefield.push(card('Hill Giant'));
  return act(s);
};

// CR 113.6k: an ability that takes its own card out of the graveyard works
// only there.
describe('"return this card from your graveyard"', () => {
  it.each(WOKEN)('%s comes back from the graveyard', (name, act, to) => {
    expect(names(run(name, act, 'gy'), 'ai', to)).toContain(name);
  });
  it.each(WOKEN)('%s on the battlefield says and costs nothing', (name, act) => {
    const s = run(name, act, 'bf');
    expect(names(s, 'ai', 'bf')).toContain(name);
    expect(s.logHistory.filter(line => /\[(?:May|Pay-gate|Trigger|Landfall)\]/.test(line) && line.includes(name))).toEqual([]);
  });
  it('a person is not asked for Bloodghast while it is on the battlefield', () => {
    const c = card('Bloodghast', 'player');
    const s = zone => waiting(fire(human(table({ player: { [zone]: [c] } }, { activePlayer: 'player' }), 'player'), { type: 'landfall', controller: 'player', subject: card('Forest', 'player') }));
    expect([s('bf'), s('gy')]).toEqual([[], ['Bloodghast']]);
  });
  it("what a creature's other abilities hear is kept", () => {
    const c = card('Old One Eye');
    expect(names(settle(fire(table({ ai: { bf: [c] } }), { type: 'etb', controller: 'ai', subject: c })), 'ai', 'bf')).toEqual(['Old One Eye', 'Tyranid Token']);
  });
});
