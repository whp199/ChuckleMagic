// Block legality, from a live report against v0.4.2.
//
// A player blocked Harald, King of Skemfar with a single Yavimaya Elder and
// reported the Elder neither died nor fired its dies-trigger. The engine's
// RULING was right — Harald has menace, one creature cannot block it — but:
//
//   * the block was accepted at declaration and logged as a success;
//   * the refusal arrived at "Resolve Damage & Clash", several clicks later;
//   * it arrived as an alert(), which never enters the game log, so it was
//     absent from the debug capture the player saved. The one line that
//     explained the whole report was the one line not recorded.
//
// The player's board held exactly one creature, so the block was unwinnable
// from the first click and the engine let them make it anyway.

import { describe, it, expect } from 'vitest';
import { blockPairError, menaceError, blockDeclarationError } from '../../services/combat';

const c = (id, name, rulesText = '', over = {}) => ({
  instanceId: id, name, typeLine: 'Creature — Elf', power: '2', toughness: '2',
  rulesText, counters: {}, ...over
});

const harald = () => c('H', 'Harald, King of Skemfar',
  "Menace (This creature can't be blocked except by two or more creatures.)");
const elder = () => c('E', 'Yavimaya Elder', 'When this creature dies, you may search your library…');
const elves = () => c('L', 'Llanowar Elves', '{T}: Add {G}.');
const angel = () => c('A', 'Serra Angel', 'Flying, vigilance');
const spider = () => c('S', 'Giant Spider', 'Reach');

describe('menaceError — the resolution-time check', () => {
  it('rejects exactly one blocker', () => {
    expect(menaceError(harald(), 1)).toMatch(/Menace/);
  });

  it('accepts two, and accepts none (unblocked is legal)', () => {
    expect(menaceError(harald(), 2)).toBeNull();
    expect(menaceError(harald(), 0)).toBeNull();
  });

  it('reads the keyword through hasKeyword, which prefers Scryfall keywords', () => {
    // An explicit keywords array wins over the rules text either way.
    const noKeyword = c('X', 'Bear', 'Menace', { keywords: [] });
    expect(menaceError({ ...noKeyword, rulesText: '' }, 1)).toBeNull();
    expect(menaceError(c('Y', 'Real', '', { keywords: ['Menace'] }), 1)).toMatch(/Menace/);
  });

  it('does not fire on "menacing", which the old substring check would have', () => {
    expect(menaceError(c('X', 'Bear', 'This creature looks menacing.'), 1)).toBeNull();
  });

  // KNOWN LIMITATION, shared with every other keyword read in this engine:
  // hasKeyword's fallback is a word-boundary regex over rules text, so a card
  // that GRANTS menace to something else still reads as having it. Recorded
  // rather than papered over — fixing it means teaching hasKeyword the
  // difference between having a keyword and handing one out, which is a
  // change every combat path depends on and does not belong in a bug fix.
  it.fails('would ideally ignore a card that merely GRANTS menace', () => {
    expect(menaceError(c('X', 'Bear', 'Target creature gains menace until end of turn.'), 1)).toBeNull();
  });
});

describe('blockPairError — flying and reach', () => {
  it('refuses a grounded blocker against a flier', () => {
    expect(blockPairError(angel(), elves())).toMatch(/Flying/);
  });

  it('allows reach, and allows another flier', () => {
    expect(blockPairError(angel(), spider())).toBeNull();
    expect(blockPairError(angel(), angel())).toBeNull();
  });

  it('is silent for a grounded attacker', () => {
    expect(blockPairError(harald(), elves())).toBeNull();
  });
});

describe('blockDeclarationError — the reported bug', () => {
  it('REFUSES the reported block: one creature into a menace attacker', () => {
    const err = blockDeclarationError(harald(), elder(), {
      currentBlockerIds: [],
      sideCreatures: [elder()]          // the player's whole board, one creature
    });
    expect(err).toMatch(/Menace/);
    expect(err).toMatch(/no other creature/);
  });

  it('ALLOWS the first of two blockers, because a second can still join', () => {
    // Menace does not make blocker #1 illegal — declaring one then a second is
    // the legal path, and refusing the first would break the card outright.
    expect(blockDeclarationError(harald(), elder(), {
      currentBlockerIds: [],
      sideCreatures: [elder(), elves()]
    })).toBeNull();
  });

  it('allows the second blocker, completing a legal menace block', () => {
    expect(blockDeclarationError(harald(), elves(), {
      currentBlockerIds: ['E'],
      sideCreatures: [elder(), elves()]
    })).toBeNull();
  });

  it('refuses when the only other creature is TAPPED and so cannot join', () => {
    expect(blockDeclarationError(harald(), elder(), {
      currentBlockerIds: [],
      sideCreatures: [elder(), c('L', 'Llanowar Elves', '', { tapped: true })]
    })).toMatch(/no other creature/);
  });

  it('refuses when the only other creature is already blocking something else', () => {
    expect(blockDeclarationError(harald(), elder(), {
      currentBlockerIds: [],
      sideCreatures: [elder(), c('L', 'Llanowar Elves', '', { blocking: 'OTHER_ATTACKER' })]
    })).toMatch(/no other creature/);
  });

  it('refuses when the only other creature could not legally block THIS attacker', () => {
    // A flying menace attacker with one grounded reinforcement available: the
    // reinforcement cannot join, so the block can never become legal.
    const flyingMenace = c('F', 'Skyfang', 'Flying, menace');
    expect(blockDeclarationError(flyingMenace, spider(), {
      currentBlockerIds: [],
      sideCreatures: [spider(), elves()]
    })).toMatch(/no other creature/);
  });

  it('still refuses a plain flying violation up front', () => {
    expect(blockDeclarationError(angel(), elves(), {
      currentBlockerIds: [], sideCreatures: [elves(), elder()]
    })).toMatch(/Flying/);
  });

  it('allows an ordinary block with no keywords in play at all', () => {
    expect(blockDeclarationError(c('X', 'Grizzly Bears'), elves(), {
      currentBlockerIds: [], sideCreatures: [elves()]
    })).toBeNull();
  });
});
