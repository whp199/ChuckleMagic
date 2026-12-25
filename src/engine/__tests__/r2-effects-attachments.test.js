// What an attachment says of its host in a second sentence or under a condition.
import { describe, it, expect } from 'vitest';
import { table, card, cast, size, has, line, named } from './r2-effects-table.fixture';
import { unclaimedStaticRestriction, attachClauseServed } from '../statics';
import { lureCount, mustBeBlockedCount } from '../blockRequirements';
import { computeStatics } from '../statics';
import { cardColors } from '../colors';

// `host` of `ai` wears `name`; the other zones as `over` has them.
const worn = (name, host, { ai, ai2, by = 'ai' } = {}) => {
  const h = typeof host === 'string' ? card(host) : host;
  return table({ ai: { bf: [h, ...(by === 'ai' ? [card(name, 'ai', { attachedTo: h.instanceId })] : [])], ...ai }, ai2: { bf: by === 'ai2' ? [card(name, 'ai2', { attachedTo: h.instanceId })] : [], ...ai2 } });
};
const cards = n => Array(n).fill('Shock');

describe('a second sentence about the same creature', () => {
  it('So Tiny: the graveyard of the creature\'s controller', () => {
    expect(size(worn('So Tiny', 'Craw Wurm', { by: 'ai2', ai: { gy: cards(6) } }), 'Craw Wurm')).toBe('4/4');
    expect(size(worn('So Tiny', 'Craw Wurm', { by: 'ai2', ai: { gy: cards(7) } }), 'Craw Wurm')).toBe('0/4');
    expect(size(worn('So Tiny', 'Craw Wurm', { by: 'ai2', ai2: { gy: cards(9) } }), 'Craw Wurm')).toBe('4/4');
  });
  it('Mind Carver: an opponent\'s graveyard', () => {
    expect(size(worn('Mind Carver', 'Grizzly Bears', { ai2: { gy: cards(7) } }), 'Grizzly Bears')).toBe('3/2');
    expect(size(worn('Mind Carver', 'Grizzly Bears', { ai2: { gy: cards(8) } }), 'Grizzly Bears')).toBe('5/3');
    expect(size(worn('Mind Carver', 'Grizzly Bears', { ai: { gy: cards(8) } }), 'Grizzly Bears')).toBe('3/2');
  });
  it('Relic Axe: a Warrior gets +2/+1 instead, not as well', () => {
    expect(size(worn('Relic Axe', 'Grizzly Bears'), 'Grizzly Bears')).toBe('3/3');
    expect(size(worn('Relic Axe', card('Grizzly Bears', 'ai', { typeLine: 'Creature — Bear Warrior' })), 'Grizzly Bears')).toBe('4/3');
    expect(size(worn('Relic Axe', 'Mothdust Changeling'), 'Mothdust Changeling')).toBe('3/2');   // CR 702.73a
  });
  it('Tenza, Godo\'s Maul: legendary, and red', () => {
    const at = host => { const s = worn('Tenza, Godo\'s Maul', host); return [size(s, host), has(s, host, 'trample')]; };
    expect([at('Grizzly Bears'), at('Hill Giant'), at('Shu Yun, the Silent Tempest')]).toEqual([['3/3', false], ['4/4', true], ['6/5', false]]);
  });
  it('Groom\'s Finery: with the Bride\'s Gown on a creature of yours', () => {
    const s = worn('Groom\'s Finery', 'Grizzly Bears'), alone = [size(s, 'Grizzly Bears'), has(s, 'Grizzly Bears', 'deathtouch')];
    const other = card('Hill Giant'), both = { ...s, aiBattlefield: [...s.aiBattlefield, other, card('Bride\'s Gown', 'ai', { attachedTo: other.instanceId })] };
    expect([alone, [size(both, 'Grizzly Bears'), has(both, 'Grizzly Bears', 'deathtouch')], [size(both, 'Hill Giant'), has(both, 'Hill Giant', 'first strike')]])
      .toEqual([['4/2', false], ['4/4', true], ['5/5', true]]);
  });
  it.each([['Bravado', '3/3'], ['Conclave\'s Blessing', '2/4'], ['Vampirism', '3/3']])('%s counts the other creatures, not the one that wears it', (name, after) => {
    expect(size(worn(name, 'Grizzly Bears', { ai2: { bf: ['Craw Wurm'] } }), 'Grizzly Bears')).toBe('2/2');
    const s = worn(name, 'Grizzly Bears');
    s.aiBattlefield.push(card('Hill Giant'));
    expect(size(s, 'Grizzly Bears')).toBe(after);
    expect(card(name).rulesText.split('\n').filter(l => /^Enchanted/.test(l)).map(attachClauseServed)).toEqual([true]);
  });
  it('and one whose count nobody can make is still not read', () => {
    expect(attachClauseServed('Enchanted creature gets +1/+1 for each other creature you control that dreams.')).toBe(false);
  });
  it('Ancestral Mask counts the other enchantments', () => {
    const s = worn('Ancestral Mask', 'Grizzly Bears');
    s.aiBattlefield.push(card('Quiet Contemplation'));
    expect(size(s, 'Grizzly Bears')).toBe('4/4');
  });
  // CR 105.2, 202.2: a token has the colour the effect that made it gave it.
  it('Favor of the Overbeing sees the colour of a token', () => {
    const token = card('Grizzly Bears', 'ai', { isToken: true, manaCost: '', colors: ['G'] });
    expect(size(worn('Favor of the Overbeing', token), 'Grizzly Bears')).toBe('3/3');
  });
});

