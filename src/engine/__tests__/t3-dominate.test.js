// 0.7.4 T3 — "for as long as you control this creature" ends when you don't.
//
// Reported live: "Mind Flayer works as expected, but its effect isn't ending
// when it leaves the battlefield." The compiler refused the conditional
// duration ("this engine has no marker for" it), the steal fell to the LLM
// enactor — whose mutation schema has no sourceId field — and the creature
// crossed the board with zero reversion metadata. But controlSourceId HAS
// been that marker since 0.3.2 T3; the shape just never reached it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';

const MIND_FLAYER_TEXT = 'Dominate Monster — When this creature enters, gain control of target creature for as long as you control this creature.';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `t3d_${name.replace(/\W/g, '')}`, owner: over.owner || 'ai',
  name, typeLine: over.typeLine || 'Creature — Horror', rulesText: over.rulesText || '',
  counters: 0, tapped: false, power: over.power ?? 3, toughness: over.toughness ?? 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'ai',
  ...over
});

describe('T3 — Dominate Monster compiles and stamps the bond', () => {
  it('the clause is claimed, not refused: a gainControl atom bound to its source', () => {
    const flayer = card('Mind Flayer', { rulesText: MIND_FLAYER_TEXT });
    const etb = compileAbilities(flayer).find(a => a.kind === 'triggered');
    expect(etb).toBeTruthy();
    const atom = (etb.effects || []).find(e => e.kind === 'gainControl');
    expect(atom).toBeTruthy();
    expect(atom.boundToSource).toBe(true);
    expect((etb.effects || []).some(e => e.kind === 'unparsed')).toBe(false);
  });

  it('the stolen creature carries controlSourceId = Mind Flayer', () => {
    const flayer = card('Mind Flayer', { rulesText: MIND_FLAYER_TEXT });
    const bear = card('Grizzly Bears', { owner: 'player', typeLine: 'Creature — Bear', power: 2, toughness: 2 });
    const state = baseState({ aiBattlefield: [flayer], playerBattlefield: [bear] });
    const etb = compileAbilities(flayer).find(a => a.kind === 'triggered');
    const muts = toMutations(etb, { controller: 'ai', sourceCard: flayer, targetId: bear.instanceId, state });
    const next = applyMutations(state, muts, 'ai', {});
    const stolen = next.aiBattlefield.find(c => c.instanceId === bear.instanceId);
    expect(stolen).toBeTruthy();
    expect(stolen.controlSourceId).toBe(flayer.instanceId);
  });

  it('the steal ENDS when Mind Flayer leaves the battlefield', () => {
    const flayer = card('Mind Flayer', { rulesText: MIND_FLAYER_TEXT });
    const bear = card('Grizzly Bears', { owner: 'player', typeLine: 'Creature — Bear', power: 2, toughness: 2 });
    let state = baseState({ aiBattlefield: [flayer], playerBattlefield: [bear] });
    const etb = compileAbilities(flayer).find(a => a.kind === 'triggered');
    state = applyMutations(state, toMutations(etb,
      { controller: 'ai', sourceCard: flayer, targetId: bear.instanceId, state }), 'ai', {});
    expect(state.aiBattlefield.some(c => c.instanceId === bear.instanceId)).toBe(true);
    // Mind Flayer dies; the sweep hands the bear home.
    state = applyMutations(state,
      [{ type: 'MOVE_CARD', cardId: flayer.instanceId, to: 'graveyard', controller: 'ai' }], 'ai', {});
    expect(state.aiBattlefield.some(c => c.instanceId === bear.instanceId)).toBe(false);
    expect(state.playerBattlefield.some(c => c.instanceId === bear.instanceId)).toBe(true);
  });

  it('the "you control" half: stealing Mind Flayer itself also ends the steal', () => {
    const flayer = card('Mind Flayer', { rulesText: MIND_FLAYER_TEXT });
    const bear = card('Grizzly Bears', { owner: 'player', typeLine: 'Creature — Bear', power: 2, toughness: 2 });
    let state = baseState({ aiBattlefield: [flayer], playerBattlefield: [bear] });
    const etb = compileAbilities(flayer).find(a => a.kind === 'triggered');
    state = applyMutations(state, toMutations(etb,
      { controller: 'ai', sourceCard: flayer, targetId: bear.instanceId, state }), 'ai', {});
    // The player steals Mind Flayer right back (an unbound steal).
    state = applyMutations(state,
      [{ type: 'GAIN_CONTROL', cardId: flayer.instanceId, controller: 'player' }], 'player', {});
    state = runStateBasedActions(state, {}).state ?? runStateBasedActions(state, {});
    expect(state.aiBattlefield.some(c => c.instanceId === bear.instanceId)).toBe(false);
    expect(state.playerBattlefield.some(c => c.instanceId === bear.instanceId)).toBe(true);
    // 0.7.4 review — the log tells the truth about WHY: the source did not
    // leave the battlefield, it changed sides.
    expect(state.logHistory.join('\n')).toMatch(/changed sides/);
  });

  it('Xantcha-class conditional durations stay refused — silence beats a stranded steal', () => {
    const xan = card('Probe', {
      rulesText: 'When this creature enters, gain control of target creature until you lose control of this creature.'
    });
    const etb = compileAbilities(xan).find(a => a.kind === 'triggered');
    const gain = (etb?.effects || []).find(e => e.kind === 'gainControl');
    expect(gain).toBeFalsy();
  });
});
