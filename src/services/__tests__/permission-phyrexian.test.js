import { describe, expect, it } from 'vitest';
import { addCosts, formatManaCost, parseManaCost, repeatCost, solveManaPayment, totalManaCost } from '../rules';
import { castCostUnderPermission } from '../../engine/abilities';
import { applyAiAction } from '../../engine/aiExecutor';
import { applyTapPlanSacrifices } from '../../engine/mutations';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { fromView, viewFor } from '../../engine/mirror';
import { podState, preconCard, seats } from '../../engine/__tests__/precon-helpers';

// The real printed spell used by the existing S14 Phyrexian regression.
const probe = (extra = {}) => ({ instanceId: 'ai3_probe', owner: 'ai3', name: 'Gitaxian Probe',
  typeLine: 'Sorcery', manaCost: '{U/P}', cmc: 1,
  rulesText: "({U/P} can be paid with either {U} or 2 life.)\nLook at target player's hand.\nDraw a card.",
  castPermission: { by: 'ai', free: false, anyColor: true, anyType: true, sourceName: "Dead Man's Chest" }, ...extra });
const stateWith = (card = probe(), extra = {}) => ({ ...podState(), activePlayer: 'ai', priorityPlayer: 'ai',
  landsPlayedThisTurn: 1, ai3Exile: [card], ...extra });
const permittedCost = (text, permission = {}) => {
  const card = probe(); card.castPermission = { ...card.castPermission, ...permission };
  return castCostUnderPermission(card, stateWith(card), 'ai', parseManaCost(text));
};
const pay = (cost, pool = {}, ctx = {}) => solveManaPayment(cost, pool, [], 0, { life: 40, ...ctx });
const expectSpent = (payment, mana, life) => {
  expect(payment.ok, payment.reason).toBe(true);
  expect(payment.lifePaid).toBe(life);
  expect(Object.values(payment.poolSpend).reduce((sum, n) => sum + n, 0)).toBe(mana);
  expect(Object.values(payment.leftover).every(n => Number.isFinite(n) && n >= 0)).toBe(true);
};