describe('an Aura that makes a creature something else', () => {
  const now = (name, host = 'Serra Angel') => { const s = worn(name, host); return [size(s, host), line(s, host), [...cardColors(s.aiBattlefield[0], computeStatics(s))].join(), has(s, host, 'defender'), has(s, host, 'flying')]; };
  // CR 205.1a, 105.3: a set creature type and colour replace the old ones; "in addition" adds.
  it.each([
    ['Noggle the Mind', ['1/1', 'Creature — Noggle', '', false, false]],
    ['Ichthyomorphosis', ['0/1', 'Creature — Fish', 'blue', false, false]],
    ['Deep Freeze', ['0/4', 'Creature — Angel Wall', 'white,blue', true, false]],
    ['Stasis Field', ['0/2', 'Creature — Angel', 'white', true, false]],
    ['Lignify', ['0/4', 'Creature — Treefolk', 'white', false, false]],
    ['Darksteel Mutation', ['0/1', 'Artifact Creature — Insect', 'white', false, false]]
  ])('%s', (name, after) => expect(now(name)).toEqual(after));
  it('Frozen in Ice: not untapped by a spell either', () => {
    const at = name => { const s = worn(name, card('Hill Giant', 'ai', { tapped: true }), { ai: { hand: ['Vitalize'] }, by: 'ai2' }); return named(cast(s, 'Vitalize'), 'ai', 'Hill Giant')[0].tapped; };
    expect([at('Frozen in Ice'), at('Claustrophobia')]).toEqual([true, false]);
  });
  it.each(['Frozen in Ice', 'Claustrophobia'])('%s: nor in the untap step', name => {
    const s = worn(name, card('Hill Giant', 'ai', { tapped: true }), { by: 'ai2' });
    expect(computeStatics(s).get(s.aiBattlefield[0].instanceId).doesntUntap).toBe(true);
  });
});

describe('"All creatures able to block it do so", "must be blocked if able"', () => {
  const pull = (s, host) => { const c = s.aiBattlefield.find(x => x.name === host); return [lureCount(s, c, computeStatics(s)), mustBeBlockedCount(s, c)]; };
  it('Seton\'s Desire asks for seven cards, Gift of the Deity for a green creature, Lure for nothing', () => {
    expect(pull(worn('Seton\'s Desire', 'Hill Giant', { ai: { gy: cards(6) } }), 'Hill Giant')).toEqual([0, 0]);
    expect(pull(worn('Seton\'s Desire', 'Hill Giant', { ai: { gy: cards(7) } }), 'Hill Giant')).toEqual([1, 0]);
    expect(pull(worn('Gift of the Deity', 'Hill Giant'), 'Hill Giant')).toEqual([0, 0]);
    expect(pull(worn('Gift of the Deity', 'Grizzly Bears'), 'Grizzly Bears')).toEqual([1, 0]);
    expect(pull(worn('Lure', 'Hill Giant'), 'Hill Giant')).toEqual([1, 0]);
  });
  it('Predatory Impetus', () => expect(pull(worn('Predatory Impetus', 'Hill Giant'), 'Hill Giant')).toEqual([0, 1]));
});

describe('what is not read is said', () => {
  it.each(['Heroic Defiance', 'Slayer\'s Cleaver'])('%s', name => expect(unclaimedStaticRestriction(card(name))).toBeTruthy());
  it.each(['So Tiny', 'Tenza, Godo\'s Maul', 'Serra\'s Boon', 'Gift of the Deity', 'Predatory Impetus', 'Furor of the Bitten'])('%s is read', name => expect(unclaimedStaticRestriction(card(name))).toBeNull());
});
