// Every part a text prints is done or the text counts as unread, and every
// target it prints is asked for (CR 601.2c, 608.2c).
import { describe, it, expect } from 'vitest';
import { card, table, cast, named, names } from './play-table.fixture';
import { compileAbilities, hasTargetedEffect, triggerTargetSpec } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { computeStatics } from '../statics';
import { resolveScriptedItem } from '../resolution';
import { isUnreadItem, isUnreadSpell } from '../unreadEffects';

const id = (s, seat, name) => named(s, seat, name)[0].instanceId;

describe('two targets of different kinds, each "up to one" (CR 601.2c)', () => {
  const board = () => table({ ai: { hand: ['Explosive Entry'], bf: ['Grizzly Bears'] }, player: { bf: ['Sol Ring'] } });
  it('Explosive Entry destroys the artifact and puts the counter on the creature', () => {
    const at = board(), s = cast(at, 'Explosive Entry', { targets: [id(at, 'player', 'Sol Ring'), id(at, 'ai', 'Grizzly Bears')] });
    expect([names(s, 'player', 'Battlefield'), named(s, 'ai', 'Grizzly Bears')[0].counters]).toEqual([[], { '+1/+1': 1 }]);
  });
  it('one alone will do, and never does the other one\'s part', () => {
    const at = board();
    const ring = cast(at, 'Explosive Entry', { targets: [id(at, 'player', 'Sol Ring')] });
    expect([names(ring, 'player', 'Battlefield'), named(ring, 'ai', 'Grizzly Bears')[0].counters || {}]).toEqual([[], {}]);
    const bears = cast(at, 'Explosive Entry', { targets: [id(at, 'ai', 'Grizzly Bears')] });
    expect([names(bears, 'player', 'Battlefield'), named(bears, 'ai', 'Grizzly Bears')[0].counters]).toEqual([['Sol Ring'], { '+1/+1': 1 }]);
  });
  it('Twisted Fates asks for the permanent and for the player', () => {
    const at = table({ ai: { hand: ['Twisted Fates'], bf: ['Grizzly Bears'] }, player: { bf: ['Sol Ring', 'Hill Giant'] } });
    const s = cast(at, 'Twisted Fates', { targets: [id(at, 'player', 'Sol Ring'), 'ai'] });
    expect([names(s, 'player', 'Battlefield'), named(s, 'ai', 'Grizzly Bears')[0].counters, named(s, 'player', 'Hill Giant')[0].counters || {}]).toEqual([['Hill Giant'], { '+1/+1': 1 }, {}]);
  });
});

it('"sacrifices X lands" takes the X the spell was cast for (CR 107.3a, Tectonic Break)', () => {
  const left = xValue => { const s = cast(table({ ai: { hand: ['Tectonic Break'], bf: ['Forest'] }, player: { bf: ['Forest', 'Forest', 'Grizzly Bears'] } }), 'Tectonic Break', { xValue }); return [names(s, 'ai', 'Battlefield'), names(s, 'player', 'Battlefield')]; };
  expect(left(1)).toEqual([[], ['Forest', 'Grizzly Bears']]);
  expect(left(2)).toEqual([[], ['Grizzly Bears']]);
  expect(left(0)).toEqual([['Forest'], ['Forest', 'Forest', 'Grizzly Bears']]);
});

it('the token after the search is made, whatever its own text says about entering (Call the Mountain Chocobo)', () => {
  const s = cast(table({ ai: { hand: ['Call the Mountain Chocobo'], lib: ['Forest', 'Mountain', 'Forest'] } }), 'Call the Mountain Chocobo');
  expect([names(s, 'ai', 'Hand'), s.aiBattlefield.map(c => [c.isToken, c.power, c.toughness])]).toEqual([['Mountain'], [[true, 2, 2]]]);
});

describe('a kind said in the plural (CR 700.12 for outlaws)', () => {
  const hears = (source, hitter) => { const s = table({ player: { bf: [source, hitter] } }), it_ = named(s, 'player', source)[0];
    return matchTriggeredAbilities(it_, 'combatDamageBatch', { state: s, controller: 'player', subjectController: 'player', happening: true, defender: 'ai', attackers: [named(s, 'player', hitter)[0]] }).length > 0; };
  it('Allies and outlaws are heard, others are not', () => {
    expect([hears('Invasion Tactics', 'Expedition Envoy'), hears('Invasion Tactics', 'Grizzly Bears')]).toEqual([true, false]);
    expect([hears('Olivia, Opulent Outlaw', 'Olivia, Opulent Outlaw'), hears('Olivia, Opulent Outlaw', 'Grizzly Bears')]).toEqual([true, false]);
  });
});

it('"with toughness X or less, where X is the number of Shrines you control" limits the target (CR 115.1, Go-Shintai of Hidden Cruelty)', () => {
  const legal = shrines => { const s = table({ ai: { bf: shrines }, player: { bf: ['Grizzly Bears'] } }), me = named(s, 'ai', 'Go-Shintai of Hidden Cruelty')[0];
    const gate = compileAbilities(me).find(a => a.kind === 'triggered'), spec = triggerTargetSpec({ ...gate, effects: gate.effects.find(e => e.then).then }, me);
    return !!spec.legal(named(s, 'player', 'Grizzly Bears')[0], computeStatics(s), s, 'ai'); };
  expect([legal(['Go-Shintai of Hidden Cruelty']), legal(['Go-Shintai of Hidden Cruelty', card('Go-Shintai of Hidden Cruelty', 'ai')])]).toEqual([false, true]);
});

