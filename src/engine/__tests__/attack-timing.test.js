import {describe,it,expect} from 'vitest';
import {attackWantsCombat} from '../attackTiming';
describe('an attack declared before the declare-attackers step',()=>{
 it('wants combat only from the seat\'s own main 1 or beginning of combat with an empty stack',()=>{
  expect(attackWantsCombat({activePlayer:'ai',currentPhase:'main1',stack:[]})).toBe(true);
  expect(attackWantsCombat({activePlayer:'ai',currentPhase:'beginCombat',stack:[]})).toBe(true);
  expect(attackWantsCombat({activePlayer:'ai',currentPhase:'main2',stack:[]})).toBe(false);
  expect(attackWantsCombat({activePlayer:'ai',currentPhase:'declareAttackers',stack:[]})).toBe(false);
  expect(attackWantsCombat({activePlayer:'ai',currentPhase:'main1',stack:[{}]})).toBe(false);
  expect(attackWantsCombat({activePlayer:'ai2',currentPhase:'main1',stack:[]})).toBe(false);
  expect(attackWantsCombat(null)).toBe(false);
 });
});
