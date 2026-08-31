// 0.7.3 S5 — the autotapper may eat a Treasure, and only when it must.
//
// Reported live: "I don't see we have the ability to sac treasure tokens,
// nor is the autotapper aware of them (should use them only when required)."
// The Treasure was minted correctly and compiled correctly the whole time —
// it died at gates one layer up: the widget's button predicate asked a
// narrower question than the handler behind it, and the solver's worded-cost
// exclusion (load-bearing: it is what stops the solver sacrificing an
// Ashnod's Altar creature on its own initiative) had no carve-out for a
// TOKEN sacrificing ITSELF.
//
// The design is TWO PASSES, not ordering: the DFS takes the first solution
// it finds, so only a strict pass that FAILS proves the cost is unpayable
// without consuming anything.

import { describe, it, expect } from 'vitest';
import { solveManaPayment, getManaProduction } from '../rules';
import { applyTapPlanSacrifices } from '../../engine/mutations';

const TREASURE_TEXT = '{T}, Sacrifice this token: Add one mana of any color.';

const card = (name, over = {}) => ({
  instanceId: `s5_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine: 'Land — Mountain', rulesText: '', counters: 0, tapped: false, ...over
});

const mountain = () => card('Mountain');
const treasure = (over = {}) => card('Treasure', {
  typeLine: 'Token Artifact — Treasure', rulesText: TREASURE_TEXT,
  isToken: true, ...over
});

const cost = (generic, pips = {}) => ({
  generic, x: 0, hybrid: [],
  pips: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...pips }
});

const CTX = { allowTokenSelfSac: true };

describe('S5 — production: the carve-out is token-self-sac only', () => {
  it('a Treasure produces nothing without the flag, five colours with it', () => {
    expect(getManaProduction(treasure(), {})?.options || []).toHaveLength(0);
    const opts = getManaProduction(treasure(), CTX).options;
    expect(opts).toHaveLength(5);
    expect(opts.every(o => o.sacrifice)).toBe(true);
  });

  it('a REAL card with the same text is never offered — tokens only', () => {
    const petal = card('Lotus Petal', {
      typeLine: 'Artifact', rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.'
    });
    expect(getManaProduction(petal, CTX)?.options || []).toHaveLength(0);
  });

  it('a token whose sacrifice cost is NOT itself stays excluded', () => {
    const altar = card('Altar Token', {
      typeLine: 'Token Artifact', isToken: true,
      rulesText: 'Sacrifice a creature: Add {C}{C}.'
    });
    expect(getManaProduction(altar, CTX)?.options || []).toHaveLength(0);
  });
});

describe('S5 — the two passes', () => {
  it('{R} with Mountain + Treasure taps ONLY the Mountain', () => {
    const m = mountain(), t = treasure();
    const res = solveManaPayment(cost(0, { R: 1 }), {}, [m, t], 0, CTX);
    expect(res.ok).toBe(true);
    expect(res.tapPlan.map(p => p.name)).toEqual(['Mountain']);
    expect(res.tapPlan.some(p => p.sacrifice)).toBe(false);
  });

  it('{1}{R} with one Mountain consumes the Treasure, stamped sacrifice:true', () => {
    const m = mountain(), t = treasure();
    const res = solveManaPayment(cost(1, { R: 1 }), {}, [m, t], 0, CTX);
    expect(res.ok).toBe(true);
    const sac = res.tapPlan.find(p => p.sacrifice);
    expect(sac?.name).toBe('Treasure');
  });

  it('a colored pip a Treasure alone can cover: {U} with no Island', () => {
    const t = treasure();
    const res = solveManaPayment(cost(0, { U: 1 }), {}, [mountain(), t], 0, CTX);
    expect(res.ok).toBe(true);
    expect(res.tapPlan.find(p => p.sacrifice)?.name).toBe('Treasure');
  });

  it('without the ctx flag the historical behaviour is untouched', () => {
    const res = solveManaPayment(cost(1, { R: 1 }), {}, [mountain(), treasure()], 0, {});
    expect(res.ok).toBe(false);
  });
});

describe('S5 — consuming the plan', () => {
  it('a stamped entry leaves through the one applier: dies fires, the token dissolves', () => {
    const t = treasure();
    const watcher = card('Blood Artist Shape', {
      typeLine: 'Creature — Vampire',
      rulesText: 'Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.'
    });
    const state = {
      playerBattlefield: [t, watcher], aiBattlefield: [],
      playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
      playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
      playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
      stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player'
    };
    const plan = [{ instanceId: t.instanceId, name: t.name, produces: { R: 1 }, activationCost: 0, sacrifice: true }];
    const next = applyTapPlanSacrifices(state, plan, 'player', {});
    // Gone from the battlefield, and — a token — not sitting in the graveyard either.
    expect(next.playerBattlefield.some(c => c.instanceId === t.instanceId)).toBe(false);
    expect(next.playerGraveyard.some(c => c.instanceId === t.instanceId)).toBe(false);
    expect(next.logHistory.join('\n')).toMatch(/sacrifices "Treasure" for mana/);
  });

  it('a plan with no stamped entries returns the state untouched', () => {
    const state = { playerBattlefield: [mountain()], logHistory: [] };
    const plan = [{ instanceId: 'x', name: 'Mountain', produces: { R: 1 }, activationCost: 0 }];
    expect(applyTapPlanSacrifices(state, plan, 'player', {})).toBe(state);
  });
});
