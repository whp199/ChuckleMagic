// What a spell or ability does besides what it does to its target: carried
// out in the printed order (CR 608.2c), never left out without a word.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, settle, size, has, names, named } from './r2-effects-table.fixture';

const LIB = ['Forest', 'Shock', 'Island', 'Divination'];

describe('a target, then a search', () => {
  const at = (name, over = {}) => table({ ai: { hand: [name], bf: over.own || [], lib: LIB }, ai2: { bf: ['Hill Giant', 'Temple Garden'], lib: ['Shock', 'Island', 'Island'] } });
  it.each(['White Orchid Phantom', 'Sandworm'])('%s: the land goes, its controller finds a basic', name => {
    const s = cast(at(name), name);
    expect([names(s, 'ai2', 'Graveyard'), names(s, 'ai2', 'Battlefield')]).toEqual([['Temple Garden'], ['Hill Giant', 'Island']]);
    expect(named(s, 'ai2', 'Island')[0].tapped).toBe(true);
  });
  it('Magmatic Hellkite: and it enters with a stun counter', () => {
    const s = cast(at('Magmatic Hellkite'), 'Magmatic Hellkite');
    expect(named(s, 'ai2', 'Island').map(c => [c.tapped, c.counters.stun])).toEqual([[true, 1]]);
  });
  it('Earthbender Ascension: the caster\'s own library', () => {
    const s = cast(at('Earthbender Ascension', { own: ['Mountain'] }), 'Earthbender Ascension');
    expect([size(s, 'Mountain'), named(s, 'ai', 'Forest').map(c => c.tapped)]).toEqual(['2/2', [true]]);
  });
  it('with no nonbasic land nobody searches', () => {
    const s = cast(table({ ai: { hand: ['White Orchid Phantom'], lib: LIB }, ai2: { bf: ['Forest'], lib: ['Island'] } }), 'White Orchid Phantom');
    expect([names(s, 'ai2', 'Battlefield'), names(s, 'ai2', 'Library')]).toEqual([['Forest'], ['Island']]);
  });
});

describe('several targets, then more', () => {
  it.each([['Water Whip', ['Forest', 'Shock']], ['Calamitous Tide', ['Forest']], ['Horses of the Bruinen', []]])('%s', (name, drawn) => {
    const s = cast(table({ ai: { hand: [name], lib: LIB }, ai2: { bf: ['Hill Giant', 'Craw Wurm', 'Grizzly Bears'] } }), name, { targets: ['Hill Giant', 'Craw Wurm'] });
    expect(names(s, 'ai2', 'Battlefield')).toEqual(['Grizzly Bears']);
    expect(names(s, 'ai2', 'Hand').sort()).toEqual(['Craw Wurm', 'Hill Giant']);
    expect(names(s, 'ai', 'Hand').sort()).toEqual([...drawn].sort());
  });
  it('Relic Crush destroys one or two, never one twice', () => {
    const at = () => table({ ai: { hand: ['Relic Crush'] }, ai2: { bf: ['Sol Ring', 'Stone Golem'] } });
    expect(names(cast(at(), 'Relic Crush', { targets: ['Sol Ring', 'Stone Golem'] }), 'ai2', 'Battlefield')).toEqual([]);
    expect(names(cast(at(), 'Relic Crush', { targets: ['Sol Ring'] }), 'ai2', 'Battlefield')).toEqual(['Stone Golem']);
    // CR 601.2c, 115.3: "one other target" is not the first again.
    expect(() => cast(at(), 'Relic Crush', { targets: ['Sol Ring', 'Sol Ring'] })).toThrow(/refused/);
  });
  it('Huatli, Dinosaur Knight: the Dinosaur bites', () => {
    const s = activate(table({ ai: { bf: [card('Huatli, Dinosaur Knight', 'ai', { counters: { loyalty: 4 } }), 'Colossal Dreadmaw', 'Grizzly Bears'] }, ai2: { bf: ['Craw Wurm'] } }),
      'Huatli, Dinosaur Knight', /deals damage/, { targets: ['Colossal Dreadmaw', 'Craw Wurm'] });
    expect([names(s, 'ai2', 'Graveyard'), named(s, 'ai', 'Colossal Dreadmaw')[0].damageMarked || 0]).toEqual([['Craw Wurm'], 0]);
  });
});

