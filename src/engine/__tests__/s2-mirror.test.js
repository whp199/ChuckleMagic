// 0.8.0 S2 — the state mirror is its own inverse, and swaps everything that
// names a side: per-side keys, side-keyed maps, owners, controllers, stamps
// and id prefixes — the fields every AI decision path reads.

import { describe, it, expect } from 'vitest';
import { mirrorState, mirrorAction, mirrorLogLine } from '../mirror';
import { seatIsAi, seatIsHuman, seatPersonaId, isAiVersusAi } from '../seats';

const card = (id, side, over = {}) => ({ instanceId: `${side}_${id}`, owner: side, name: `Card ${id}`, typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2', counters: 0, ...over });
const state = () => ({
  playerBattlefield: [card('a', 'player', { attachedTo: 'player_b', castPermission: { by: 'player', zone: 'graveyard' } }), card('b', 'player')],
  aiBattlefield: [card('x', 'ai', { blocking: 'player_a', blockedBy: [] })],
  playerHand: [card('h', 'player')], aiHand: [], playerGraveyard: [], aiGraveyard: [card('g', 'ai')],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 30, aiLife: 40, playerManaPool: { G: 1 }, aiManaPool: {},
  playerCommandZone: { inZone: true, commander: card('cmd', 'player') }, aiCommandZone: { inZone: false, commander: null },
  activePlayer: 'player', priorityPlayer: 'ai', turnNumber: 4, currentPhase: 'main1',
  commanderDamage: { player: { ai_cmd: 3 }, ai: {} }, lifeLostThisTurn: { player: 2, ai: 0 }, extraLandDrops: { player: 1 },
  stack: [{ instanceId: 'stack_1', controller: 'player', card: card('s', 'player'), targetCardId: 'ai_x', triggerContext: { eventType: 'etb', subjectController: 'ai' } }],
  pendingDiscardRequest: { side: 'player', count: 1 },
  seats: { player: { kind: 'ai', personaId: 'chandra' }, ai: { kind: 'ai', personaId: 'jace' } },
  opponentId: 'jace', logHistory: ['PLAYER casts "Card s".']
});

describe('S2 — mirrorState', () => {
  it('is its own inverse on a state that uses every side-bearing field', () => {
    const s = state();
    expect(mirrorState(mirrorState(s))).toEqual(s);
  });
  it('swaps the halves, the actors, the owners, the stamps and the id prefixes', () => {
    const m = mirrorState(state());
    expect(m.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_a', 'ai_b']);
    expect(m.aiBattlefield[0].owner).toBe('ai');
    expect(m.aiBattlefield[0].attachedTo).toBe('ai_b');
    expect(m.aiBattlefield[0].castPermission.by).toBe('ai');
    expect(m.playerBattlefield[0].blocking).toBe('ai_a');
    expect(m.aiLife).toBe(30);
    expect(m.aiManaPool).toEqual({ G: 1 });
    expect(m.aiCommandZone.inZone).toBe(true);
    expect(m.activePlayer).toBe('ai');
    expect(m.priorityPlayer).toBe('player');
    expect(m.commanderDamage).toEqual({ ai: { player_cmd: 3 }, player: {} });
    expect(m.lifeLostThisTurn).toEqual({ ai: 2, player: 0 });
    expect(m.extraLandDrops).toEqual({ ai: 1 });
    expect(m.stack[0]).toMatchObject({ controller: 'ai', targetCardId: 'player_x' });
    expect(m.stack[0].triggerContext.subjectController).toBe('player');
    expect(m.pendingDiscardRequest.side).toBe('ai');
    expect(m.seats).toEqual({ ai: { kind: 'ai', personaId: 'chandra' }, player: { kind: 'ai', personaId: 'jace' } });
    // untouched: text and persona
    expect(m.logHistory).toEqual(['PLAYER casts "Card s".']);
    expect(m.opponentId).toBe('jace');
  });
  it('translates an action decided on the mirror, and a log line for a mirrored prompt', () => {
    expect(mirrorAction({ type: 'CAST_SPELL', cardId: 'ai_h', target: 'player_x' })).toEqual({ type: 'CAST_SPELL', cardId: 'player_h', target: 'ai_x' });
    expect(mirrorAction({ type: 'CHANGE_LIFE', target: 'Player', amount: -3 })).toEqual({ type: 'CHANGE_LIFE', target: 'AI', amount: -3 });
    expect(mirrorLogLine('PLAYER casts "Bolt". AI passes priority.')).toBe('AI casts "Bolt". PLAYER passes priority.');
  });
});

describe('S2 — seats', () => {
  it('defaults to a human at player and an AI at ai', () => {
    expect(seatIsHuman({}, 'player')).toBe(true);
    expect(seatIsAi({}, 'ai')).toBe(true);
    expect(isAiVersusAi({})).toBe(false);
    expect(seatPersonaId({ opponentId: 'liliana' }, 'ai')).toBe('liliana');
    expect(seatPersonaId({}, 'player')).toBeNull();
  });
  it('reads an AI in the player seat', () => {
    const s = { seats: { player: { kind: 'ai', personaId: 'chandra' } }, opponentId: 'jace' };
    expect(seatIsAi(s, 'player')).toBe(true);
    expect(seatPersonaId(s, 'player')).toBe('chandra');
    expect(isAiVersusAi(s)).toBe(true);
  });
});
