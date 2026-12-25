// Three cards whose old hand-written entries lost a part of the print: the
// colour of a token (CR 111.4: the effect that makes it sets its colour) and
// trample. The compiler reads them whole. Then the other tokens, pumps and
// grants of the same kind: an Army's subtype, a sweep that must see the tokens
// made before it, and a keyword beside "can't be blocked" on the host.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, named, size, line, has, names, allowed, idOf, SEATS } from './play-table.fixture';
import { cardColors } from '../colors';
import { compileAbilities } from '../abilities';

describe('tokens have the colour the card gives them', () => {
  it('Beast Within gives the destroyed permanent\'s controller a green 3/3 Beast', () => {
    const s = cast(table({ ai: { hand: ['Beast Within'] }, ai2: { bf: ['Gruul Guildgate'] } }), 'Beast Within', { targets: ['Gruul Guildgate'] });
    expect(names(s, 'ai2', 'Graveyard')).toEqual(['Gruul Guildgate']);
    const [beast] = s.ai2Battlefield;
    expect([s.ai2Battlefield.length, s.aiBattlefield.length, size(s, beast), [...cardColors(beast)]]).toEqual([1, 0, '3/3', ['green']]);
  });
  it('Elvish Promenade makes one green Elf Warrior for each Elf', () => {
    const s = cast(table({ ai: { hand: ['Elvish Promenade'], bf: ['Llanowar Elves', 'Llanowar Elves', 'Grizzly Bears'] }, ai2: { bf: ['Llanowar Elves'] } }), 'Elvish Promenade');
    const tokens = s.aiBattlefield.filter(c => c.isToken);
    expect([tokens.length, tokens.map(c => [...cardColors(c)].join())]).toEqual([2, ['green', 'green']]);
    expect(cast(table({ ai: { hand: ['Elvish Promenade'], bf: ['Grizzly Bears'] } }), 'Elvish Promenade').aiBattlefield.length).toBe(1);
  });
});

// CR 301.7a — a Vehicle is no creature until it is crewed, a token no less.
it('a Vehicle token is an artifact with crew, not a creature (Mu Yanling, Wind Rider)', () => {
  const s = cast(table({ ai: { hand: ['Mu Yanling, Wind Rider'], lib: ['Forest'] } }), 'Mu Yanling, Wind Rider');
  const vehicle = s.aiBattlefield.find(c => c.isToken);
  expect([vehicle.typeLine, vehicle.power, vehicle.toughness]).toEqual(['Token Artifact — Vehicle', 3, 2]);
  expect(compileAbilities(vehicle).some(a => a.costs?.some(c => c.kind === 'crew'))).toBe(true);
});

describe('Overwhelming Stampede', () => {
  it('pumps by the greatest power and gives trample, to its controller\'s creatures only', () => {
    const s = cast(table({ ai: { hand: ['Overwhelming Stampede'], bf: ['Grizzly Bears', 'Colossal Dreadmaw', 'Hill Giant'] }, ai2: { bf: ['Llanowar Elves'] } }), 'Overwhelming Stampede');
    expect(['Grizzly Bears', 'Colossal Dreadmaw', 'Hill Giant', 'Llanowar Elves'].map(n => [size(s, n), has(s, n, 'trample')]))
      .toEqual([['8/8', true], ['12/12', true], ['9/9', true], ['1/1', false]]);
    expect(named(s, 'ai', 'Overwhelming Stampede')).toEqual([]);
  });
});

describe('a spell that makes tokens and then speaks of the creatures you control', () => {
  // CR 608.2c — the instructions are followed in the order written: the tokens
  // are there when the next sentence counts "creatures you control".
  it('Heroic Reinforcements pumps and hastens its own Soldiers', () => {
    const s = cast(table({ ai: { hand: ['Heroic Reinforcements'], bf: ['Grizzly Bears'] }, ai2: { bf: ['Hill Giant'] } }), 'Heroic Reinforcements');
    const soldiers = s.aiBattlefield.filter(c => c.isToken);
    expect(soldiers.map(c => [size(s, c), has(s, c, 'haste')])).toEqual([['2/2', true], ['2/2', true]]);
    expect([size(s, 'Grizzly Bears'), size(s, 'Hill Giant'), has(s, 'Hill Giant', 'haste')]).toEqual(['3/3', '3/3', false]);
  });
  it('Circle of Power pumps the Wizard it made, and no other creature', () => {
    const s = cast(table({ ai: { hand: ['Circle of Power', 'Forest'], bf: ['Grizzly Bears'], lib: ['Forest', 'Forest', 'Forest'] } }), 'Circle of Power');
    const [wizard] = s.aiBattlefield.filter(c => c.isToken);
    expect([size(s, wizard), has(s, wizard, 'lifelink'), size(s, 'Grizzly Bears'), has(s, 'Grizzly Bears', 'lifelink')]).toEqual(['1/1', true, '2/2', false]);
  });
});

