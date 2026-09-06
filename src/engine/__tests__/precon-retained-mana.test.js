import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {compileAbilities,manaAbilityChoices} from '../abilities';
import {parseManaCost,solveManaPayment} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {payManaPool,emptyManaAtBoundary} from '../manaPool';
import {turnOrdinal} from '../phases';
import {allocateMana,validManaAllocation} from '../manaAllocation';

const total=p=>['W','U','B','R','G','C'].reduce((n,c)=>n+(p?.[c]||0),0);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe('Savage Ventmaw retained mana',()=>{
 it.each(seats)('%s receives 3R3G through a stack trigger and spends it in its second main phase',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='declareAttackers';
  const source=card('Savage Ventmaw',side,{attacking:seats.find(x=>x!==side)});s[side+'Battlefield']=[source];
  s=emitEvent(s,{type:'attack',controller:side,subject:source}).state;
  expect(s.stack).toHaveLength(1);expect(total(s[side+'ManaPool'])).toBe(0);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:source.instanceId,to:'graveyard'}],side);
  s=resolve(s);expect(s[side+'ManaPool']).toMatchObject({R:3,G:3});
  s=progressPhase({...s,currentPhase:'endCombat'});expect(s.currentPhase).toBe('main2');expect(total(s[side+'ManaPool'])).toBe(6);
  s[side+'Hand']=[card('Explore',side)];s[side+'Library']=[card('Forest',side)];s.priorityPlayer=side;
  s=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Explore'},side,'ai')).state,side);
  expect(s.stack.at(-1).card.name).toBe('Explore');expect(total(s[side+'ManaPool'])).toBe(4);
  s=resolve(s);s=progressPhase({...s,currentPhase:'main2'});expect(total(s[side+'ManaPool'])).toBe(4);
  s=progressPhase({...s,currentPhase:'cleanup'});expect(total(s[side+'ManaPool'])).toBe(0);expect(s[side+'ManaPool'].lots).toBeUndefined();
 });
 it('a countered attack trigger adds no mana',()=>{
  const s=podState(),source=card('Savage Ventmaw','ai2');s.ai2Battlefield=[source];
  const next=emitEvent(s,{type:'attack',controller:'ai2',subject:source}).state;next.stack[0].countered=true;
  expect(total(resolve(next).ai2ManaPool)).toBe(0);
 });
});

describe('restricted floating mana bookkeeping',()=>{
 it('cannot spend spell-only mana to activate a Signet while paying for a spell',()=>{
  const signet={instanceId:'signet',name:'Signet',typeLine:'Artifact',rulesText:'{1}, {T}: Add {R}{G}.'};
  const s=applyMutations(podState(),[{type:'ADD_MANA',controller:'ai2',mana:{C:1},restriction:{spellOnly:true},retainThroughTurn:4}],'ai2');
  expect(solveManaPayment(parseManaCost('{R}{G}'),s.ai2ManaPool,[signet],0,{spell:card('Explore')}).ok).toBe(false);
  const forest=card('Forest','ai2');
  const payment=solveManaPayment(parseManaCost('{R}{G}'),s.ai2ManaPool,[signet,forest],0,{spell:card('Explore')});
  expect(payment.ok).toBe(true);const paid=payManaPool(s.ai2ManaPool,payment);
  expect(paid.C).toBe(1);expect(total(paid)).toBe(1);expect(paid.lots[0].mana.C).toBe(1);
 });
 it('keeps restricted mana unavailable for abilities, taxes, and trigger payments',()=>{
  const s=applyMutations(podState(),[{type:'ADD_MANA',controller:'ai2',mana:{G:2},restriction:{spellOnly:true},retainThroughTurn:4}],'ai2');
  expect(solveManaPayment(parseManaCost('{2}'),s.ai2ManaPool,[]).ok).toBe(false);
  expect(solveManaPayment(parseManaCost('{1}{G}'),s.ai2ManaPool,[],0,{spell:card('Explore')}).ok).toBe(true);
 });
 it('spends only unrestricted mana for a payment that cannot use restricted mana of the same color',()=>{
  let s=applyMutations(podState(),[{type:'ADD_MANA',controller:'ai2',mana:{C:2},restriction:{spellOnly:true},retainThroughTurn:4},
    {type:'ADD_MANA',controller:'ai2',mana:{C:1}}],'ai2');
  const p=solveManaPayment(parseManaCost('{1}'),s.ai2ManaPool,[]);expect(p.ok).toBe(true);
  s={...s,ai2ManaPool:payManaPool(s.ai2ManaPool,p)};expect(s.ai2ManaPool.C).toBe(2);expect(s.ai2ManaPool.lots[0].mana.C).toBe(2);
  expect(solveManaPayment(parseManaCost('{1}'),s.ai2ManaPool,[]).ok).toBe(false);
 });
 it('spending tracked mana consumes its record, so phase transitions cannot restore spent mana',()=>{
  const s=podState();const until=turnOrdinal(s);
  const withMana=applyMutations(s,[{type:'ADD_MANA',controller:'ai2',mana:{G:3},retainThroughTurn:until}],'ai2');
  const pool=JSON.parse(JSON.stringify(withMana.ai2ManaPool));
  const payment=solveManaPayment(parseManaCost('{1}{G}'),pool,[]);const paid=payManaPool(pool,payment);
  expect(total(paid)).toBe(1);expect(total(emptyManaAtBoundary(paid,until))).toBe(1);
  expect(total(emptyManaAtBoundary(paid,until+1))).toBe(0);
 });
 it('keeps ordinary floating mana only until the next step and expires an unretained restriction too',()=>{
  const s=applyMutations(podState(),[{type:'ADD_MANA',controller:'ai2',mana:{R:2},retainThroughTurn:4},
    {type:'ADD_MANA',controller:'ai2',mana:{U:1},restriction:{spellOnly:true}},
    {type:'ADD_MANA',controller:'ai2',mana:{R:1}}],'ai2');
  expect(emptyManaAtBoundary(s.ai2ManaPool,4)).toMatchObject({R:2,U:0});
 });
});

