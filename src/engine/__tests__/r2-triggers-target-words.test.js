// A target has to be everything its words say (CR 115.1, 601.2c, 603.3d).
import { describe, it, expect } from 'vitest';
import { card, table, settle, fire, human, offered, names, named, cast, activate, has, size } from './r2-triggers.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { zoneTargetCandidates } from '../zoneTargets';

// What a person may click on for the trigger that waits.
const clickable = s => { const { ability, originalCard } = s.stack[0].card;
  return zoneTargetCandidates(s, { ...triggerTargetSpec(ability, originalCard), sourceCard: originalCard }, 'player').map(c => c.name); };

const attackBy = (s, name, seat, defender = 'ai2') => fire(s, { type: 'attack', controller: seat, subject: named(s, seat, name)[0], payload: { defender, attackersCount: 1 } });

describe('"target creature that crewed it / saddled it this turn" (CR 702.122c, 702.171c)', () => {
  const crewed = turn => { const pal = card('Hill Giant'); const s = table({ ai: { bf: ['Getaway Car', pal, 'Grizzly Bears'] }, ai2: { bf: ['Goblin Piker'] } });
    const done = settle(activate(s, 'Getaway Car', /Crew/, { costChoices: [[pal.instanceId]] }));
    return turn ? { ...done, aiBattlefield: done.aiBattlefield.map(c => (c.name === 'Getaway Car' ? { ...c, crewedTurn: -1 } : c)) } : done; };
  it('Getaway Car offers a person only who crewed it', () => {
    const s = crewed();
    expect(named(s, 'ai', 'Getaway Car')[0].crewedBy).toEqual([named(s, 'ai', 'Hill Giant')[0].instanceId]);
    const seen = { ...s, playerBattlefield: s.aiBattlefield, aiBattlefield: [] };
    expect(clickable(settle(attackBy(human(seen, 'player'), 'Getaway Car', 'player')))).toEqual(['Hill Giant']);
  });
  it('a computer returns nobody, least of all an opponent\'s creature', () => {
    expect(names(settle(attackBy(crewed(), 'Getaway Car', 'ai')), 'ai2', 'bf')).toEqual(['Goblin Piker']);
  });
  it('who crewed it on an earlier turn did not crew it this turn', () => {
    const s = crewed(true), seen = human({ ...s, playerBattlefield: s.aiBattlefield, aiBattlefield: [] }, 'player');
    expect(settle(attackBy(seen, 'Getaway Car', 'player')).stack).toEqual([]);
  });
  it('Giant Beaver puts its counter on the creature that saddled it', () => {
    const pal = card('Grizzly Bears'), more = card('Muck Rats'); let s = table({ ai: { bf: ['Giant Beaver', 'Hill Giant', pal, more] } });
    s = settle(activate(s, 'Giant Beaver', /Saddle/, { costChoices: [[pal.instanceId, more.instanceId]] }));
    s = settle(attackBy(s, 'Giant Beaver', 'ai'));
    expect(['Hill Giant', 'Grizzly Bears', 'Muck Rats'].map(n => size(s, n)).filter(z => ['4/4'].includes(z))).toEqual([]);
    expect(s.aiBattlefield.filter(c => c.counters['+1/+1']).map(c => c.name)).toHaveLength(1);
    expect(['Grizzly Bears', 'Muck Rats']).toContain(s.aiBattlefield.find(c => c.counters['+1/+1']).name);
  });
});

describe('Skyfire Kirin, "target creature with that spell\'s mana value"', () => {
  const run = theirs => { const s = table({ ai: { bf: ['Skyfire Kirin'] }, ai2: { bf: theirs } });
    return settle(fire(s, { type: 'cast', controller: 'ai', subject: card('Teardrop Kami') })); };
  it('takes the creature of that mana value', () => expect(names(run(['Hill Giant', 'Elite Vanguard']), 'ai', 'bf')).toEqual(['Skyfire Kirin', 'Elite Vanguard']));
  it('and no other', () => expect(names(run(['Hill Giant', 'Grizzly Bears']), 'ai', 'bf')).toEqual(['Skyfire Kirin']));
});

