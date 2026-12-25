// Ghostly Dancers: "return an enchantment card from your graveyard to your hand
// or unlock a locked door of a Room you control" (CR 608.2d, 709.5).
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, human } from './r3-cards-table.fixture';
import { servedLines } from './r2-rest-report.fixture';
import { roomWithDoors, lockedDoors } from '../rooms';
import { parseEffectAtoms } from '../abilities';

const ROOM = 'Grand Entryway // Elegant Rotunda';
const room = (doors = [0], owner = 'ai') => { const c = card(ROOM, owner); return { ...roomWithDoors(c, doors), instanceId: c.instanceId, owner }; };
const dance = (zones, person) => { const s = table({ ...zones, ai: { hand: ['Ghostly Dancers'], ...zones.ai } }); return cast(person ? human(s, 'ai') : s, 'Ghostly Dancers'); };
const hand = s => names(s, 'ai', 'Hand');
const doors = s => s.aiBattlefield.filter(c => c.roomUnlocked).map(lockedDoors);

describe('Ghostly Dancers as it enters', () => {
  it('returns an enchantment card and no other', () => {
    expect(hand(dance({ ai: { gy: ['Shock', 'Rancor'] } }))).toEqual(['Rancor']);
    expect(hand(dance({ ai: { gy: ['Shock'] }, player: { gy: ['Rancor'] } }))).toEqual([]);
    expect(servedLines('Ghostly Dancers')).not.toContain(false);
  });
  it('or unlocks a door of its own Room, which costs nothing', () => {
    const s = dance({ ai: { gy: ['Shock'], bf: [room()] }, player: { bf: [room([0], 'player')] } });
    expect([doors(s), s.playerBattlefield.map(lockedDoors), hand(s)]).toEqual([[[]], [[1]], []]);
  });
  it('asks a person which of the two', () => {
    const s = dance({ ai: { gy: ['Shock', 'Rancor'], bf: [room()] } }, true), [asked] = s.requests;
    expect(asked.labels).toEqual(['Return "Rancor" to your hand', 'Unlock "Elegant Rotunda"']);
    expect(asked.optionMutations.map(m => m[0].type)).toEqual(['MOVE_CARD', 'UNLOCK_DOOR']);
  });
  it('and reads nothing else that way', () => {
    expect(parseEffectAtoms('return an enchantment card from your graveyard to your hand or draw a card').some(a => a.kind === 'cardOrDoor')).toBe(false);
  });
});
