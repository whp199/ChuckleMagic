// 0.7.19 adversarial review — the blink family's nine confirmed findings,
// pinned. The clause reader (blinkClauseFor) must read THE blink sentence of
// the clause the wrapper serves, and everything unreadable must resolve as
// the pre-0.7.19 no-op rather than widening into a real action.
//
// Every oracle string is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { matchEffect, getEffectTargetSpec } from '../effects';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { progressPhase } from '../../services/gameEngine';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: over.instanceId || `bf_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText, manaCost: '',
  power: over.power ?? '2', toughness: over.toughness ?? '2',
  counters: 0, tapped: false, cmc: 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'end',
  activePlayer: 'ai', turnNumber: 5,
  ...over
});

const TELEPORTATION_CIRCLE = "At the beginning of your end step, exile up to one target artifact or creature you control, then return that card to the battlefield under its owner's control.";
const SOULHERDER = "Whenever one or more creatures leave the battlefield, put a +1/+1 counter on this creature.\nAt the beginning of your end step, you may exile another target creature you control, then return that card to the battlefield under its owner's control.";
const AIRBENDER = "Whenever a creature you control enters, you may put a quest counter on this enchantment.\nAt the beginning of your end step, if this enchantment has four or more quest counters on it, exile up to one target creature you control, then return it to the battlefield under its owner's control.";

const endStepWrapper = (side, battlefield, name) => {
  const state = baseState({ [`${side}Battlefield`]: battlefield, activePlayer: side });
  const res = emitEvent(state, { type: 'endStep', controller: side }, {});
  const item = (res.state.stack || []).find(s => s.card?.originalCard?.name === name);
  return { state: res.state, item };
};

describe("'you control' with a two-word noun phrase narrows instead of widening", () => {
  it("the AI's Teleportation Circle never blinks the player's creature", () => {
    const circle = card('Teleportation Circle', 'Enchantment', TELEPORTATION_CIRCLE,
      { owner: 'ai', power: null, toughness: null, instanceId: 'bf_circle' });
    const golem = card('Golem', 'Artifact Creature — Golem', '', { owner: 'ai', instanceId: 'bf_golem' });
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { instanceId: 'bf_pbear' });
    const { state, item } = endStepWrapper('ai', [circle, golem], 'Teleportation Circle');
    expect(item).toBeTruthy();
    const withPlayer = { ...state, playerBattlefield: [bear] };
    const out = resolveScriptedItem(withPlayer, item, {});
    expect(out.handled).toBe(true);
    const log = out.state.logHistory.join('\n');
    expect(log).not.toMatch(/blinks "Grizzly Bears"/);
    expect(log).toMatch(/blinks "Golem"/);
  });

  it('the spec knows both the side and the type disjunction', () => {
    const circle = card('Teleportation Circle', 'Enchantment', TELEPORTATION_CIRCLE,
      { power: null, toughness: null });
    const { item } = endStepWrapper('player', [circle], 'Teleportation Circle');
    const spec = getEffectTargetSpec(item.card);
    expect(spec.side).toBe('own');
    expect(spec.legal(card('Rock', 'Artifact', ''))).toBe(true);
    expect(spec.legal(card('Aura', 'Enchantment', ''))).toBe(false);
  });
});

describe('unreadable clauses resolve as the honest no-op, never a wrong action', () => {
  it('Soulherder (two trigger clauses, unstamped wrapper) does not self-blink', () => {
    const soulherder = card('Soulherder', 'Creature — Spirit Cleric', SOULHERDER,
      { owner: 'ai', instanceId: 'bf_soul' });
    const { state, item } = endStepWrapper('ai', [soulherder], 'Soulherder');
    expect(item).toBeTruthy();
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    const log = out.state.logHistory.join('\n');
    expect(log).not.toMatch(/blinks "Soulherder"/);
    expect(log).toMatch(/no target to blink/);
  });

  it("Airbender Ascension's quest-counter intervening-if is not walked past", () => {
    const asc = card('Airbender Ascension', 'Enchantment', AIRBENDER,
      { owner: 'ai', power: null, toughness: null, instanceId: 'bf_asc' });
    const bear = card('Grizzly Bears', 'Creature — Bear', '', { owner: 'ai', instanceId: 'bf_abear' });
    const { state, item } = endStepWrapper('ai', [asc, bear], 'Airbender Ascension');
    if (!item) return; // routed off the family entirely — equally safe
    const out = resolveScriptedItem(state, item, {});
    expect(out.handled).toBe(true);
    expect(out.state.logHistory.join('\n')).not.toMatch(/blinks/);
  });
});

