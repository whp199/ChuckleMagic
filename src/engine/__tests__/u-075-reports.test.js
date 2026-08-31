// 0.7.5 U1 + U3 — two of the evening's reports, both about a sentence's
// PLACE in the card mattering as much as its words.
//
// U1: "Path of Ancestry scries on ETB unnecessarily." The Temple detector
// was a bare /scry 1/ over the whole text — but PoA's scry belongs to a
// reflexive mana-spent trigger and Lorehold Campus's to an activated
// ability. Anchored to the entry sentence, both templatings.
//
// U3: "Fell the Mighty also did nothing." Its threshold references a
// TARGET's stat, which the wipe vocabulary couldn't read: no cast-time
// target was ever collected, and the enactor — handed a targeted spell
// with no target — correctly fizzled it under CR 608.2b, every time.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { isScryLand, isSurveilLand, evaluateLandEntry } from '../landEntry';
import { compiledSpellEffects, compiledSpellTargetSpec, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `u75_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const POA = () => card('Path of Ancestry', 'Land',
  "This land enters tapped.\n{T}: Add one mana of any color in your commander's color identity. When that mana is spent to cast a creature spell that shares a creature type with your commander, scry 1. (Look at the top card of your library. You may put that card on the bottom.)");

describe('U1 — the Temple detector reads the entry sentence, not the whole card', () => {
  it('Path of Ancestry is NOT a scry land, and enters tapped with no request', () => {
    expect(isScryLand(POA())).toBe(false);
    const entry = evaluateLandEntry({ playerBattlefield: [] }, POA(), 'player');
    expect(entry.tapped).toBe(true);
    expect(entry.request).toBeFalsy();
  });

  it('Lorehold Campus (activated scry) is not one either', () => {
    expect(isScryLand(card('Lorehold Campus', 'Land',
      'This land enters tapped.\n{T}: Add {R} or {W}.\n{4}, {T}: Scry 1.'))).toBe(false);
  });

  it('true entry-scry lands still match, in BOTH oracle templatings', () => {
    expect(isScryLand(card('Temple of Silence', 'Land',
      'Temple of Silence enters the battlefield tapped.\nWhen Temple of Silence enters the battlefield, scry 1.\n{T}: Add {W} or {B}.'))).toBe(true);
    expect(isScryLand(card('Zhalfirin Void', 'Land',
      'When this land enters, scry 1. (Look at the top card of your library. You may put that card on the bottom.)\n{T}: Add {C}.'))).toBe(true);
  });

  it('the surveil twin keeps its five real lands', () => {
    expect(isSurveilLand(card('Underground Mortuary', 'Land — Swamp Forest',
      'This land enters tapped.\nWhen this land enters, surveil 1.'))).toBe(true);
  });
});

describe("U3 — a wipe thresholded on a target's power", () => {
  const FELL = () => card('Fell the Mighty', 'Sorcery',
    "Destroy all creatures with power greater than target creature's power.", { manaCost: '{4}{W}', cmc: 5 });

  it('compiles to a targeted wipe atom — no longer unparsed', () => {
    const spells = compiledSpellEffects(FELL());
    expect(spells.length).toBe(1);
    const atom = spells[0].effects.find(e => e.kind === 'wipe');
    expect(atom?.target).toBe('creature');
    expect(atom?.threshold).toEqual({ stat: 'power', cmp: 'gt', from: 'target' });
  });

  it('carries a cast-time target spec, so the click-to-target flow asks', () => {
    expect(compiledSpellTargetSpec(FELL())).toBeTruthy();
  });

  it('Day of Judgment stays spec-less — no phantom target (the S1 lesson)', () => {
    const dov = card('Day of Judgment', 'Sorcery', 'Destroy all creatures.', { manaCost: '{2}{W}{W}', cmc: 4 });
    expect(compiledSpellTargetSpec(dov)).toBeNull();
  });

  it('only STRICTLY greater power dies; the target, its equals, and star-P/T survive', () => {
    const greyfax = card('Inquisitor Greyfax', 'Legendary Creature — Human Inquisitor', '', { power: 2, toughness: 4 });
    const equal = card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', power: 2, toughness: 2 });
    const big = card('Osgir, the Reconstructor', 'Legendary Artifact Creature — Human Artificer', '', { owner: 'ai', power: 4, toughness: 4 });
    const star = card('Cultivator Colossus', 'Creature — Plant Hydra', '', { owner: 'ai', power: '*', toughness: '*' });
    const state = {
      playerBattlefield: [greyfax], aiBattlefield: [equal, big, star],
      playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
      playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
      playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
      stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player'
    };
    const [spell] = compiledSpellEffects(FELL());
    const muts = toMutations(spell, { controller: 'player', sourceCard: FELL(), targetId: greyfax.instanceId, state });
    const next = applyMutations(state, muts, 'player', {});
    expect(next.aiBattlefield.map(c => c.name).sort()).toEqual(['Cultivator Colossus', 'Grizzly Bears']);
    expect(next.playerBattlefield.map(c => c.name)).toEqual(['Inquisitor Greyfax']);
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Osgir, the Reconstructor']);
  });

  it('the threshold is LIVE power: a counter-laden target raises the bar', () => {
    // The canonical play: your printed-2/2 commander wearing three +1/+1
    // counters is a 5/5 — your own vanilla 4/4 must SURVIVE (4 <= 5).
    const commander = card('Small Commander', 'Legendary Creature — Human', '',
      { power: 2, toughness: 2, counters: 3 });
    const own44 = card('Vanilla Beater', 'Creature — Beast', '', { power: 4, toughness: 4 });
    const enemy6 = card('Big Enemy', 'Creature — Giant', '', { owner: 'ai', power: 6, toughness: 6 });
    const state = {
      playerBattlefield: [commander, own44], aiBattlefield: [enemy6],
      playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
      playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
      playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
      stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player'
    };
    const FELLC = card('Fell the Mighty', 'Sorcery',
      "Destroy all creatures with power greater than target creature's power.", { manaCost: '{4}{W}', cmc: 5 });
    const [spell] = compiledSpellEffects(FELLC);
    const muts = toMutations(spell, { controller: 'player', sourceCard: FELLC, targetId: commander.instanceId, state });
    const next = applyMutations(state, muts, 'player', {});
    expect(next.playerBattlefield.map(c => c.name).sort()).toEqual(['Small Commander', 'Vanilla Beater']);
    expect(next.aiGraveyard.map(c => c.name)).toEqual(['Big Enemy']);
  });

  it('no computable target emits nothing — never a guess at zero', () => {
    const [spell] = compiledSpellEffects(FELL());
    const muts = toMutations(spell, { controller: 'player', sourceCard: FELL(), targetId: null, state: { playerBattlefield: [], aiBattlefield: [] } });
    expect(muts.filter(m => m.type === 'DESTROY_ALL')).toHaveLength(0);
  });
});