describe('Phyrexian costs under exile mana permissions', () => {
  it.each([{ anyColor: true, anyType: false }, { anyColor: true, anyType: true }, { anyColor: false, anyType: true }])(
    'changes only the mana half under %j', permission => {
      const cost = permittedCost('{B/P}', permission);
      expect(totalManaCost(cost)).toBe(1);
      expect(formatManaCost(cost)).toBe('{B/P}');
      expectSpent(pay(cost, { R: 1 }), 1, 0);
      expectSpent(pay(cost), 0, 2);
    });

  it('does not mutate the original cost and remains stable when folded again or serialized', () => {
    const card = probe(), state = stateWith(card), original = parseManaCost('{1}{U/P}');
    const folded = castCostUnderPermission(card, state, 'ai', original);
    expect(original).toEqual(parseManaCost('{1}{U/P}'));
    expect(castCostUnderPermission(card, state, 'ai', folded)).toEqual(folded);
    expectSpent(pay(JSON.parse(JSON.stringify(folded)), { C: 2 }), 2, 0);
  });

  it('preserves Phyrexian choices when costs are added or repeated', () => {
    const cost = addCosts(permittedCost('{G/P}'), repeatCost(parseManaCost('{B/P}'), 2));
    expect(formatManaCost(cost)).toBe('{G/P}{B/P}{B/P}');
    expect(totalManaCost(cost)).toBe(3);
    expectSpent(pay(cost, { R: 1, B: 1 }), 2, 2);
  });

  it.each([['another controller', (card, state) => [card, state, 'ai2']],
    ['outside exile', (card, state) => [card, { ...state, ai3Exile: [], aiHand: [card] }, 'ai']],
    ['expired permission', (card, state) => [{ ...card, castPermission: { ...card.castPermission, expiresAfterTurn: 1 } }, state, 'ai']],
    ['no mana rider', (card, state) => [{ ...card, castPermission: { by: 'ai', free: false } }, state, 'ai']]])(
    'leaves printed payment unchanged for %s', (_label, setup) => {
      const card = probe(), original = parseManaCost('{U/P}');
      const folded = castCostUnderPermission(...setup(card, stateWith(card)), original);
      expect(folded).toBe(original);
      expectSpent(pay(folded, { R: 1 }), 0, 2);
    });

  it.each([[6, 0], [5, 2], [4, 4]])('pays a mixed six-symbol cost with %i mana and %i life', (mana, life) => {
    const cost = permittedCost('{1}{W}{C}{U/R}{B/P}{G/P}');
    expect(totalManaCost(cost)).toBe(6);
    expectSpent(pay(cost, { R: mana }), mana, life);
  });

  it('cannot replace mandatory generic, colored or colorless mana with life', () => {
    expect(pay(permittedCost('{1}{W}{C}{U/R}{B/P}{G/P}'), { R: 3 }).ok).toBe(false);
    const colored = permittedCost('{1}{W}{C}{U/R}{B/P}{G/P}', { anyType: false });
    expect(pay(colored, { R: 6 }).ok).toBe(false);
    expectSpent(pay(colored, { R: 3, C: 1 }), 4, 4);
  });

  it('preserves a colorless Phyrexian mana branch under any-color, and relaxes it under any-type', () => {
    expectSpent(pay(permittedCost('{C/P}', { anyType: false }), { R: 1 }), 0, 2);
    expectSpent(pay(permittedCost('{C/P}', { anyType: true }), { R: 1 }), 1, 0);
  });

  it('charges X once while allowing life for the remaining symbol', () => {
    const result = solveManaPayment(permittedCost('{X}{G/P}'), { R: 2 }, [], 2, { life: 40 });
    expectSpent(result, 2, 2);
  });

  it('considers all hybrid mana choices before paying life', () => {
    expectSpent(pay(parseManaCost('{W/U}{W/P}'), { U: 1, W: 1 }, { life: 2 }), 2, 0);
  });

  it('keeps source restrictions and correct excess-mana accounting', () => {
    const spell = probe(), cost = permittedCost('{U/P}');
    const ring = preconCard('Sol Ring', 'ai');
    const result = solveManaPayment(cost, {}, [ring], 0, { spell, life: 40 });
    expect(result).toMatchObject({ ok: true, lifePaid: 0, leftover: { C: 1 } });
    expect(result.tapPlan.map(tap => tap.instanceId)).toEqual([ring.instanceId]);
    const dragonOnly = { R: 1, lots: [{ id: 'restricted', mana: { R: 1 }, restriction: { dragonSpellsOrAbilities: true } }] };
    expectSpent(pay(cost, dragonOnly, { spell }), 0, 2);
  });
});

describe('Human Phyrexian payment choices', () => {
  it('can deliberately keep floating mana and pay life, or explicitly require mana', () => {
    const cost = permittedCost('{U/P}');
    expectSpent(pay(cost, { R: 1 }, { phyrexianChoices: ['life'] }), 0, 2);
    expectSpent(pay(cost, { R: 1 }, { phyrexianChoices: ['mana'] }), 1, 0);
    expect(pay(cost, {}, { phyrexianChoices: ['mana'] }).ok).toBe(false);
  });

  it('applies independent choices to multiple mana symbols', () => {
    const cost = permittedCost('{U/P}{B/P}{G/P}');
    expectSpent(pay(cost, { R: 3 }, { phyrexianChoices: ['life', 'mana', 'auto'] }), 2, 2);
    expectSpent(pay(parseManaCost('{G/P}{B/P}'), { G: 1, B: 1 }, { phyrexianChoices: ['life', 'mana'] }), 1, 2);
  });

  it('allows an explicit last-life payment while auto and AI preserve survival', () => {
    const cost = permittedCost('{U/P}{B/P}');
    expectSpent(pay(cost, {}, { life: 4, phyrexianChoices: ['life', 'life'] }), 0, 4);
    expect(pay(cost, {}, { life: 4 }).ok).toBe(false);
    expect(pay(cost, {}, { life: 4, phyrexianChoices: ['life', 'auto'] }).ok).toBe(false);
    expectSpent(pay(cost, { R: 1 }, { life: 2, phyrexianChoices: ['life', 'auto'] }), 1, 2);
  });

  it('refuses insufficient life and a locked life total even when explicitly selected', () => {
    const cost = permittedCost('{U/P}{B/P}');
    expect(pay(cost, {}, { life: 3, phyrexianChoices: ['life', 'life'] }).ok).toBe(false);
    expect(pay(cost, { R: 2 }, { lifeLocked: true, phyrexianChoices: ['life', 'mana'] }).ok).toBe(false);
    expectSpent(pay(cost, { R: 2 }, { lifeLocked: true }), 2, 0);
  });

  it.each([[], ['life', 'mana'], ['invalid'], [null]].map(choices => ({ choices })))('refuses malformed choice arrays: $choices', ({ choices }) => {
    expect(pay(permittedCost('{U/P}'), { R: 1 }, { phyrexianChoices: choices }).ok).toBe(false);
  });

  it('charges human payment life exactly once through the shared applier', () => {
    const solution = pay(permittedCost('{U/P}{B/P}'), { R: 1 }, { phyrexianChoices: ['mana', 'life'] });
    const state = stateWith();
    const after = applyTapPlanSacrifices(state, solution.tapPlan, 'player', { lifePaid: solution.lifePaid });
    expect(after.playerLife).toBe(38);
    expect(after.logHistory.filter(line => /pays 2 life for Phyrexian mana/.test(line))).toHaveLength(1);
  });
});

