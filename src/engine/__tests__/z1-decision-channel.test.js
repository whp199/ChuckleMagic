// 0.4.3 Z1 — the decision channel, proven against its hardest case.
//
// Every request this engine could make before 0.4.3 was implicitly addressed
// to the resolving spell's CONTROLLER, because until now every one was. Path
// to Exile is the first that is not:
//
//   "Exile target creature. ITS CONTROLLER may search THEIR library for a
//    basic land card, put that card onto the battlefield tapped, then
//    shuffle."
//
// The searcher is whoever controlled the exiled creature. That is usually an
// opponent and sometimes yourself — Pathing your own creature to ramp is a
// real play — so it is resolved, never assumed.
//
// Two things this milestone must not do, each of which is a bug this project
// has already shipped once:
//
//   * resolve as free removal, skipping the rider entirely (0.4.2 Y9,
//     `generic-removal`, five cards);
//   * hand the search to the caster, which is the same shape as 0.4.2's
//     Pongify token going to the wrong side.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, soleSearchSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { audienceFor, askAi, registerAiPolicy, aiPolicyFor } from '../decisions';

const PATH = 'Exile target creature. Its controller may search their library for a basic land card, put that card onto the battlefield tapped, then shuffle.';
const TROPHY = "Destroy target permanent an opponent controls. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.";

const spell = (name, rulesText, controller = 'player') => ({
  instanceId: `${controller}_s1`, owner: controller, name, typeLine: 'Instant', rulesText
});

const creature = (id, owner, name = 'Serra Angel') => ({
  instanceId: id, owner, controller: owner, name,
  typeLine: 'Creature — Angel', power: '4', toughness: '4', counters: {}
});

