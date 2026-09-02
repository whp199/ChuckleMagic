// 0.8.0 S8 — "This spell costs {X} less to cast, where X is <metric>": the
// three printed metrics (The Great Henge, Ghalta, Excalibur), read through
// effectiveStats and claimed by hasCostModifier only when the table has them.

import { describe, it, expect } from 'vitest';
import { selfCostReductionFor, hasCostModifier, effectiveCost } from '../statics';

const HENGE = 'This spell costs {X} less to cast, where X is the greatest power among creatures you control.\n{T}: Add {G}{G}. You gain 2 life.\nWhenever a nontoken creature you control enters, put a +1/+1 counter on it and draw a card.';
const GHALTA = 'This spell costs {X} less to cast, where X is the total power of creatures you control.\nTrample';
const EXCALIBUR = 'This spell costs {X} less to cast, where X is the total mana value of historic permanents you control. (Artifacts, legendaries, and Sagas are historic.)\nEquipped creature gets +10/+0 and has vigilance.\nEquip legendary creature {2}';
const creature = (id, power, over = {}) => ({ instanceId: id, name: id, typeLine: 'Creature — Bear', rulesText: '', counters: 0, power: String(power), toughness: '2', ...over });
const state = (mine, theirs = []) => ({ playerBattlefield: mine, aiBattlefield: theirs });

describe('S8 — cost less by a board metric', () => {
  it('The Great Henge reads the greatest power, under an anthem', () => {
    const anthem = { instanceId: 'anthem', name: 'Glorious Anthem', typeLine: 'Enchantment', rulesText: 'Creatures you control get +1/+1.', counters: 0 };
    const s = state([creature('a', 3), creature('b', 5), anthem], [creature('x', 9)]);
    expect(selfCostReductionFor({ rulesText: HENGE }, s, 'player')).toBe(-6);
    expect(selfCostReductionFor({ rulesText: HENGE }, state([]), 'player')).toBe(0);
  });
  it('Ghalta reads the total power of your creatures', () => {
    const s = state([creature('a', 4), creature('b', 4), { instanceId: 'l', name: 'Forest', typeLine: 'Basic Land — Forest', rulesText: '', counters: 0 }]);
    expect(selfCostReductionFor({ rulesText: GHALTA }, s, 'player')).toBe(-8);
    expect(effectiveCost({ rulesText: GHALTA }, { generic: 10, G: 2 }, s, 'player')).toMatchObject({ generic: 2, G: 2 });
  });
  it('Excalibur sums the mana value of historic permanents', () => {
    const s = state([
      { instanceId: 'r', name: 'Sol Ring', typeLine: 'Artifact', rulesText: '', counters: 0, cmc: 1 },
      creature('c', 2, { typeLine: 'Legendary Creature — Human', cmc: 3 }),
      creature('d', 2, { cmc: 4 })
    ]);
    expect(selfCostReductionFor({ rulesText: EXCALIBUR }, s, 'player')).toBe(-4);
  });
  it('claims the three, and refuses a metric the table does not have', () => {
    expect(hasCostModifier({ rulesText: HENGE })).toBe(true);
    expect(hasCostModifier({ rulesText: GHALTA })).toBe(true);
    expect(hasCostModifier({ rulesText: EXCALIBUR })).toBe(true);
    const odd = { rulesText: 'This spell costs {X} less to cast, where X is the number of card types among cards in your graveyard.' };
    expect(hasCostModifier(odd)).toBe(false);
    expect(selfCostReductionFor(odd, state([creature('a', 4)]), 'player')).toBe(0);
  });
});
