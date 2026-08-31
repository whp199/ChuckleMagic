// 0.4.2 Y4 — attack taxes (Propaganda, Ghostly Prison).
//
// Not a resolution prompt and not the compiler's business: a continuous
// ability that changes the declare-attackers step, charged per attacking
// creature, to the ATTACKING player, by a permanent the DEFENDER controls.
// That asymmetry is the whole card, and it is what separates this from the
// "unless that player pays" interventions despite the similar wording.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { attackTaxFor, attackTaxSources } from '../statics';
import { validateAiAction } from '../../services/aiValidation';

const TAX_TEXT = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";

const propaganda = (id = 'prop') => ({
  instanceId: id, name: 'Propaganda', typeLine: 'Enchantment',
  manaCost: '{2}{U}', rulesText: TAX_TEXT
});
const ghostlyPrison = (id = 'gp') => ({
  instanceId: id, name: 'Ghostly Prison', typeLine: 'Enchantment',
  manaCost: '{2}{W}', rulesText: TAX_TEXT
});
const bear = (id, side) => ({
  instanceId: id, owner: side, name: 'Grizzly Bears', typeLine: 'Creature — Bear',
  power: '2', toughness: '2', rulesText: '', tapped: false, summoningSickness: false
});
const island = (id, side) => ({
  instanceId: id, owner: side, name: 'Island', typeLine: 'Basic Land — Island',
  rulesText: '({T}: Add {U}.)', tapped: false
});

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  currentPhase: 'declareAttackers', activePlayer: 'ai', stack: [], logHistory: [],
  ...over
});

describe('Y4 — reading the tax off the board', () => {
  it('finds no tax on an empty board', () => {
    expect(attackTaxFor(state(), 'player')).toBe(0);
  });

  it('reads Propaganda and Ghostly Prison alike', () => {
    expect(attackTaxFor(state({ playerBattlefield: [propaganda()] }), 'player')).toBe(2);
    expect(attackTaxFor(state({ playerBattlefield: [ghostlyPrison()] }), 'player')).toBe(2);
  });

  it('stacks copies — two Propagandas is {4} per attacker', () => {
    const s = state({ playerBattlefield: [propaganda('a'), propaganda('b')] });
    expect(attackTaxFor(s, 'player')).toBe(4);
  });

  it('is asymmetric: it taxes attacks against its CONTROLLER only', () => {
    const s = state({ playerBattlefield: [propaganda()] });
    expect(attackTaxFor(s, 'player')).toBe(2);   // attacking the player costs
    expect(attackTaxFor(s, 'ai')).toBe(0);       // the player attacks freely
  });

  it('names its sources, for a refusal message worth reading', () => {
    const s = state({ playerBattlefield: [propaganda(), bear('b1', 'player')] });
    expect(attackTaxSources(s, 'player').map(c => c.name)).toEqual(['Propaganda']);
  });
});

describe('Y4 — the AI is bound by it too', () => {
  const attack = (cardId) => ({ type: 'DECLARE_ATTACK', cardId });

  it('lets the AI attack when it can pay', () => {
    const s = state({
      playerBattlefield: [propaganda()],
      aiBattlefield: [bear('ai_bear', 'ai'), island('ai_i1', 'ai'), island('ai_i2', 'ai')]
    });
    expect(validateAiAction(s, attack('ai_bear')).ok).toBe(true);
  });

  it('refuses the attack when it cannot — an AI that ignores Propaganda is cheating', () => {
    const s = state({
      playerBattlefield: [propaganda()],
      aiBattlefield: [bear('ai_bear', 'ai'), island('ai_i1', 'ai')]   // only {1} available
    });
    const res = validateAiAction(s, attack('ai_bear'));
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/attack tax/i);
  });

  it('still allows a free attack with no tax on the board', () => {
    const s = state({ aiBattlefield: [bear('ai_bear', 'ai')] });
    expect(validateAiAction(s, attack('ai_bear')).ok).toBe(true);
  });

  it('does not let the attacker pay for its own attack', () => {
    // The creature is about to tap to attack; it cannot also be a mana source
    // for the tax. With only the attacker itself available, the tax is unpayable.
    const manaBear = { ...bear('ai_dork', 'ai'), rulesText: '{T}: Add {U}.' };
    const s = state({
      playerBattlefield: [propaganda()],
      aiBattlefield: [manaBear, island('ai_i1', 'ai')]
    });
    expect(validateAiAction(s, attack('ai_dork')).ok).toBe(false);
  });
});