describe('"That creature doesn\'t untap during its controller\'s next untap step"', () => {
  it.each([['Glacial Grasp', ['Craw Wurm']], ['Winterthorn Blessing', ['Grizzly Bears', 'Craw Wurm']], ['Crippling Chill', ['Craw Wurm']]])('%s', (name, targets) => {
    const s = cast(table({ ai: { hand: [name], bf: ['Grizzly Bears'], lib: LIB }, ai2: { bf: ['Craw Wurm'], lib: LIB } }), name, { targets });
    expect(named(s, 'ai2', 'Craw Wurm').map(c => [c.tapped, !!c.skipNextUntap])).toEqual([[true, true]]);
    expect(named(s, 'ai', 'Grizzly Bears').map(c => [c.tapped, !!c.skipNextUntap])).toEqual([[false, false]]);
  });
  it('is said in the log once', () => {
    const s = cast(table({ ai: { hand: ['Glacial Grasp'], lib: LIB }, ai2: { bf: ['Craw Wurm'], lib: LIB } }), 'Glacial Grasp', { targets: ['Craw Wurm'] });
    expect(s.logHistory.filter(l => /won't untap during/.test(l))).toHaveLength(1);
  });
});

describe('"that creature", "that player", "that spell\'s controller"', () => {
  it('Burning Cloak hits the creature it pumped', () => {
    const s = cast(table({ ai: { hand: ['Burning Cloak'] }, ai2: { bf: ['Craw Wurm', 'Hill Giant'] } }), 'Burning Cloak', { targets: ['Craw Wurm'] });
    expect([size(s, 'Craw Wurm'), named(s, 'ai2', 'Craw Wurm')[0].damageMarked, named(s, 'ai2', 'Hill Giant')[0].damageMarked || 0]).toEqual(['8/4', 2, 0]);
  });
  it.each([[['Craw Wurm'], 2], [['Grizzly Bears'], 0]])('Flames of the Raze-Boar with %s', (own, others) => {
    const s = cast(table({ ai: { hand: ['Flames of the Raze-Boar'], bf: own }, ai2: { bf: ['Hill Giant', 'Colossal Dreadmaw'] }, ai3: { bf: ['Wind Drake'] } }), 'Flames of the Raze-Boar', { targets: ['Hill Giant'] });
    expect([names(s, 'ai2', 'Graveyard'), named(s, 'ai2', 'Colossal Dreadmaw')[0].damageMarked || 0]).toEqual([['Hill Giant'], others]);
    expect([named(s, 'ai3', 'Wind Drake').length, named(s, 'ai', own[0])[0].damageMarked || 0]).toEqual([1, 0]);
  });
  it.each([[['Reaper from the Abyss'], 37], [['Grizzly Bears'], 40]])('Scroll of Griselbrand with %s', (own, life) => {
    const s = activate(table({ ai: { bf: ['Scroll of Griselbrand', ...own] }, ai2: { hand: ['Forest'] } }), 'Scroll of Griselbrand', /discards/, { targets: ['ai2'] });
    expect([s.ai2Life, s.ai3Life, names(s, 'ai2', 'Graveyard')]).toEqual([life, 40, ['Forest']]);
  });
  it('Ionize: the controller of the countered spell', () => {
    const s = table({});
    s.stack = [{ instanceId: 'theirs', controller: 'ai2', targetCardId: null, countered: false, card: card('Divination', 'ai2') },
      { instanceId: 'mine', controller: 'ai', targetCardId: 'theirs', countered: false, card: card('Ionize', 'ai') }];
    const done = settle(s);
    expect([done.ai2Life, done.ai3Life, names(done, 'ai2', 'Graveyard')]).toEqual([38, 40, ['Divination']]);
  });
  it('Grave Peril destroys the creature that entered, Flame-Kin War Scout burns it', () => {
    const enters = (own, name) => cast(table({ ai: { hand: [name] }, ai2: { bf: [own] } }), name);
    const peril = enters('Grave Peril', 'Hill Giant'), scout = enters('Flame-Kin War Scout', 'Colossal Dreadmaw');
    expect([names(peril, 'ai', 'Graveyard'), names(peril, 'ai2', 'Graveyard')]).toEqual([['Hill Giant'], ['Grave Peril']]);
    expect([named(scout, 'ai', 'Colossal Dreadmaw')[0].damageMarked, names(scout, 'ai2', 'Graveyard')]).toEqual([4, ['Flame-Kin War Scout']]);
    expect(names(enters('Grave Peril', 'Zombie Goliath'), 'ai2', 'Battlefield')).toEqual(['Grave Peril']);
  });
});

describe('sized or decided by what was paid or done before', () => {
  it('Pyrrhic Blast: the sacrificed creature\'s power, and a card', () => {
    const s = cast(table({ ai: { hand: ['Pyrrhic Blast'], bf: ['Craw Wurm'], lib: LIB } }), 'Pyrrhic Blast', { targets: ['ai2'] });
    expect([s.ai2Life, names(s, 'ai', 'Hand')]).toEqual([34, ['Forest']]);
  });
  it.each([['Moria Scavenger', /amass/, 'Hill Giant', 'Shock'], ['Necromancer\'s Stockpile', /Zombie/, 'Zombie Goliath', 'Hill Giant']])('%s looks at the card its cost discarded', (name, text, yes, no) => {
    const tokens = hand => activate(table({ ai: { bf: [name], hand: [hand], lib: LIB } }), name, text).aiBattlefield.filter(c => c.isToken).length;
    expect([tokens(yes), tokens(no)]).toEqual([1, 0]);
  });
  it('Enter the God-Eternals: life for the damage dealt', () => {
    const s = cast(table({ ai: { hand: ['Enter the God-Eternals'] }, ai2: { bf: ['Craw Wurm'], lib: LIB } }), 'Enter the God-Eternals', { targets: ['Craw Wurm', 'ai2'] });
    expect([s.aiLife, names(s, 'ai2', 'Library')]).toEqual([44, []]);
  });
  it('Pyretic Charge: +1/+0 for each card discarded', () => {
    const at = hand => cast(table({ ai: { hand: ['Pyretic Charge', ...hand], bf: ['Grizzly Bears'], lib: [...LIB, 'Forest'] } }), 'Pyretic Charge');
    expect([size(at(['Shock', 'Island']), 'Grizzly Bears'), size(at([]), 'Grizzly Bears')]).toEqual(['4/2', '2/2']);
  });
  // CR 702.33d.
  it('Elemental Appeal and Bold Defense, kicked and not', () => {
    const appeal = kicked => cast(table({ ai: { hand: ['Elemental Appeal'] } }), 'Elemental Appeal', kicked ? { kicked: true } : {});
    const power = s => { const t = s.aiBattlefield.find(c => c.isToken); return size(s, t); };
    expect([power(appeal(false)), power(appeal(true))]).toEqual(['7/1', '14/1']);
    const defense = kicked => cast(table({ ai: { hand: ['Bold Defense'], bf: ['Grizzly Bears'] } }), 'Bold Defense', kicked ? { kicked: true } : {});
    expect([size(defense(false), 'Grizzly Bears'), size(defense(true), 'Grizzly Bears')]).toEqual(['3/3', '4/4']);
    expect([has(defense(false), 'Grizzly Bears', 'first strike'), has(defense(true), 'Grizzly Bears', 'first strike')]).toEqual([false, true]);
  });
});

describe('who is meant by "each other player" and by a group of creatures', () => {
  it('Words of Wisdom, and Deadpool, Trading Card', () => {
    const at = zones => table({ ai: { lib: LIB, ...zones }, ai2: { lib: LIB }, ai3: { lib: LIB }, player: { lib: LIB } });
    const spell = cast(at({ hand: ['Words of Wisdom'] }), 'Words of Wisdom');
    expect(['ai', 'ai2', 'ai3', 'player'].map(q => names(spell, q, 'Hand').length)).toEqual([2, 1, 1, 1]);
    const pool = activate(at({ bf: ['Deadpool, Trading Card'] }), 'Deadpool, Trading Card', /Each other/);
    expect(['ai', 'ai2', 'ai3', 'player'].map(q => names(pool, q, 'Hand').length)).toEqual([0, 1, 1, 1]);
  });
  it.each([['Seascape Aerialist', 'flying'], ['Highland Berserker', 'first strike'], ['Joraga Bard', 'vigilance']])('%s: Allies, itself among them', (name, word) => {
    const s = cast(table({ ai: { hand: [name], bf: ['Grizzly Bears'] } }), name);
    expect([has(s, name, word), has(s, 'Grizzly Bears', word)]).toEqual([true, false]);
  });
  it('Akoum Battlesinger', () => {
    const s = cast(table({ ai: { hand: ['Akoum Battlesinger'], bf: ['Grizzly Bears'] } }), 'Akoum Battlesinger');
    expect([size(s, 'Akoum Battlesinger'), size(s, 'Grizzly Bears')]).toEqual(['2/1', '2/2']);
  });
  it('Moku, Meandering Drummer: Moku grows, all gain haste', () => {
    const s = cast(table({ ai: { hand: ['Divination'], bf: ['Moku, Meandering Drummer', 'Grizzly Bears'], lib: LIB } }), 'Divination');
    expect([size(s, 'Moku, Meandering Drummer'), size(s, 'Grizzly Bears'), has(s, 'Grizzly Bears', 'haste')]).toEqual(['4/3', '2/2', true]);
  });
});

describe('what stays unread', () => {
  it('Swooping Pteranodon: a target of the next end step', () => {
    const s = cast(table({ ai: { hand: ['Swooping Pteranodon'] }, ai2: { bf: ['Hill Giant', 'Forest'] } }), 'Swooping Pteranodon');
    expect(s.unread).toBe('Swooping Pteranodon');
  });
});
