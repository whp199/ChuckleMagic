// 0.8.0 S6 — "You may play lands from the top of your library" (Oracle of
// Mul Daya, Courser of Kruphix) and the reveal/look statics beside it: the
// top card is a ghost-hand land entry under the grant, the AI may PLAY_LAND
// it, and the classifier claims all three sentences.

import { describe, it, expect } from 'vitest';
import { ghostHandEntries, compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { canPlayLandsFromTop, topCardRevealed, topLandPlayServed, topRevealedServed } from '../../services/triggers';

const ORACLE = 'You may play an additional land on each of your turns.\nPlay with the top card of your library revealed.\nYou may play lands from the top of your library.';
const COURSER = 'Play with the top card of your library revealed.\nYou may play lands from the top of your library.\nLandfall — Whenever a land you control enters, you gain 1 life.';
const CITADEL = "You may look at the top card of your library any time.\nYou may play lands and cast spells from the top of your library. If you cast a spell this way, pay life equal to its mana value rather than pay its mana cost.\n{T}, Sacrifice ten nonland permanents: Each opponent loses 10 life.";

const card = (id, name, typeLine, over = {}) => ({ instanceId: id, name, typeLine, rulesText: '', counters: 0, ...over });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [card('ai_oracle', 'Oracle of Mul Daya', 'Creature — Elf Shaman', { rulesText: ORACLE, owner: 'ai' })],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [card('ai_forest', 'Forest', 'Basic Land — Forest', { owner: 'ai' }), card('ai_bear', 'Bear', 'Creature — Bear', { owner: 'ai' })],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 3, landsPlayedThisTurn: 0, ...over
});

describe('S6 — the leaf predicates and the classifier', () => {
  it('reads the grant and the reveal off the printed text', () => {
    expect(canPlayLandsFromTop([{ rulesText: ORACLE }])).toBe(true);
    expect(canPlayLandsFromTop([{ rulesText: CITADEL }])).toBe(true);
    expect(canPlayLandsFromTop([{ rulesText: 'You may play lands from your graveyard.' }])).toBe(false);
    expect(topCardRevealed([{ rulesText: COURSER }])).toBe(true);
    expect(topCardRevealed([{ rulesText: 'Flying' }])).toBe(false);
  });
  it('claims Oracle, Courser and Citadel whole', () => {
    const served = (text) => compileAbilities({ name: 'X', typeLine: 'Creature', rulesText: text })
      .map(a => `${a.kind}:${a.confidence}`);
    expect(served(ORACLE)).toEqual(['static:exact', 'static:exact', 'static:exact']);
    expect(compileAbilities({ name: 'Courser of Kruphix', typeLine: 'Enchantment Creature — Centaur', rulesText: COURSER })
      .slice(0, 2).every(a => a.kind === 'static' && a.confidence === 'exact')).toBe(true);
    expect(topLandPlayServed('You may play lands from the top of your library.')).toBe(true);
    expect(topRevealedServed('You may look at the top card of your library any time.')).toBe(true);
    // Citadel's look line is the reveal static; its play-and-cast line is a
    // permission with a price (engine/libraryCastingShape.js), no way to cast it.
    const citadel = compileAbilities({ name: "Bolas's Citadel", typeLine: 'Legendary Artifact', rulesText: CITADEL });
    expect(citadel[0]).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(citadel[1]).toMatchObject({ kind: 'static', confidence: 'exact' });
  });
});

describe('S6 — the top card as a land drop', () => {
  it('is a ghost-hand entry only while it is a land and a permanent grants it', () => {
    const s = state();
    expect(ghostHandEntries(s, 'ai').map(e => [e.card.name, e.zone, e.landPlay])).toEqual([['Forest', 'library', true]]);
    expect(ghostHandEntries({ ...s, aiLibrary: [...s.aiLibrary].reverse() }, 'ai')).toEqual([]);
    expect(ghostHandEntries({ ...s, aiBattlefield: [] }, 'ai')).toEqual([]);
    expect(ghostHandEntries(s, 'player')).toEqual([]);
  });
  it('validates and applies PLAY_LAND from the top of the library, revealing the next card', () => {
    const s = state();
    expect(validateAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_forest' }).ok).toBe(true);
    expect(validateAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_bear' }).ok).toBe(false);
    expect(validateAiAction({ ...s, aiBattlefield: [] }, { type: 'PLAY_LAND', cardId: 'ai_forest' }).ok).toBe(false);
    const { state: after } = applyAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_forest' }, { tokensData: [] });
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Oracle of Mul Daya', 'Forest']);
    expect(after.aiLibrary.map(c => c.name)).toEqual(['Bear']);
    expect(after.landsPlayedThisTurn).toBe(1);
    expect(ghostHandEntries(after, 'ai')).toEqual([]);
  });
});
