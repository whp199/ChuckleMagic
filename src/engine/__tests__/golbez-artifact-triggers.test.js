// Golbez, Crystal Collector — three independent gates, all reported in one
// live game (debug-2026-09-01T02-55-31-251Z):
//
//   1. "Whenever an artifact you control enters, surveil 1." never fired.
//      observesEtb's article alternation `(?:a|an|...)` matched only the "a"
//      of "an", captured the noun "n artifact", and the word check ("n")
//      refused every type line ever printed.
//
//   2. Myr Battlesphere's four tokens were minted as plain
//      "Token Creature — Myr" — TOKEN_NOISE strips "artifact" from the
//      subtype and nothing carried it into the type line — so even a fixed
//      observer, and Golbez's own four/eight-artifact counts, could not see
//      them.
//
//   3. The end-step half resolved through the recursion-to-hand registry
//      entry, which never read "if you control four or more artifacts" at
//      all (CR 603.4's resolution-time re-check did not exist on that rung).

import { describe, it, expect } from 'vitest';
import { emitEvent } from '../events';
import { parseTokenSpec, toMutations, compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const GOLBEZ_TEXT = 'Whenever an artifact you control enters, surveil 1.\nAt the beginning of your end step, if you control four or more artifacts, return target creature card from your graveyard to your hand. Then if you control eight or more artifacts, each opponent loses life equal to that card\'s power.';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `gz_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '2', toughness: over.toughness ?? '3',
  counters: 0, tapped: false, cmc: 2, ...over
});

const golbez = (over = {}) => card('Golbez, Crystal Collector',
  'Legendary Creature — Human Wizard', GOLBEZ_TEXT, { instanceId: 'gz_golbez', ...over });

const artifact = (n) => card(`Trinket ${n}`, 'Artifact', '', { instanceId: `gz_art${n}`, power: null, toughness: null });

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'end',
  activePlayer: 'player', turnNumber: 4,
  ...over
});

describe('gate 1 — "an <type>" is a readable article', () => {
  it('fires Golbez when an artifact he watches enters', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '',
      { instanceId: 'gz_sphere', power: '4', toughness: '7' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez(), sphere] }),
      { type: 'etb', controller: 'player', subject: sphere }
    );
    expect(res.fired.length + res.stacked.length).toBeGreaterThan(0);
  });

  it('stays silent for an opponent\'s artifact ("you control")', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct', '',
      { instanceId: 'gz_sphere2', owner: 'ai', power: '4', toughness: '7' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez()], aiBattlefield: [sphere] }),
      { type: 'etb', controller: 'ai', subject: sphere }
    );
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });

  it('stays silent for a non-artifact creature entering', () => {
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'gz_bear' });
    const res = emitEvent(
      baseState({ playerBattlefield: [golbez(), bear] }),
      { type: 'etb', controller: 'player', subject: bear }
    );
    expect(res.fired).toEqual([]);
    expect(res.stacked).toEqual([]);
  });
});

describe('gate 2 — token type lines keep their card types', () => {
  it('parseTokenSpec carries "artifact" into an explicit type line', () => {
    const spec = parseTokenSpec('create four 1/1 colorless Myr artifact creature tokens');
    expect(spec).toBeTruthy();
    expect(spec.subtype).toBe('Myr');
    expect(spec.typeLine).toBe('Token Artifact Creature — Myr');
    expect(spec.amount).toBe(4);
  });

  it('a plain creature token gets no synthesized type line', () => {
    const spec = parseTokenSpec('create two 1/1 white Soldier creature tokens');
    expect(spec).toBeTruthy();
    expect(spec.typeLine).toBeUndefined();
  });

  it('predefined artifact tokens are untouched', () => {
    const spec = parseTokenSpec('create two Treasure tokens');
    expect(spec.typeLine).toBe('Token Artifact — Treasure');
  });

  it('the CREATE_TOKEN mutation carries the artifact type line', () => {
    const sphere = card('Myr Battlesphere', 'Artifact Creature — Myr Construct',
      'When this creature enters, create four 1/1 colorless Myr artifact creature tokens.',
      { instanceId: 'gz_sphere3', power: '4', toughness: '7' });
    const ability = compileAbilities(sphere).find(a => (a.effects || []).some(e => e.kind === 'token'));
    expect(ability).toBeDefined();
    const muts = toMutations(ability, { controller: 'player', sourceCard: sphere, state: baseState() });
    const tok = muts.find(m => m.type === 'CREATE_TOKEN');
    expect(tok.typeLine).toBe('Token Artifact Creature — Myr');
  });
});

describe('gate 3 — the end-step return reads its intervening-if', () => {
  // Build the stacked wrapper the way the game does: the endStep scan.
  const stackedEndStep = (extraBattlefield, graveyard) => {
    const state = baseState({
      playerBattlefield: [golbez(), ...extraBattlefield],
      playerGraveyard: graveyard
    });
    const res = emitEvent(state, { type: 'endStep', controller: 'player' }, {});
    const item = (res.state.stack || []).find(s => s.card?.originalCard?.name === 'Golbez, Crystal Collector');
    expect(item).toBeTruthy();
    return { state: res.state, item };
  };

  const deadCreature = card('Fallen Myr', 'Artifact Creature — Myr', '',
    { instanceId: 'gz_dead', power: '1', toughness: '1' });

  it('with three artifacts: condition not met, no pick, no return', () => {
    const { state, item } = stackedEndStep([artifact(1), artifact(2), artifact(3)], [deadCreature]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
    const log = (out.state.logHistory || []).join('\n');
    expect(log).toMatch(/condition not met \(4\+ artifact\)/);
  });

  it('with four artifacts and a creature in the graveyard: the pick opens', () => {
    const { state, item } = stackedEndStep(
      [artifact(1), artifact(2), artifact(3), artifact(4)], [deadCreature]);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests?.[0]?.type).toBe('graveyardPick');
  });

  it('with four artifacts and an empty graveyard: the honest no-creature line', () => {
    const { state, item } = stackedEndStep(
      [artifact(1), artifact(2), artifact(3), artifact(4)], []);
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.requests).toBeUndefined();
  });
});
