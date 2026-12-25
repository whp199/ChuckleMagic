// Lines that were read and then not carried out.
import { describe, it, expect } from 'vitest';
import { table, card, human, names, settle, size, has, activate, cast, play as act } from './r3-cards-table.fixture';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';

const play = (s, name) => act(s, { type: 'PLAY_LAND', cardId: s.aiHand.find(c => c.name === name).instanceId });
const attacks = (s, name) => settle(emitEvent({ ...s, currentPhase: 'declareAttackers' },
  { type: 'attack', controller: 'ai', subject: s.aiBattlefield.find(c => c.name === name), payload: { defender: 'player' } }, {}).state);

describe('Cecily, Haunted Mage', () => {
  const LIB = Array(6).fill('Island'), hand = n => [...Array(n - 1).fill('Forest'), 'Divination'];
  const board = n => table({ ai: { bf: ['Cecily, Haunted Mage'], hand: hand(n), lib: LIB } });

  // The hand is counted as the ability resolves, after its draw (CR 608.2c).
  it('casts a spell from hand free once eleven cards are there after the draw', () => {
    const s = attacks(board(10), 'Cecily, Haunted Mage');
    expect([s.aiLife, names(s, 'ai', 'Graveyard'), s.aiHand.length]).toEqual([39, ['Divination'], 12]);
  });
  it('and only draws and loses 1 life below that', () => {
    const s = attacks(board(9), 'Cecily, Haunted Mage');
    expect([s.aiLife, names(s, 'ai', 'Graveyard'), s.aiHand.length]).toEqual([39, [], 10]);
  });
  it('asks a person, and offers instants and sorceries only', () => {
    const s = attacks(human(board(10), 'ai'), 'Cecily, Haunted Mage');
    expect(s.pendingResolutionCast.cardIds.map(id => s.aiHand.find(c => c.instanceId === id).name)).toEqual(['Divination']);
    expect(attacks(human(board(9), 'ai'), 'Cecily, Haunted Mage').pendingResolutionCast ?? null).toBe(null);
  });
});

describe('Creatures named by two words get the pump', () => {
  it('Casal, Pathbreaker Owlbear: other legendary creatures', () => {
    const casal = 'Casal, Lurkwood Pathfinder // Casal, Pathbreaker Owlbear', isamaru = 'Isamaru, Hound of Konda';
    const s = table({ ai: { bf: [casal, isamaru, 'Grizzly Bears'] }, player: { bf: [isamaru] } });
    const after = settle(applyMutations(s, [{ type: 'TRANSFORM', cardId: s.aiBattlefield[0].instanceId }], 'ai', {}));
    expect([...after.aiBattlefield, ...after.playerBattlefield].map(c => size(after, c))).toEqual(['6/6', '4/4', '2/2', '2/2']);
    expect([has(after, after.aiBattlefield[1], 'trample'), has(after, after.aiBattlefield[2], 'trample')]).toEqual([true, false]);
  });
  it("Consul's Lieutenant: other attacking creatures, once it is renowned", () => {
    const board = over => table({ ai: { bf: [card("Consul's Lieutenant", 'ai', { attacking: 'player', ...over }), card('Hill Giant', 'ai', { attacking: 'player' }), 'Grizzly Bears'] } });
    const sizes = over => { const s = attacks(board(over), "Consul's Lieutenant"); return s.aiBattlefield.map(c => size(s, c)); };
    expect(sizes({ renowned: true })).toEqual(['2/1', '4/4', '2/2']);
    expect(sizes({})).toEqual(['2/1', '3/3', '2/2']);
  });
  it('Faerie Noble: other Faeries', () => {
    const s = activate(table({ ai: { bf: ['Faerie Noble', 'Scryb Sprites', 'Grizzly Bears'] } }), 'Faerie Noble', /\+1\/\+0/);
    expect(s.aiBattlefield.map(c => size(s, c))).toEqual(['1/2', '2/2', '2/2']);
  });
  it('Battle Frenzy: green creatures and nongreen creatures', () => {
    const s = cast(table({ ai: { bf: ['Grizzly Bears', 'Hill Giant'], hand: ['Battle Frenzy'] } }), 'Battle Frenzy');
    expect(s.aiBattlefield.map(c => size(s, c))).toEqual(['3/3', '4/3']);
  });
  it('Baru, Fist of Krosa: green creatures, when a Forest enters', () => {
    const s = play(table({ ai: { bf: ['Baru, Fist of Krosa', 'Grizzly Bears', 'Hill Giant'], hand: ['Forest'] } }), 'Forest');
    expect(['Baru, Fist of Krosa', 'Grizzly Bears', 'Hill Giant'].map(n => [size(s, n), has(s, n, 'trample')])).toEqual([['5/5', true], ['3/3', true], ['3/3', false]]);
  });
});