describe('Klauth mana allocation',()=>{
 it.each(seats)('%s counts current attacking power at resolution and creates retained spell-only mana',side=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;s.currentPhase='declareAttackers';
  const source=card('Klauth, Unrivaled Ancient',side,{attacking:seats.find(x=>x!==side)});
  s[side+'Battlefield']=[source,creature('attacker',{owner:side,attacking:source.attacking}),creature('idle',{owner:side,power:'20'})];
  s=emitEvent(s,{type:'attack',controller:side,subject:source}).state;expect(s.stack).toHaveLength(1);expect(total(s[side+'ManaPool'])).toBe(0);
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[source.instanceId],tempPower:2,tempToughness:0}],side);
  s=resolve(s);expect(total(s[side+'ManaPool'])).toBe(9);expect(s[side+'ManaPool'].lots[0].restriction).toEqual({spellOnly:true});
  expect(solveManaPayment(parseManaCost('{1}'),s[side+'ManaPool'],[]).ok).toBe(false);
  expect(total(progressPhase({...s,currentPhase:'endCombat'})[side+'ManaPool'])).toBe(9);
 });
 it('asks the human once for a combination, freezes the resolving amount, and validates the exact total',()=>{
  let s=podState();s.seats.player.kind='human';const source=card('Klauth, Unrivaled Ancient','player',{attacking:'ai3'});s.playerBattlefield=[source];
  s=emitEvent(s,{type:'attack',controller:'player',subject:source}).state;s=resolve(s);
  expect(s.pendingManaAllocation).toMatchObject({amount:4,controller:'player',restriction:{spellOnly:true}});
  expect(total(s.playerManaPool)).toBe(0);expect(allocateMana(s,{R:5})).toBe(s);
  const done=allocateMana(s,{R:1,G:2,U:1});expect(done.pendingManaAllocation).toBeNull();expect(done.playerManaPool).toMatchObject({R:1,G:2,U:1});
 });
 it('excludes attackers that left combat before its trigger resolves',()=>{
  let s=podState();const source=card('Klauth, Unrivaled Ancient','ai2',{attacking:'ai3'});s.ai2Battlefield=[source,creature('attacker',{owner:'ai2',attacking:'ai3',power:'5'})];
  s=emitEvent(s,{type:'attack',controller:'ai2',subject:source}).state;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:source.instanceId,to:'graveyard'}],'ai2');
  expect(total(resolve(s).ai2ManaPool)).toBe(5);
 });
 it('does not add mana for a countered trigger or zero total attacking power',()=>{
  const s=podState(),source=card('Klauth, Unrivaled Ancient','ai2',{attacking:'ai3'});s.ai2Battlefield=[source];
  const pending=emitEvent(s,{type:'attack',controller:'ai2',subject:source}).state;
  expect(total(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}).ai2ManaPool)).toBe(0);
  expect(total(resolve({...pending,ai2Battlefield:[]}).ai2ManaPool)).toBe(0);
 });
 it.each([{C:4},{G:3},{G:4.5},{G:-1,R:5},{Z:4}])('rejects an invalid allocation %j',mana=>{
  expect(validManaAllocation(4,mana)).toBe(false);
 });
});

describe('The Golden Throne mana ability',()=>{
 it('offers all 35 combinations of three colored mana, including repeated colors',()=>{
  const ability=compileAbilities(card('The Golden Throne')).find(a=>a.kind==='mana');
  const choices=manaAbilityChoices(ability);expect(choices).toHaveLength(35);
  expect(choices.find(c=>c.key==='RGG').mana).toEqual({R:1,G:2});
  expect(choices.find(c=>c.key==='WWW').mana).toEqual({W:3});
  expect(choices.every(c=>total(c.mana)===3&&!c.mana.C)).toBe(true);
 });
 it.each(seats)('%s taps and sacrifices a creature to make RGG without using the stack',side=>{
  const s=podState(),throne=card('The Golden Throne',side);s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Battlefield']=[throne,creature('cost',{owner:side})];const ability=compileAbilities(throne).find(a=>a.kind==='mana');
  const a={type:'ACTIVATE_ABILITY',cardId:throne.instanceId,abilityId:ability.id,costChoices:{0:['cost']},manaColors:['R','G','G']};
  const done=fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
  expect(done[side+'Graveyard'].map(c=>c.instanceId)).toEqual(['cost']);expect(done[side+'Battlefield'][0].tapped).toBe(true);
  expect(done[side+'ManaPool']).toMatchObject({R:1,G:2});expect(done.stack).toEqual([]);
 });
});
