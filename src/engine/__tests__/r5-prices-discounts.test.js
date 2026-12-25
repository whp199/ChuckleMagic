// Affinity that one permanent gives to other spells, and what is taken off the price of an activated ability.
import { describe, it, expect } from 'vitest';
import { act, card, idOf, table } from './r5-prices-table.fixture';
import { compileAbilities, graveyardActivatableAbilities, handActivatableAbilities, manaCostOf } from '../abilities';
import { formatManaCost, parseManaCost } from '../../services/rules';
import { effectiveCost, hasCostModifier, spellCostClauseOf } from '../statics';

/** What `ai` is asked for `spell` in hand with `bf` on its side of the table. */
const price = (spell, bf, over = {}, seat = 'ai') => {
  const s = table(seat === 'ai' ? { ai: { hand: [spell], bf } } : { ai: { bf }, [seat]: { hand: [spell] } }, over);
  const held = s[`${seat}Hand`][0];
  return formatManaCost(effectiveCost(held, parseManaCost(held.manaCost), s, seat));
};

describe('affinity given to other spells (CR 702.41a)', () => {
  it('to the kinds of spell named, {1} less for each artifact: Tezzeret, Master of the Bridge', () => {
    const bf = ['Tezzeret, Master of the Bridge', 'Sol Ring', 'Ornithopter'];
    expect(price('Hill Giant', bf)).toBe('{1}{R}');
    expect(price('Divination', bf)).toBe('{2}{U}');
    expect(price('Hill Giant', ['Tezzeret, Master of the Bridge'])).toBe('{3}{R}');
  });
  it('never more than the generic mana there is, and only to its controller', () => {
    const bf = ['Sami, Wildcat Captain', 'Sol Ring', 'Ornithopter', 'Loxodon Warhammer'];
    expect(price('Divination', bf)).toBe('{U}');
    expect(price('Divination', bf, {}, 'ai2')).toBe('{2}{U}');
  });
  it('off the two mana of a {2/W} where that asks for less than its color (CR 601.2f): Spectral Procession', () => {
    const left = others => {
      const s = { ...table({ ai: { hand: ['Spectral Procession'], bf: ['Sami, Wildcat Captain', ...others] } }), aiManaPool: { W: 3, U: 0, B: 0, R: 0, G: 0, C: 3 } };
      const { W, C } = act(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Spectral Procession') }).aiManaPool;
      return W + C;
    };
    const five = ['Sol Ring', 'Ornithopter', 'Loxodon Warhammer', 'Junkyo Bell', 'Steel Hellkite'].map(n => card(n, 'ai', { tapped: true }));
    expect(left(five)).toBe(5);
    expect(left(five.slice(3))).toBe(4); // one of the three free, two paid with {W}
    expect(left(five.slice(4))).toBe(3);
  });
  it('for creatures: Witherbloom, the Balancer; to artifact creatures alone: Mycosynth Golem', () => {
    expect(price('Divination', ['Witherbloom, the Balancer', 'Hill Giant'])).toBe('{U}');
    expect(price('Loxodon Warhammer', ['Witherbloom, the Balancer', 'Hill Giant'])).toBe('{3}');
    expect(price('Junkyo Bell', ['Mycosynth Golem', 'Sol Ring'])).toBe('{4}');
    expect(price('Steel Hellkite', ['Mycosynth Golem', 'Sol Ring'])).toBe('{4}');
  });
  it('for Auras: Pearl-Ear, Imperial Advisor', () => {
    const aura = card('Pacifism', 'ai');
    expect(price('Glorious Anthem', ['Pearl-Ear, Imperial Advisor', aura])).toBe('{W}{W}');
    expect(price('Hill Giant', ['Pearl-Ear, Imperial Advisor', aura])).toBe('{3}{R}');
  });
  it('the card that gives it does not have it; one that has a line of its own does', () => {
    expect(price('Sami, Wildcat Captain', ['Sol Ring', 'Ornithopter'])).toBe('{4}{W}{R}');
    expect(price('Tezzeret, Master of the Bridge', ['Sol Ring', 'Ornithopter'])).toBe('{4}{U}{B}');
    expect(price('Saheeli, the Gifted', ['Sol Ring', 'Ornithopter'])).toBe('{2}{U}{R}');
    expect(price('Mycosynth Golem', ['Sol Ring', 'Ornithopter'])).toBe('{9}');
    expect(price('Frogmite', ['Sol Ring', 'Ornithopter'])).toBe('{2}');
  });
  it('affinity until the next spell is not carried out, and is not taken for a discount of the card itself', () => {
    expect(spellCostClauseOf('+1: The next spell you cast this turn has affinity for artifacts.')).toBeNull();
    expect(hasCostModifier(card('Saheeli, the Gifted'))).toBe(false);
  });
});

describe('a spell that is cheaper beside a permanent of one type', () => {
  it('a type that is not a creature type: Truck Toss and a Vehicle', () => {
    expect(price('Truck Toss', ['Sky Skiff'])).toBe('{R}{R}');
    expect(price('Truck Toss', ['Hill Giant', 'Sol Ring'])).toBe('{2}{R}{R}');
  });
});

/** The mana asked for the ability of `name` in `zone` whose line has `words` in it. */
const abilityPrice = (name, words, bf, { zone = 'bf', over = {} } = {}) => {
  const s = table({ ai: { bf: [...bf, ...(zone === 'bf' ? [name] : [])], ...(zone === 'bf' ? {} : { [zone]: [name] }) } }, over);
  const held = s[{ bf: 'aiBattlefield', hand: 'aiHand', gy: 'aiGraveyard' }[zone]].at(-1);
  const read = { bf: compileAbilities, hand: handActivatableAbilities, gy: graveyardActivatableAbilities }[zone];
  return formatManaCost(manaCostOf(read(held).find(a => a.raw.includes(words) && a.costs), s, 'ai'));
};

describe('"abilities you activate that aren\'t mana abilities cost {2} less" (Zirda, the Dawnwaker)', () => {
  const zirda = ['Zirda, the Dawnwaker'];
  it('wherever the card is: cycling, channel, an ability of a card in a graveyard', () => {
    expect(abilityPrice("Jetmir's Garden", 'Cycling', zirda, { zone: 'hand' })).toBe('{1}');
    expect(abilityPrice('Sunblade Samurai', 'Channel', zirda, { zone: 'hand' })).toBe('{1}'); // never under one mana
    expect(abilityPrice('Persistent Specimen', 'Return this card', zirda, { zone: 'gy' })).toBe('{B}');
    expect(abilityPrice("Jetmir's Garden", 'Cycling', [], { zone: 'hand' })).toBe('{3}');
  });
  it('and still for a permanent, but not for a mana ability (CR 605.1a)', () => {
    expect(abilityPrice('Contagion Clasp', 'Proliferate', zirda)).toBe('{2}');
    expect(abilityPrice('Cabal Coffers', 'Add', zirda)).toBe('{2}');
  });
  it('"creatures you control" are permanents: Training Grounds does nothing for a card in a graveyard (CR 109.2)', () => {
    expect(abilityPrice('Persistent Specimen', 'Return this card', ['Training Grounds'], { zone: 'gy' })).toBe('{2}{B}');
    expect(abilityPrice('Triskaidekaphile', 'Draw a card', ['Training Grounds'])).toBe('{1}{U}');
  });
  it('is what a cycled card costs', () => {
    const s = { ...table({ ai: { bf: zirda, hand: ["Jetmir's Garden"], lib: ['Shock'] } }), aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 1 } };
    const done = act(s, { type: 'CYCLE_CARD', cardId: idOf(s, "Jetmir's Garden") });
    expect(done.aiGraveyard.map(c => c.name)).toEqual(["Jetmir's Garden"]);
    expect(done.aiManaPool.C).toBe(0);
  });
});

describe('equip that is cheaper during your turn (Nahiri, Storm of Stone)', () => {
  it('on your turn, and not on another', () => {
    expect(abilityPrice('Loxodon Warhammer', 'Equip {3}', ['Nahiri, Storm of Stone'])).toBe('{2}');
    expect(abilityPrice('Loxodon Warhammer', 'Equip {3}', ['Nahiri, Storm of Stone'], { over: { activePlayer: 'ai2' } })).toBe('{3}');
    expect(abilityPrice('Contagion Clasp', 'Proliferate', ['Nahiri, Storm of Stone'])).toBe('{4}');
  });
});