describe('the return goes to the OWNER, not the current controller', () => {
  it("Y'shtola blinking a stolen creature sends it home", () => {
    const yshtola = card("Y'shtola Rhul", 'Legendary Creature — Cat Druid',
      "At the beginning of your end step, exile target creature you control, then return it to the battlefield under its owner's control. Then if it's the first end step of the turn, there is an additional end step after this step.",
      { instanceId: 'bf_ysh' });
    const stolen = card('Stolen Dragon', 'Creature — Dragon', '',
      { owner: 'ai', instanceId: 'bf_stolen', controlUntilEndOfTurn: true });
    const { state, item } = endStepWrapper('player', [yshtola, stolen], "Y'shtola Rhul");
    const out = resolveScriptedItem(state,
      { ...item, targetCardId: 'bf_stolen' }, {});
    expect(out.handled).toBe(true);
    expect(out.state.aiBattlefield.some(c => c.instanceId === 'bf_stolen')).toBe(true);
    expect(out.state.playerBattlefield.some(c => c.instanceId === 'bf_stolen')).toBe(false);
  });
});

describe('the additional end step empties mana pools (CR 500.4)', () => {
  it('floated mana does not survive into the extra end step', () => {
    const state = baseState({
      currentPhase: 'end', activePlayer: 'player', extraEndSteps: 1,
      playerManaPool: { W: 0, U: 3, B: 0, R: 0, G: 0, C: 0 },
      playerBattlefield: [card('Island', 'Basic Land — Island', '', { floatingFrom: 'U', power: null, toughness: null })]
    });
    const after = progressPhase(state);
    expect(after.currentPhase).toBe('end');
    expect(after.playerManaPool.U).toBe(0);
    expect(after.playerBattlefield[0].floatingFrom).toBeUndefined();
  });
});

describe('a dead replacement source stops replacing (combat, CR 510 steps)', () => {
  it('Gisela killed by first-strike deathtouch stops halving normal-step damage', async () => {
    const { resolveCombatSide } = await import('../../services/combat');
    const { collectReplacements } = await import('../replacements');
    const gisela = card('Gisela, Blade of Goldnight', 'Legendary Creature — Angel',
      'Flying, first strike\nIf a source would deal damage to an opponent or a permanent an opponent controls, that source deals double that damage to that player or permanent instead.\nIf a source would deal damage to you or a permanent you control, prevent half that damage, rounded up.',
      { owner: 'ai', instanceId: 'bf_gisela', power: '5', toughness: '5' });
    const assassin = card('Assassin', 'Creature — Human Assassin', 'First strike, deathtouch',
      { instanceId: 'bf_assassin', power: '3', toughness: '3', attacking: true, blockedBy: [] });
    const bruiser = card('Bruiser', 'Creature — Beast', '',
      { instanceId: 'bf_bruiser', power: '5', toughness: '5', attacking: true, blockedBy: [] });
    const state = baseState({ aiBattlefield: [{ ...gisela, blocking: 'bf_assassin' }] });
    const reps = collectReplacements(state).filter(r => r.event === 'damage');
    const combat = resolveCombatSide({
      attackers: [{ ...assassin, blockedBy: ['bf_gisela'] }, bruiser],
      defenders: [{ ...gisela }],
      statics: null,
      attackerSide: 'player', defenderSide: 'ai', damageReplacements: reps
    });
    // Gisela dies to the first-strike deathtouch; the unblocked 5/5's
    // normal-step damage must land at full value, not halved by a corpse.
    expect(combat.deadDefenders).toContain('bf_gisela');
    expect(combat.damageToDefender).toBe(5);
  });
});
