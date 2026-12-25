// A mode of a spell whose target is not there could be picked, and the table
// then asked for a target with nothing to click. It is barred as the mode of a
// trigger is (CR 601.2b, 700.2a).
import { describe, it, expect } from 'vitest';
import { modalTargetSpecs, soleModalClause } from '../abilities';
import { modesWithoutTarget } from '../resolution';
import { card, table } from './play-table.fixture';

const spell = (name, typeLine, rulesText) => ({ name, typeLine, rulesText, manaCost: '{B}{R}', cmc: 2, colors: ['B', 'R'], instanceId: `player_${name}`, owner: 'player', counters: {} });
const charm = spell('Rakdos Charm', 'Instant', "Choose one —\n• Exile target player's graveyard.\n• Destroy target artifact.\n• Each creature deals 1 damage to its controller.");
const command = spell("Kolaghan's Command", 'Instant', "Choose two —\n• Return target creature card from your graveyard to your hand.\n• Target player discards a card.\n• Destroy target artifact.\n• Kolaghan's Command deals 2 damage to any target.");
const fight = spell('Bushwhack', 'Sorcery', "Choose one —\n• Search your library for a basic land card, reveal it, put it into your hand, then shuffle.\n• Target creature you control fights target creature you don't control. (Each deals damage equal to its power to the other.)");
const barred = (state, c) => modesWithoutTarget(state, soleModalClause(c).modes, modalTargetSpecs(c), c, 'player');

describe('the modes a spell can’t take', () => {
  it('Rakdos Charm without an artifact, and with one', () => {
    expect(barred(table({}), charm)).toEqual([1]);
    expect(barred(table({ ai: { bf: ['Sol Ring'] } }), charm)).toEqual([]);
  });
  it('a card in the graveyard is looked for there; a player and "any target" always are there', () => {
    expect(barred(table({}), command)).toEqual([0, 2]);
    expect(barred(table({ player: { gy: ['Grizzly Bears'] }, ai: { gy: ['Sol Ring'] } }), command)).toEqual([2]);
  });
  it('a target it may not have does not count (CR 702.11b)', () => {
    const shielded = card('Sol Ring', 'ai', { rulesText: 'Hexproof', keywords: ['Hexproof'] });
    expect(barred(table({ ai: { bf: [shielded] } }), charm)).toEqual([1]);
  });
  it('a fight needs both creatures', () => {
    expect(barred(table({ player: { bf: ['Grizzly Bears'] } }), fight)).toEqual([1]);
    expect(barred(table({ player: { bf: ['Grizzly Bears'] }, ai: { bf: ['Grizzly Bears'] } }), fight)).toEqual([]);
  });
});
