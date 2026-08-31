// 0.5.0 B4 — Herald's Horn (#143), the first card to USE B2's as-enters choice.
//
//   As Herald's Horn enters, choose a creature type.
//   Creature spells you cast of the chosen type cost {1} less to cast.
//   At the beginning of your upkeep, look at the top card of your library. If
//   it's a creature card of the chosen type, you may reveal it and put it into
//   your hand.
//
// The discount is the functional heart, and it was matching NOTHING: the
// qualifier "of the chosen type" sits between "you cast" and "cost", which the
// cost-modifier pattern (0.3.1 S4) had no room for. So the Horn discounted
// nothing at all.
//
// The upkeep peek stays honestly on the stack — two unparsed clauses, a
// look-at-top plus a conditional reveal — where the enactor or the player's
// own "Resolve It Myself" (0.4.4 A4) finishes it.

import { describe, it, expect } from 'vitest';
import { costAdjustmentFor, hasCostModifier, effectiveCost } from '../statics';
import { compileAbilities } from '../abilities';
import { parseManaCost } from '../../services/rules';
import { asEntersChoice } from '../asEnters';

const HORN_TEXT =
  "As Herald's Horn enters, choose a creature type.\n" +
  'Creature spells you cast of the chosen type cost {1} less to cast.\n' +
  "At the beginning of your upkeep, look at the top card of your library. If it's a creature card of the chosen type, you may reveal it and put it into your hand.";

const horn = (chosenType) => ({
  instanceId: 'H', name: "Herald's Horn", typeLine: 'Artifact', manaCost: '{3}',
  counters: {}, rulesText: HORN_TEXT, ...(chosenType ? { chosenType } : {})
});

const spell = (name, typeLine, manaCost) => ({ name, typeLine, manaCost });
const elf = spell('Llanowar Elves', 'Creature — Elf Druid', '{G}');
const bear = spell('Grizzly Bears', 'Creature — Bear', '{1}{G}');
const bolt = spell('Lightning Bolt', 'Instant', '{R}');

const board = (h) => ({ playerBattlefield: [h], aiBattlefield: [], stack: [] });

describe('it asks for a type as it enters, which B2 answers', () => {
  it('is recognised as an as-enters choice', () => {
    expect(asEntersChoice(horn())).toEqual({ kind: 'creatureType' });
  });
});

describe('the discount, keyed to the chosen type', () => {
  it('discounts a creature OF the chosen type', () => {
    expect(costAdjustmentFor(elf, board(horn('Elf')), 'player')).toBe(-1);
  });

  it('does NOT discount a creature of another type', () => {
    expect(costAdjustmentFor(bear, board(horn('Elf')), 'player')).toBe(0);
  });

  it('does not discount non-creature spells at all', () => {
    expect(costAdjustmentFor(bolt, board(horn('Elf')), 'player')).toBe(0);
  });

  it('follows the choice, whatever it was', () => {
    expect(costAdjustmentFor(bear, board(horn('Bear')), 'player')).toBe(-1);
    expect(costAdjustmentFor(elf, board(horn('Bear')), 'player')).toBe(0);
  });

  it('discounts NOTHING when the source has no chosen type', () => {
    // The over-claim direction, and the one nobody notices: an unstamped Horn
    // making every creature cheaper. Silence is the safe answer.
    expect(costAdjustmentFor(elf, board(horn(undefined)), 'player')).toBe(0);
  });

  it('is scoped by "you cast" — it does not discount the opponent', () => {
    expect(costAdjustmentFor(elf, board(horn('Elf')), 'ai')).toBe(0);
  });

  it('reaches the real cost through effectiveCost', () => {
    const cost = effectiveCost(spell('Elvish Piper', 'Creature — Elf Shaman', '{3}{G}'),
      parseManaCost('{3}{G}'), board(horn('Elf')), 'player');
    expect(cost.generic).toBe(2);
    expect(cost.pips.G).toBe(1);   // the coloured pip is never discounted
  });
});

describe('the rung that OWNS the clause', () => {
  it('statics.js claims it, which is what the coverage report had to be told', () => {
    // The compiler files this line as unparsed SPELL text on purpose —
    // statics.js owns cost modifiers (0.3.1 S4) — so a check that only looked
    // at the compiler's `static` kind saw a card doing nothing.
    expect(hasCostModifier(horn('Elf'))).toBe(true);
    expect(hasCostModifier({ rulesText: '{T}: Add {G}.' })).toBe(false);
  });
});

describe('the upkeep peek stays honest', () => {
  it('compiles as a trigger whose effects are unreadable, so it reaches the stack', () => {
    const trig = compileAbilities(horn('Elf')).find(a => a.kind === 'triggered');
    expect(trig).toBeTruthy();
    // A look-at-top plus a conditional reveal is real work; half-resolving it
    // would be worse than handing it on.
    expect((trig.effects || []).every(e => e.kind === 'unparsed')).toBe(true);
  });
});
