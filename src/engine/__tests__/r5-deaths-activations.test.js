// "Whenever an opponent activates an ability of an artifact, creature, or land that isn't a mana ability, …": the types
// named are all part of the event (CR 603.1).
import { describe, it, expect } from 'vitest';
import { activate, card, table } from './r5-deaths-table.fixture';

const L = table().aiLife;
const life = (source, text, how = {}, setup = {}) => activate(table({ ai2: { bf: ['Immolation Shaman'] }, ai: { bf: [source], lib: ['Forest', 'Forest'], ...setup } }),
  source.name || source, text, how).aiLife;

describe('Immolation Shaman', () => {
  it('sees a land that returns a card from the graveyard', () => {
    expect(life('Memorial to Folly', /return target creature card/i, { targets: ['Grizzly Bears'] }, { gy: ['Grizzly Bears'] })).toBe(L - 1);
  });
  it('sees an artifact creature', () => { expect(life('Steel Overseer', /\+1\/\+1 counter/)).toBe(L - 1); });
  it('and no planeswalker', () => {
    expect(life(card('Jace Beleren', 'ai', { counters: { loyalty: 3 } }), /target player draws/i, { targets: ['ai'] })).toBe(L);
  });
});
