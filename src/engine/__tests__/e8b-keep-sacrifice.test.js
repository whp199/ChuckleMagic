// 0.6.0 E8b — the opponent's keep-sacrifice choice (Archfiend of Depravity:
// "At the beginning of each opponent's end step, that player chooses up to
// two creatures they control, then sacrifices the rest."). The AUDIENCE is
// the step player; an AI audience keeps its biggest, a player audience gets
// the picker. Sacrifices go through MOVE_CARD so `dies` fires.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, soleKeepSacrifice } from '../abilities';
import { compiledTriggerMutations } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';

const ARCHFIEND_TEXT = "Flying\nAt the beginning of each opponent's end step, that player chooses up to two creatures they control, then sacrifices the rest.";

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `e8b_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

const archfiendItem = (controller) => ({
  instanceId: 'e8b_t1',
  card: {
    name: 'Archfiend of Depravity Trigger', typeLine: 'Triggered Ability',
    rulesText: ARCHFIEND_TEXT, instanceId: 'e8b_t1c', isTrigger: true,
    originalCard: card('Archfiend of Depravity', 'Creature — Demon', ARCHFIEND_TEXT, { owner: controller })
  },
  controller, targetCardId: null, countered: false, isTrigger: true,
  triggerContext: { eventType: 'endStep', subjectName: 'Archfiend of Depravity', payload: null, subject: null }
});

describe('E8b — the shape', () => {
  it('compiles as a sole keepSacrifice with keep 2, and never emits inline', () => {
    const af = card('Archfiend of Depravity', 'Creature — Demon', ARCHFIEND_TEXT);
    const trig = compileAbilities(af).find(a => a.kind === 'triggered');
    expect(soleKeepSacrifice(trig)).toMatchObject({ keep: 2 });
    expect(compiledTriggerMutations(af, 'endStep', {
      controller: 'player', subjectController: 'ai', state: baseState()
    })).toEqual([]);
  });
});

describe('E8b — resolution', () => {
  const beasts = (owner, n) => Array.from({ length: n }, (_, i) =>
    card(`Beast ${i}`, 'Creature — Beast', '', {
      owner, instanceId: `e8b_${owner}b${i}`, power: String(i + 1), toughness: String(i + 1)
    }));

  it('an AI audience keeps its two biggest and sacrifices the rest', () => {
    // Player controls Archfiend; it is the AI's end step.
    const item = archfiendItem('player');
    const state = baseState({ aiBattlefield: beasts('ai', 4), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.map(c => c.name).sort()).toEqual(['Beast 2', 'Beast 3']);
    expect(res.state.aiGraveyard.map(c => c.name).sort()).toEqual(['Beast 0', 'Beast 1']);
  });

  it('a player audience gets the keepSacrifice request', () => {
    const item = archfiendItem('ai');
    const state = baseState({ playerBattlefield: beasts('player', 3), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]).toMatchObject({ type: 'keepSacrifice', keep: 2 });
  });

  it('an audience at or under the keep count sacrifices nothing', () => {
    const item = archfiendItem('player');
    const state = baseState({ aiBattlefield: beasts('ai', 2), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toHaveLength(2);
    expect(res.state.aiGraveyard).toHaveLength(0);
    expect(res.state.logHistory.join('\n')).toMatch(/nothing is sacrificed/);
  });
});
