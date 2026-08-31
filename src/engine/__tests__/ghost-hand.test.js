// 0.7.2 — the Arena-style ghost hand. `ghostHandEntries` is the one list the
// hand fan renders for "castable from another zone": it must surface exactly
// what `castableFromExile` grants — a live stamp on a card still sitting in
// an exile pile — tagged with the zone, and nothing else. The fan REFLECTS
// permissions; it never grants one, so every refusal the validator makes
// must also be a card the fan does not show.

import { describe, it, expect } from 'vitest';
import { ghostHandEntries } from '../abilities';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `gh_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  counters: 0, tapped: false, cmc: over.cmc ?? 2, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  turnNumber: 3,
  ...over
});

const stamp = (over = {}) => ({
  by: 'player', free: true, maxMv: null, sourceName: 'Villainous Wealth', ...over
});

describe('ghostHandEntries — what the hand fan may show', () => {

  it('a stamped card in the controller own exile appears, tagged exile', () => {
    const c = card('Grizzly Bears', 'Creature — Bear', { castPermission: stamp() });
    const entries = ghostHandEntries(baseState({ playerExile: [c] }), 'player');
    expect(entries).toHaveLength(1);
    expect(entries[0].card.name).toBe('Grizzly Bears');
    expect(entries[0].zone).toBe('exile');
  });

  it('the E12a owner-keyed shape: a player permission sitting in the AI pile still appears', () => {
    // Villainous Wealth exiles from the OPPONENT's library, so the card lands
    // in the opponent's exile (CR 400.3) while the caster holds the permission.
    const c = card('Doom Blade', 'Instant', { owner: 'ai', castPermission: stamp() });
    const entries = ghostHandEntries(baseState({ aiExile: [c] }), 'player');
    expect(entries).toHaveLength(1);
    expect(entries[0].card.name).toBe('Doom Blade');
  });

  it('an unstamped exile card never appears', () => {
    const plain = card('Path to Exile', 'Instant');
    expect(ghostHandEntries(baseState({ playerExile: [plain] }), 'player')).toHaveLength(0);
  });

  it('a permission held by the OTHER side never appears', () => {
    const c = card('Grizzly Bears', 'Creature — Bear', { castPermission: stamp({ by: 'ai' }) });
    expect(ghostHandEntries(baseState({ playerExile: [c] }), 'player')).toHaveLength(0);
    expect(ghostHandEntries(baseState({ playerExile: [c] }), 'ai')).toHaveLength(1);
  });

  it('the stamp dies with the zone: a stamped card in a graveyard is not a ghost', () => {
    // The E12a review exploit — a spent stamped instant in the graveyard
    // offered CAST FREE forever. The fan consults the same single answer the
    // zone browser does, so the same card stays hidden here too.
    const spent = card('Doom Blade', 'Instant', { castPermission: stamp() });
    expect(ghostHandEntries(baseState({ playerGraveyard: [spent] }), 'player')).toHaveLength(0);
  });

  it('a LAPSED window is not a ghost (G1: the impulse turn has passed)', () => {
    // expiresAfterTurn is a turn ordinal; ordinal = turnNumber*2 (+1 on the
    // AI turn — phases.js turnOrdinal: (1,player)=2, (1,ai)=3, (2,player)=4).
    // Stamped "this turn" on player turn 2 (ordinal 4), read on player turn 3
    // (ordinal 6): lapsed.
    const c = card('Grizzly Bears', 'Creature — Bear', {
      castPermission: stamp({ expiresAfterTurn: 4 })
    });
    const live = baseState({ playerExile: [c], turnNumber: 2, activePlayer: 'player' });
    const later = baseState({ playerExile: [c], turnNumber: 3, activePlayer: 'player' });
    expect(ghostHandEntries(live, 'player')).toHaveLength(1);
    expect(ghostHandEntries(later, 'player')).toHaveLength(0);
  });

  it('both piles are scanned in one call, and lands ride along (impulse PLAY covers them)', () => {
    const spell = card('Grizzly Bears', 'Creature — Bear', { instanceId: 'gh_a', castPermission: stamp() });
    const land = card('Forest', 'Basic Land — Forest', { instanceId: 'gh_b', owner: 'ai', cmc: 0, castPermission: stamp() });
    const entries = ghostHandEntries(baseState({ playerExile: [spell], aiExile: [land] }), 'player');
    expect(entries.map(e => e.card.name).sort()).toEqual(['Forest', 'Grizzly Bears']);
    expect(entries.every(e => e.zone === 'exile')).toBe(true);
  });

  it('an empty or missing state yields an empty list, never a throw', () => {
    expect(ghostHandEntries(undefined, 'player')).toEqual([]);
    expect(ghostHandEntries({}, 'player')).toEqual([]);
  });
});