describe('AI casting consumes the same permitted Phyrexian payment', () => {
  const plannedCast = state => generateDummyActions(state).actions.find(action => action.type === 'CAST_SPELL');
  const cast = (state, action = plannedCast(state)) => {
    expect(action).toBeTruthy();
    const checked = validateAiAction(state, action);
    expect(checked.ok, checked.reason).toBe(true);
    const result = applyAiAction(state, action);
    expect(result.state.stack.some(item => item.card.instanceId === action.cardId)).toBe(true);
    expect(result.state.logHistory.some(line => /\[Validator\].*Blocked/.test(line))).toBe(false);
    expect(result.notes.some(line => /\[Validator\].*Blocked/.test(line))).toBe(false);   // 0.51.0 fix pass 2 — refusals are notes now
    return result.state;
  };

  it.each(seats)('%s spends one permitted mana without also charging life', side => {
    const card = probe(); card.castPermission.by = side;
    const state = stateWith(card, { activePlayer: side, priorityPlayer: side, [side + 'ManaPool']: { R: 1 } });
    const done = fromView(cast(viewFor(state, side)), side);
    expect(done[side + 'ManaPool'].R).toBe(0);
    expect(done[side + 'Life']).toBe(40);
    expect(done.ai3Exile).toEqual([]);
    expect(done.stack.at(-1).card.owner).toBe('ai3');
  });

  it('casts from exile for two life when mana is unavailable, but holds at two life', () => {
    expect(cast(stateWith()).aiLife).toBe(38);
    expect(plannedCast(stateWith(probe(), { aiLife: 2 }))).toBeUndefined();
  });

  it('a free permission waives the printed Phyrexian symbol entirely', () => {
    const card = probe(); card.castPermission.free = true;
    const done = cast(stateWith(card, { aiLife: 2 }));
    expect(done.aiLife).toBe(2);
    expect(done.logHistory.some(line => /pays .* life for Phyrexian mana/.test(line))).toBe(false);
  });

  it('keeps non-mana additional costs when the printed Phyrexian cost is waived', () => {
    // Synthetic cost-composition fixture: Dusk Mangler's tested additional
    // cost with a Phyrexian printed cost isolates alternative-cost assembly.
    const card = { ...preconCard('Dusk Mangler', 'ai3'), manaCost: '{U/P}',
      castPermission: { ...probe().castPermission, free: true } };
    const done = cast(stateWith(card));
    expect(done.aiLife).toBe(36);
  });

  it('applies the permission to later-added multikicker mana costs too', () => {
    const card = { instanceId: 'ai3_warcaller', owner: 'ai3', name: 'Joraga Warcaller',
      typeLine: 'Creature — Elf Warrior', manaCost: '{G}', cmc: 1, power: '1', toughness: '1',
      rulesText: 'Multikicker {1}{G}\nJoraga Warcaller enters with a +1/+1 counter on it for each time it was kicked.\nOther Elf creatures you control get +1/+1 for each +1/+1 counter on Joraga Warcaller.',
      castPermission: probe().castPermission };
    const done = cast(stateWith(card, { aiManaPool: { R: 5 } }));
    expect(done.aiManaPool.R).toBe(0);
    expect(done.stack.at(-1).card.timesKicked).toBe(2);
  });
});
