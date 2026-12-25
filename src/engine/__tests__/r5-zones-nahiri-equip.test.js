// "During your turn, creatures you control have first strike and equip abilities you activate cost {1} less
// to activate." Both halves last for the turn of their controller only (CR 601.2f, 602.2b).
import { it, expect } from 'vitest';
import { actAs, card, settle, table } from './r5-zones.fixture';
import { activatableAbilities, manaCostOf } from '../abilities';
import { computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';

const NAHIRI = 'Nahiri, Storm of Stone', HAMMER = 'Loxodon Warhammer';
const board = (turn, over = {}) => table({ ai: { bf: [card(NAHIRI, 'ai', { counters: { loyalty: 6 } }), HAMMER, 'Hill Giant'], ...over.ai }, ai2: { bf: [HAMMER, 'Hill Giant'] } },
  { activePlayer: turn, priorityPlayer: turn });
const price = (s, seat) => { const c = s[`${seat}Battlefield`].find(x => x.name === HAMMER);
  return manaCostOf(activatableAbilities(c).find(a => a.keyword === 'equip'), s, seat).generic; };
const strikes = s => hasKeywordWithStatics(s.aiBattlefield.find(c => c.name === 'Hill Giant'), 'first strike', computeStatics(s));

it("equipping costs {1} less on Nahiri's controller's own turn, for that player alone", () => {
  expect([price(board('ai'), 'ai'), price(board('ai2'), 'ai'), price(board('ai2'), 'ai2'), price(board('ai'), 'ai2')]).toEqual([2, 3, 3, 3]);
  expect([strikes(board('ai')), strikes(board('ai2'))]).toEqual([true, false]);
});

it('it is what is paid: two mana are enough, one is not', () => {
  const withMana = n => { const s = { ...board('ai'), aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: n } }, [, hammer, giant] = s.aiBattlefield;
    return () => settle(actAs(s, { type: 'ACTIVATE_ABILITY', cardId: hammer.instanceId, abilityIndex: 0, targetCardId: giant.instanceId, targetCardIds: [giant.instanceId] }, 'ai')); };
  const done = withMana(2)();
  expect([done.aiBattlefield.find(c => c.name === HAMMER).attachedTo, done.aiManaPool.C]).toEqual([done.aiBattlefield.find(c => c.name === 'Hill Giant').instanceId, 0]);
  const short = withMana(1)();
  expect([short.aiBattlefield.find(c => c.name === HAMMER).attachedTo ?? null, short.aiManaPool.C]).toEqual([null, 1]);
});

it('Bureau Headmaster keeps its discount on every turn, and the two add up', () => {
  const s = turn => board(turn, { ai: { bf: [card(NAHIRI, 'ai', { counters: { loyalty: 6 } }), HAMMER, 'Bureau Headmaster'] } });
  expect([price(s('ai'), 'ai'), price(s('ai2'), 'ai')]).toEqual([1, 2]);
});
