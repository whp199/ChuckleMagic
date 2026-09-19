// Ownership's prefix grammar (four-seat series, step 0A) — engine/ownership.js.
//
// `ownerOf` used to decode an instance id with a longest-first prefix chain
// (`startsWith('player')`, then `startsWith('ai')`), which reads `ai2_x` as
// the `ai` seat. It now decodes `/^(player|ai\d*)(_cmd)?_/` FIRST — the whole
// first token is the seat — then the legacy bare prefix (pre-0.3.2 ids like
// `playerX` carry no underscore), then the caller's fallback through
// `asSeat`. t1-ownership.test.js pins the two-seat chain; this file pins the
// third seat and the sweep that rebuilds every seat's battlefield.

import { describe, it, expect } from 'vitest';
import { ownerOf, ownerOfId, stampOwner, zoneKeyFor, destinationSideFor, isControlledByOpponent, revertControlWhere, SIDES } from '../ownership';

describe('0A — ownerOf decodes the seat as the whole first token', () => {
  it('reads ai2_ and ai_ apart, with and without the _cmd_ infix', () => {
    expect(ownerOf({ instanceId: 'ai2_x' })).toBe('ai2');
    expect(ownerOf({ instanceId: 'ai_x' })).toBe('ai');
    expect(ownerOf({ instanceId: 'ai2_cmd_x' })).toBe('ai2');
    expect(ownerOf({ instanceId: 'player_cmd_x' })).toBe('player');
    expect(ownerOf({ instanceId: 'ai3_m2y_q9w8e7' })).toBe('ai3');
    expect(ownerOf({ instanceId: 'ai10_m2y_q9w8e7' })).toBe('ai10');
    expect(ownerOf({ instanceId: 'player_m2x_a1b2c3' })).toBe('player');
  });

  it('keeps the legacy bare-prefix rule for pre-0.3.2 ids that carry no underscore', () => {
    expect(ownerOf({ instanceId: 'aiFoo' })).toBe('ai');
    expect(ownerOf({ instanceId: 'playerX' })).toBe('player');
    expect(ownerOfId('aiFoo')).toBe('ai');
  });

  it('a stamped seat id wins, any seat', () => {
    expect(ownerOf({ owner: 'ai3', instanceId: 'player_x' })).toBe('ai3');
    expect(ownerOf({ owner: 'ai', instanceId: 'ai2_x' })).toBe('ai');
    // a stamped token that is not a seat id is ignored, as before
    expect(ownerOf({ owner: 'AI', instanceId: 'ai2_x' })).toBe('ai2');
    expect(ownerOf({ owner: 'both', instanceId: 'ai2_x' })).toBe('ai2');
  });

  it('falls back to the caller\'s seat for a token id, normalised through asSeat, else player', () => {
    expect(ownerOf({ instanceId: 'token_beast_1' }, 'ai3')).toBe('ai3');
    expect(ownerOf({ instanceId: 'token_beast_1' })).toBe('player');
    expect(ownerOf({ instanceId: 'token_beast_1' }, 'AI')).toBe('ai');
    expect(ownerOf({ instanceId: 'token_beast_1' }, 'nobody')).toBe('player');
    expect(ownerOf({ instanceId: 'stack_m2z_1' }, 'ai2')).toBe('ai2');
    expect(ownerOfId('token_elf_l9x', 'ai2')).toBe('ai2');
    expect(ownerOfId(undefined, 'ai2')).toBe('ai2');
  });

  it('stampOwner accepts any seat id and the legacy tokens, refuses junk', () => {
    expect(stampOwner({ instanceId: 'x' }, 'ai2').owner).toBe('ai2');
    expect(stampOwner({ instanceId: 'x' }, 'AI').owner).toBe('ai');
    expect(stampOwner({ instanceId: 'x' }, 'spectator').owner).toBe('player');
  });

  it('zoneKeyFor, destinationSideFor and isControlledByOpponent take a third seat', () => {
    expect(zoneKeyFor('graveyard', 'ai2')).toBe('ai2Graveyard');
    expect(zoneKeyFor('hand', 'ai')).toBe('aiHand');
    expect(zoneKeyFor('library', 'nobody')).toBe('playerLibrary');     // the old bias, kept
    expect(zoneKeyFor('command', 'ai2')).toBeNull();
    expect(destinationSideFor('battlefield', { owner: 'ai3' }, { controllerOverride: 'ai2' })).toBe('ai2');
    expect(destinationSideFor('graveyard', { owner: 'ai3' }, { controllerOverride: 'ai2' })).toBe('ai3');
    expect(isControlledByOpponent({ owner: 'ai3' }, 'ai2')).toBe(true);
    expect(isControlledByOpponent({ owner: 'ai3' }, 'ai3')).toBe(false);
    expect(SIDES).toEqual(['player', 'ai']);
  });
});

