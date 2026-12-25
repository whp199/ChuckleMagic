import { describe, expect, it } from 'vitest';
import { activation, aimed, card, check, names, refused, table } from './aim-helpers';
import { spellAimCandidates } from '../spellAim';
import { compileAbilities } from '../abilities';
import { resolveCombatDamageStep } from '../combatDamage';

const cast = (spell, target = null, more = {}) => ({ type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target.instanceId || target } : {}), ...more });

// One table for all of them: `ai` has the spell, `ai2` most of what there is to hit.
const board = () => ({
  aiBattlefield: [card('Grizzly Bears'), card('Sol Ring'), card('Island')],
  ai2Battlefield: [card('Llanowar Elves', 'ai2', { tapped: true }), card('Wall of Omens', 'ai2'), card('Serra Angel', 'ai2'), card('Colossal Dreadmaw', 'ai2'),
    card('Ornithopter', 'ai2'), card('Manalith', 'ai2'), card('Glorious Anthem', 'ai2'), card('Jace Beleren', 'ai2', { counters: { loyalty: 3 } }), card('Mountain', 'ai2')]
});
const spellAims = name => {
  const spell = card(name), s = table('ai', { aiHand: [spell], ...board() });
  const legal = aimed(s, id => check(s, 'ai', cast(spell, id)).ok);
  // The list a person's screen offers and the check of a computer's play are one.
  expect(names(spellAimCandidates(s, spell, 'ai'))).toEqual(legal);
  return legal;
};

describe('a spell is held to everything its target line says (CR 115.1, 601.2c)', () => {
  it.each([
    // The whole list of types, not the first of them.
    ['Bedevil', ['Colossal Dreadmaw', 'Grizzly Bears', 'Jace Beleren', 'Llanowar Elves', 'Manalith', 'Ornithopter', 'Serra Angel', 'Sol Ring', 'Wall of Omens']],
    ['Get Lost', ['Colossal Dreadmaw', 'Glorious Anthem', 'Grizzly Bears', 'Jace Beleren', 'Llanowar Elves', 'Ornithopter', 'Serra Angel', 'Wall of Omens']],
    ['Fracture', ['Glorious Anthem', 'Jace Beleren', 'Manalith', 'Ornithopter', 'Sol Ring']],
    // Tapped, with defender, of a colour, of a size.
    ['Assassinate', ['Llanowar Elves']],
    ['Clear a Path', ['Wall of Omens']],
    ['Celestial Purge', []],
    ['Reprisal', ['Colossal Dreadmaw', 'Serra Angel']],
    ['Smite the Monstrous', ['Colossal Dreadmaw', 'Serra Angel']],
    // "Destroy target creature if it has mana value 2 or less": any creature is a target (CR 608.2c).
    ['Fatal Push', ['Colossal Dreadmaw', 'Grizzly Bears', 'Llanowar Elves', 'Ornithopter', 'Serra Angel', 'Wall of Omens']],
    ['Plummet', ['Ornithopter', 'Serra Angel']],
    // Flying and power are asked of the creature, not of the artifact or the enchantment before it.
    ['Broken Wings', ['Glorious Anthem', 'Manalith', 'Ornithopter', 'Serra Angel', 'Sol Ring']],
    ['Make Your Move', ['Colossal Dreadmaw', 'Glorious Anthem', 'Manalith', 'Ornithopter', 'Serra Angel', 'Sol Ring']],
    ['Topple', ['Colossal Dreadmaw']],
    // "The number of Plains you control" is no word about whose the creature is.
    ['Lay Down Arms', ['Ornithopter']],
    // The Anthem of `ai2` counts: its Wall of Omens is a 1/5.
    ['Cut Down', ['Grizzly Bears', 'Llanowar Elves', 'Ornithopter']],
    // Nonland, noncreature, somebody else's.
    ["Assassin's Trophy", ['Colossal Dreadmaw', 'Glorious Anthem', 'Jace Beleren', 'Llanowar Elves', 'Manalith', 'Mountain', 'Ornithopter', 'Serra Angel', 'Wall of Omens']],
    ['Blink of an Eye', ['Colossal Dreadmaw', 'Glorious Anthem', 'Grizzly Bears', 'Jace Beleren', 'Llanowar Elves', 'Manalith', 'Ornithopter', 'Serra Angel', 'Sol Ring', 'Wall of Omens']]
  ])('%s', (name, legal) => expect([name, spellAims(name)]).toEqual([name, legal]));

  it('and is not cast at all with no such thing on the table', () => {
    for (const name of ['Assassinate', 'Clear a Path', 'Plummet']) {
      const spell = card(name), s = table('ai', { aiHand: [spell], ai2Battlefield: [card('Grizzly Bears', 'ai2')] });
      expect([name, refused(s, 'ai', cast(spell)), refused(s, 'ai', cast(spell, s.ai2Battlefield[0]))]).toEqual([name, true, true]);
    }
  });
});

describe('"that dealt damage this turn" is asked of what happened (CR 115.1)', () => {
  const shocked = (name, seat) => {
    const spell = card(name), attacker = card('Serra Angel', 'ai2', { attacking: true, attackingPlayer: seat }), quiet = card('Colossal Dreadmaw', 'ai2');
    const s = { ...resolveCombatDamageStep({ ...table('ai2', { ai2Battlefield: [attacker, quiet], currentPhase: 'declareBlockers' }) }), aiHand: [spell], aiManaPool: { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 } };
    return aimed(s, id => check(s, 'ai', cast(spell, id)).ok);
  };
  it('to anyone, or to you', () => {
    expect([shocked('Avenging Arrow', 'ai3'), shocked('Reciprocate', 'ai3'), shocked('Reciprocate', 'ai')]).toEqual([['Serra Angel'], [], ['Serra Angel']]);
  });
});

