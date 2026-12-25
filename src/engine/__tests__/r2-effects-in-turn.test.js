// Several instructions, each on the board the ones before it left (CR 608.2c),
// each to the player or the creatures its words name.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, size, has, names, named, human, resolveSpell, settle } from './r2-effects-table.fixture';
import { answerResolutionChoice } from '../resolutionChoices';

const LIB = ['Mountain', 'Shock', 'Island'];
const sizes = s => s.aiBattlefield.filter(c => /Creature/.test(c.typeLine)).map(c => `${c.name.split(' //')[0]} ${size(s, c.name)}`);

describe('modes one after another', () => {
  it('Dance of the Tumbleweeds counts the land its first mode found', () => {
    const at = seat => table({ [seat]: { hand: ['Dance of the Tumbleweeds'], bf: ['Forest', 'Island'], lib: LIB } }, { activePlayer: seat, priorityPlayer: seat });
    expect(size(cast(at('ai'), 'Dance of the Tumbleweeds', { chosenModes: [0, 1] }), 'Elemental Token')).toBe('3/3');
    expect(size(cast(at('ai'), 'Dance of the Tumbleweeds', { chosenModes: [1] }), 'Elemental Token')).toBe('2/2');
    const asked = resolveSpell(human(at('player'), 'player'), 'Dance of the Tumbleweeds', { chosenModes: [0, 1] }, 'player');
    expect([asked.pendingResolutionChoice.cards.map(c => c.name).sort(), asked.playerBattlefield.length]).toEqual([['Island', 'Mountain'], 2]);
    const done = settle(answerResolutionChoice(asked, asked.pendingResolutionChoice.cards.slice(0, 1).map(c => c.instanceId)));
    expect(size(done, 'Elemental Token')).toBe('3/3');
  });
  it('Goblin War Party, entwined: the new Goblins are bigger too', () => {
    const at = modes => cast(table({ ai: { hand: ['Goblin War Party'], bf: ['Hill Giant'] } }), 'Goblin War Party', { chosenModes: modes });
    const both = at([0, 1]);
    expect(both.aiBattlefield.map(c => [size(both, c), has(both, c, 'haste')])).toEqual([['4/4', true], ['2/2', true], ['2/2', true], ['2/2', true]]);
    expect(at([1]).aiBattlefield).toHaveLength(1);
  });
});

describe('"other" and "that player" behind the first sentence', () => {
  it('In Oketra\'s Name: Zombies get +2/+1, the others +1/+1, a Changeling is a Zombie', () => {
    // CR 702.73a.
    expect(sizes(cast(table({ ai: { hand: ["In Oketra's Name"], bf: ['Walking Corpse', 'Hill Giant', 'Mothdust Changeling'] } }), "In Oketra's Name")))
      .toEqual(['Walking Corpse 4/3', 'Hill Giant 4/4', 'Mothdust Changeling 3/2']);
  });
  it.each([['Elvish Warrior', 38], ['Mothdust Changeling', 38], ['Hill Giant', 40]])('Diplomacy of the Wastes with %s', (mine, life) => {
    const s = cast(table({ ai: { hand: ['Diplomacy of the Wastes'], bf: [mine] }, ai2: { hand: ['Shock', 'Forest'] } }), 'Diplomacy of the Wastes', { targets: ['ai2'] });
    expect([s.ai2Life, s.aiLife, names(s, 'ai2', 'Hand')]).toEqual([life, 40, ['Forest']]);
  });
  it('Vraska\'s Scorn: the opponent loses the life, not the caster', () => {
    const s = cast(table({ ai: { hand: ["Vraska's Scorn"], lib: ['Vraska, Scheming Gorgon', 'Island'] } }), "Vraska's Scorn", { targets: ['ai3'] });
    expect([s.aiLife, s.ai2Life, s.ai3Life, names(s, 'ai', 'Hand')]).toEqual([40, 40, 36, ['Vraska, Scheming Gorgon']]);
  });
  it('Oko\'s Hospitality: every creature of its caster, before the search', () => {
    const s = cast(table({ ai: { hand: ["Oko's Hospitality"], bf: ['Craw Wurm', 'Ornithopter'], lib: ['Oko, the Trickster'] }, ai2: { bf: ['Hill Giant'] } }), "Oko's Hospitality");
    expect([sizes(s), size(s, 'Hill Giant'), names(s, 'ai', 'Hand')]).toEqual([['Craw Wurm 3/3', 'Ornithopter 3/3'], '3/3', ['Oko, the Trickster']]);
  });
  it.each([['Mothdust Changeling', { '+1/+1': 1 }, 2], ['Hill Giant', {}, 4]])('Throw from the Saddle on %s', (mine, counters, damage) => {
    const s = cast(table({ ai: { hand: ['Throw from the Saddle'], bf: [mine] }, ai2: { bf: ['Colossal Dreadmaw'] } }), 'Throw from the Saddle', { targets: [mine, 'Colossal Dreadmaw'] });
    expect([named(s, 'ai', mine)[0].counters, named(s, 'ai2', 'Colossal Dreadmaw')[0].damageMarked]).toEqual([counters, damage]);
  });
});

describe('a permanent that is no longer there', () => {
  it('Briar Shield, sacrificed: the creature it was on', () => {
    // CR 608.2h: last known information.
    const at = table({ ai: { bf: ['Hill Giant', 'Grizzly Bears'] } });
    at.aiBattlefield.push(card('Briar Shield', 'ai', { attachedTo: at.aiBattlefield[0].instanceId }));
    expect(sizes(activate(at, 'Briar Shield', /Sacrifice/))).toEqual(['Hill Giant 6/6', 'Grizzly Bears 2/2']);
  });
  it('Blightsower Thallid: as it transforms, and as it dies, not when another does', () => {
    const at = table({ ai: { bf: ['Blightreaper Thallid // Blightsower Thallid', 'Hill Giant'], hand: ['Murder', 'Terminate'] } });
    const tokens = s => s.aiBattlefield.filter(c => c.isToken).length;
    const s = activate(at, 'Blightreaper Thallid // Blightsower Thallid', /Transform/);
    expect([tokens(s), tokens(cast(s, 'Murder', { targets: ['Hill Giant'] })), tokens(cast(s, 'Murder', { targets: ['Blightsower Thallid'] }))]).toEqual([1, 1, 2]);
    expect(tokens(cast(at, 'Terminate', { targets: ['Blightreaper Thallid // Blightsower Thallid'] }))).toBe(0);
  });
});
