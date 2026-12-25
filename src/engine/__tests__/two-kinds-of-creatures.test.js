// "Orcs and Goblins you control …" speaks of a permanent of either kind (one
// that is both gets it once), and of no other.
import { describe, it, expect } from 'vitest';
import { card, table } from './hearing-cards';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

const lord = name => card(name);
const has = (source, other, keyword, over = {}) => {
  const s = table({ aiBattlefield: [source, other], ...over });
  return hasKeywordWithStatics(other, keyword, computeStatics(s));
};
const size = (source, other) => { const s = table({ aiBattlefield: [source, other] }); const { power, toughness } = effectiveStats(s, other); return `${power}/${toughness}`; };
const beast = typeLine => card('Hill Giant', 'ai', { typeLine });

describe('a bonus for two kinds of permanents', () => {
  it('Orcish Siegemaster: Orcs and Goblins, not itself, no Giant and nobody else\'s Goblin', () => {
    expect(['Creature — Orc Warrior', 'Creature — Goblin', 'Creature — Giant'].map(t => has(lord('Orcish Siegemaster'), beast(t), 'trample'))).toEqual([true, true, false]);
    const theirs = card('Goblin Piker', 'player'), s = table({ aiBattlefield: [lord('Orcish Siegemaster')], playerBattlefield: [theirs] });
    expect(hasKeywordWithStatics(theirs, 'trample', computeStatics(s))).toBe(false);
  });
  it('Gisa, the Hellraiser: +1/+1 and menace, once for a Zombie Skeleton', () => {
    expect(['Creature — Skeleton', 'Creature — Zombie', 'Creature — Zombie Skeleton', 'Creature — Giant'].map(t => size(lord('Gisa, the Hellraiser'), beast(t)))).toEqual(['4/4', '4/4', '4/4', '3/3']);
    expect(has(lord('Gisa, the Hellraiser'), beast('Creature — Zombie'), 'menace')).toBe(true);
  });
  it('Spiritual Asylum: creatures and lands, no artifact', () => {
    expect([card('Hill Giant'), card('Forest'), card('Darksteel Relic')].map(c => has(lord('Spiritual Asylum'), c, 'shroud'))).toEqual([true, true, false]);
  });
  it('Sigarda, Heron\'s Grace: "You and Humans" gives the Humans hexproof, not every creature', () => {
    expect(['Creature — Human Soldier', 'Creature — Giant'].map(t => has(lord("Sigarda, Heron's Grace"), beast(t), 'hexproof'))).toEqual([true, false]);
  });
});