describe('an activated ability is held to its target line too (CR 602.2b)', () => {
  const uses = (source, extra = {}) => {
    const s = table('ai', { ...board() });
    s.aiBattlefield = [...s.aiBattlefield, source, ...(extra.mine || [])];
    s.ai2Battlefield = [...s.ai2Battlefield, ...(extra.theirs || [])];
    return aimed(s, id => check(s, 'ai', activation(source, id, extra.pick)).ok);
  };
  it.each([
    ['Royal Assassin', ['Llanowar Elves']],
    ['Staff of Compleation', ['Grizzly Bears', 'Island', 'Sol Ring', 'Staff of Compleation'], /Destroy target permanent you own/],
    ["Kiora's Follower", ['Colossal Dreadmaw', 'Glorious Anthem', 'Grizzly Bears', 'Island', 'Jace Beleren', 'Llanowar Elves', 'Manalith', 'Mountain', 'Ornithopter', 'Serra Angel', 'Sol Ring', 'Wall of Omens']],
    ['Assault Formation', ['Wall of Omens'], /defender/]
  ])('%s', (name, legal, pick) => expect(uses(card(name), { pick })).toEqual(legal));

  it('"target creature this creature is blocking" is that one attacker', () => {
    const wall = card('Wall of Corpses', 'ai'), foe = card('Hill Giant', 'ai2', { attacking: true, attackingPlayer: 'ai' }), other = card('Serra Angel', 'ai2', { attacking: true, attackingPlayer: 'ai' }), guard = card('Grizzly Bears', 'ai');
    const s = { ...table('ai', { aiBattlefield: [{ ...wall, blocking: foe.instanceId }, { ...guard, blocking: other.instanceId }], ai2Battlefield: [{ ...foe, blockedBy: [wall.instanceId] }, { ...other, blockedBy: [guard.instanceId] }] }), currentPhase: 'declareBlockers', activePlayer: 'ai2', blocksDeclared: true };
    expect(aimed(s, id => check(s, 'ai', activation(s.aiBattlefield[0], id)).ok)).toEqual(['Hill Giant']);
  });
  it('a creature type, a changeling among them', () => {
    const lab = card('Riptide Laboratory'), wizard = card('Snapcaster Mage'), changeling = card('Universal Automaton');
    expect(uses(lab, { mine: [wizard, changeling], theirs: [card('Snapcaster Mage', 'ai2')], pick: /Wizard/ })).toEqual(['Snapcaster Mage', 'Universal Automaton']);
  });

  it('"another target" is never the card itself', () => {
    const saryth = card("Saryth, the Viper's Fang");
    expect(uses(saryth)).not.toContain("Saryth, the Viper's Fang");
    const follower = card("Kiora's Follower");
    expect(uses(follower)).not.toContain("Kiora's Follower");
  });
});

describe('an X in the target line is the X that was chosen (CR 601.2b, 107.3a)', () => {
  it('an X left out is 0', () => {
    const repeal = card('Repeal'), bears = card('Grizzly Bears', 'ai2'), s = table('ai', { aiHand: [repeal], ai2Battlefield: [bears, card('Ornithopter', 'ai2')] });
    expect(aimed(s, id => check(s, 'ai', cast(repeal, id)).ok)).toEqual(['Ornithopter']);
  });
  it('a spell: the mana value or toughness may not pass it', () => {
    const bears = card('Grizzly Bears', 'ai2'), angel = card('Serra Angel', 'ai2');
    for (const [name, x, small, large] of [['Repeal', 2, true, false], ['Repeal', 5, false, true], ['Dominate', 2, true, false], ['Dominate', 5, true, true], ['Killing Glare', 3, true, false]]) {
      const spell = card(name), s = () => table('ai', { aiHand: [spell], ai2Battlefield: [bears, angel] });
      expect([name, x, check(s(), 'ai', cast(spell, bears, { xValue: x })).ok, check(s(), 'ai', cast(spell, angel, { xValue: x })).ok]).toEqual([name, x, small, large]);
    }
  });
});

describe('a target line nothing here can keep', () => {
  it('what a spell quotes is no target of its own, and a card in a graveyard is no permanent', () => {
    for (const name of ["Dreadmaw's Ire", 'Morbid Bloom']) {
      const spell = card(name), s = table('ai', { aiHand: [spell], ...board(), ai2Graveyard: [card('Grizzly Bears', 'ai2')] });
      expect([name, (spellAimCandidates(s, spell, 'ai') || []).filter(c => !/Grizzly Bears/.test(c.name) || name !== 'Morbid Bloom')]).toEqual([name, []]);
    }
  });
  it.each(['You Cannot Pass!', 'Cut Short', "Calix, Destiny's Hand"])('%s is told to be unread, not aimed at will', name => {
    const spell = card(name), exile = compileAbilities(spell).flatMap(a => a.effects || []).filter(e => /target/i.test(e.raw || ''));
    expect(exile.map(e => e.kind)).toEqual(['unparsed']);
  });
});
