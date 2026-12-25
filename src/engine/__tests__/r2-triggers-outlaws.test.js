import { describe, it, expect } from 'vitest';
import { card, fire, human, names, offered, settle, table, waiting } from './r2-triggers.fixture';

const enters = (state, subject) => fire(state, { type: 'etb', controller: subject.owner, subject });

// CR 700.12: an outlaw is an Assassin, Mercenary, Pirate, Rogue or Warlock.
describe('outlaws', () => {
  it('Vial Smasher hears a Rogue of its side, not a Bear, not another player\'s Rogue', () => {
    const lost = name => (seat => {
      const vial = card('Vial Smasher, Gleeful Grenadier'), other = card(name, seat);
      const s = settle(enters(table({ ai: { bf: [vial] }, [seat]: { bf: seat === 'ai' ? [vial, other] : [other] } }), other));
      return 160 - ['player', 'ai', 'ai2', 'ai3'].reduce((n, x) => n + s[`${x}Life`], 0);
    });
    expect([lost('Triton Shorethief')('ai'), lost('Grizzly Bears')('ai'), lost('Triton Shorethief')('ai2')]).toEqual([1, 0, 0]);
  });
  it('Mine Raider makes its Treasure beside another outlaw only', () => {
    const made = other => { const raider = card('Mine Raider'); return names(settle(enters(table({ ai: { bf: [raider, other] } }), raider)), 'ai', 'bf').includes('Treasure Token'); };
    expect([made('Triton Shorethief'), made('Grizzly Bears')]).toEqual([true, false]);
  });
});

// CR 603.3d: the target of "return target … card from your graveyard to your
// hand" is chosen as the trigger is put on the stack.
describe('a trigger\'s graveyard target is of the kind printed', () => {
  const yard = ['Triton Shorethief', 'Grizzly Bears', 'Shock', 'Counterspell', 'Goblin Piker', 'Lightning Greaves', 'Llanowar Elves'];
  const choices = (name, type = 'etb') => {
    const it0 = card(name, 'player');
    return offered(fire(human(table({ player: { bf: type === 'dies' ? [] : [it0], gy: yard } }, { activePlayer: 'player' }), 'player'),
      { type, controller: 'player', ...(type === 'upkeep' ? {} : { subject: it0 }) }));
  };
  it('an outlaw, any card, an instant or sorcery, a historic card, a Goblin, an Elf, an Aura or Equipment', () => {
    expect(choices('Charred Graverobber')).toEqual(['Triton Shorethief']);
    expect(choices('Eternal Witness')).toEqual(yard);
    expect(choices('Cormela, Glamour Thief', 'dies')).toEqual(['Shock', 'Counterspell']);
    expect(choices('Elena, Turk Recruit')).toEqual(['Lightning Greaves']);
    expect(choices('Nucklavee')).toEqual(['Counterspell']);
    expect(choices('Wort, Boggart Auntie', 'upkeep')).toEqual(['Goblin Piker']);
    expect(choices("Morcant's Loyalist", 'dies')).toEqual(['Llanowar Elves']);
    expect(choices('Red XIII, Proud Warrior')).toEqual(['Lightning Greaves']);
  });
  it('the computer seat gets the card; with none to choose nothing goes on the stack', () => {
    const robber = card('Charred Graverobber');
    expect(names(settle(enters(table({ ai: { bf: [robber], gy: yard } }), robber)), 'ai', 'hand')).toEqual(['Triton Shorethief']);
    expect(waiting(enters(table({ ai: { bf: [robber], gy: ['Grizzly Bears'] } }), robber))).toEqual([]);
  });
});
