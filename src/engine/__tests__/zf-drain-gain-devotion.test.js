// 0.7.20 ZF — "You gain life equal to the life lost this way." and devotion.
//
// Gray Merchant of Asphodel (rank 238) and Exsanguinate (276) both end on the
// same sentence, and Gray Merchant's opening clause is sized by "your
// devotion to black" (CR 700.5). The gain is read off the loss the SAME
// emitted list already carries — never a number of its own — and devotion
// is a named count metric beside lifeTotal and tribalMax, summed over the
// printed mana costs of permanents you control: every symbol containing the
// colour counts once, generic and X never do.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations } from '../abilities';
import { parseCountPhrase, evaluateCount, devotionOf } from '../statics';
import { applyMutations } from '../mutations';

const GARY = {
  instanceId: 'zf_gary', owner: 'player', name: 'Gray Merchant of Asphodel', typeLine: 'Creature — Zombie',
  manaCost: '{3}{B}{B}', rulesText: 'When this creature enters, each opponent loses X life, where X is your devotion to black. You gain life equal to the life lost this way.',
  power: '2', toughness: '4', counters: 0
};
const EXSANGUINATE = {
  instanceId: 'zf_ex', owner: 'player', name: 'Exsanguinate', typeLine: 'Sorcery', manaCost: '{X}{B}{B}',
  rulesText: 'Each opponent loses X life. You gain life equal to the life lost this way.', xValue: 4
};
const perm = (name, manaCost, typeLine = 'Creature — Zombie') => ({
  instanceId: `zf_${name.replace(/\W/g, '')}`, owner: 'player', name, typeLine, manaCost, rulesText: '', counters: 0
});
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerLife: 30, aiLife: 40, stack: [], logHistory: [], turnNumber: 5, activePlayer: 'player', ...over
});

describe('ZF — devotion', () => {
  it('parses as a count metric and evaluates over the controller\'s permanents', () => {
    expect(parseCountPhrase('your devotion to black')).toEqual({ kind: 'count', metric: 'devotion', color: 'B' });
    expect(parseCountPhrase('your devotion to purple')).toBeNull();
    const s = state({ playerBattlefield: [GARY, perm('Nightmare Shepherd', '{2}{B}{B}'), perm('Golgari Guildmage', '{B/G}{B/G}'), perm('Dismember', '{1}{B/P}{B/P}'), perm('Swamp', '', 'Basic Land — Swamp')], aiBattlefield: [perm('Their Demon', '{4}{B}{B}')] });
    // {B}{B} + {B}{B} + two hybrid + two Phyrexian = 8; the AI's board and the Swamp count nothing
    expect(devotionOf(s.playerBattlefield, 'B')).toBe(8);
    expect(evaluateCount(parseCountPhrase('your devotion to black'), s, 'player')).toBe(8);
    expect(evaluateCount(parseCountPhrase('your devotion to green'), s, 'player')).toBe(2);
  });
});

describe('ZF — Gray Merchant', () => {
  it('compiles whole: a devotion-sized drain and the gain', () => {
    const [t] = compileAbilities(GARY);
    expect(t.effects.map(e => e.kind)).toEqual(['life', 'gainLifeLostThisWay']);
    // 3D — Gray Merchant's "EACH opponent loses X life" is every live
    // opponent (`scope: 'each'`); "you gain life equal to the life lost this
    // way" is ONE gain of their sum (§0.4 R13).
    expect(t.effects[0]).toMatchObject({ who: 'opponent', scope: 'each', sign: -1, xFrom: { metric: 'devotion', color: 'B' } });
  });

  it('drains for devotion and gains exactly that much', () => {
    const s = state({ playerBattlefield: [GARY, perm('Nightmare Shepherd', '{2}{B}{B}')] });
    const muts = toMutations(compileAbilities(GARY)[0], { controller: 'player', sourceCard: GARY, state: s });
    expect(muts).toEqual([
      { type: 'CHANGE_LIFE', target: 'ai', amount: -4 },
      { type: 'CHANGE_LIFE', target: 'player', amount: 4 }
    ]);
    const next = applyMutations(s, muts, 'player', {});
    expect([next.playerLife, next.aiLife]).toEqual([34, 36]);
  });

  it('with no devotion the drain and the gain are both a real zero', () => {
    const s = state({ playerBattlefield: [{ ...GARY, manaCost: '' }] });
    const muts = toMutations(compileAbilities(GARY)[0], { controller: 'player', sourceCard: GARY, state: s });
    expect(muts.map(m => m.amount)).toEqual([0, 0]);
  });
});

describe('ZF — Exsanguinate', () => {
  it('is a compiled spell whose gain follows the spell\'s X', () => {
    const spells = compiledSpellEffects(EXSANGUINATE);
    expect(spells.length).toBeGreaterThan(0);
    const muts = spells.flatMap(a => toMutations(a, { controller: 'ai', sourceCard: EXSANGUINATE, state: state() }));
    expect(muts).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -4 },
      { type: 'CHANGE_LIFE', target: 'ai', amount: 4 }
    ]);
  });
});
