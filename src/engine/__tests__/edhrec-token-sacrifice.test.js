import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-token-sacrifice.json';
import {applyMutations,applyTapPlanSacrifices} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {tokenCopySpec} from '../tokens';
import {fourSeatState,perm,bear,basic,lifeOf} from './deckd.fixture';

const card=(name,seat='ai2')=>({...fixture.cards.find(c=>c.name===name),instanceId:seat+'_'+name,owner:seat,counters:{}});
const token=(name,seat='ai2')=>perm(seat,name,name,'Token Artifact — '+name,{isToken:true});
const mutate=(s,muts)=>applyMutations(s,muts,s.activePlayer,{forceStackTriggers:true});
const sacrifice=(s,c)=>mutate(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard',sacrifice:true}]);
const resolveAll=s=>{
 for(let n=0;s.stack.length&&n<30;n++){
  const item=s.stack.at(-1),r=resolveScriptedItem(s,item,{forceStackTriggers:true});
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();s=r.state;
 }
 expect(s.stack).toEqual([]);return s;
};
const create=(s,seat='ai2',amount=3,extra={})=>mutate(s,[{type:'CREATE_TOKEN',controller:seat,name:'Treasure',typeLine:'Token Artifact — Treasure',amount,custom:true,...extra}]);

describe('token creation and sacrifice observers',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it('Mirkwood Bats drains each opponent once per token created by '+seat,()=>{
  const s=create(fourSeatState({[seat+'Battlefield']:[card('Mirkwood Bats',seat)]}),seat);
  expect(s.stack).toHaveLength(3);expect(s.stack.every(i=>i.controller===seat)).toBe(true);
  expect(lifeOf(resolveAll(s))).toEqual(Object.fromEntries(s.turnOrder.map(side=>[side,side===seat?40:37])));
 });
 it('opposing tokens and ordinary token deaths do not trigger Mirkwood Bats',()=>{
  let s=create(fourSeatState({ai2Battlefield:[card('Mirkwood Bats'),token('Treasure')]}),'player');
  expect(s.stack).toEqual([]);
  s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_Treasure',to:'graveyard',destroy:true}]);expect(s.stack).toEqual([]);
 });
 it('a sacrificed token triggers even when its move to the graveyard is replaced by exile',()=>{
  const treasure={...token('Treasure'),unearthed:{id:'old'}};
  const s=sacrifice(fourSeatState({ai2Battlefield:[card('Mirkwood Bats'),treasure]}),treasure);
  expect(s.stack).toHaveLength(1);expect(resolveAll(s).playerLife).toBe(39);
 });
 it('a permanent spell copy becomes a token without being created',()=>{
  const s=create(fourSeatState({ai2Battlefield:[card('Mirkwood Bats')]}),'ai2',1,{notCreated:true});
  expect(s.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(1);expect(s.stack).toEqual([]);
  expect(s.tokensCreatedThisTurn?.ai2||0).toBe(0);
 });
 it('token copies of Mirkwood Bats see themselves and their batch mates created',()=>{
  const s=mutate(fourSeatState(),[tokenCopySpec(card('Mirkwood Bats'),{controller:'ai2',amount:2})]);
  expect(s.stack).toHaveLength(4);expect(resolveAll(s).playerLife).toBe(36);
 });
 it('Treasure mana payments pass through the same sacrifice observer',()=>{
  const treasure=token('Treasure'),s=applyTapPlanSacrifices(fourSeatState({ai2Battlefield:[card('Mirkwood Bats'),treasure]}),[{instanceId:treasure.instanceId,sacrifice:true}],'ai2',{forceStackTriggers:true});
  expect(s.ai2Battlefield).toHaveLength(1);expect(s.stack).toHaveLength(1);expect(resolveAll(s).playerLife).toBe(39);
 });
 for(const seat of ['player','ai','ai2','ai3'])it('Mayhem Devil observes a permanent sacrificed by '+seat+' and damages its chosen target',()=>{
  const land=basic(seat,'land','Forest','G'),state=fourSeatState({ai2Battlefield:[card('Mayhem Devil')]});state[seat+'Battlefield'].push(land);
  const s=sacrifice(state,land);expect(s.stack).toHaveLength(1);
  s.stack[0]={...s.stack[0],targetCardId:'ai3'};
  expect(resolveAll(s).ai3Life).toBe(39);
 });
 it('Mayhem Devil sees all simultaneous sacrifices including its own',()=>{
  const s=mutate(fourSeatState({ai2Battlefield:[card('Mayhem Devil'),bear('ai2')],ai3Battlefield:[bear('ai3')]}),[{type:'SACRIFICE_ALL',filter:{side:'all',types:['creature']}}]);
  expect(s.stack).toHaveLength(3);s.stack=s.stack.map(i=>({...i,targetCardId:'player'}));expect(resolveAll(s).playerLife).toBe(37);
 });
 it('Mayhem Devil does not trigger from destroying a permanent',()=>{
  const s=mutate(fourSeatState({ai2Battlefield:[card('Mayhem Devil'),bear('ai2')]}),[{type:'MOVE_CARD',cardId:'ai2_bear',to:'graveyard',destroy:true}]);
  expect(s.stack).toEqual([]);
 });
 it('Tireless Tracker grows for its controller’s sacrificed Clues, including nontoken Clues',()=>{
  for(const isToken of [false,true]){
   const clue={...token('Clue'),isToken};const s=sacrifice(fourSeatState({ai2Battlefield:[card('Tireless Tracker'),clue]}),clue);
   expect(s.stack).toHaveLength(1);expect(resolveAll(s).ai2Battlefield[0].counters['+1/+1']).toBe(1);
  }
 });
 it('Tireless Tracker ignores other artifact subtypes and opposing Clues',()=>{
  for(const [name,seat] of [['Treasure','ai2'],['Clue','ai3']]){
   const c=token(name,seat),state=fourSeatState({ai2Battlefield:[card('Tireless Tracker')]});state[seat+'Battlefield'].push(c);
   expect(sacrifice(state,c).stack).toEqual([]);
  }
 });
});