describe('0A — revertControlWhere rebuilds every seat\'s battlefield', () => {
  const stolen = { instanceId: 'ai3_c1', owner: 'ai3', name: 'Phoenix', controlSourceId: 'ai_src', attacking: true, blockedBy: ['x'] };
  const fourSeat = () => ({
    turnOrder: ['player', 'ai', 'ai2', 'ai3'],
    playerBattlefield: [{ instanceId: 'player_a', owner: 'player', name: 'Bears' }],
    aiBattlefield: [{ instanceId: 'ai_a', owner: 'ai', name: 'Wurm' }, stolen],
    ai2Battlefield: [{ instanceId: 'ai2_a', owner: 'ai2', name: 'Kraken', controlUntilEndOfTurn: true }],
    ai3Battlefield: [],
    stack: [], logHistory: []
  });

  it('returns an ai3-owned permanent from ai\'s field to ai3, summoning sick and out of combat', () => {
    const s = fourSeat();
    const { state, changed, reverted } = revertControlWhere(s, (card) => card.controlSourceId === 'ai_src');
    expect(changed).toBe(true);
    expect(state.aiBattlefield.map(c => c.name)).toEqual(['Wurm']);
    expect(state.ai3Battlefield).toHaveLength(1);
    const home = state.ai3Battlefield[0];
    expect(home).toMatchObject({ instanceId: 'ai3_c1', owner: 'ai3', summoningSickness: true, attacking: false, blocking: null, blockedBy: [] });
    expect(home.controlSourceId).toBeUndefined();
    expect(reverted).toEqual([{ card: stolen, from: 'ai' }]);
    // the untouched seats keep their arrays
    expect(state.playerBattlefield).toEqual(s.playerBattlefield);
    expect(state.ai2Battlefield).toEqual(s.ai2Battlefield);
  });

  it('a permanent already on its owner\'s field is only cleaned, on any seat', () => {
    const s = fourSeat();
    const { state, reverted } = revertControlWhere(s, (card) => card.controlUntilEndOfTurn === true);
    expect(state.ai2Battlefield).toEqual([{ instanceId: 'ai2_a', owner: 'ai2', name: 'Kraken' }]);
    expect(state.aiBattlefield).toEqual(s.aiBattlefield);      // rebuilt, same content
    expect(reverted).toEqual([]);
  });

  it('returns the same state object when nothing matched', () => {
    const s = fourSeat();
    const out = revertControlWhere(s, () => false);
    expect(out.state).toBe(s);
    expect(out.changed).toBe(false);
  });

  it('two-seat regression: the control return preserves the board and records the new control period', () => {
    const taken = { instanceId: 'ai_t', owner: 'ai', name: 'Taken', controlSourceId: 'player_src' };
    const s = {
      playerBattlefield: [{ instanceId: 'player_a', owner: 'player', name: 'Bears' }, taken],
      aiBattlefield: [{ instanceId: 'ai_a', owner: 'ai', name: 'Wurm' }],
      playerGraveyard: [], aiGraveyard: [], stack: [], logHistory: ['x']
    };
    const out = revertControlWhere(s, (card) => card.controlSourceId === 'player_src');
    expect(out).toEqual({
      state: {
        ...s,
        playerBattlefield: [{ instanceId: 'player_a', owner: 'player', name: 'Bears' }],
        aiBattlefield: [
          { instanceId: 'ai_a', owner: 'ai', name: 'Wurm' },
          { instanceId: 'ai_t', owner: 'ai', name: 'Taken', controlledSinceUpkeep:0, summoningSickness: true, attacking: false, blocking: null, blockedBy: [] }
        ]
      },
      changed: true,
      reverted: [{ card: taken, from: 'player' }]
    });
    expect(Object.keys(out.state)).toEqual(Object.keys(s));      // no ai2*/ai3* keys minted at N=2
  });

  it('a card whose owner is not seated stays where it is, cleaned (a foreign fixture never vanishes)', () => {
    const foreign = { instanceId: 'ai7_z', owner: 'ai7', name: 'Ghost', controlUntilEndOfTurn: true };
    const s = { playerBattlefield: [foreign], aiBattlefield: [] };
    const { state, reverted } = revertControlWhere(s, (card) => card.controlUntilEndOfTurn === true);
    expect(state.playerBattlefield).toEqual([{ instanceId: 'ai7_z', owner: 'ai7', name: 'Ghost' }]);
    expect(state.ai7Battlefield).toBeUndefined();
    expect(reverted).toEqual([]);
  });
});
