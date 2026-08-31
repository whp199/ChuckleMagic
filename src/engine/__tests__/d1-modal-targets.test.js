// 0.5.2 D1 — modal spells with PER-MODE targets (Casualties of War).
//
// Reported live with a debug log: Casualties of War could only ever target
// ONE permanent — and only an artifact, because getEffectTargetSpec's removal
// fallback read the first bullet of the modal text and claimed the card as
// single-target removal. Modes were then asked at RESOLUTION (CR 601.2b wants
// them at cast), so when the one target died in response the whole spell
// fizzled before any mode was ever chosen.
//
// The shape now: modes are chosen at cast, each targeted mode collects its
// own target, the stack item carries { chosenModes, modeTargets,
// targetCardIds }, and resolution applies per mode — a mode whose target died
// is dropped (CR 608.2b), the rest still resolve.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { soleModalClause, modalTargetSpecs, modalChoiceRange } from '../abilities';
import { getEffectTargetSpec } from '../effects';
import { resolveScriptedItem } from '../resolution';
import { validateAiAction } from '../../services/aiValidation';

const CASUALTIES_TEXT = 'Choose one or more —\n• Destroy target artifact.\n• Destroy target creature.\n• Destroy target enchantment.\n• Destroy target land.\n• Destroy target planeswalker.';

const casualties = (over = {}) => ({
  instanceId: 'player_cow1', owner: 'player', name: 'Casualties of War',
  typeLine: 'Sorcery', manaCost: '{2}{B}{B}{G}{G}', cmc: 6,
  rulesText: CASUALTIES_TEXT, ...over
});

const perm = (id, name, typeLine, over = {}) => ({
  instanceId: id, owner: 'ai', name, typeLine,
  rulesText: '', counters: {}, tapped: false, ...over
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

describe('D1 — the spec over-claim is gone', () => {
  it('compiles as a sole modal with five parsed modes, choose any', () => {
    const modal = soleModalClause(casualties());
    expect(modal).toBeTruthy();
    expect(modal.modes).toHaveLength(5);
    expect(modal.choose).toBe('any');
    expect(modalChoiceRange(modal, baseState(), 'player')).toEqual({ min: 1, max: 5 });
  });

  it('getEffectTargetSpec declines the modal card instead of claiming bullet one', () => {
    // The old fallback produced an ARTIFACT-ONLY single-target spec — the
    // player could not aim the spell at a creature or land at all.
    expect(getEffectTargetSpec(casualties())).toBeNull();
  });

  it('modalTargetSpecs gives each mode its own type filter', () => {
    const specs = modalTargetSpecs(casualties());
    expect(specs).toHaveLength(5);
    const bear = perm('b1', 'Bear', 'Creature — Bear');
    const sphere = perm('s1', "Commander's Sphere", 'Artifact');
    expect(specs[0].legal(sphere)).toBe(true);   // artifact mode
    expect(specs[0].legal(bear)).toBe(false);
    expect(specs[1].legal(bear)).toBe(true);     // creature mode
    expect(specs[1].legal(sphere)).toBe(false);
  });
});

describe('D1 — resolution with cast-time modes (CR 608.2b per target)', () => {
  const sphere = () => perm('ai_sphere1', "Commander's Sphere", 'Artifact');
  const bear = () => perm('ai_bear1', 'Bear', 'Creature — Bear', { power: 2, toughness: 2 });

  const itemFor = (state, targets) => ({
    instanceId: 'stack_cow1',
    card: casualties(),
    controller: 'player',
    chosenModes: targets.map(t => t.mode),
    modeTargets: targets,
    targetCardIds: targets.map(t => t.targetId),
    targetCardId: targets[0]?.targetId || null,
    countered: false
  });

  it('destroys BOTH targets when both are still legal', () => {
    const state = baseState({ aiBattlefield: [sphere(), bear()] });
    const item = itemFor(state, [
      { mode: 0, targetId: 'ai_sphere1' },
      { mode: 1, targetId: 'ai_bear1' }
    ]);
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.aiGraveyard.map(c => c.name).sort()).toEqual(['Bear', "Commander's Sphere"]);
    expect(res.state.playerGraveyard.map(c => c.name)).toContain('Casualties of War');
  });

  it('THE REPORTED GAME: one target sacrificed in response — the other STILL dies', () => {
    // The Sphere is gone (sacrificed); the Bear must still be destroyed and
    // the spell must NOT log a whole-spell fizzle.
    const state = baseState({ aiBattlefield: [bear()] });
    const item = itemFor(state, [
      { mode: 0, targetId: 'ai_sphere1' },   // no longer on the battlefield
      { mode: 1, targetId: 'ai_bear1' }
    ]);
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiGraveyard.map(c => c.name)).toContain('Bear');
    const log = res.state.logHistory.join('\n');
    expect(log).not.toMatch(/resolves with no legal targets/);
    expect(log).toMatch(/loses its target and is skipped/);
  });

  it('fizzles the WHOLE spell only when every target is gone', () => {
    const state = baseState();
    const item = itemFor(state, [
      { mode: 0, targetId: 'ai_sphere1' },
      { mode: 1, targetId: 'ai_bear1' }
    ]);
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.logHistory.join('\n')).toMatch(/resolves with no legal targets/);
    expect(res.state.playerGraveyard.map(c => c.name)).toContain('Casualties of War');
  });

  it('a mode never hits a target of the wrong type (the shared-target twin)', () => {
    // Only the CREATURE mode is chosen, aimed (illegally, by a stale id
    // handed to resolution) at an artifact: the mode must drop, not destroy.
    const state = baseState({ aiBattlefield: [sphere()] });
    const item = itemFor(state, [{ mode: 1, targetId: 'ai_sphere1' }]);
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield.map(c => c.name)).toContain("Commander's Sphere");
  });

  it('an untargeted legacy item (no chosenModes) still gets the resolution-time request', () => {
    const item = {
      instanceId: 'stack_cow2', card: casualties(), controller: 'player',
      targetCardId: null, countered: false
    };
    const res = resolveScriptedItem(baseState({ stack: [item] }), item, {});
    expect(res.handled).toBe(true);
    expect(res.requests?.[0]).toMatchObject({ type: 'modal', min: 1, max: 5 });
  });

  it('a modeless AI item aims each mode at its OWN target, once each (no five-times-one-Sphere)', () => {
    // The old heuristic gave every chosen mode one shared targetId; probes
    // showed the same Commander's Sphere "destroyed" five times.
    const mySphere = perm('p_sphere2', "Commander's Sphere", 'Artifact', { owner: 'player' });
    const myBear = perm('p_bear2', 'Bear', 'Creature — Bear', { owner: 'player' });
    const state = baseState({ playerBattlefield: [mySphere, myBear] });
    const item = {
      instanceId: 'stack_cow3',
      card: casualties({ instanceId: 'ai_cow2', owner: 'ai' }),
      controller: 'ai', targetCardId: null, countered: false
    };
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield).toHaveLength(0);
    expect(res.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Bear', "Commander's Sphere"]);
    const moves = res.state.logHistory.filter(l => /moves to PLAYER's graveyard/.test(l));
    expect(moves).toHaveLength(2);
  });
});

