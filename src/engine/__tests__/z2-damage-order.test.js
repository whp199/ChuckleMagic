// 0.4.3 Z2 — CR 510.1c, the damage assignment order.
//
// From a reported game with a debug log, and the top carried item in
// PROJECT_STATE §2f since 0.4.2. Lathril (2/3) was blocked by a 0/4 Wall and a
// 1/1: the engine dealt BOTH points to the Wall, killed nothing, and offered
// no way to choose otherwise. CR 510.1c gives the ATTACKING player that order
// and this engine used whatever order the blocks happened to be declared in.
//
// 0.4.2 replaced declaration order with an ascending-lethal sort, which is
// defensible and still the engine deciding. Z2 asks. The sort survives as the
// fallback for everyone who is not asked — the AI, and any attacker the answer
// did not cover — which is what makes "pass no order" behave exactly as
// v0.4.2 did.

import { describe, it, expect } from 'vitest';
import { resolveCombatSide, multiBlockedAttackers } from '../../services/combat';

const creature = (id, name, power, toughness, rulesText = '') => ({
  instanceId: id, name, typeLine: 'Creature', power: String(power),
  toughness: String(toughness), rulesText, counters: {}
});

// The reported board: a 2-power attacker double-blocked by a 0/4 and a 1/1.
const lathril = () => ({ ...creature('A', 'Lathril, Blade of the Elves', 2, 3), attacking: true, blockedBy: ['W', 'E'] });
const wall = () => creature('W', 'Wall of Roots', 0, 4);
const elf = () => creature('E', 'Llanowar Elves', 1, 1);

const run = (damageOrder) => resolveCombatSide({
  attackers: [lathril()],
  defenders: [wall(), elf()],
  damageOrder
});

describe('multiBlockedAttackers — who even needs asking', () => {
  it('reports the double-blocked attacker with its blockers', () => {
    const out = multiBlockedAttackers([lathril()], [wall(), elf()]);
    expect(out).toHaveLength(1);
    expect(out[0].attacker.instanceId).toBe('A');
    expect(out[0].blockers.map(b => b.instanceId)).toEqual(['W', 'E']);
  });

  it('is EMPTY for a single block, which is nearly all combat', () => {
    const single = { ...creature('A', 'Bear', 2, 2), attacking: true, blockedBy: ['E'] };
    expect(multiBlockedAttackers([single], [elf()])).toEqual([]);
  });

  it('is empty for an unblocked attacker', () => {
    const unblocked = { ...creature('A', 'Bear', 2, 2), attacking: true, blockedBy: [] };
    expect(multiBlockedAttackers([unblocked], [elf()])).toEqual([]);
  });
});

describe('the reported game', () => {
  it('with NO order supplied, behaves exactly as v0.4.2 did', () => {
    // Ascending lethal: the 1/1 first (needs 1), then the Wall gets the rest.
    // Nothing about the default answer changes — the prompt adds a choice.
    const r = run(null);
    expect(r.deadDefenders).toContain('E');
    expect(r.deadDefenders).not.toContain('W');
  });

  it('the player can now choose the Wall FIRST and eat both points', () => {
    // A legal, deliberate choice — you might want the 1/1 alive to be milled,
    // or the Wall dead later. The point is that it is the player's call.
    const r = run({ A: ['W', 'E'] });
    expect(r.deadDefenders).toEqual([]);
  });

  it('the player can choose to kill the 1/1 explicitly', () => {
    const r = run({ A: ['E', 'W'] });
    expect(r.deadDefenders).toContain('E');
    expect(r.deadDefenders).not.toContain('W');
  });
});

describe('the order is honoured without breaking the rules around it', () => {
  it('assigns lethal to the first blocker before the second gets any', () => {
    // 5 power into a 2/2 then a 3/3: exactly lethal to each, both die.
    const r = resolveCombatSide({
      attackers: [{ ...creature('A', 'Big', 5, 5), attacking: true, blockedBy: ['X', 'Y'] }],
      defenders: [creature('X', 'Two', 2, 2), creature('Y', 'Three', 3, 3)],
      damageOrder: { A: ['X', 'Y'] }
    });
    expect(r.deadDefenders.sort()).toEqual(['X', 'Y']);
  });

  it('a blocker omitted from the answer is still ordered, never dropped', () => {
    // A blocker that receives no damage at all is a rules error, not a
    // choice. The omitted one keeps the heuristic, behind the named ones.
    const r = resolveCombatSide({
      attackers: [{ ...creature('A', 'Big', 5, 5), attacking: true, blockedBy: ['X', 'Y'] }],
      defenders: [creature('X', 'Two', 2, 2), creature('Y', 'Three', 3, 3)],
      damageOrder: { A: ['X'] }
    });
    expect(r.deadDefenders.sort()).toEqual(['X', 'Y']);
  });

  it('ignores an id that is not actually blocking', () => {
    const r = resolveCombatSide({
      attackers: [lathril()],
      defenders: [wall(), elf()],
      damageOrder: { A: ['GHOST', 'E', 'W'] }
    });
    expect(r.deadDefenders).toContain('E');
  });

  it('trample still only spills over after every blocker has lethal', () => {
    // 6 power trampler ordered into a 2/2 then a 3/3: 2 + 3 assigned, 1 over.
    const r = resolveCombatSide({
      attackers: [{ ...creature('A', 'Stomper', 6, 6, 'Trample'), attacking: true, blockedBy: ['X', 'Y'] }],
      defenders: [creature('X', 'Two', 2, 2), creature('Y', 'Three', 3, 3)],
      damageOrder: { A: ['X', 'Y'] }
    });
    expect(r.damageToDefender).toBe(1);
    expect(r.deadDefenders.sort()).toEqual(['X', 'Y']);
  });

  it('deathtouch makes 1 damage lethal, so the order spreads further', () => {
    const r = resolveCombatSide({
      attackers: [{ ...creature('A', 'Toxic', 2, 2, 'Deathtouch'), attacking: true, blockedBy: ['X', 'Y'] }],
      defenders: [creature('X', 'Big', 0, 8), creature('Y', 'Bigger', 0, 9)],
      damageOrder: { A: ['X', 'Y'] }
    });
    expect(r.deadDefenders.sort()).toEqual(['X', 'Y']);
  });

  it('an order for one attacker does not disturb another', () => {
    const r = resolveCombatSide({
      attackers: [
        lathril(),
        { ...creature('B', 'Other', 2, 2), attacking: true, blockedBy: ['P', 'Q'] }
      ],
      defenders: [wall(), elf(), creature('P', 'One', 1, 1), creature('Q', 'Also', 1, 1)],
      damageOrder: { A: ['W', 'E'] }
    });
    // A ate its damage on the Wall by choice; B kept the heuristic and killed
    // both 1/1s.
    expect(r.deadDefenders).not.toContain('W');
    expect(r.deadDefenders.sort()).toEqual(['P', 'Q']);
  });
});
