// "Enters tapped if …", "enters with … unless …", "doesn't untap … if …": the condition is asked, both ways.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, size, names, named, settle } from './r2-effects-table.fixture';
import { progressPhase } from '../../services/gameEngine';
import { compileAbilities } from '../abilities';
import { isUnreadSpell } from '../unreadEffects';
import { seedEnterCountersX } from '../mutations';
import { toxicTotal } from '../toxic';

const on = (s, name) => s.aiBattlefield.find(c => c.name === name);

describe('as it enters', () => {
  it('Eddymurk Crab enters tapped on another player\'s turn only', () => {
    const at = active => on(cast(table({ ai: { hand: ['Eddymurk Crab'] } }, { activePlayer: active, priorityPlayer: 'ai' }), 'Eddymurk Crab'), 'Eddymurk Crab').tapped;
    expect([!!at('ai'), !!at('ai2')]).toEqual([false, true]);
  });
  it('Hotheaded Giant: 2/2, or 4/4 behind another red spell, not behind a green one', () => {
    const after = (spell, target) => {
      const s = table({ ai: { hand: ['Hotheaded Giant', ...(spell ? [spell] : [])], bf: ['Craw Wurm'] }, ai2: { bf: ['Hill Giant'] } });
      return size(cast(spell ? cast(s, spell, { targets: [target] }) : s, 'Hotheaded Giant'), 'Hotheaded Giant');
    };
    expect([after(null), after('Shock', 'Hill Giant'), after('Giant Growth', 'Craw Wurm')]).toEqual(['2/2', '4/4', '2/2']);
  });
  it('Steel Exemplar: two counters unless two colors of mana paid for it', () => {
    const at = n => seedEnterCountersX({ ...card('Steel Exemplar', 'ai'), wasCast: true, castColorsSpent: n }, table({}), 'ai').counters?.['+1/+1'] || 0;
    expect([at(0), at(1), at(2)]).toEqual([2, 2, 0]);
  });
});

describe('during the untap step (CR 502.3)', () => {
  const untapped = (mine, theirs = []) => {
    let s = { ...table({ ai: { bf: mine }, ai2: { bf: theirs } }), currentPhase: 'cleanup' };
    for (let i = 0; i < 60 && !(s.activePlayer === 'ai' && s.currentPhase === 'draw' && i > 5); i++) s = progressPhase(s);
    return !s.aiBattlefield[0].tapped;
  };
  it.each([
    ['Land Cap', { counters: { depletion: 1 } }],
    ['Steel Dromedary', { counters: { '+1/+1': 1 } }],
    ['Goblin Rock Sled', { attacksThisTurn: 1 }],
  ])('%s untaps unless what it says holds', (name, held) => {
    expect([untapped([card(name, 'ai', { tapped: true })]), untapped([card(name, 'ai', { tapped: true, ...held })])]).toEqual([true, false]);
  });
  it('Walking Dream: two creatures of an opponent hold it', () => {
    const at = theirs => untapped([card('Walking Dream', 'ai', { tapped: true })], theirs);
    expect([at(['Hill Giant']), at(['Hill Giant', 'Craw Wurm'])]).toEqual([true, false]);
  });
});

describe('toxic of the tokens a creature makes is not its own (CR 702.164)', () => {
  it.each([['Crawling Chorus', 1], ['Basilica Shepherd', 0]])('%s has toxic %i', (name, n) => {
    expect(toxicTotal(card(name, 'ai'))).toBe(n);
  });
});

describe('copies of the creature that was sacrificed', () => {
  it('Cleaver Skaab: the printed creature, not its counters', () => {
    const s = table({ ai: { bf: ['Cleaver Skaab', card('Walking Corpse', 'ai', { counters: { '+1/+1': 3 } })] } });
    const made = activate(s, 'Cleaver Skaab', /Create two tokens/).aiBattlefield.filter(c => c.isToken);
    expect(made.map(c => [c.name.replace(' Token', ''), [...(c.colors || [])]])).toEqual([['Walking Corpse', ['B']], ['Walking Corpse', ['B']]]);
    expect(size({ ...s, aiBattlefield: made }, made[0].name)).toBe('2/2');
  });
});

describe('Fear of Impostors', () => {
  it('counters the spell, and its controller manifests dread', () => {
    const s = table({ ai: {}, ai2: { bf: ['Hill Giant'], lib: ['Forest', 'Craw Wurm', 'Island'] } });
    const fear = card('Fear of Impostors', 'ai'), ability = compileAbilities(fear).find(a => a.kind === 'triggered');
    s.aiBattlefield.push(fear);
    s.stack = [{ instanceId: 'theirs', controller: 'ai2', targetCardId: null, countered: false, card: card('Divination', 'ai2') },
      { instanceId: 'mine', controller: 'ai', targetCardId: 'theirs', countered: false, card: { ...fear, isTrigger: true, isAbility: true, ability, originalCard: fear } }];
    const z = settle(s);
    expect([z.stack.length, z.ai2Battlefield.filter(c => c.faceDown).length, z.aiBattlefield.filter(c => c.faceDown).length, names(z, 'ai2', 'Library'), z.ai2Graveyard.length]).toEqual([0, 1, 0, ['Island'], 2]);
  });
});

describe('a creature that deals its own damage', () => {
  it('Gravitic Punch: the creature\'s power, to the player', () => {
    const s = cast(table({ ai: { hand: ['Gravitic Punch'], bf: ['Craw Wurm'] }, ai2: { bf: ['Hill Giant'] } }), 'Gravitic Punch', { targets: ['Craw Wurm', 'ai2'] });
    expect([s.ai2Life, s.aiLife, named(s, 'ai2', 'Hill Giant')[0].damageMarked || 0]).toEqual([34, 40, 0]);
  });
  it('what cannot be dealt by the right source is not read', () => {
    const unread = (name, re) => compileAbilities(card(name, 'ai')).flatMap(a => a.modes || [a]).filter(m => re.test(m.text || m.raw || m.effectText || '')).every(m => m.effects.some(e => e.kind === 'unparsed'));
    expect([unread('Compel Brutality', /planeswalker you control deals/), isUnreadSpell(card('Gravitic Punch', 'ai')), isUnreadSpell(card('Searing Blood', 'ai')), isUnreadSpell(card('Clear the Stage', 'ai')), isUnreadSpell(card('Gilt-Leaf Ambush', 'ai'))]).toEqual([true, false, true, true, true]);
  });
});
