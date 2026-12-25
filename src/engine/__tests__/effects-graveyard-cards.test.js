// "Whenever a creature card is put into a graveyard …", "Whenever a creature
// card leaves your graveyard …": once for each card (CR 603.2c), and beside
// "Whenever another creature dies" in one printed line. Only the last was read.
import { describe, it, expect } from 'vitest';
import { table, card, cast, activate, names } from './play-table.fixture';
import { compileAbilities } from '../abilities';
import { splitGraveyardConditions } from '../graveyardCardTriggers';
import { runStateBasedActions } from '../sba';

const konrad = (zones, over) => table({ ai: { bf: ['Syr Konrad, the Grim'], ...zones.ai }, ...Object.fromEntries(Object.entries(zones).filter(([k]) => k !== 'ai')) }, over);

describe('Syr Konrad, the Grim', () => {
  it('has the one ability under each of its three conditions', () => {
    expect(compileAbilities(card('Syr Konrad, the Grim')).map(a => a.trigger).filter(Boolean)).toEqual(['Whenever another creature dies',
      'Whenever a creature card is put into a graveyard from anywhere other than the battlefield', 'Whenever a creature card leaves your graveyard']);
  });
  it('sees every milled creature card, whose library it came from, and no other card', () => {
    const s = activate(konrad({ ai: { lib: ['Grizzly Bears'] }, ai2: { lib: ['Hill Giant'] }, ai3: { lib: ['Forest'] }, player: { lib: ['Sol Ring'] } }), 'Syr Konrad, the Grim', /mills a card/);
    expect([s.ai2Life, s.ai3Life, s.playerLife, s.aiLife]).toEqual([38, 38, 38, 40]);
  });
  it('a creature that dies is no card "from anywhere other than the battlefield": one trigger', () => {
    const s = cast(konrad({ ai: { hand: ['Shock'] }, ai2: { bf: ['Grizzly Bears'] } }), 'Shock', { targets: ['Grizzly Bears'] });
    expect(s.ai2Life).toBe(39);
  });
  it('a creature card that leaves your graveyard, not one that leaves another', () => {
    const at = () => konrad({ ai: { hand: ['Reanimate'], gy: ['Hill Giant'] }, ai2: { gy: ['Craw Wurm'] } });
    expect(cast(at(), 'Reanimate', { targets: ['Hill Giant'] }).ai2Life).toBe(39);
    expect(cast(at(), 'Reanimate', { targets: ['Craw Wurm'] }).ai2Life).toBe(40);
  });
  // CR 603.10a — it looks back: he was not on the battlefield when he left it.
  it('does not see itself leave the graveyard', () => {
    const s = cast(table({ ai: { hand: ['Reanimate'], gy: ['Syr Konrad, the Grim'] } }), 'Reanimate', { targets: ['Syr Konrad, the Grim'] });
    expect([names(s, 'ai', 'Battlefield'), s.ai2Life]).toEqual([['Syr Konrad, the Grim'], 40]);
  });
});

describe('the same conditions alone', () => {
  it('Profane Memento: an opponent\'s graveyard, from anywhere, also a creature that died', () => {
    const start = own => {
      const s = table({ ai: { bf: ['Profane Memento', ...(own ? ['Grizzly Bears'] : [])] }, ai2: { bf: own ? [] : ['Grizzly Bears'] } });
      const key = own ? 'aiBattlefield' : 'ai2Battlefield';
      return runStateBasedActions({ ...s, [key]: s[key].map(c => (c.name === 'Grizzly Bears' ? { ...c, damageMarked: 5 } : c)) });
    };
    expect([start(false).aiLife + start(false).stack.length, start(true).aiLife + start(true).stack.length]).toEqual([41, 40]);
  });
  it('Dreadhound reads a creature that dies and a creature card from a library', () => {
    expect(splitGraveyardConditions('Whenever a creature dies or a creature card is put into a graveyard from a library, each opponent loses 1 life.')).toEqual([
      'Whenever a creature dies, each opponent loses 1 life.', 'Whenever a creature card is put into a graveyard from a library, each opponent loses 1 life.']);
  });
  it('a condition of another kind leaves the line as it is printed', () => {
    expect(splitGraveyardConditions('Whenever you cast a spell, or a creature card leaves your graveyard, draw a card.')).toBeNull();
  });
});