describe('Admiral Beckett Brass, "controlled by a player who was dealt combat damage by three or more Pirates this turn"', () => {
  const run = hits => { const s = table({ ai: { bf: ['Admiral Beckett Brass'] }, ai2: { bf: ['Hill Giant'] }, ai3: { bf: ['Grizzly Bears'] } });
    return names(settle(fire({ ...s, combatPlayerDamageThisTurn: hits }, { type: 'endStep', controller: 'ai', subject: null })), 'ai', 'bf'); };
  const hit = (sourceId, defender = 'ai2', types = ['Human', 'Pirate']) => ({ sourceId, enteredAt: 1, defender, amount: 1, controller: 'ai', types });
  it('three Pirates', () => expect(run([hit('a'), hit('b'), hit('c')])).toEqual(['Admiral Beckett Brass', 'Hill Giant']));
  it.each([['one Pirate three times', [hit('a'), hit('a'), hit('a')]], ['two Pirates and a Goblin', [hit('a'), hit('b'), hit('c', 'ai2', ['Goblin'])]],
    ['three Pirates against different players', [hit('a'), hit('b'), hit('c', 'ai3')]], ['no damage', []]])('not for %s', (_, hits) => expect(run(hits)).toEqual(['Admiral Beckett Brass']));
});

describe('Soul Snare, "attacking you or a planeswalker you control"', () => {
  const run = (over) => { const foe = card('Hill Giant', 'ai2', { attacking: true, ...over }); const s = table({ ai: { bf: ['Soul Snare'] }, ai2: { bf: [foe] } }, { activePlayer: 'ai2' });
    return () => names(settle(activate(s, 'Soul Snare', /Exile/, { targets: [foe.instanceId] })), 'ai2', 'ex'); };
  it('takes what attacks its controller', () => expect(run({ attackingPlayer: 'ai' })()).toEqual(['Hill Giant']));
  it('or a planeswalker of its controller', () => expect(run({ attackingPlayer: 'ai', attackingWalkerId: 'w' })()).toEqual(['Hill Giant']));
  it('never what attacks somebody else, or nobody', () => { expect(run({ attackingPlayer: 'ai3' })).toThrow(); expect(run({ attacking: false })).toThrow(); });
});

describe('Offspring\'s Revenge, "target red, white, or black creature card from your graveyard"', () => {
  const run = (gy, seat = 'ai') => { const s = table({ [seat]: { bf: ["Offspring's Revenge"], gy } }, { activePlayer: seat });
    return settle(fire(seat === 'player' ? human(s, seat) : s, { type: 'beginCombat', controller: seat, subject: null })); };
  it('exiles the red creature card and makes a hasty 1/1 copy of it', () => {
    const s = run(['Shock', 'Grizzly Bears', 'Hill Giant']);
    expect([names(s, 'ai', 'ex'), names(s, 'ai', 'bf'), size(s, 'Hill Giant'), has(s, 'Hill Giant', 'haste')]).toEqual([['Hill Giant'], ["Offspring's Revenge", 'Hill Giant'], '1/1', true]);
  });
  it('offers a person only such cards', () => expect(offered(run(['Shock', 'Grizzly Bears', 'Hill Giant', 'Elite Vanguard'], 'player'))).toEqual(['Hill Giant', 'Elite Vanguard']));
  it('does nothing, and nothing to itself, without one', () => {
    const s = run(['Shock', 'Grizzly Bears', 'Forest']);
    expect([names(s, 'ai', 'bf'), names(s, 'ai', 'gy')]).toEqual([["Offspring's Revenge"], ['Shock', 'Grizzly Bears', 'Forest']]);
  });
});

describe('what no seat is asked is not read', () => {
  const kinds = (name, test) => compileAbilities(card(name)).filter(a => test.test(a.raw || '')).flatMap(a => (a.modes ? a.modes.flatMap(m => m.effects) : a.effects).map(e => e.kind));
  it('"of that player\'s choice" is that player\'s to choose (Bladegriff Prototype)', () => expect(kinds('Bladegriff Prototype', /destroy/)).toEqual(['unparsed']));
  it('an exiled card is no permanent (Blade of the Swarm)', () => expect(kinds('Blade of the Swarm', /exiled card/)).toEqual(['counter', 'unparsed']));
});

describe('a mode is chosen when any is legal (CR 603.3c)', () => {
  it('Hivespine Wolverine alone puts the counter on itself', () => {
    expect(size(settle(cast(table({ ai: { hand: ['Hivespine Wolverine'] } }), 'Hivespine Wolverine')), 'Hivespine Wolverine')).toBe('6/5');
  });
});
