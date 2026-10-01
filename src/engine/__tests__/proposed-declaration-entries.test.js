// 0.51.0 — the marked set as declaration entries (engine/attackers.js), the
// one builder both confirm paths use. "Next Step" used to build its own copy
// without `band`, so a banded mark lost its band when the declaration went
// through the ribbon: the engine reads bands only from the entries.

import { describe, it, expect } from 'vitest';
import { proposedDeclarationEntries } from '../attackers';
import { twoSeatState, perm } from './deckd.fixture';

const bears = (id, over = {}) => perm('player', id, 'Grizzly Bears', 'Creature — Bear', { power: '2', toughness: '2', ...over });

describe('proposedDeclarationEntries', () => {
  it('carries the walker and the defender, and the band only when there is one', () => {
    const s = twoSeatState({ activePlayer: 'player', currentPhase: 'declareAttackers', playerBattlefield: [
      bears('a', { proposedAttack: true, proposedBandId: '1' }),
      bears('b', { proposedAttack: true, proposedWalkerId: 'ai_walker' }),
      bears('c', { proposedAttack: true, proposedDefender: 'ai' }),
      bears('d'),
      bears('e', { proposedAttack: true, attacking: true })
    ] });
    const entries = proposedDeclarationEntries(s, 'player');
    expect(entries).toEqual([
      { cardId: 'player_a', walkerId: undefined, defender: undefined, band: '1' },
      { cardId: 'player_b', walkerId: 'ai_walker', defender: undefined },
      { cardId: 'player_c', walkerId: undefined, defender: 'ai' }
    ]);
    expect('band' in entries[1]).toBe(false);
  });

  it('is empty with nothing marked', () => {
    expect(proposedDeclarationEntries(twoSeatState({ playerBattlefield: [bears('a')] }), 'player')).toEqual([]);
  });
});
