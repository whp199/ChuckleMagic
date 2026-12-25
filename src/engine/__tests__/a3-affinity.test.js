// 0.4.4 A3 — a cost reduction printed on the SPELL ITSELF.
//
// Reported live with a debug log: the validator blocked the AI casting Emry,
// Lurker of the Loch four times —
//
//   [Validator] Blocked AI casting "Emry, Lurker of the Loch":
//               Not enough mana for {2}{U}.
//      ai board: ["Vault of Whispers (T)", "Island (T)"]
//
// Vault of Whispers is an ARTIFACT land. Emry has affinity for artifacts, so
// it cost {1}{U} and the AI had exactly two mana. The cost-modifier layer has
// existed since 0.3.1 S4 but scans permanents on the two battlefields, and a
// spell being cast is in hand — so a reduction printed on the spell was never
// looked at by anything.

import { describe, it, expect } from 'vitest';
import { selfCostReductionFor, effectiveCost, costAdjustmentFor } from '../statics';
import { parseManaCost } from '../../services/rules';

const EMRY = 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen Emry enters, mill four cards.';

const emry = () => ({
  instanceId: 'ai_s1', owner: 'ai', name: 'Emry, Lurker of the Loch',
  typeLine: 'Legendary Creature — Merfolk Wizard', manaCost: '{2}{U}', rulesText: EMRY
});

const perm = (name, typeLine) => ({ instanceId: name, name, typeLine, counters: {} });

const state = (over = {}) => ({ playerBattlefield: [], aiBattlefield: [], ...over });

describe('the reported game', () => {
  it('Vault of Whispers is an artifact land and reduces Emry by one', () => {
    const s = state({ aiBattlefield: [
      perm('Vault of Whispers', 'Artifact Land'),
      perm('Island', 'Basic Land — Island')
    ] });
    expect(selfCostReductionFor(emry(), s, 'ai')).toBe(-1);
    expect(effectiveCost(emry(), parseManaCost('{2}{U}'), s, 'ai'))
      .toMatchObject({ generic: 1, pips: expect.objectContaining({ U: 1 }) });
  });

  it('scales with the number of artifacts', () => {
    const arts = (n) => Array.from({ length: n }, (_, i) => perm(`A${i}`, 'Artifact'));
    // `-n || 0` because -1 * 0 is -0 in JS, and the function deliberately
    // normalises it so a "-0" discount cannot reach a log or a cost display.
    [0, 1, 2, 5].forEach(n => {
      expect(selfCostReductionFor(emry(), state({ aiBattlefield: arts(n) }), 'ai')).toBe(-n || 0);
    });
  });

  it('floors the generic at zero rather than going negative', () => {
    const arts = Array.from({ length: 9 }, (_, i) => perm(`A${i}`, 'Artifact'));
    const cost = effectiveCost(emry(), parseManaCost('{2}{U}'), state({ aiBattlefield: arts }), 'ai');
    expect(cost.generic).toBe(0);
    // The coloured pip is never discounted away.
    expect(cost.pips.U).toBe(1);
  });

  it('counts only the caster\'s own permanents', () => {
    const s = state({ playerBattlefield: [perm('Mox', 'Artifact')], aiBattlefield: [] });
    expect(selfCostReductionFor(emry(), s, 'ai')).toBe(0);
    expect(selfCostReductionFor(emry(), s, 'player')).toBe(-1);
  });
});

describe('the reminder-text spelling, which Scryfall also ships', () => {
  it('reads "This spell costs {N} less to cast for each …"', () => {
    const card = {
      name: 'Nonesuch', typeLine: 'Sorcery', manaCost: '{5}',
      rulesText: 'This spell costs {2} less to cast for each creature you control.'
    };
    const s = state({ aiBattlefield: [perm('A', 'Creature — Elf'), perm('B', 'Creature — Elf')] });
    expect(selfCostReductionFor(card, s, 'ai')).toBe(-4);
  });

  it('reads affinity for a basic land type', () => {
    const card = { name: 'X', typeLine: 'Artifact', manaCost: '{4}', rulesText: 'Affinity for Islands' };
    const s = state({ aiBattlefield: [
      perm('I1', 'Basic Land — Island'), perm('I2', 'Basic Land — Island'),
      perm('S1', 'Basic Land — Swamp')
    ] });
    expect(selfCostReductionFor(card, s, 'ai')).toBe(-2);
  });
});

describe('what it must NOT do', () => {
  it('counts nothing for an affinity noun it does not recognise', () => {
    // A discount the engine invents lets a spell be cast that could not
    // legally be paid for — the mirror image of the reported bug, and harder
    // to notice. Silence is the safe answer.
    const card = { name: 'X', typeLine: 'Artifact', manaCost: '{4}', rulesText: 'Affinity for Wobbles' };
    const s = state({ aiBattlefield: [perm('C', 'Artifact — Wobble')] });
    expect(selfCostReductionFor(card, s, 'ai')).toBe(0);
  });

  it('is zero for a card with no such text', () => {
    const plain = { name: 'Bear', typeLine: 'Creature', manaCost: '{1}{G}', rulesText: '' };
    expect(selfCostReductionFor(plain, state(), 'ai')).toBe(0);
    expect(selfCostReductionFor(null, state(), 'ai')).toBe(0);
  });

  it('does not disturb the board-side cost layer it sits beside', () => {
    // 0.3.1 S4's modifiers still apply, and the two ADD rather than one
    // replacing the other.
    const s = state({ aiBattlefield: [
      perm('Vault of Whispers', 'Artifact Land'),
      { ...perm('Etherium Sculptor', 'Artifact Creature'), rulesText: 'Artifact spells you cast cost {1} less to cast.' }
    ] });
    const artifactSpell = {
      name: 'Thing', typeLine: 'Artifact', manaCost: '{4}',
      rulesText: 'Affinity for artifacts'
    };
    // two artifacts out: -2 from affinity, -1 from the Sculptor
    expect(selfCostReductionFor(artifactSpell, s, 'ai')).toBe(-2);
    expect(costAdjustmentFor(artifactSpell, s, 'ai')).toBe(-1);
    expect(effectiveCost(artifactSpell, parseManaCost('{4}'), s, 'ai').generic).toBe(1);
  });
});
