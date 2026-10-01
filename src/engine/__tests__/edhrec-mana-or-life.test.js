// EDHREC top-1000 — the mana-or-life additional cost: "As an additional cost
// to cast this spell, pay 5 life or pay {2}." (Redirect Lightning). The "or"
// is the printed cost CHOICE the cast flow already asks for Bitter Triumph;
// what was missing was a branch that is MORE MANA. The chosen mana is folded
// into the spell's cost before the reducers, as kicker is (CR 601.2f), on the
// player's path, the AI executor's and the practice planner's; the life
// branch is charged as any life cost; the choice itself is announced with the
// cast and validated, never repaired.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, additionalCastCosts, additionalCastManaCost, additionalCastCostOptions, validateAdditionalCastPayment } from '../abilities';
import { soleChangeTarget } from '../changeTargetSpec';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyResponse } from '../../services/dummyAi';
import { resolveScriptedItem } from '../resolution';
import { viewFor, fromView, swapAction } from '../mirror';
import '../abilityTriggers';
import { twoSeatState, fourSeatState, bear, basic, spellItem, murder, redirectLightning, top } from './deckd.fixture';

const REDIRECT = 'ai_redirectl';
const lands = (owner) => [basic(owner, 'm1', 'Mountain', 'R'), basic(owner, 's1', 'Swamp', 'B'), basic(owner, 's2', 'Swamp', 'B')];
const tappedNames = (cards) => (cards || []).filter(c => c.tapped).map(c => c.name).sort();
const logs = (s) => (s.logHistory || []).join('\n');

/** Two seats: the human's Murder aims at the AI's bear; the AI holds Redirect Lightning and three lands. */
const setup = (over = {}) => {
  const s = twoSeatState();
  s.activePlayer = 'player'; s.priorityPlayer = 'ai'; s.currentPhase = 'main1';
  s.aiHand = [redirectLightning('ai')];
  s.aiBattlefield = [bear('ai', 'mine'), ...lands('ai')];
  s.playerBattlefield = [bear('player', 'theirs')];
  s.stack = [spellItem(murder('player'), 'player', { targetCardId: 'ai_mine' })];
  return { ...s, ...over };
};
const action = (choices, over = {}) => ({ type: 'CAST_SPELL', cardId: REDIRECT, targetCardId: 'stack_player_murder',
  ...(choices ? { additionalCostChoices: choices } : {}), ...over });
// 0.51.0 fix pass 2 — a refusal comes back as the result's `notes` (never the public log).
const cast = (s, a) => { const r = applyAiAction(s, a); return { state: r.state, logs: [...(r.logs || []), ...(r.notes || [])].join('\n') + '\n' + logs(r.state) }; };

describe('the compiler', () => {
  it('reads "pay 5 life or pay {2}" as a two-branch cost choice whose second branch is mana', () => {
    const card = redirectLightning('player');
    const [cost, spell] = compileAbilities(card);
    expect(cost).toMatchObject({ kind: 'additionalCost', confidence: 'exact', effects: [] });
    expect(cost.costs).toEqual([{ kind: 'choice', labels: ['Pay 5 life', 'Pay {2}'],
      options: [[{ kind: 'life', amount: 5 }], [{ kind: 'mana', cost: expect.objectContaining({ generic: 2, x: 0 }) }]] }]);
    expect(spell).toMatchObject({ kind: 'spell', effects: [{ kind: 'changeTarget', mode: 'single', allowAbilities: true }] });
    // The spell rung sees only what the spell does.
    expect(compiledSpellEffects(card)).toHaveLength(1);
    expect(soleChangeTarget(compiledSpellEffects(card)).atom.kind).toBe('changeTarget');
  });

  it('the chosen branch is the cost: the life as a life atom, the mana as extra mana', () => {
    const card = redirectLightning('player');
    expect(additionalCastCosts(card, {}, 'player', [0])).toEqual([{ kind: 'life', amount: 5 }]);
    expect(additionalCastCosts(card, {}, 'player', [1])).toMatchObject([{ kind: 'mana' }]);
    expect(additionalCastManaCost(card, {}, 'player', [1])).toMatchObject({ generic: 2, pips: { R: 0, B: 0 } });
    expect(additionalCastManaCost(card, {}, 'player', [0])).toBeNull();
    expect(additionalCastManaCost(bear('player'), {}, 'player', null)).toBeNull();
  });

  it('offers both options with their price, and withdraws the life when the caster cannot spare it', () => {
    const card = redirectLightning('player');
    const s = setup();
    const [group] = additionalCastCostOptions(card, s, 'player');
    expect(group.options.map(o => [o.label, o.available, o.lifeCost, o.manaCost])).toEqual([['Pay 5 life', true, 5, null], ['Pay {2}', true, 0, '{2}']]);
    const poor = additionalCastCostOptions(card, { ...s, playerLife: 3 }, 'player')[0];
    expect(poor.options.map(o => o.available)).toEqual([false, true]);
    expect(poor.options[0].reason).toMatch(/5 life/);
  });
});

