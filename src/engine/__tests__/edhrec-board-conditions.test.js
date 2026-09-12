import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-board-conditions.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {fourSeatState,bear,basic,perm} from './deckd.fixture';
const guardian='Guardian Project',tax='Land Tax',field='Field of the Dead',padeem='Padeem, Consul of Innovation';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},...over});
const enter=(s,c)=>enterBattlefield(s,c,c.owner,{forceStackTriggers:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const upkeep=(s,seat='ai2')=>emitEvent({...s,activePlayer:seat,currentPhase:'upkeep'},{type:'upkeep',controller:seat},{forceStackTriggers:true}).state;
const lands=seat=>['Forest','Island','Swamp','Mountain','Plains','Wastes'].map(name=>basic(seat,name,name,'G'));
const library=seat=>lands(seat).map(c=>({...c,instanceId:c.instanceId+'_library'}));
const setup=(c,over={})=>fourSeatState({[c.owner+'Battlefield']:[c],[c.owner+'Library']:library(c.owner),...over});

describe('conditional Commander triggers',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' uses Land Tax when any opponent has more lands',()=>{
  const c=card(tax,seat),s=setup(c,{[seat+'Battlefield']:[c,lands(seat)[0]]});
  const other=s.turnOrder.find(x=>x!==seat);s[other+'Battlefield']=lands(other).slice(0,2);
  const pending=upkeep(s,seat);expect(pending.stack).toHaveLength(1);const done=resolve(pending);
  expect(done[seat+'Hand']).toHaveLength(3);expect(done[seat+'Library']).toHaveLength(3);
 });
 it('Land Tax does not trigger on ties or on another player’s upkeep',()=>{
  const c=card(tax),s=setup(c,{ai2Battlefield:[c,...lands('ai2').slice(0,2)],ai3Battlefield:lands('ai3').slice(0,2)});
  expect(upkeep(s).stack).toEqual([]);expect(upkeep(s,'ai3').stack).toEqual([]);
 });
 it('Land Tax rechecks the condition and excludes phased-out opposing lands',()=>{
  const c=card(tax),s=setup(c,{ai2Battlefield:[c,lands('ai2')[0]],ai3Battlefield:lands('ai3').slice(0,2)}),pending=upkeep(s);
  const changed=mutate(pending,[{type:'MOVE_CARD',cardId:'ai3_Forest',to:'graveyard'}]);expect(resolve(changed).ai2Hand).toEqual([]);
  expect(upkeep({...s,ai3Battlefield:s.ai3Battlefield.map((c,i)=>i?{...c,phasedOut:true}:c)}).stack).toEqual([]);
 });
 it('Guardian Project draws for a distinct nontoken creature and excludes tokens and opponents',()=>{
  const c=card(guardian),s=setup(c),b=bear('ai2');const pending=enter(s,b);expect(pending.stack).toHaveLength(1);expect(resolve(pending).ai2Hand).toHaveLength(1);
  for(const other of [bear('ai3'),bear('ai2','token',{isToken:true})])expect(enter(s,other).stack).toEqual([]);
 });
 it('Guardian Project checks other own creatures and creature cards in its own graveyard',()=>{
  const c=card(guardian),b=bear('ai2'),same={...b,instanceId:'ai2_other'};
  expect(enter(setup(c,{ai2Battlefield:[c,same]}),b).stack).toEqual([]);
  expect(enter(setup(c,{ai2Graveyard:[same]}),b).stack).toEqual([]);
  expect(enter(setup(c,{ai3Battlefield:[{...same,owner:'ai3'}],ai3Graveyard:[{...same,instanceId:'ai3_grave',owner:'ai3'}]}),b).stack).toHaveLength(1);
 });
 it('Guardian Project rechecks names after responses, including the entering creature dying',()=>{
  const c=card(guardian),b=bear('ai2'),pending=enter(setup(c),b);
  const died=mutate(pending,[{type:'MOVE_CARD',cardId:b.instanceId,to:'graveyard'}]);expect(resolve(died).ai2Hand).toEqual([]);
  const exiled=mutate(pending,[{type:'MOVE_CARD',cardId:b.instanceId,to:'exile'}]);expect(resolve(exiled).ai2Hand).toHaveLength(1);
  const returned=mutate(pending,[{type:'MOVE_CARD',cardId:b.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:b.instanceId,to:'battlefield',controller:'ai2'}]);
  // The new entry can draw; the old entry sees the new creature with its name.
  expect(returned.stack).toHaveLength(2);expect(resolve(resolve(returned)).ai2Hand).toHaveLength(1);
 });
 it('Guardian Project uses current creature types when checking duplicates',()=>{
  const c=card(guardian),b=bear('ai2'),same={...b,instanceId:'ai2_other'};
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:same.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  expect(resolve(enter(setup(c,{ai2Battlefield:[c,same,song]}),b)).ai2Hand).toHaveLength(1);
 });
 it('Field of the Dead enters as the seventh differently named land and makes exactly one Zombie',()=>{
  const c=card(field),pending=enter(fourSeatState({ai2Battlefield:lands('ai2')}),c);expect(pending.stack).toHaveLength(1);
  expect(pending.ai2Battlefield.find(x=>x.name===field).tapped).toBe(true);
  const done=resolve(pending);expect(done.ai2Battlefield.filter(x=>x.isToken)).toHaveLength(1);expect(done.ai2Battlefield.find(x=>x.isToken).typeLine).toMatch(/Zombie/);
 });
 it('Field counts distinct names and ignores opposing entries',()=>{
  const c=card(field),s=setup(c,{ai2Battlefield:[c,...lands('ai2').slice(0,4),{...lands('ai2')[0],instanceId:'ai2_duplicate'}]});
  expect(enter(s,{...lands('ai2')[1],instanceId:'ai2_duplicate2'}).stack).toEqual([]);
  const enough=setup(c,{ai2Battlefield:[c,...lands('ai2')]});expect(enter(enough,lands('ai3')[0]).stack).toEqual([]);
  expect(enter(enough,{...lands('ai2')[0],instanceId:'ai2_another'}).stack).toHaveLength(1);
 });
 it('Field rechecks the seven names and excludes phased lands',()=>{
  const c=card(field),pending=enter(fourSeatState({ai2Battlefield:lands('ai2')}),c);
  const response=mutate(pending,[{type:'MOVE_CARD',cardId:'ai2_Forest',to:'graveyard'}]);expect(resolve(response).ai2Battlefield.some(c=>c.isToken)).toBe(false);
  expect(enter(fourSeatState({ai2Battlefield:lands('ai2').map((c,i)=>i?c:{...c,phasedOut:true})}),c).stack).toEqual([]);
 });
 it('Padeem accepts a tie for greatest artifact and declines without an own artifact',()=>{
  const c=card(padeem),artifact=(side,id,cmc)=>perm(side,id,id,'Artifact',{cmc}),own=artifact('ai2','own',3),opp=artifact('ai3','opposing',3);
  const s=setup(c,{ai2Battlefield:[c,own],ai3Battlefield:[opp]});expect(resolve(upkeep(s)).ai2Hand).toHaveLength(1);
  expect(upkeep(setup(c,{ai3Battlefield:[opp]})).stack).toEqual([]);
  expect(upkeep({...s,ai3Battlefield:[{...opp,cmc:4}]}).stack).toEqual([]);
  expect(upkeep({...s,ai3Battlefield:[{...opp,cmc:4,phasedOut:true}]}).stack).toHaveLength(1);
 });
 it('Padeem rechecks artifact mana values and uses zero for X on the battlefield',()=>{
  const c=card(padeem),own=perm('ai2','own','Chalice','Artifact',{cmc:0,manaCost:'{X}{X}',xValue:10}),opp=perm('ai3','opp','Sol Ring','Artifact',{cmc:1});
  expect(upkeep(setup(c,{ai2Battlefield:[c,own],ai3Battlefield:[opp]})).stack).toEqual([]);
  const pending=upkeep(setup(c,{ai2Battlefield:[c,{...own,cmc:3}]}));
  expect(resolve({...pending,ai3Battlefield:[{...opp,cmc:4}]}).ai2Hand).toEqual([]);
 });
});
