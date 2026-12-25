// The board sweeps a hand-written entry only came near to: "-X/-X", damage and
// "you don't control" were all played as "destroy every creature". The
// compiler reads each of them.
import { describe, it, expect } from 'vitest';
import { table, card, cast, resolveSpell, named, names, size } from './play-table.fixture';
import { matchEffect } from '../effects';

const board = hand => table({ ai: { hand: [hand], bf: ['Darksteel Colossus', 'Hill Giant'] }, ai2: { bf: ['Craw Wurm', 'Grizzly Bears', 'Sol Ring'] } });

describe('sweeps', () => {
  it('Toxic Deluge gives -X/-X: an indestructible creature shrinks with the rest (CR 704.5f)', () => {
    const s = cast(board('Toxic Deluge'), 'Toxic Deluge', { xValue: 4 });
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield'), size(s, 'Darksteel Colossus'), s.aiLife]).toEqual([['Darksteel Colossus'], ['Sol Ring'], '7/7', 36]);
    expect(names(cast(board('Toxic Deluge'), 'Toxic Deluge', { xValue: 11 }), 'ai', 'Battlefield')).toEqual([]);
  });
  it('Blasphemous Act deals 13 damage, and what survives it is damaged', () => {
    const s = cast(board('Blasphemous Act'), 'Blasphemous Act');
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield'), named(s, 'ai', 'Darksteel Colossus')[0].damageMarked]).toEqual([['Darksteel Colossus'], ['Sol Ring'], 13]);
  });
  it('Wrath of God destroys every creature that can be destroyed', () => {
    const s = cast(board('Wrath of God'), 'Wrath of God');
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield')]).toEqual([['Darksteel Colossus'], ['Sol Ring']]);
  });
  it('In Garruk\'s Wake leaves its controller\'s creatures alone', () => {
    const s = cast(table({ ai: { hand: ['In Garruk\'s Wake'], bf: ['Hill Giant'] }, ai2: { bf: ['Craw Wurm', 'Chandra, Bold Pyromancer', 'Sol Ring'] } }), 'In Garruk\'s Wake');
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield')]).toEqual([['Hill Giant'], ['Sol Ring']]);
  });
});

describe('"if it\'s tapped"', () => {
  // CR 608.2c — a tapped creature only; the target may be any creature.
  it.each([[true, []], [false, ['Hill Giant']]])('Deathbringer Liege, the creature tapped: %s', (tapped, left) => {
    const s = cast(table({ ai: { hand: ['Diregraf Ghoul'], bf: ['Deathbringer Liege'] }, ai2: { bf: [card('Hill Giant', 'ai2', { tapped })] } }), 'Diregraf Ghoul');
    expect(names(s, 'ai2', 'Battlefield')).toEqual(left);
  });
});

describe('overload (CR 702.96a): "each" for every "target"', () => {
  const over = { card: { isOverloaded: true } };
  it('Mizzium Mortars: 4 damage to each creature the caster does not control', () => {
    const s = resolveSpell(table({ ai: { hand: ['Mizzium Mortars'], bf: ['Hill Giant'] }, ai2: { bf: ['Craw Wurm'] }, ai3: { bf: ['Hill Giant', 'Colossal Dreadmaw'] } }), 'Mizzium Mortars', over);
    expect(['ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'Battlefield'))).toEqual([['Hill Giant'], [], ['Colossal Dreadmaw']]);
  });
  it('Dynacharge: each creature its caster controls, and no other', () => {
    const s = resolveSpell(table({ ai: { hand: ['Dynacharge'], bf: ['Hill Giant', 'Grizzly Bears'] }, ai2: { bf: ['Craw Wurm'] } }), 'Dynacharge', over);
    expect(['Hill Giant', 'Grizzly Bears', 'Craw Wurm'].map(n => size(s, n))).toEqual(['5/3', '4/2', '6/4']);
  });
  it('Fangs of Kalonia: a counter on each, and each of them doubled after it', () => {
    const s = resolveSpell(table({ ai: { hand: ['Fangs of Kalonia'], bf: ['Hill Giant', card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } })] }, ai2: { bf: ['Craw Wurm'] } }), 'Fangs of Kalonia', over);
    expect(['Hill Giant', 'Grizzly Bears', 'Craw Wurm'].map(n => size(s, n))).toEqual(['5/5', '8/8', '6/4']);
  });
});

