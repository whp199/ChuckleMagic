import { describe, it, expect } from 'vitest';
import { card, change, fire, human, names, settle, table } from './r2-triggers.fixture';
import { compileAbilities, decisionServedTrigger, reflexivePayoffAbility } from '../abilities';
import { stackReflexiveAbility } from '../events';
import { announceZoneTargets } from '../zoneTargets';

const lands = ['Forest', 'Forest', 'Plains', 'Plains'];
const payoffOf = c => compileAbilities(c).flatMap(a => a.effects).map(e => (e.reflexive || e.kind === 'whenYouDo' ? e.then : null)).find(Boolean);
/** The card's "When you do, …" on the stack, its instruction done. */
const done = (name, zones = {}, seat = 'ai') => {
  const c = card(name, seat), s = table({ [seat]: { bf: [c], lib: ['Forest', 'Forest', 'Forest'], ...zones }, ai2: { bf: ['Grizzly Bears', card('Jace Beleren', 'ai2', { counters: { loyalty: 3 } })] } }, { activePlayer: seat });
  return settle(announceZoneTargets(stackReflexiveAbility(seat === 'player' ? human(s, 'player') : s, c, seat, reflexivePayoffAbility(payoffOf(c)))));
};

// CR 603.12: "When you do" is an ability of its own, on the stack once the
// instruction before it was carried out.
describe('"When you do" happens', () => {
  it('Nemata makes its Saproling, Head of the Hunt its Wolf, Rubble Rouser hurts each opponent', () => {
    expect(names(done('Nemata, Primeval Warden'), 'ai', 'bf')).toEqual(['Nemata, Primeval Warden', 'Saproling Token']);
    expect(names(done('Head of the Hunt'), 'ai', 'bf')).toContain('Wolf Token');
    const s = done('Rubble Rouser');
    expect([s.aiLife, s.playerLife, s.ai2Life, s.ai3Life]).toEqual([40, 39, 39, 39]);
  });
  it('a person aims what Unscrupulous Contractor, Fireblade Artist and Cyclops Superconductor do', () => {
    const labels = name => done(name, {}, 'player').requests[0].labels;
    expect(labels('Unscrupulous Contractor')).toHaveLength(4);
    expect(labels('Fireblade Artist')).toHaveLength(4);
    expect(labels('Fireblade Artist').join()).toMatch(/Jace Beleren/);
    expect(labels('Cyclops Superconductor').join()).toMatch(/Deal 2 to "Grizzly Bears".*yourself/);
  });
  it('a computer seat aims at an opponent, and draws for itself', () => {
    const artist = done('Fireblade Artist'), contractor = done('Unscrupulous Contractor');
    expect([artist.aiLife, artist.playerLife + artist.ai2Life + artist.ai3Life]).toEqual([40, 118]);
    expect([contractor.aiLife, names(contractor, 'ai', 'hand').length]).toEqual([38, 2]);
  });
});

describe('it speaks of the creature the first trigger was about', () => {
  const run = (name, type, other, over) => {
    const c = card(name), o = card(other, 'ai', type === 'attack' ? { attacking: true, attackingPlayer: 'ai2' } : {});
    return settle(fire(table({ ai: { bf: [c, o, ...lands] }, ai2: { bf: ['Grizzly Bears'] } }, over),
      { type, controller: 'ai', subject: o, ...(type === 'attack' ? { payload: { defender: 'ai2' } } : {}) }));
  };
  const on = (s, name) => s.aiBattlefield.find(c => c.name === name);
  it('Anointer of Valor puts the counter on the attacker', () => {
    const s = run('Anointer of Valor', 'attack', 'Goblin Piker');
    expect([on(s, 'Goblin Piker').counters['+1/+1'], on(s, 'Anointer of Valor').counters['+1/+1']]).toEqual([1, undefined]);
  });
  it('Ancestral Katana is attached to the Warrior', () => {
    const s = run('Ancestral Katana', 'attack', 'Goblin Piker');
    expect(on(s, 'Ancestral Katana').attachedTo).toBe(on(s, 'Goblin Piker').instanceId);
  });
  it('Halana has the creature that entered deal the damage', () => {
    const s = run('Halana, Kessig Ranger', 'etb', 'Hill Giant');
    expect(names(s, 'ai2', 'gy')).toEqual(['Grizzly Bears']);
    expect(s.logHistory.join()).toMatch(/"Hill Giant" deals 3 damage to "Grizzly Bears"/);
  });
  it('Sandbender Scavengers looks at the power it had', () => {
    const scavengers = card('Sandbender Scavengers');
    const s = settle(change(table({ ai: { bf: [scavengers], gy: ['Grizzly Bears', 'Llanowar Elves'] } }), [{ type: 'MOVE_CARD', cardId: scavengers.instanceId, to: 'graveyard' }]));
    expect([names(s, 'ai', 'bf'), names(s, 'ai', 'ex')]).toEqual([['Llanowar Elves'], ['Sandbender Scavengers']]);
  });
});

it('Mount Velus Manticore says that it is not read: nothing counts the discarded card\'s types', () => {
  expect(decisionServedTrigger(compileAbilities(card('Mount Velus Manticore')).find(a => a.kind === 'triggered'))).toBe(false);
  expect(decisionServedTrigger(compileAbilities(card('Anointer of Valor')).find(a => a.kind === 'triggered'))).toBe(true);
});
