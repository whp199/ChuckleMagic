import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {blockPairError,combatRestrictionClauseServed} from '../../services/combat';
import {stripUntilEndOfTurn} from '../temporary';
const setup=side=>{
 const s=podState();s[side+'Battlefield']=[card('Thunderhawk Gunship',side,{typeLine:'Artifact Creature — Vehicle',attacking:true}),card('Anger',side,{attacking:true}),card('Phyrexian Rager',side),card('Sister of Silence',side,{attacking:true,phasedOut:true})];
 return emitEvent(s,{type:'attack',controller:side,subject:s[side+'Battlefield'][0]}).state;
};
describe('Thunderhawk Gunship attack',()=>{
 it.each(seats)('%s stacks flying, grants it to current attackers only, and expires it in cleanup',side=>{
  const s=setup(side);expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'][1].flying).toBeUndefined();
  const next=resolveScriptedItem(s,s.stack[0]).state,field=next[side+'Battlefield'];
  expect(hasKeywordWithStatics(field[1],'flying',computeStatics(next))).toBe(true);expect(field[2].flying).toBeUndefined();expect(field[3].flying).toBeUndefined();
  expect(stripUntilEndOfTurn(field[1]).flying).toBeUndefined();
 });
 it('can be countered before attackers gain flying',()=>{
  const s=setup('ai2');const next=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');
  expect(next.stack).toHaveLength(0);expect(next.ai2Battlefield[1].flying).toBeUndefined();
 });
 it('removing the Gunship does not stop its already triggered flying grant',()=>{
  const s=setup('ai2');const next=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Thunderhawk Gunship',to:'graveyard'}],'ai3');
  const done=resolveScriptedItem(next,next.stack.at(-1)).state;expect(done.ai2Battlefield[0].flying).toBe(true);
 });
});
describe('printed combat restrictions',()=>{
 it('Arco-Flagellant cannot block, including a squad copy, and loses that restriction if it loses abilities',()=>{
  const a=card('Anger','ai3'),b=card('Arco-Flagellant','ai2');expect(blockPairError(a,b)).toMatch(/can't block/);
  expect(blockPairError(a,{...b,isToken:true})).toMatch(/can't block/);
  expect(blockPairError(a,b,new Map([[b.instanceId,{losesAbilities:true}]]))).toBeNull();
  expect(combatRestrictionClauseServed({...b,rulesText:"This creature can't block."})).toBe(true);
  expect(combatRestrictionClauseServed(b)).toBe(false);
 });
 it('Dauthi Horror enforces shadow in both directions and disallows white shadow blockers',()=>{
  const a=card('Dauthi Horror','ai2'),b=card('Anger','ai3');expect(blockPairError(a,b)).toMatch(/Shadow/);expect(blockPairError(b,a)).toMatch(/Shadow/);
  expect(blockPairError(a,{...b,keywords:['Shadow'],colors:['W']})).toMatch(/white/);
  expect(blockPairError(a,{...b,keywords:['Shadow'],colors:['B']})).toBeNull();
  expect(blockPairError(a,{...b,keywords:['Shadow'],colors:['B'],tempColors:['W']})).toMatch(/white/);
 });
});