// The trigger of a creature that has just entered, aimed at a Hill Giant on the stack.
const entered = name => {
  const s = table({ ai: { bf: [name] } }), me = named(s, 'ai', name)[0], ability = compileAbilities(me).find(a => a.trigger);
  const spell = { instanceId: 'theirs', controller: 'player', card: card('Hill Giant', 'player') };
  const item = { instanceId: 'its-trigger', controller: 'ai', targetCardId: 'theirs', triggerContext: { eventType: 'etb', subject: me, subjectController: 'ai', payload: {} },
    card: { ...me, instanceId: 'its-trigger', isTrigger: true, originalCard: me, ability } };
  return { state: { ...s, stack: [spell, item] }, item };
};

describe('"where X is that spell\'s mana value" reads the countered spell (CR 608.2h)', () => {
  const answered = (mine, theirs, xValue) => { const s = table({ ai: { hand: [mine] } }), spell = { instanceId: 'theirs', controller: 'player', card: { ...card(theirs, 'player'), ...(xValue ? { xValue } : {}) } };
    return cast({ ...s, stack: [spell] }, mine, { targetCardId: 'theirs' }); };
  it('as many Treasures, or an Ooze as large, and the X the spell was cast for counts (CR 202.3e)', () => {
    const swindle = answered('Spell Swindle', 'Hill Giant'), ooze = answered('Mystic Genesis', 'Grizzly Bears'), x = answered('Spell Swindle', 'Fireball', 3);
    expect([swindle.aiBattlefield.length, names(swindle, 'player', 'Graveyard'), swindle.stack.length]).toEqual([4, ['Hill Giant'], 0]);
    expect(ooze.aiBattlefield.map(c => [c.power, c.toughness])).toEqual([[2, 2]]);
    expect(x.aiBattlefield).toHaveLength(4);
    expect(['Spell Swindle', 'Access Denied', 'Mystic Genesis'].map(name => isUnreadSpell(card(name)))).toEqual([false, false, false]);
  });
  it('and not the creature whose trigger counters it (Draining Whelk)', () => {
    const { state, item } = entered('Draining Whelk'), after = resolveScriptedItem(state, item, { tokensData: { availableTokens: [] } }).state;
    expect([named(after, 'ai', 'Draining Whelk')[0].counters, names(after, 'player', 'Graveyard')]).toEqual([{ '+1/+1': 4 }, ['Hill Giant']]);
  });
});

it('"except the first one they draw in each of their draw steps" leaves that draw out and no other (CR 504.1, 603.2, Xyris)', () => {
  const hears = (drawer, payload) => { const s = table({ player: { bf: ['Xyris, the Writhing Storm'] } }), xyris = named(s, 'player', 'Xyris, the Writhing Storm')[0];
    return matchTriggeredAbilities(xyris, 'draw', { state: s, controller: 'player', subjectController: drawer, happening: true, ...payload }).length; };
  expect(hears('ai', { drawIndex: 1, firstOfDrawStep: true })).toBe(0);
  expect(hears('ai', { drawIndex: 2, firstOfDrawStep: false })).toBe(1);
  expect(hears('ai', { drawIndex: 1, firstOfDrawStep: false })).toBe(1);
  expect(hears('player', { drawIndex: 2, firstOfDrawStep: false })).toBe(0);
});

describe('what nobody would ask for leaves the text unread', () => {
  it('a kicked second target, a sacrifice or two cards to look at beside the returned card', () => {
    expect(['Jilt', 'Grave Exchange', 'Under the Skin', 'Explosive Entry', 'Tectonic Break'].map(name => isUnreadSpell(card(name)))).toEqual([true, true, true, false, false]);
  });
  it('a search that hangs on the card going back to hand (Cartographer\'s Hawk)', () => {
    const hawk = compileAbilities(card("Cartographer's Hawk")).find(a => a.kind === 'triggered');
    expect(hawk.effects.map(e => e.kind)).toEqual(['returnSubjectHand', 'unparsed']);
  });
  it('a mode that counters and does more: with nothing to counter it must not be there to choose (CR 700.2b, Ertai Resurrected)', () => {
    const { state, item } = entered('Ertai Resurrected'), alone = { ...state, stack: [item] };
    expect([hasTargetedEffect({ effects: item.card.ability.modes[0].effects }), isUnreadItem(alone, item)]).toEqual([false, true]);
  });
  it('two cards the controller of a countered spell looks at are asked of that player (Fear of Impostors)', () => {
    const fear = compileAbilities(card('Fear of Impostors')).find(a => a.kind === 'triggered');
    expect([fear.effects.map(e => e.kind), fear.confidence]).toEqual([['counterSpell', 'manifestDread'], 'parsed']);
    const { state, item } = entered('Fear of Impostors'), done = resolveScriptedItem(state, item, {});
    expect([done.handled, names(done.state, 'player', 'Graveyard'), isUnreadItem(state, item)]).toEqual([true, ['Hill Giant'], false]);
    expect(compileAbilities(card('Innocuous Rat')).find(a => a.kind === 'triggered').effects.map(e => e.kind)).toEqual(['manifestDread']);
  });
});
