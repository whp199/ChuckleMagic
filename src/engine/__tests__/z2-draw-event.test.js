// 0.7.12 Z2 — the `draw` event, both halves of it.
//
// Reported live: "the AI played Scrawling Crawler and I did not lose life when
// drawing" (debug-2026-08-30T14-41-50-897Z). Scrawling Crawler reads
//
//   At the beginning of your upkeep, each player draws a card.
//   Whenever an opponent draws a card, that player loses 1 life.
//
// The upkeep half worked. The second ability never fired once: the player drew
// NINE times while the Crawler was on the AI's battlefield and stayed on 40
// life. It should have been 31.
//
// Two independent gates, either fatal on its own:
//
//   1. EVENT_CATALOG.draw was mode:'scan' with the pattern /whenever you draw a
//      card/i. The wording did not match, and a 'scan' row consults only the
//      DRAWER's own battlefield — where an opponent's permanent by definition
//      is not. The row's comment said "no printed card watches an opponent draw
//      in this corpus"; that was a population claim, and Mind's Eye had been in
//      the project's own test corpus since 0.6.x.
//
//   2. The turn's own draw emitted NOTHING. mutations.js DRAW_CARDS was the
//      only `draw` emission in the tree and its comment claimed the draw step
//      was covered "at its step". It was not — progressPhase called drawCards
//      and returned. So even "whenever YOU draw a card" missed the one draw
//      that happens every turn.
//
// And a third, which is why this is a milestone and not a patch: the coverage
// instrument could not see either gate. `triggerReachable` returned true the
// moment the catalog NAMED the event, without asking whether that row's own
// pattern would select the card — so Mind's Eye scored as served while it was
// unreachable.

