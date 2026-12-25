// Words that say WHICH creature: "other creatures" behind a target, the
// creature an instruction before has just moved, a keyword in a lord's subject,
// and what an Aura asks of its host.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, named, names, size, has, idOf } from './play-table.fixture';
import { computeStatics, staticClauseServed } from '../statics';
import { runStateBasedActions } from '../sba';
import { cloneShapeOf, compileAbilities, toMutations } from '../abilities';

describe('"other creatures" behind the target of a spell', () => {
  it('Exhilarating Elocution and Phalanx Tactics leave the target out', () => {
    const board = name => cast(table({ ai: { hand: [name], bf: ['Grizzly Bears', 'Craw Wurm'] }, ai2: { bf: ['Hill Giant'] } }), name, { targets: ['Grizzly Bears'] });
    const sizes = s => ['Grizzly Bears', 'Craw Wurm', 'Hill Giant'].map(n => size(s, n));
    expect([sizes(board('Exhilarating Elocution')), sizes(board('Phalanx Tactics'))]).toEqual([['4/4', '7/5', '3/3'], ['4/3', '7/5', '3/3']]);
  });
});

describe('a copy of the creature that was just moved', () => {
  // CR 608.2h — last known information: the target is gone as the copy is made.
  it('Supplant Form returns it and makes the copy for its own controller', () => {
    const s = cast(table({ ai: { hand: ['Supplant Form'] }, ai2: { bf: ['Craw Wurm'] } }), 'Supplant Form', { targets: ['Craw Wurm'] });
    expect([names(s, 'ai2', 'Hand'), s.aiBattlefield.map(c => [c.name, c.isToken, size(s, c)])]).toEqual([['Craw Wurm'], [['Craw Wurm', true, '6/4']]]);
  });
});

describe('a lord\'s subject with a keyword', () => {
  it('Smog Elemental shrinks what flies on the other side, and nothing else', () => {
    const s = table({ ai: { bf: ['Smog Elemental', 'Wind Drake'] }, ai2: { bf: ['Serra Angel', 'Craw Wurm'] } });
    expect(['Wind Drake', 'Serra Angel', 'Craw Wurm'].map(n => size(s, n))).toEqual(['2/2', '3/3', '6/4']);
  });
  it('Empyrean Eagle still raises its own other fliers', () => {
    const s = table({ ai: { bf: ['Empyrean Eagle', 'Wind Drake', 'Craw Wurm'] }, ai2: { bf: ['Serra Angel'] } });
    expect(['Empyrean Eagle', 'Wind Drake', 'Craw Wurm', 'Serra Angel'].map(n => size(s, n))).toEqual(['2/3', '3/3', '6/4', '4/4']);
  });
});

describe('"target land you control. It becomes …"', () => {
  const become = (name, words) => { const s = activate(table({ ai: { bf: [name, 'Forest'] } }), name, words, { targets: ['Forest'] });
    return [size(s, 'Forest'), has(s, 'Forest', 'haste'), size(s, name), named(s, 'ai', 'Forest')[0]]; };
  // CR 611.2a — no duration is said, so it lasts; the land is still a land.
  it('Wakeroot Elemental and Titania animate the land for good, not themselves', () => {
    const [grown, fast, self, forest] = become('Wakeroot Elemental', /Untap target land/);
    expect([grown, fast, self, forest.typeLine, !!forest.earthbentOf]).toEqual(['5/5', true, '5/5', 'Basic Land Creature — Forest Elemental', true]);
    expect(become('Titania, Gaea Incarnate', /Put four/).slice(0, 2)).toEqual(['4/4', true]);
  });
  it('Silvanus\'s Invoker does it until end of turn', () => {
    const [grown, fast, self, forest] = become("Silvanus's Invoker", /Untap target land/);
    expect([grown, fast, self, 'originalTypeLine' in forest, !!forest.earthbentOf]).toEqual(['8/8', true, '3/2', true, false]);
  });
});

describe('"on equipped creature if it\'s red"', () => {
  it('Ring of Valkas puts its counter on a red creature only', () => {
    const upkeep = host => { const t = table({ ai: { bf: ['Ring of Valkas', host] } }), ring = { ...named(t, 'ai', 'Ring of Valkas')[0], attachedTo: idOf(t, host) };
      const state = { ...t, aiBattlefield: t.aiBattlefield.map(c => c.name === host ? c : ring) };
      return toMutations(compileAbilities(ring).find(a => a.kind === 'triggered'), { controller: 'ai', sourceCard: ring, state }).map(m => m.type); };
    expect([upkeep('Hill Giant'), upkeep('Grizzly Bears')]).toEqual([['ADD_COUNTER'], ['LOG_MESSAGE']]);
  });
});

describe('power and toughness, each with a line of its own', () => {
  // CR 604.3 — two characteristic-defining abilities, two different counts.
  it('Yavimaya Kavu counts the red creatures for one and the green ones for the other', () => {
    expect(size(table({ ai: { bf: ['Yavimaya Kavu', 'Hill Giant', 'Grizzly Bears'] }, ai2: { bf: ['Grizzly Bears'] } }), 'Yavimaya Kavu')).toBe('2/3');
  });
});