describe('amass', () => {
  // CR 701.47a — the Army token is of the subtype the card names, and an Army
  // of another kind becomes that kind in addition to its other types.
  it('Barad-dûr amasses Orcs', () => {
    const start = table({ ai: { bf: ['Barad-dûr'] } }, { creatureDiedThisTurn: true });
    const ability = /amass orcs/i;
    const s = activate({ ...start, creatureDiedThisTurn: true, creaturesDiedThisTurn: 1, deathsThisTurn: 1 }, 'Barad-dûr', ability, { xValue: 2 });
    const [army] = s.aiBattlefield.filter(c => c.isToken);
    expect([army.name, line(s, army), size(s, army)]).toEqual(['Orc Army Token', 'Token Creature — Orc Army', '2/2']);
  });
  it('Lazotep Plating makes a Zombie Army and protects it with the rest', () => {
    const s = cast(table({ ai: { hand: ['Lazotep Plating'], bf: ['Grizzly Bears'] } }), 'Lazotep Plating');
    const [army] = s.aiBattlefield.filter(c => c.isToken);
    expect([line(s, army), size(s, army), has(s, army, 'hexproof'), has(s, 'Grizzly Bears', 'hexproof')]).toEqual(['Token Creature — Zombie Army', '1/1', true, true]);
  });
});

describe('what an attached permanent gives its creature', () => {
  it('Whispersilk Cloak gives shroud beside "can\'t be blocked", to the equipped creature only', () => {
    const start = table({ ai: { bf: ['Whispersilk Cloak', 'Grizzly Bears', 'Hill Giant'] } });
    const s = activate(start, 'Whispersilk Cloak', /equip/i, { targets: ['Grizzly Bears'] });
    expect([has(s, 'Grizzly Bears', 'shroud'), has(s, 'Hill Giant', 'shroud')]).toEqual([true, false]);
    expect(allowed({ ...s, aiHand: [card('Beast Within')] }, { type: 'CAST_SPELL', cardId: idOf(s, 'Whispersilk Cloak') })).toBe(false);
  });
  it('Deviant Glee keeps its bonus although the ability it quotes lasts until end of turn', () => {
    const s = cast(table({ ai: { hand: ['Deviant Glee'], bf: ['Grizzly Bears'] } }), 'Deviant Glee', { targets: ['Grizzly Bears'] });
    expect([size(s, 'Grizzly Bears'), has(s, 'Grizzly Bears', 'trample')]).toEqual(['4/3', false]);
  });
});

describe('X target creatures', () => {
  const board = (hand, ai3 = []) => table({ ai: { hand: [hand], bf: ['Grizzly Bears'] }, ai2: { bf: ['Hill Giant', 'Mind Stone'] }, player: { bf: ['Serra Angel', 'Sol Ring'] }, ai3: { bf: ai3 } });
  it('Curse of the Swine exiles all X and gives each controller a Boar', () => {
    const s = cast(board('Curse of the Swine'), 'Curse of the Swine', { targets: ['Grizzly Bears', 'Hill Giant', 'Serra Angel'], xValue: 3 });
    expect(['ai', 'ai2', 'player'].map(x => names(s, x, 'Exile'))).toEqual([['Grizzly Bears'], ['Hill Giant'], ['Serra Angel']]);
    expect(SEATS.map(x => s[`${x}Battlefield`].filter(c => c.isToken).map(c => [size(s, c), line(s, c), [...cardColors(c)].join()]).flat())).toEqual(
      SEATS.map(x => (x === 'ai3' ? [] : ['2/2', 'Token Creature — Boar', 'green'])));
  });
  // CR 601.2b–c — X is chosen first and says how many targets there are.
  it('is cast with exactly X targets, no more and no fewer', () => {
    const s = board('By Force'), id = s.aiHand[0].instanceId, two = [idOf(s, 'Mind Stone'), idOf(s, 'Sol Ring')];
    const cast2 = xValue => allowed(s, { type: 'CAST_SPELL', cardId: id, targetCardIds: two, targetCardId: two[0], xValue });
    expect([cast2(2), cast2(1), cast2(3)]).toEqual([true, false, false]);
    const after = cast(s, 'By Force', { targets: ['Mind Stone', 'Sol Ring'], xValue: 2 });
    expect([names(after, 'ai2', 'Graveyard'), names(after, 'player', 'Graveyard')]).toEqual([['Mind Stone'], ['Sol Ring']]);
  });
  it('Crackle with Power takes up to X targets, players among them', () => {
    const s = cast(board('Crackle with Power'), 'Crackle with Power', { targets: ['player', 'Hill Giant'], xValue: 2 });
    expect([s.playerLife, names(s, 'ai2', 'Graveyard')]).toEqual([30, ['Hill Giant']]);
  });
});
