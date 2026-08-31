// 0.7.19 ZV — a permission to PLAY is not a permission to play for FREE, and
// the AI had been reading it as one.
//
// `castableFromExile` answers exactly one question: may this card be cast from
// where it sits? It checks the stamp's owner, that the window has not lapsed,
// and that the card is still physically in an exile pile. It does NOT answer
// "is it free", and it should not — the two are independent.
//
// The player's path has always spent both answers (Tabletop.jsx: `if
// (castableFromExile(...) && card.castPermission.free)`). The AI's path spent
// only the first, so ANY live stamp waived the mana:
//
//     castsFree = canCastFree(...) || castableFromExile(card, updated, 'ai')
//
// That is not a hypothetical shape. BOTH `playExiledWindow` templates in
// abilities.js build `free: false`, because "until the end of your next turn,
// you may play those cards" grants permission and waives nothing — Light Up
// the Stage, Ignite the Future, Prosper, Laelia, Chaos Channeler. On every one
// of those the AI played for nothing while the player was charged in full.
//
// Found by an audit that was checking whether a 2026-08-22 stash was safe to
// delete: the stash's own line had both halves, and the refactor that replaced
// it with `castableFromExile` dropped one. The stash was superseded in every
// other respect, which is why this is a test rather than a revert.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, castableFromExile } from '../abilities';
import { applyAiAction } from '../aiExecutor';

const LIGHT_UP = 'Exile the top two cards of your library. Until the end of your next turn, you may play those cards.';

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `zv_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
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
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  turnNumber: 3, ...over
});

/** A creature sitting in the AI's exile under a stamp, free or not. */
const stamped = (free) => card('Grizzly Bears', 'Creature — Bear', {
  instanceId: 'zv_bears', manaCost: '{1}{G}', cmc: 2,
  castPermission: { by: 'ai', maxMv: null, free, includeLands: true, sourceName: 'Light Up the Stage' }
});

const castBears = (state) => applyAiAction(state, { type: 'CAST_SPELL', cardId: 'zv_bears' }, {});

describe('ZV — the shape that produces a non-free stamp is real', () => {
  it('Light Up the Stage grants permission to PLAY and waives nothing', () => {
    const spells = compiledSpellEffects(card('Light Up the Stage', 'Sorcery', { rulesText: LIGHT_UP }));
    const window = (spells[0]?.effects || []).find(e => e.kind === 'playExiledWindow');
    expect(window).toBeTruthy();
    expect(window.free).toBe(false);
  });
});

describe('ZV — castableFromExile answers "may I", never "is it free"', () => {
  it('says yes to a non-free stamp — which is correct, and is why callers must check .free', () => {
    const state = baseState({ aiExile: [stamped(false)] });
    expect(castableFromExile(state.aiExile[0], state, 'ai')).toBe(true);
    expect(state.aiExile[0].castPermission.free).toBe(false);
  });
});

describe('ZV — the AI pays for a non-free exile permission', () => {
  it('with no mana available, the cast does not go free to the stack', () => {
    const state = baseState({ aiExile: [stamped(false)], aiManaPool: {} });
    const next = castBears(state).state;
    expect((next.stack || []).map(i => i.card?.name)).not.toContain('Grizzly Bears');
    expect(next.logHistory.join('\n')).not.toMatch(/without paying its mana cost/);
    // …and it is still sitting in exile, permission intact, to be cast later.
    expect((next.aiExile || []).map(c => c.name)).toEqual(['Grizzly Bears']);
  });

  it('with mana available, it is cast and the mana is actually spent', () => {
    const state = baseState({ aiExile: [stamped(false)], aiManaPool: { G: 1, C: 1 } });
    const next = castBears(state).state;
    expect((next.stack || []).map(i => i.card?.name)).toEqual(['Grizzly Bears']);
    expect(next.logHistory.join('\n')).not.toMatch(/without paying its mana cost/);
    const pool = next.aiManaPool || {};
    expect((pool.G || 0) + (pool.C || 0)).toBeLessThan(2);
    expect(next.aiExile).toEqual([]);
  });
});

describe('ZV — the free case is untouched', () => {
  it('a free stamp still waives the mana, with an empty pool', () => {
    const state = baseState({ aiExile: [stamped(true)], aiManaPool: {} });
    const next = castBears(state).state;
    expect((next.stack || []).map(i => i.card?.name)).toEqual(['Grizzly Bears']);
    expect(next.logHistory.join('\n')).toMatch(/without paying its mana cost/);
    expect(next.aiExile).toEqual([]);
  });
});