describe('"your team"', () => {
  // CR 102.3 — nobody has teammates here: a player's team is that player.
  it('Sylvia Brightspear\'s Dragons and Pir\'s counters are their controller\'s', () => {
    const dragon = (seat, name) => card('Hill Giant', seat, { name, typeLine: 'Creature — Dragon' });
    const s = table({ ai: { bf: ['Sylvia Brightspear', dragon('ai', 'Mine')] }, ai2: { bf: [dragon('ai2', 'Theirs')] } });
    expect([has(s, 'Mine', 'double strike'), has(s, 'Theirs', 'double strike')]).toEqual([true, false]);
    const t = cast(table({ ai: { hand: ['Boon of Safety'], bf: ['Pir, Imaginative Rascal', 'Grizzly Bears'] } }), 'Boon of Safety', { targets: ['Grizzly Bears'] });
    expect(named(t, 'ai', 'Grizzly Bears')[0].counters).toEqual({ shield: 2 });
  });
});

it('"each other Human you control gets +1/+0 and has ward {1}" gives the ward too (Coppercoat Vanguard)', () => {
  const human = card('Hill Giant', 'ai', { typeLine: 'Creature — Human' }), t = table({ ai: { bf: ['Coppercoat Vanguard', human, 'Grizzly Bears'] } });
  const ward = name => computeStatics(t).get(idOf(t, name))?.keywordParams?.ward || 0;
  expect(['Coppercoat Vanguard', 'Hill Giant', 'Grizzly Bears'].map(n => [size(t, n), ward(n)])).toEqual([['2/2', 0], ['4/3', 1], ['2/2', 0]]);
});

// CR 704.5j — the legend rule goes by the name a permanent has now.
it('Witness Protection gives its host another name', () => {
  const kept = (...legends) => {
    const bf = legends.flatMap(([name, protectedNow]) => {
      const legend = card('Hill Giant', 'ai', { name, typeLine: 'Legendary Creature — Giant' });
      return [legend, ...(protectedNow ? [card('Witness Protection', 'ai', { attachedTo: legend.instanceId })] : [])];
    });
    return names(runStateBasedActions(table({ ai: { bf } })), 'ai', 'Battlefield').filter(n => n !== 'Witness Protection').length;
  };
  expect([kept(['Ana'], ['Ana']), kept(['Ana', true], ['Ana']), kept(['Ana', true], ['Bea', true]), kept(['Ana', true], ['Bea'])]).toEqual([1, 2, 1, 2]);
});

describe('an Aura that asks what its host is', () => {
  const worn = (aura, host = {}) => { const giant = card('Hill Giant', 'ai', host); return size(table({ ai: { bf: [giant, card(aura, 'ai', { attachedTo: giant.instanceId })] } }), 'Hill Giant'); };
  it('Gift of Fangs: +2/+2 on a Vampire, -2/-2 on anything else', () => {
    expect([worn('Gift of Fangs'), worn('Gift of Fangs', { typeLine: 'Creature — Vampire' })]).toEqual(['1/1', '5/5']);
  });
  it('Serra\'s Boon asks for the colour', () => {
    expect([worn('Serra\'s Boon'), worn('Serra\'s Boon', { manaCost: '{3}{W}', colors: ['W'] })]).toEqual(['1/2', '4/5']);
  });
  // "Otherwise, it can't attack or block" and "as long as an opponent controls
  // a red permanent" are not read: no gift without its price, and none for good.
  it('one that is not read whole is not counted as read, and gives nothing unasked', () => {
    const line = name => card(name).rulesText.split('\n').find(l => /as long as/.test(l));
    expect(['Gift of Fangs', 'Bonds of Faith', 'Red Scarab'].map(n => staticClauseServed(card(n), line(n)))).toEqual([true, false, false]);
    expect(worn('Red Scarab')).toBe('3/3');
  });
});

describe('a token and the counters put on it', () => {
  it('Match the Odds counts the opponents\' creatures', () => {
    const s = cast(table({ ai: { hand: ['Match the Odds'], bf: ['Grizzly Bears'] }, ai2: { bf: ['Craw Wurm'] }, ai3: { bf: ['Hill Giant', 'Hill Giant'] } }), 'Match the Odds');
    expect(s.aiBattlefield.filter(c => c.isToken).map(c => size(s, c))).toEqual(['4/4']);
  });
});

describe('a mode that exiles a card from a graveyard and does more', () => {
  it('Test of Courage: the card and the life', () => {
    const s = cast(table({ ai: { hand: ['Test of Courage'] }, ai2: { gy: ['Craw Wurm'] } }), 'Test of Courage', { chosenModes: [0], targets: ['Craw Wurm'] });
    expect([names(s, 'ai2', 'Exile'), names(s, 'ai2', 'Graveyard'), s.aiLife]).toEqual([['Craw Wurm'], [], 42]);
  });
});

describe('a copy that may be had only under a condition', () => {
  it('Protean Raider\'s raid is not read, so it enters as itself', () => {
    const s = cast(table({ ai: { hand: ['Protean Raider'] }, ai2: { bf: ['Craw Wurm'] } }), 'Protean Raider');
    expect([cloneShapeOf(card('Protean Raider')), names(s, 'ai', 'Battlefield')]).toEqual([null, ['Protean Raider']]);
  });
});
