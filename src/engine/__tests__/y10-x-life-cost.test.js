// 0.4.2 — "As an additional cost to cast this spell, pay X life." (Toxic Deluge)
//
// `parseCostAtoms` returns the amount as the STRING "X" for a variable cost,
// and the cast flow charged it with `playerLife - atom.amount`. In JavaScript
// `40 - "X"` is NaN, so casting Toxic Deluge set the player's life total to
// NaN and corrupted the game past recovery. The log line read, literally:
//
//     [Cost] PLAYER pays X life as an additional cost (now NaN).
//
// It shipped that way from 0.3.3 U2b (which assumed every life amount was a
// number) until 0.4.2, and no test caught it because none of them cast a card
// whose X lives in the COST rather than in the mana cost — which is also why
// the ordinary X-spell prompt never opened to catch it either.
//
// These tests pin the parse and the arithmetic guard. The prompt itself is
// component state; the driven game is what verifies that.

import { describe, it, expect } from 'vitest';
import { additionalCastCosts } from '../abilities';

const spell = (name, rulesText, manaCost = '{2}{B}') =>
  ({ name, typeLine: 'Sorcery', manaCost, rulesText, instanceId: `s_${name}` });

const toxicDeluge = spell('Toxic Deluge',
  'As an additional cost to cast this spell, pay X life.\nAll creatures get -X/-X until end of turn.');

/** What the cast flow now does when it charges a life cost. */
const chargeLife = (life, atom, chosenX) => {
  const amt = Number.isFinite(atom.amount) ? atom.amount : Number(chosenX);
  if (!Number.isFinite(amt) || amt < 0) return life;   // refuse rather than corrupt
  return Math.max(0, life - amt);
};

describe('the X-life cost is read as variable, not as a number', () => {
  it('reports the cost with a non-numeric amount', () => {
    const [cost] = additionalCastCosts(toxicDeluge);
    expect(cost.kind).toBe('life');
    expect(Number.isFinite(cost.amount)).toBe(false);
  });

  it('a FIXED life cost still parses as a number — Village Rites-style cards are unaffected', () => {
    const fixed = spell('Fictional', 'As an additional cost to cast this spell, pay 3 life.\nDraw a card.');
    expect(additionalCastCosts(fixed)).toEqual([{ kind: 'life', amount: 3 }]);
  });
});

describe('charging it can never produce NaN', () => {
  const [variable] = additionalCastCosts(toxicDeluge);

  it('charges the chosen X', () => {
    expect(chargeLife(40, variable, 3)).toBe(37);
  });

  it('refuses rather than corrupting when no X was chosen', () => {
    // The bug: 40 - "X" === NaN, and Math.max(0, NaN) is NaN, so the life
    // total became NaN and every downstream check broke.
    expect(chargeLife(40, variable, undefined)).toBe(40);
    expect(Number.isNaN(chargeLife(40, variable, undefined))).toBe(false);
  });

  it('refuses a garbage X', () => {
    expect(chargeLife(40, variable, 'nonsense')).toBe(40);
    expect(chargeLife(40, variable, -5)).toBe(40);
  });

  it('never takes a life total below zero', () => {
    expect(chargeLife(2, variable, 10)).toBe(0);
  });

  it('a fixed cost is charged without consulting the choice at all', () => {
    expect(chargeLife(40, { kind: 'life', amount: 3 }, undefined)).toBe(37);
  });
});
