// "{T}: Add {C}." beside a second mana ability with a condition: each ability stands on its own
// (CR 602.5b), so the plain one is there for the person while the other one is refused with its reason.
import { it, expect } from 'vitest';
import { table, withPerson } from './r5-zones.fixture';
import { cardMenuModel } from '../../components/cardMenuModel';

const WORKSHOP = "Urza's Workshop";
const menu = artifacts => {
  const s = withPerson(table({ player: { bf: [WORKSHOP, "Urza's Mine", ...Array(artifacts).fill('Ornithopter')] } }, { activePlayer: 'player', priorityPlayer: 'player' }));
  return cardMenuModel(s, { card: s.playerBattlefield[0] }).sections.flatMap(x => x.items).map(i => [i.key, i.detail.split('.')[0], i.reason]);
};

it("Urza's Workshop taps for {C} without artifacts, and for each Urza's land with three", () => {
  expect(menu(0)).toEqual([['tap', '{C}', null], ['activate:0', "Add {C} for each Urza's land you control", 'Activate only if you control 3 or more artifacts (you control 0).']]);
  expect(menu(3)).toEqual([['tap', '{C} or {C}{C}', null], ['activate:0', "Add {C} for each Urza's land you control", null]]);
});
