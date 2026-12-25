import { describe, it, expect } from 'vitest';
import { card, change, fire, human, idOf, names, settle, table, waiting } from './r2-triggers.fixture';

const seated = (zones, over = {}) => human(table({ player: zones, ai2: { bf: ['Hill Giant'], life: 12 } }, { activePlayer: 'player', ...over }), 'player');
const playForest = s => settle(change(s, [{ type: 'MOVE_CARD', cardId: s.playerHand.find(c => c.name === 'Forest').instanceId, to: 'battlefield' }], 'player'));

describe('a person is asked where the card leaves a choice', () => {
  it('Aesi asks before the card is drawn (CR 603.5); the computer draws', () => {
    const s = playForest(seated({ bf: ['Aesi, Tyrant of Gyre Strait'], hand: ['Forest'], lib: ['Shock', 'Shock'] }));
    expect([s.requests?.[0]?.type, names(s, 'player', 'hand')]).toEqual(['mayGate', []]);
    const ai = table({ ai: { bf: ['Aesi, Tyrant of Gyre Strait'], hand: ['Forest'], lib: ['Shock', 'Shock'] } });
    expect(names(settle(change(ai, [{ type: 'MOVE_CARD', cardId: ai.aiHand[0].instanceId, to: 'battlefield' }])), 'ai', 'hand')).toEqual(['Shock']);
  });
  it('Blood Artist asks which player loses the life (CR 603.3d); the computer picks for itself', () => {
    const die = (s, seat) => settle(change(s, [{ type: 'MOVE_CARD', cardId: idOf(s, 'Goblin Piker'), to: 'graveyard' }], seat));
    const mine = die(seated({ bf: ['Blood Artist', 'Goblin Piker'] }), 'player');
    expect([mine.pendingPlayerChoice?.among, mine.ai2Life, mine.playerLife]).toEqual([['player', 'ai', 'ai2', 'ai3'], 12, 40]);
    const ai = die(table({ ai: { bf: ['Blood Artist', 'Goblin Piker'] }, ai2: { life: 12 } }), 'ai');
    expect([ai.ai2Life, ai.aiLife]).toEqual([11, 41]);
  });
  it('Oros asks for the {2}{W} and burns nothing without it (CR 118.12)', () => {
    const hit = (state, seat) => settle(fire(state, { type: 'combatDamageToPlayer', controller: seat, subject: state[`${seat}Battlefield`][0], payload: { damage: 6, defender: 'ai2' } }));
    const zones = { bf: ['Oros, the Avenger'] };
    expect(hit(seated(zones), 'player').requests?.[0]?.type).toBe('payGate');
    const ai = pool => names(hit(table({ ai: zones, ai2: { bf: ['Hill Giant', 'Serra Angel'] } }, { aiManaPool: { C: 2, ...pool } }), 'ai'), 'ai2', 'bf');
    expect([ai({ W: 1 }), ai({ G: 1 })]).toEqual([['Serra Angel'], ['Hill Giant', 'Serra Angel']]);
  });
  it('General Traag asks for another artifact, and hits a creature only for one (CR 603.12)', () => {
    const enter = (seat, more) => { const traag = card('General Traag, Heart of Stone', seat);
      const s = human(table({ [seat]: { bf: [traag, ...more] }, ai2: { bf: ['Hill Giant'] } }, { activePlayer: seat }), 'player');
      return settle(fire(s, { type: 'etb', controller: seat, subject: traag })); };
    const asked = enter('player', ['Sol Ring']);
    expect([!!asked.pendingResolutionChoice, waiting(asked), names(asked, 'player', 'gy')]).toEqual([true, ['General Traag, Heart of Stone'], []]);
    expect([enter('ai', ['Sol Ring']), enter('ai', [])].map(s => [names(s, 'ai', 'gy'), names(s, 'ai2', 'gy')])).toEqual([[['Sol Ring'], ['Hill Giant']], [[], []]]);
  });
});