describe('D1 — the AI cast is validated, never repaired', () => {
  const stateWith = (field) => baseState({
    aiHand: [casualties({ instanceId: 'ai_cow1', owner: 'ai' })],
    playerBattlefield: field,
    currentPhase: 'main1', activePlayer: 'ai'
  });
  const sphere = () => perm('p_sphere1', "Commander's Sphere", 'Artifact', { owner: 'player' });
  const bear = () => perm('p_bear1', 'Bear', 'Creature — Bear', { owner: 'player' });

  it('accepts a legal two-mode cast with matched targets', () => {
    const res = validateAiAction(stateWith([sphere(), bear()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [0, 1], targetCardIds: ['p_sphere1', 'p_bear1']
    });
    expect(res.ok).toBe(true);
  });

  it('rejects a target that fails its mode type', () => {
    const res = validateAiAction(stateWith([sphere(), bear()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [1], targetCardIds: ['p_sphere1']   // creature mode at an artifact
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/not a legal target/);
  });

  it('rejects a target count that does not match the targeted modes', () => {
    const res = validateAiAction(stateWith([sphere(), bear()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [0, 1], targetCardIds: ['p_sphere1']
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/need a target/);
  });

  it('rejects out-of-range or duplicate mode indices', () => {
    const dup = validateAiAction(stateWith([sphere()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [0, 0], targetCardIds: ['p_sphere1', 'p_sphere1']
    });
    expect(dup.ok).toBe(false);
    const oob = validateAiAction(stateWith([sphere()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [7], targetCardIds: ['p_sphere1']
    });
    expect(oob.ok).toBe(false);
  });

  it('rejects the same permanent as the target of two modes (CR 601.2c)', () => {
    const artCreature = perm('p_ac1', 'Filigree Familiar', 'Artifact Creature — Fox', { owner: 'player' });
    const res = validateAiAction(stateWith([artCreature]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [0, 1], targetCardIds: ['p_ac1', 'p_ac1']
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/same permanent/);
  });

  it('strips a stray scalar targetCardId from a validated modal cast', () => {
    const res = validateAiAction(stateWith([sphere()]), {
      type: 'CAST_SPELL', cardId: 'ai_cow1',
      chosenModes: [0], targetCardIds: ['p_sphere1'],
      targetCardId: 'some_bogus_id'
    });
    expect(res.ok).toBe(true);
    expect(res.action.targetCardId).toBeNull();
  });

  it('rejects chosenModes on a non-modal card', () => {
    const state = baseState({
      aiHand: [{ instanceId: 'ai_bolt1', owner: 'ai', name: 'Murder', typeLine: 'Instant', manaCost: '{1}{B}{B}', rulesText: 'Destroy target creature.' }],
      playerBattlefield: [bear()],
      currentPhase: 'main1', activePlayer: 'ai'
    });
    const res = validateAiAction(state, {
      type: 'CAST_SPELL', cardId: 'ai_bolt1',
      chosenModes: [0], targetCardIds: ['p_bear1']
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/not a modal spell/);
  });
});
