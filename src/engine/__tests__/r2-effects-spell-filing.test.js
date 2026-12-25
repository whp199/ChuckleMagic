// Where a spell goes that found nothing to do, and which of three chosen modes a person is asked about.
import { describe, it, expect } from 'vitest';
import { table, cast, size, names, named, human, resolveSpell, settle } from './r2-effects-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { resolveWithFallback } from '../resolution';
import { declareAttackers } from '../attackers';

const person = zones => human(table({ player: zones }, { activePlayer: 'player', priorityPlayer: 'player' }), 'player');
// The route of a seat nobody else decides for: the item is on the stack and resolves.
const resolves = (s, name, who, extra = {}) => {
  const c = s[`${who}Hand`].find(x => x.name === name), item = { instanceId: 'stk', controller: who, castFrom: 'hand', card: c, ...extra };
  return resolveWithFallback({ ...s, [`${who}Hand`]: s[`${who}Hand`].filter(x => x !== c), stack: [item] }, item, { reason: 'noAi' });
};

describe('Whispering Madness with nobody holding a card', () => {
  it('is still encoded on a creature (CR 702.99a): by the computer at once, by a person when asked', () => {
    const s = resolves(table({ ai: { hand: ['Whispering Madness'], bf: ['Craw Wurm'] } }), 'Whispering Madness', 'ai');
    expect([names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Exile')]).toEqual([[], ['Whispering Madness']]);
    const asked = resolves(person({ hand: ['Whispering Madness'], bf: ['Craw Wurm'] }), 'Whispering Madness', 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player' });
  });
  it('goes to the graveyard when there is no creature to encode it on', () => {
    const s = resolves(table({ ai: { hand: ['Whispering Madness'] } }), 'Whispering Madness', 'ai');
    expect([names(s, 'ai', 'Graveyard'), names(s, 'ai', 'Exile')]).toEqual([['Whispering Madness'], []]);
  });
});

describe('a mode chosen among several', () => {
  it('Riveteers Confluence: a land from the hand, and one from the graveyard, tapped', () => {
    const at = zones => cast(table({ ai: { hand: ['Riveteers Confluence', ...(zones.hand || [])], gy: zones.gy || [] } }), 'Riveteers Confluence', { chosenModes: [6, 7, 8] });
    const s = at({ hand: ['Forest'], gy: ['Island', 'Shock'] });
    expect(s.aiBattlefield.map(c => [c.name, !!c.tapped]).sort()).toEqual([['Forest', true], ['Island', true]]);
    expect(at({ hand: ['Shock'], gy: ['Shock'] }).aiBattlefield).toEqual([]);
  });
  it('Riveteers Confluence asks a person which land', () => {
    const asked = resolveSpell(person({ hand: ['Riveteers Confluence', 'Forest', 'Shock'], gy: ['Island'] }), 'Riveteers Confluence', { chosenModes: [6, 7, 0] }, 'player');
    expect(asked.pendingResolutionChoice.cards.map(c => c.name).sort()).toEqual(['Forest', 'Island']);
    const next = answerResolutionChoice(asked, [asked.pendingResolutionChoice.cards.find(c => c.name === 'Island').instanceId]);
    expect(names(next, 'player', 'Battlefield')).toEqual(['Island']);
  });
  it('Cosmium Confluence: counters on a Cave, not on another land', () => {
    const at = land => cast(table({ ai: { hand: ['Cosmium Confluence'], bf: [land, 'Hill Giant'] } }), 'Cosmium Confluence', { chosenModes: [3, 4, 5] });
    const cave = at('Forgotten Monument');
    expect([size(cave, 'Forgotten Monument'), size(cave, 'Hill Giant'), named(at('Forest'), 'ai', 'Forest')[0].counters]).toEqual(['9/9', '3/3', {}]);
  });
});

describe('Prodigy\'s Prototype', () => {
  it('makes one Pilot when Vehicles attack, and none when only a creature does', () => {
    const at = names => {
      const s = table({ ai: { bf: ["Prodigy's Prototype", 'Hill Giant', 'Craw Wurm'] } }, { currentPhase: 'declareAttackers' });
      s.aiBattlefield = s.aiBattlefield.map(c => ({ ...c, summoningSick: false, ...(c.name.startsWith('Prodigy') ? { typeLine: 'Artifact Creature — Vehicle', crewed: true } : {}) }));
      const entries = s.aiBattlefield.filter(c => names.includes(c.name)).map(c => ({ cardId: c.instanceId, defender: 'ai2' }));
      return settle(declareAttackers(s, 'ai', entries, {}).state).aiBattlefield.filter(c => c.isToken).map(c => c.name);
    };
    expect([at(["Prodigy's Prototype", 'Hill Giant']), at(['Hill Giant', 'Craw Wurm'])]).toEqual([['Pilot Token'], []]);
  });
});
