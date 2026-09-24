// 0.7.12 Z3 — Damn's overload, and the two things that were between it and the
// player.
//
// Reported live: "I went to board wipe with Damn and was not offered to
// overload it to destroy all creatures."
//
// The UI gate (Tabletop.jsx) raises the overload prompt only when BOTH
// `overloadCost(card)` and `overloadEffects(card)` are truthy, which is right —
// an overload that quietly resolves as a single target is the confident wrong
// answer 0.4.2 Y7 built the gate to prevent. `overloadCost` read {2}{W}{W}
// correctly. `overloadEffects` returned null, for two independent reasons:
//
//   1. Damn's real second sentence is "A creature destroyed this way can't be
//      regenerated." The no-op template matched only "It can't be regenerated.",
//      so the sentence compiled `unparsed`, which makes the whole card
//      unparsed, which makes `compiledSpellEffects` empty, which makes
//      `overloadEffects` refuse on its first line.
//
//   2. `bounce` was the only atom with a mass form. `destroy` had none, so a
//      Damn printed without the rider would STILL have been refused. Overload
//      reached exactly one card in Magic — Cyclonic Rift — out of twenty-eight.
//
// Regeneration prohibitions survive overload and prevent shields replacing destruction.

import { describe, it, expect } from 'vitest';
import { overloadCost, overloadEffects, compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const spell = (name, rulesText, over = {}) => ({
  instanceId: `z3_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine: 'Sorcery', manaCost: '{B}{B}', keywords: ['Overload'],
  rulesText, ...over
});

const DAMN = spell('Damn',
  'Destroy target creature. A creature destroyed this way can\'t be regenerated.\nOverload {2}{W}{W} (You may cast this spell for its overload cost. If you do, change "target" in its text to "each.")');

const creature = (name, side) => ({
  instanceId: `z3_${name}`, owner: side, name,
  typeLine: 'Creature — Human', power: '2', toughness: '2', rulesText: ''
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

describe('Z3 — the rider is readable', () => {
  it('compiles Damn\'s normal mode instead of refusing the whole card', () => {
    const effects = compiledSpellEffects(DAMN).flatMap(a => a.effects);
    expect(effects.map(e => e.kind)).toEqual(['destroy', 'preventRegeneration']);
  });

  it('reads the other printed wordings of the same rider', () => {
    const wrath = spell('Wrathy', 'Destroy all creatures. They can\'t be regenerated.');
    expect(compiledSpellEffects(wrath).flatMap(a => a.effects).map(e => e.kind))
      .toEqual(['wipe', 'preventRegeneration']);
  });
});

describe('Z3 — the overload is offered, and destroys all creatures', () => {
  it('reads the overload cost', () => {
    expect(overloadCost(DAMN)).toMatchObject({ generic: 2, pips: { W: 2 } });
  });

  it('converts destroy into the wipe atom the compiler already owns', () => {
    const effects = overloadEffects(DAMN).flatMap(a => a.effects);
    expect(effects[0]).toMatchObject({ kind: 'wipe', filter: 'creature', side: 'both' });
    expect(effects[1]).toMatchObject({ kind: 'preventRegeneration' });
  });

  it('resolves as DESTROY_ALL and kills BOTH sides', () => {
    const state = baseState({
      playerBattlefield: [creature('Mine', 'player')],
      aiBattlefield: [creature('Theirs', 'ai')]
    });
    const muts = overloadEffects(DAMN).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: DAMN, state }));
    expect(muts.some(m => m.type === 'DESTROY_ALL')).toBe(true);
    const after = applyMutations(state, muts, 'player', {});
    expect(after.playerBattlefield).toHaveLength(0);
    expect(after.aiBattlefield).toHaveLength(0);
    expect(after.playerGraveyard.map(c => c.name)).toContain('Mine');
    expect(after.aiGraveyard.map(c => c.name)).toContain('Theirs');
  });
});

describe('Z3 — what overload must STILL refuse', () => {
  it('refuses a filter DESTROY_ALL cannot express', () => {
    // Break the Ice: "land that is snow or could produce {C}". Overloading it
    // must not become a wipe that hits the wrong set — 0.3.2's Ruinous
    // Ultimatum lesson.
    const breakTheIce = spell('Break the Ice',
      'Destroy target land that is snow or could produce {C}.\nOverload {4}{B}{B}', { manaCost: '{B}{B}' });
    expect(overloadCost(breakTheIce)).toBeTruthy();
    expect(overloadEffects(breakTheIce)).toBeNull();
  });

  // EDHREC cluster 139 — "you don't control" is every other seat, which the
  // wipe's opponents side now names: Vandalblast overloaded destroys exactly
  // the artifacts its caster does not control (it was refused while the wipe
  // had no such side).
  it('Vandalblast overloaded destroys each artifact its caster does not control', () => {
    const vandalblast = spell('Vandalblast',
      "Destroy target artifact you don't control.\nOverload {4}{R}", { manaCost: '{R}' });
    expect(overloadEffects(vandalblast).flatMap(a => a.effects)).toEqual([expect.objectContaining({ kind: 'wipe', filter: 'artifact', side: 'opponent' })]);
    const rock = (name, side) => ({ instanceId: `z3_${name}`, owner: side, name, typeLine: 'Artifact', rulesText: '', counters: {} });
    const s = { playerBattlefield: [rock('Mine', 'player')], aiBattlefield: [rock('Theirs', 'ai')], playerGraveyard: [], aiGraveyard: [],
      playerHand: [], aiHand: [], playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [], stack: [], logHistory: [], activePlayer: 'player', playerLife: 40, aiLife: 40 };
    const muts = overloadEffects(vandalblast).flatMap(a => toMutations(a, { controller: 'player', sourceCard: vandalblast, state: s }));
    const after = applyMutations(s, muts, 'player', {});
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Mine']);
    expect(after.aiGraveyard.map(c => c.name)).toEqual(['Theirs']);
  });

  it('still refuses an atom with no mass form at all', () => {
    const counter = spell('Not Real', 'Counter target spell.\nOverload {6}{U}');
    expect(overloadCost(counter)).toBeTruthy();
    expect(overloadEffects(counter)).toBeNull();
  });

  it('leaves Cyclonic Rift exactly as it was', () => {
    const rift = spell('Cyclonic Rift',
      "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U}",
      { typeLine: 'Instant', manaCost: '{1}{U}' });
    expect(overloadEffects(rift).flatMap(a => a.effects)).toEqual([
      { kind: 'massBounce', filter: "nonland permanent you don't control" }
    ]);
  });
});