describe('the AI executor', () => {
  it('pays {2} more when the mana branch is chosen: three lands tapped, no life, and the redirect resolves', () => {
    const before = setup();
    expect(validateAiAction(before, action([1])).ok).toBe(true);
    const { state: s, logs: text } = cast(before, action([1]));
    expect(s.stack).toHaveLength(2);
    expect(top(s).card.name).toBe('Redirect Lightning');
    expect(top(s).targetCardId).toBe('stack_player_murder');
    expect(tappedNames(s.aiBattlefield)).toEqual(['Mountain', 'Swamp', 'Swamp']);
    expect(s.aiLife).toBe(40);
    expect(text).toMatch(/\[Mana\] AI taps .* to pay \{2\}\{R\}\./);
    expect(text).not.toMatch(/pays 5 life/);
    const done = resolveScriptedItem(s, top(s), {});
    expect(done.handled).toBe(true);
    expect(done.state.stack.map(i => i.card.name)).toEqual(['Murder']);
    expect(done.state.stack[0].targetCardId).toBe('player_theirs');
  });

  it('pays the life when the life branch is chosen: one land tapped for {R}, five life gone', () => {
    const before = setup();
    expect(validateAiAction(before, action([0])).ok).toBe(true);
    const { state: s, logs: text } = cast(before, action([0]));
    expect(s.stack).toHaveLength(2);
    expect(tappedNames(s.aiBattlefield)).toEqual(['Mountain']);
    expect(s.aiLife).toBe(35);
    expect(text).toMatch(/\[Cost\] AI pays 5 life as an additional cost\./);
  });

  it('refuses the mana branch when the mana is not there, with nothing paid', () => {
    const before = setup({ aiBattlefield: [bear('ai', 'mine'), basic('ai', 'm1', 'Mountain', 'R')] });
    const { state: s, logs: text } = cast(before, action([1]));
    expect(s.stack).toHaveLength(1);
    expect(tappedNames(s.aiBattlefield)).toEqual([]);
    expect(s.aiLife).toBe(40);
    expect(s.aiHand.map(c => c.name)).toEqual(['Redirect Lightning']);
    expect(text).toMatch(/\[Validator\] Blocked AI casting "Redirect Lightning"/);
  });

  it('refuses the life branch below five life, a missing choice, and a choice that is not printed', () => {
    const poor = setup({ aiLife: 4 });
    expect(validateAiAction(poor, action([0])).ok).toBe(false);
    expect(cast(poor, action([0])).state.stack).toHaveLength(1);
    expect(validateAiAction(setup(), action(null))).toMatchObject({ ok: false, reason: expect.stringMatching(/Choose one valid option/) });
    expect(validateAiAction(setup(), action([2])).ok).toBe(false);
    expect(validateAdditionalCastPayment(redirectLightning('ai'), setup(), 'ai', { additionalCostChoices: [1] }).ok).toBe(true);
    expect(validateAdditionalCastPayment(redirectLightning('ai'), setup(), 'ai', {}).ok).toBe(false);
  });
});

describe('the practice seat', () => {
  const redirectAction = (s) => (generateDummyResponse(s).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === REDIRECT);

  it('announces the mana branch when it can pay it', () => {
    const a = redirectAction(setup());
    expect(a).toMatchObject({ targetCardId: 'stack_player_murder', additionalCostChoices: [1] });
  });

  it('announces the life branch when the mana is short and the life is not', () => {
    const a = redirectAction(setup({ aiBattlefield: [bear('ai', 'mine'), basic('ai', 'm1', 'Mountain', 'R')] }));
    expect(a).toMatchObject({ additionalCostChoices: [0] });
  });

  it('keeps the spell when it can pay neither branch', () => {
    expect(redirectAction(setup({ aiBattlefield: [bear('ai', 'mine'), basic('ai', 'm1', 'Mountain', 'R')], aiLife: 5 }))).toBeUndefined();
    expect(redirectAction(setup({ aiBattlefield: [bear('ai', 'mine'), basic('ai', 'm1', 'Mountain', 'R')], aiLife: 4 }))).toBeUndefined();
  });

  it('its announced cast is one the executor accepts', () => {
    const s = setup();
    const a = redirectAction(s);
    const { state: after } = cast(s, a);
    expect(after.stack).toHaveLength(2);
    expect(tappedNames(after.aiBattlefield)).toEqual(['Mountain', 'Swamp', 'Swamp']);
  });
});

describe('at four seats', () => {
  it('a third seat pays the chosen branch itself, through the seat transposition', () => {
    const s = fourSeatState();
    s.activePlayer = 'ai3'; s.priorityPlayer = 'ai2';
    s.ai2Hand = [redirectLightning('ai2')];
    s.ai2Battlefield = [bear('ai2', 'mine'), ...lands('ai2')];
    s.playerBattlefield = [bear('player', 'theirs')];
    s.stack = [spellItem(murder('ai3'), 'ai3', { targetCardId: 'ai2_mine' })];
    const a = { type: 'CAST_SPELL', cardId: 'ai2_redirectl', targetCardId: 'stack_ai3_murder', additionalCostChoices: [1] };
    expect(validateAiAction(viewFor(s, 'ai2'), swapAction(a, 'ai2', 'ai')).ok).toBe(true);
    const after = fromView(applyAiAction(viewFor(s, 'ai2'), swapAction(a, 'ai2', 'ai')).state, 'ai2');
    expect(after.stack).toHaveLength(2);
    expect(top(after).controller).toBe('ai2');
    expect(tappedNames(after.ai2Battlefield)).toEqual(['Mountain', 'Swamp', 'Swamp']);
    expect(after.ai2Life).toBe(40);
    expect(after.ai3Life).toBe(40);
  });
});
