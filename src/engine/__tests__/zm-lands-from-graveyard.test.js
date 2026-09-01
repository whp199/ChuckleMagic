// 0.7.22 ZM — "You may play lands from your graveyard." (Ramunap Excavator,
// Crucible of Worlds, Icetill Explorer, Conduit of Worlds)
//
// A static permission read off the printed text (services/triggers.js, the
// import leaf) and consulted at every surface a land is played from: the ghost
// hand lists the graveyard's lands while it holds, the player's land play and
// the AI's PLAY_LAND both re-read it at removal, and the prompt names the
// lands so the model can. A land is PLAYED, not cast: it counts as the land
// drop and carries no cost.

import { describe, it, expect } from 'vitest';
import { canPlayLandsFromGraveyard, graveyardLandPlayServed } from '../../services/triggers';
import { compileAbilities, ghostHandEntries } from '../abilities';
import { ownsStaticGrant } from '../statics';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';

const EXCAVATOR = (side) => ({ instanceId: `${side}_exc`, owner: side, name: 'Ramunap Excavator', typeLine: 'Creature — Naga Cleric',
  rulesText: 'You may play lands from your graveyard.', power: '2', toughness: '3', counters: 0, tapped: false });
const land = (id, side, name = 'Forest') => ({ instanceId: `${side}_${id}`, owner: side, name, typeLine: `Basic Land — ${name}`, rulesText: '', counters: 0 });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [], playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {}, playerCommandZone: { inZone: false, commander: null }, aiCommandZone: { inZone: false, commander: null },
  stack: [], logHistory: [], turnNumber: 5, activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 0, ...over
});

describe('ZM — the predicate and the claim', () => {
  it('reads the sentence, and the board', () => {
    expect(graveyardLandPlayServed('You may play lands from your graveyard.')).toBe(true);
    expect(graveyardLandPlayServed('You may play an additional land on each of your turns.')).toBe(false);
    expect(canPlayLandsFromGraveyard([EXCAVATOR('ai')])).toBe(true);
    expect(canPlayLandsFromGraveyard([land('f', 'ai')])).toBe(false);
  });
  it('the compiler files it as a static the rung owns (rule 9)', () => {
    expect(compileAbilities(EXCAVATOR('ai'))[0]).toMatchObject({ kind: 'static', confidence: 'exact' });
    expect(ownsStaticGrant(EXCAVATOR('ai'))).toBe(true);
  });
});

describe('ZM — the ghost hand', () => {
  it('lists the graveyard\'s lands only while the grant holds, and only lands', () => {
    const s = state({ playerBattlefield: [EXCAVATOR('player')], playerGraveyard: [land('f', 'player'), { ...land('x', 'player'), name: 'Bolt', typeLine: 'Instant' }] });
    expect(ghostHandEntries(s, 'player').map(e => [e.card.name, e.zone, e.landPlay])).toEqual([['Forest', 'graveyard', true]]);
    expect(ghostHandEntries({ ...s, playerBattlefield: [] }, 'player')).toEqual([]);
    expect(ghostHandEntries(s, 'ai')).toEqual([]);
  });
});

describe('ZM — the AI plays a land from its graveyard', () => {
  it('validator and executor accept it, it enters, and it counts as the drop', () => {
    const s = state({ aiBattlefield: [EXCAVATOR('ai')], aiGraveyard: [land('f', 'ai')] });
    const v = validateAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_f' });
    expect(v.ok).toBe(true);
    const res = applyAiAction(s, v.action, {});
    expect(res.state.aiGraveyard).toEqual([]);
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Ramunap Excavator', 'Forest']);
    expect(res.state.landsPlayedThisTurn).toBe(1);
    // and the second one this turn is the ordinary land-drop refusal
    const again = applyAiAction({ ...res.state, aiGraveyard: [land('g', 'ai')] }, { type: 'PLAY_LAND', cardId: 'ai_g' }, {});
    expect(again.state.aiBattlefield).toHaveLength(2);
  });
  it('without the grant the same land is refused', () => {
    const s = state({ aiGraveyard: [land('f', 'ai')] });
    expect(validateAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_f' }).ok).toBe(false);
    const res = applyAiAction(s, { type: 'PLAY_LAND', cardId: 'ai_f' }, {});
    expect(res.state.aiGraveyard).toHaveLength(1);
  });
});
