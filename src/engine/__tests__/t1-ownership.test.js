// 0.3.2 T1 — every card knows its owner.
//
// The engine used to answer "whose card is this?" by looking at which array it
// was sitting in. These tests pin the replacement: a stamped `owner` field,
// plus a fallback chain that keeps every pre-0.3.2 card readable. Undo
// snapshots, `stateHistory` clones and ~570 existing test fixtures all predate
// the field, so a regression here does not fail loudly — it silently sends
// cards to the wrong zone. Hence the fixture-shaped tests below.

import { describe, it, expect } from 'vitest';
import {
  ownerOf, ownerOfId, stampOwner, zoneKeyFor, destinationSideFor, isControlledByOpponent
} from '../ownership';
import { initializeGame } from '../../services/gameEngine';
import { applyMutations } from '../mutations';

const baseState = () => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

describe('ownerOf — the fallback chain', () => {
  it('prefers the stamped owner field', () => {
    expect(ownerOf({ owner: 'ai', instanceId: 'player_abc' })).toBe('ai');
    expect(ownerOf({ owner: 'player', instanceId: 'ai_abc' })).toBe('player');
  });

  it('falls back to the instanceId prefix for pre-0.3.2 cards', () => {
    expect(ownerOf({ instanceId: 'player_l9x_a1b2c3' })).toBe('player');
    expect(ownerOf({ instanceId: 'ai_l9x_a1b2c3' })).toBe('ai');
  });

  it('reads commander prefixes, which carry an underscore mid-token', () => {
    expect(ownerOf({ instanceId: 'player_cmd_l9x_a1b2c3' })).toBe('player');
    expect(ownerOf({ instanceId: 'ai_cmd_l9x_a1b2c3' })).toBe('ai');
  });

  it('falls back to the caller hint when the id carries no side (tokens)', () => {
    expect(ownerOf({ instanceId: 'token_beast_l9x_a1' }, 'ai')).toBe('ai');
    expect(ownerOf({ instanceId: 'token_beast_l9x_a1' }, 'player')).toBe('player');
  });

  it('ignores a garbage owner field rather than trusting it', () => {
    expect(ownerOf({ owner: 'nobody', instanceId: 'ai_x' })).toBe('ai');
    expect(ownerOf({ owner: null, instanceId: 'ai_x' })).toBe('ai');
  });

  it('never throws on a missing card, empty id, or no hint at all', () => {
    expect(ownerOf(undefined)).toBe('player');
    expect(ownerOf(null)).toBe('player');
    expect(ownerOf({})).toBe('player');
    expect(ownerOf({ instanceId: '' })).toBe('player');
  });

  it('ownerOfId reads a bare id the same way', () => {
    expect(ownerOfId('ai_l9x_a1')).toBe('ai');
    expect(ownerOfId('player_cmd_l9x_a1')).toBe('player');
    expect(ownerOfId('token_elf_l9x', 'ai')).toBe('ai');
  });
});

describe('stampOwner', () => {
  it('stamps without mutating the source card', () => {
    const card = { instanceId: 'x1', name: 'Llanowar Elves' };
    const stamped = stampOwner(card, 'ai');
    expect(stamped.owner).toBe('ai');
    expect(card.owner).toBeUndefined();
  });

  it('refuses a bogus side rather than storing it', () => {
    expect(stampOwner({ instanceId: 'x1' }, 'spectator').owner).toBe('player');
  });
});

describe('zone key helpers', () => {
  it('maps every zone for both sides', () => {
    expect(zoneKeyFor('graveyard', 'ai')).toBe('aiGraveyard');
    expect(zoneKeyFor('hand', 'player')).toBe('playerHand');
    expect(zoneKeyFor('battlefield', 'ai')).toBe('aiBattlefield');
    expect(zoneKeyFor('exile', 'player')).toBe('playerExile');
    expect(zoneKeyFor('library', 'ai')).toBe('aiLibrary');
  });

  it('returns null for a zone with no array (command zone, stack)', () => {
    expect(zoneKeyFor('command', 'player')).toBeNull();
    expect(zoneKeyFor('stack', 'player')).toBeNull();
  });
});

describe('destinationSideFor — CR 400.3', () => {
  const stolen = { instanceId: 'c1', owner: 'ai' };

  it('honors a controller override for the battlefield — that is control change', () => {
    expect(destinationSideFor('battlefield', stolen, { controllerOverride: 'player' })).toBe('player');
  });

  it('IGNORES a controller override for every other zone', () => {
    for (const zone of ['graveyard', 'hand', 'exile', 'library']) {
      expect(destinationSideFor(zone, stolen, { controllerOverride: 'player' })).toBe('ai');
    }
  });

  it('falls back to owner on the battlefield when no override is given', () => {
    expect(destinationSideFor('battlefield', stolen, {})).toBe('ai');
  });
});

describe('isControlledByOpponent', () => {
  it('is true only when the controlling side is not the owner', () => {
    expect(isControlledByOpponent({ instanceId: 'c', owner: 'ai' }, 'player')).toBe(true);
    expect(isControlledByOpponent({ instanceId: 'c', owner: 'ai' }, 'ai')).toBe(false);
  });
});

describe('owner is stamped at the card-minting sites', () => {
  const deck = (n, prefix) => Array.from({ length: n }, (_, i) => ({
    name: `${prefix} Card ${i}`, typeLine: 'Creature — Human', manaCost: '{1}', cmc: 1
  }));

  it('initializeGame stamps every library and hand card', () => {
    const state = initializeGame(deck(12, 'P'), deck(12, 'A'), null, null);
    const playerCards = [...state.playerLibrary, ...state.playerHand];
    const aiCards = [...state.aiLibrary, ...state.aiHand];
    expect(playerCards.length).toBeGreaterThan(0);
    expect(aiCards.length).toBeGreaterThan(0);
    expect(playerCards.every(c => c.owner === 'player')).toBe(true);
    expect(aiCards.every(c => c.owner === 'ai')).toBe(true);
  });

  it('initializeGame stamps both commanders', () => {
    const state = initializeGame(
      deck(12, 'P'), deck(12, 'A'),
      { name: 'Player Cmd', typeLine: 'Legendary Creature — Elf' },
      { name: 'AI Cmd', typeLine: 'Legendary Creature — Zombie' }
    );
    expect(state.playerCommandZone.commander.owner).toBe('player');
    expect(state.aiCommandZone.commander.owner).toBe('ai');
  });

  it('CREATE_TOKEN stamps the creating side as owner', () => {
    const res = applyMutations(baseState(), [
      { type: 'CREATE_TOKEN', controller: 'ai', name: 'Zombie', power: 2, toughness: 2, amount: 2 }
    ], 'ai', {});
    expect(res.aiBattlefield).toHaveLength(2);
    expect(res.aiBattlefield.every(c => c.owner === 'ai')).toBe(true);
  });

  it('CREATE_TOKEN with Scryfall token art stamps owner too', () => {
    const tokensData = { beast: { name: 'Beast', typeLine: 'Token Creature — Beast', power: 3, toughness: 3, imageUrl: 'x' } };
    const res = applyMutations(baseState(), [
      { type: 'CREATE_TOKEN', controller: 'player', name: 'Beast', amount: 1 }
    ], 'player', { tokensData });
    expect(res.playerBattlefield[0].owner).toBe('player');
    expect(res.playerBattlefield[0].imageUrl).toBe('x');
  });
});