import { describe, it, expect } from 'vitest';
import { emitEvent, triggerReachable } from '../events';
import { applyMutations } from '../mutations';
import { compileAbilities } from '../abilities';
import { progressPhase } from '../../services/gameEngine';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `z2_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '3', toughness: over.toughness ?? '2',
  counters: 0, tapped: false, cmc: 3, ...over
});

const CRAWLER_TEXT = 'At the beginning of your upkeep, each player draws a card.\nWhenever an opponent draws a card, that player loses 1 life.';
const MINDS_EYE_TEXT = 'Whenever an opponent draws a card, you may pay {1}. If you do, draw a card.';
const PSYCHOSIS_TEXT = "Psychosis Crawler's power and toughness are each equal to the number of cards in your hand.\nWhenever you draw a card, each opponent loses 1 life.";

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 3,
  ...over
});

const library = (n, side = 'player') => Array.from({ length: n }, (_, i) =>
  card(`Card ${i}`, 'Instant', '', { instanceId: `z2_${side}lib${i}`, owner: side }));

// ------------------------------------------------------- gate 1: the bus row

describe('Z2 gate 1 — an opponent\'s permanent watches YOUR draw', () => {
  const crawler = card('Scrawling Crawler', 'Artifact Creature — Phyrexian Construct',
    CRAWLER_TEXT, { instanceId: 'z2_crawler', owner: 'ai' });

  it('stacks the AI\'s Crawler when the PLAYER draws', () => {
    const res = emitEvent(
      baseState({ aiBattlefield: [crawler] }),
      { type: 'draw', controller: 'player' }
    );
    expect(res.stacked).toContain('Scrawling Crawler');
  });

  it('does NOT stack it when its own controller draws', () => {
    // "whenever an OPPONENT draws" — the controller's own draw is not it.
    const res = emitEvent(
      baseState({ aiBattlefield: [crawler] }),
      { type: 'draw', controller: 'ai' }
    );
    expect(res.stacked).toEqual([]);
  });

  it('reaches Mind\'s Eye, which had been unreachable since it was added', () => {
    const eye = card("Mind's Eye", 'Artifact', MINDS_EYE_TEXT,
      { instanceId: 'z2_eye', owner: 'ai', power: null, toughness: null });
    const res = emitEvent(
      baseState({ aiBattlefield: [eye] }),
      { type: 'draw', controller: 'player' }
    );
    expect(res.stacked).toContain("Mind's Eye");
  });

  it('keeps "whenever YOU draw" scoped to its own controller', () => {
    const psychosis = card('Psychosis Crawler', 'Artifact Creature — Phyrexian Construct',
      PSYCHOSIS_TEXT, { instanceId: 'z2_psy', owner: 'player' });
    const mine = emitEvent(
      baseState({ playerBattlefield: [psychosis] }),
      { type: 'draw', controller: 'player' }
    );
    const theirs = emitEvent(
      baseState({ playerBattlefield: [psychosis] }),
      { type: 'draw', controller: 'ai' }
    );
    expect(mine.fired.length + mine.stacked.length).toBeGreaterThan(0);
    expect(theirs.fired).toEqual([]);
    expect(theirs.stacked).toEqual([]);
  });

  it('fires once per card drawn through the applier', () => {
    const crawlerAi = { ...crawler };
    const state = baseState({
      aiBattlefield: [crawlerAi],
      playerLibrary: library(5)
    });
    const after = applyMutations(state,
      [{ type: 'DRAW_CARDS', controller: 'player', amount: 3 }], 'player', {});
    // Three draws, three triggers on the stack (payGate never resolves
    // inline; the pay-gate resolution rung asks — see below).
    expect((after.stack || []).length).toBe(3);
  });
});

// ------------------------------------- the pay-gate rung reads the stamp

describe("Mind's Eye asks its controller instead of the enactor deciding", () => {
  // Reported live (debug-2026-09-01T02-55-31-251Z): the trigger stacked, fell
  // off the pay-gate rung because the re-match passed the trigger's own
  // controller as subjectController — an 'opponent draws' scope can never
  // match itself — and the LLM enactor then paid the {1} and drew on the
  // player's behalf. The drawer is stamped on the item (E11b); the rung must
  // read it.
  const eyeFor = (side) => card("Mind's Eye", 'Artifact', MINDS_EYE_TEXT,
    { instanceId: `z2_eye_${side}`, owner: side, power: null, toughness: null });

  const stackedTrigger = (side, drawer) => {
    const res = emitEvent(
      baseState({ [`${side}Battlefield`]: [eyeFor(side)] }),
      { type: 'draw', controller: drawer }
    );
    expect(res.stacked).toContain("Mind's Eye");
    return res.state;
  };

  it('player-controlled: resolves to a payGate REQUEST, not enactor fall-through', async () => {
    const { resolveScriptedItem } = await import('../resolution');
    const state = stackedTrigger('player', 'ai');
    const item = state.stack[state.stack.length - 1];
    const out = resolveScriptedItem(state, item);
    expect(out.handled).toBe(true);
    expect(out.requests?.[0]?.type).toBe('payGate');
    expect(out.requests[0].manaCost).toBe('{1}');
  });

  it('AI-controlled: pays {1} from an untapped source and draws', async () => {
    const { resolveScriptedItem } = await import('../resolution');
    let state = stackedTrigger('ai', 'player');
    state = {
      ...state,
      aiBattlefield: [...state.aiBattlefield,
        card('Island', 'Basic Land — Island', '({T}: Add {U}.)',
          { instanceId: 'z2_isl', owner: 'ai', power: null, toughness: null })],
      aiLibrary: library(3, 'ai')
    };
    const item = state.stack[state.stack.length - 1];
    const out = resolveScriptedItem(state, item);
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    expect((out.state.aiHand || []).length).toBe(1);
    expect(out.state.logHistory.join('\n')).toMatch(/AI pays \{1\}/);
  });

  it('AI-controlled with no mana: declines with a log line, no draw', async () => {
    const { resolveScriptedItem } = await import('../resolution');
    const state = stackedTrigger('ai', 'player');
    const item = state.stack[state.stack.length - 1];
    const out = resolveScriptedItem(state, item);
    expect(out.handled).toBe(true);
    expect((out.state.aiHand || []).length).toBe(0);
    expect(out.state.logHistory.join('\n')).toMatch(/AI declines/);
  });
});

// ---------------------------------------------------- gate 2: the turn draw

describe('Z2 gate 2 — the turn\'s own draw reaches the bus', () => {
  it('progressPhase stamps who drew when it moves into the draw step', () => {
    const state = baseState({
      currentPhase: 'upkeep', activePlayer: 'player',
      playerLibrary: library(5)
    });
    const after = progressPhase(state);
    expect(after.currentPhase).toBe('draw');
    expect(after.pendingTurnDrawEvent).toBe('player');
  });

  it('stamps NOTHING when the library is empty, so a failed draw fires nothing', () => {
    const state = baseState({
      currentPhase: 'upkeep', activePlayer: 'player', playerLibrary: []
    });
    const after = progressPhase(state);
    expect(after.currentPhase).toBe('draw');
    expect(after.pendingTurnDrawEvent).toBeUndefined();
    expect(after.playerDeckedOut).toBe(true);
  });

  it('the stamped event, once emitted, reaches the opponent\'s Crawler', () => {
    const crawler = card('Scrawling Crawler', 'Artifact Creature — Phyrexian Construct',
      CRAWLER_TEXT, { instanceId: 'z2_crawler2', owner: 'ai' });
    const drawStep = progressPhase(baseState({
      currentPhase: 'upkeep', activePlayer: 'player',
      playerLibrary: library(5), aiBattlefield: [crawler]
    }));
    const res = emitEvent(drawStep, { type: 'draw', controller: drawStep.pendingTurnDrawEvent });
    expect(res.stacked).toContain('Scrawling Crawler');
  });
});

// ------------------------------------------- gate 3: the instrument's honesty

describe('Z2 gate 3 — triggerReachable asks whether the row would SELECT the card', () => {
  const abilityFor = (name, typeLine, text, trigger) => {
    const c = card(name, typeLine, text);
    return [c, compileAbilities(c).find(a => (a.trigger || '').includes(trigger))];
  };

  it('says yes to a wording the row now matches', () => {
    const [c, ability] = abilityFor("Mind's Eye", 'Artifact', MINDS_EYE_TEXT, 'draws a card');
    expect(ability).toBeDefined();
    expect(triggerReachable(c, ability)).toBe(true);
  });

  it('recognizes opponent-land triggers through ETB rather than the own-land scan', () => {
    const [c, ability] = abilityFor(
      "Archaeomancer's Map", 'Artifact',
      'Whenever a land an opponent controls enters, you may search your library for a basic land card.',
      'enters'
    );
    expect(ability).toBeDefined();
    expect(triggerReachable(c, ability)).toBe(true);
    const land = card('Island', 'Basic Land — Island', '');
    const state = baseState({ playerBattlefield: [c] });
    expect(emitEvent(state, { type: 'etb', controller: 'ai', subject: land }).state.stack).toHaveLength(1);
    expect(emitEvent(state, { type: 'etb', controller: 'player', subject: land }).state.stack).toHaveLength(0);
  });
});