describe('", then …" is an instruction of its own (CR 608.2c)', () => {
  it('Fangs of Kalonia puts one counter, then doubles what is there', () => {
    const start = table({ ai: { hand: ['Fangs of Kalonia'], bf: ['Hill Giant', card('Grizzly Bears', 'ai', { counters: { '+1/+1': 2 } })] } });
    const s = cast(start, 'Fangs of Kalonia', { targets: ['Grizzly Bears'] });
    expect([size(s, 'Hill Giant'), size(s, 'Grizzly Bears')]).toEqual(['3/3', '8/8']);
  });
  it('Sundering Growth destroys, then populates', () => {
    const at = token => cast(table({ ai: { hand: ['Sundering Growth'], bf: [card('Hill Giant', 'ai', { isToken: token })] }, ai2: { bf: ['Sol Ring'] } }), 'Sundering Growth', { targets: ['Sol Ring'] });
    expect([names(at(true), 'ai', 'Battlefield'), names(at(true), 'ai2', 'Battlefield')]).toEqual([['Hill Giant', 'Hill Giant'], []]);
    expect(names(at(false), 'ai', 'Battlefield')).toEqual(['Hill Giant']);
  });
  it('Hidden Strings, whose second half has a target of its own, is not read rather than cut in half', () => {
    expect(resolveSpell(table({ ai: { hand: ['Hidden Strings'] }, ai2: { bf: ['Sol Ring'] } }), 'Hidden Strings', {}).unread).toBe('Hidden Strings');
  });
});

describe('what else a spell says', () => {
  it('Broken Bond destroys its target and puts a land from hand onto the battlefield', () => {
    const s = cast(table({ ai: { hand: ['Broken Bond', 'Forest'] }, ai2: { bf: ['Sol Ring'] } }), 'Broken Bond', { targets: ['Sol Ring'] });
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai', 'Hand'), names(s, 'ai2', 'Graveyard')]).toEqual([['Forest'], [], ['Sol Ring']]);
  });
  // CR 614.1a — a replacement of where the card goes.
  it('Nexus of Fate gives the extra turn and is shuffled into its owner\'s library', () => {
    const s = cast(table({ ai: { hand: ['Nexus of Fate'] } }), 'Nexus of Fate');
    expect([names(s, 'ai', 'Library'), names(s, 'ai', 'Graveyard'), s.unread]).toEqual([['Nexus of Fate'], [], undefined]);
  });
  // CR 608.2g — cast as the spell resolves, or not at all; a spell above X stays exiled.
  it('Villainous Wealth casts what it exiled while it resolves', () => {
    const s = cast(table({ ai: { hand: ['Villainous Wealth'] }, ai2: { lib: ['Grizzly Bears', 'Forest', 'Craw Wurm', 'Hill Giant'] } }), 'Villainous Wealth', { targets: ['ai2'], xValue: 3 });
    expect([names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Exile'), names(s, 'ai2', 'Library')]).toEqual([['Grizzly Bears'], ['Forest', 'Craw Wurm'], ['Hill Giant']]);
    expect(s.ai2Exile.some(c => c.castPermission)).toBe(false);
  });
  // An entry that returns a card knows nothing of "deals damage equal to its
  // mana value" or "sacrifice a creature": those cards are not its to claim.
  it.each(['Vengeful Rebirth', 'Blood for Bones'])('%s is not played as its first half', name => {
    expect(matchEffect(card(name))).toBeNull();
  });
});