const basic = (id, owner) => ({
  instanceId: id, owner, name: 'Forest', typeLine: 'Basic Land — Forest', cmc: 0, counters: {}
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

// A cast Path to Exile aimed at `targetId`, on the stack.
const cast = (card, controller, targetId) => ({
  instanceId: 'stack_1', controller, card, targetCardId: targetId
});

describe('audienceFor — who is being asked', () => {
  it('defaults to the controller, which is every pre-0.4.3 request', () => {
    expect(audienceFor(undefined, { controller: 'player' })).toBe('player');
    expect(audienceFor('you', { controller: 'ai' })).toBe('ai');
  });

  it('resolves targetController off the BATTLEFIELD, not just the stack', () => {
    // 0.4.2 Y9's fix, which Z1 inherits by extracting rather than rewriting.
    const state = baseState({ playerBattlefield: [creature('T', 'player')] });
    expect(audienceFor('targetController', { controller: 'ai', state, targetId: 'T' })).toBe('player');
  });

  it('finds the permanent after an exile rider has already moved it', () => {
    // The rider lands before the request is issued, so by completion time the
    // creature is in exile. Resolution deliberately asks BEFORE applying the
    // rider; this is the belt-and-braces half.
    const state = baseState({ playerExile: [{ ...creature('T', 'player') }] });
    expect(audienceFor('targetController', { controller: 'ai', state, targetId: 'T' })).toBe('player');
  });

  it('returns NULL rather than guessing when there is no such player', () => {
    // Not "the controller". A caller that defaulted here would hand an
    // opponent's search to the caster.
    expect(audienceFor('targetController', { controller: 'ai', state: baseState(), targetId: 'GONE' }))
      .toBeNull();
    expect(audienceFor('targetController', { controller: 'ai', state: null, targetId: 'T' }))
      .toBeNull();
  });
});

describe('askAi — "no policy" and "answered nothing" are different outcomes', () => {
  it('reports answered:false for a type with no policy, never a bare null', () => {
    expect(askAi({ type: 'no-such-request-type' }, {})).toEqual({ answered: false });
  });

  it('distinguishes a policy that declines from a policy that is absent', () => {
    registerAiPolicy('z1-test-declines', () => null);
    registerAiPolicy('z1-test-answers', () => ({ choice: 'nothing' }));
    expect(aiPolicyFor('z1-test-declines')).toBeTruthy();
    // Present but declining still reports answered:false — the CALLER must
    // decline the clause. What it must not do is look like "answered nothing",
    // which every rung reads as "fall through to the enactor".
    expect(askAi({ type: 'z1-test-declines' }, {})).toEqual({ answered: false });
    expect(askAi({ type: 'z1-test-answers' }, {})).toEqual({ answered: true, answer: { choice: 'nothing' } });
  });
});

describe('Path to Exile — the rider and the audience', () => {
  it('carries the exile as a rider the search rung services itself', () => {
    const spec = soleSearchSpec(compiledSpellEffects(spell('Path to Exile', PATH)));
    expect(spec.riderEffects.map(e => e.kind)).toEqual(['exileTarget']);
    expect(spec.who).toBe('targetController');
    expect(spec.optional).toBe(true);
  });

  it('PLAYER casts it on the AI: the creature is exiled and the AI searches', () => {
    const state = baseState({
      aiBattlefield: [creature('T', 'ai')],
      aiLibrary: [basic('L1', 'ai'), { instanceId: 'L2', owner: 'ai', name: 'Ornithopter', typeLine: 'Artifact Creature', cmc: 0, counters: {} }]
    });
    const card = spell('Path to Exile', PATH, 'player');
    const item = cast(card, 'player', 'T');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    // The rider actually executed — this is the Y9 assertion.
    expect(res.state.aiBattlefield.some(c => c.instanceId === 'T')).toBe(false);
    // And the VICTIM got the land, tapped, on their own battlefield.
    const fetched = res.state.aiBattlefield.find(c => c.name === 'Forest');
    expect(fetched).toBeTruthy();
    expect(fetched.tapped).toBe(true);
    // Not the caster's.
    expect(res.state.playerBattlefield.some(c => c.name === 'Forest')).toBe(false);
    // The basic-land filter held: it did not take the Ornithopter.
    expect(res.state.aiLibrary.some(c => c.name === 'Ornithopter')).toBe(true);
  });

  it('AI casts it on the PLAYER: the player is ASKED, and the exile rides along', () => {
    const state = baseState({
      playerBattlefield: [creature('T', 'player')],
      playerLibrary: [basic('L1', 'player')]
    });
    const card = spell('Path to Exile', PATH, 'ai');
    const item = cast(card, 'ai', 'T');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    // A request, not a resolution — the player has to answer it.
    expect(res.requests).toHaveLength(1);
    const req = res.requests[0];
    expect(req.type).toBe('search');
    expect(req.who).toBe('player');
    expect(req.optional).toBe(true);
    expect(req.slotConfig[0]).toMatchObject({ id: 'battlefield', tapped: true });
    // The exile travels WITH the request so the component layer applies it as
    // it pops the stack — the player answers against a board where their
    // creature is already gone.
    expect(req.preMutations).toEqual([{ type: 'MOVE_CARD', cardId: 'T', to: 'exile' }]);
  });

  it('PLAYER Paths their OWN creature — the searcher is the player, not the opponent', () => {
    // The reason `who` is `targetController` and not a hardcoded "opponent".
    const state = baseState({
      playerBattlefield: [creature('T', 'player')],
      playerLibrary: [basic('L1', 'player')]
    });
    const card = spell('Path to Exile', PATH, 'player');
    const item = cast(card, 'player', 'T');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.requests?.[0]?.who).toBe('player');
  });

  it('declines the WHOLE card when the target is gone, rather than exiling nothing', () => {
    // No target on any battlefield -> no audience -> the enactor gets the card
    // intact. It must not resolve as "exile nothing, search nobody".
    const card = spell('Path to Exile', PATH, 'player');
    const item = { instanceId: 'stack_1', controller: 'player', card, targetCardId: null };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(false);
  });
});

describe("Assassin's Trophy — the same shape, one word different", () => {
  it('fetches UNTAPPED where Path fetches tapped', () => {
    const state = baseState({
      aiBattlefield: [creature('T', 'ai')],
      aiLibrary: [basic('L1', 'ai')]
    });
    const card = spell("Assassin's Trophy", TROPHY, 'player');
    const item = cast(card, 'player', 'T');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    const fetched = res.state.aiBattlefield.find(c => c.name === 'Forest');
    expect(fetched).toBeTruthy();
    expect(fetched.tapped).toBeFalsy();
    // Destroyed, not exiled — the rider is read, not assumed.
    expect(res.state.aiGraveyard.some(c => c.instanceId === 'T')).toBe(true);
  });
});

describe('the pre-0.4.3 tutors are untouched', () => {
  it('Demonic Tutor still searches its own controller\'s library', () => {
    const state = baseState({ aiLibrary: [basic('L1', 'ai')] });
    const card = { instanceId: 'ai_s1', owner: 'ai', name: 'Demonic Tutor', typeLine: 'Sorcery',
      rulesText: 'Search your library for a card, put that card into your hand, then shuffle.' };
    const item = { instanceId: 'stack_1', controller: 'ai', card };
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiHand.some(c => c.name === 'Forest')).toBe(true);
  });

  it('a search with no rider reports an empty riderEffects, not undefined', () => {
    const card = { name: 'Demonic Tutor', typeLine: 'Sorcery', instanceId: 'x', owner: 'player',
      rulesText: 'Search your library for a card, put that card into your hand, then shuffle.' };
    expect(soleSearchSpec(compiledSpellEffects(card)).riderEffects).toEqual([]);
  });
});
