import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-shared-types.json';
import {fourSeatState,SEATS,bear,perm} from './deckd.fixture';
import {effectiveStats} from '../statics';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {resolveCombatDamageStep} from '../combatDamage';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const coat=side=>card('Coat of Arms',side);
const stats=(s,c)=>effectiveStats(s,SEATS.flatMap(side=>s[side+'Battlefield']).find(p=>p.instanceId===c.instanceId));
const mutate=(s,m)=>applyMutations(s,m,'ai2',{forceStackTriggers:true});
const act=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};

describe('shared creature-type bonuses',()=>{
 it.each(SEATS)('%s casts Coat of Arms and buffs matching creatures at all four seats',side=>{
  const c=coat(side),creatures=SEATS.map(s=>bear(s)),s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],[side+'ManaPool']:{C:5},...Object.fromEntries(SEATS.map((s,i)=>[s+'Battlefield',[creatures[i]]]))});
  const pending=act(s,side,{type:'CAST_SPELL',cardId:c.instanceId});expect(pending.stack).toHaveLength(1);expect(pending[side+'ManaPool'].C).toBe(0);expect(stats(pending,creatures[0]).power).toBe(2);
  const done=resolve(pending);for(const creature of creatures)expect(stats(done,creature)).toMatchObject({power:5,toughness:5});
 });
 it('counts each matching creature only once, even when two types overlap',()=>{
  const a=bear('ai2','a',{typeLine:'Creature — Goblin Warrior'}),b=bear('ai2','b',{typeLine:'Creature — Goblin Warrior'}),c=bear('ai3','c',{typeLine:'Creature — Goblin Shaman'}),s=fourSeatState({ai2Battlefield:[coat('ai2'),a,b],ai3Battlefield:[c]});
  for(const creature of [a,b,c])expect(stats(s,creature).power).toBe(4);
 });
 it('changelings share with each typed creature but creatures without creature subtypes get no bonus',()=>{
  const a=card('Changeling Outcast'),b=bear('ai3'),c=bear('ai','elf',{typeLine:'Creature — Elf Druid'}),blank=bear('player','blank',{typeLine:'Artifact Creature'}),shrine=bear('player','shrine',{typeLine:'Legendary Enchantment Creature — Shrine'});
  const s=fourSeatState({ai2Battlefield:[coat('ai2'),a],ai3Battlefield:[b],aiBattlefield:[c],playerBattlefield:[blank,shrine]});
  expect(stats(s,a).power).toBe(3);expect(stats(s,b).power).toBe(3);expect(stats(s,c).power).toBe(3);expect(stats(s,blank).power).toBe(2);expect(stats(s,shrine).power).toBe(2);
 });
 it('uses current chosen and transformed creature types and ignores noncreature Kindred permanents',()=>{
  const a=bear('ai2'),b=card('Roaming Throne','ai3',{chosenType:'Bear'}),tribal=perm('ai2','tribal','Kindred Bear','Kindred Enchantment — Bear'),s=fourSeatState({ai2Battlefield:[coat('ai2'),a,tribal],ai3Battlefield:[b]});
  expect(stats(s,a).power).toBe(3);expect(stats(s,b).power).toBe(5);
  const aura=perm('ai2','lignify','Lignify','Kindred Enchantment — Treefolk Aura',{attachedTo:b.instanceId,rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'}),changed={...s,ai2Battlefield:[...s.ai2Battlefield,aura]};expect(stats(changed,a).power).toBe(2);expect(stats(changed,b)).toMatchObject({power:0,toughness:4});
 });
 it('tokens and later arrivals update bonuses immediately, and phasing a matching creature removes its contribution',()=>{
  const a=bear('ai2'),b=bear('ai3','token',{isToken:true}),s=fourSeatState({ai2Battlefield:[coat('ai2'),a]});
  const entered=enterBattlefield(s,b,'ai3');expect(stats(entered,a).power).toBe(3);expect(stats(entered,b).power).toBe(3);
  expect(stats({...entered,ai3Battlefield:[{...entered.ai3Battlefield[0],phasedOut:true}]},a).power).toBe(2);
 });
 it('multiple Coats add their bonuses; changing control preserves their global scope; silencing or phasing a Coat disables it',()=>{
  const c=coat('ai2'),d=coat('ai3'),a=bear('ai2'),b=bear('ai3'),s=fourSeatState({ai2Battlefield:[c,a],ai3Battlefield:[d,b]});expect(stats(s,a).power).toBe(4);
  expect(stats(mutate(s,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'player'}]),a).power).toBe(4);
  const song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:c.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const field of [[{...c,phasedOut:true},a],[c,a,song]])expect(stats({...s,ai2Battlefield:field},a).power).toBe(3);
 });
 it('removing a matching creature can make marked damage lethal to the remaining creature through state-based actions',()=>{
  const a=bear('ai2','a',{damageMarked:2}),b=bear('ai3','b'),s=fourSeatState({ai2Battlefield:[coat('ai2'),a],ai3Battlefield:[b]});expect(stats(s,a).toughness).toBe(3);
  const done=mutate(s,[{type:'MOVE_CARD',cardId:b.instanceId,to:'graveyard'}]);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Coat of Arms']);expect(done.ai2Graveyard.map(c=>c.instanceId)).toContain(a.instanceId);
 });
 it('a real removal spell ends the bonus and leaves counters and temporary pumps intact',()=>{
  const c=coat('ai2'),a=bear('ai2','a',{counters:{'+1/+1':2},tempPower:1,tempToughness:1}),b=bear('ai3'),spell=card("Nature's Claim",'ai3'),s=fourSeatState({ai2Battlefield:[c,a],ai3Battlefield:[b],ai3Hand:[spell],ai3ManaPool:{G:2}});
  const pending=act(s,'ai3',{type:'CAST_SPELL',cardId:spell.instanceId,targetCardId:c.instanceId});expect(pending.stack).toHaveLength(1);expect(stats(pending,a).power).toBe(6);expect(stats(resolve(pending),a)).toMatchObject({power:5,toughness:5});
 });
 it('capture and every seat perspective preserve a derived global bonus',async()=>{
  const a=bear('ai2'),b=bear('ai3'),s=fourSeatState({ai2Battlefield:[coat('ai2'),a],ai3Battlefield:[b]});
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);expect(stats(saved.state,a).power).toBe(3);
  for(const side of SEATS){const same=fromView(viewFor(saved.state,side),side);expect(stats(same,a).power).toBe(3);expect(same).toEqual(saved.state);}
 });
 it('combat uses the current shared-type power',()=>{
  const a=bear('ai2','attacker',{attacking:true,attackingPlayer:'ai3'}),b=bear('ai'),s=fourSeatState({activePlayer:'ai2',currentPhase:'declareBlockers',blocksDeclaredBy:{player:true,ai:true,ai2:true,ai3:true},ai2Battlefield:[coat('ai2'),a],aiBattlefield:[b]});
  const result=resolveCombatDamageStep(s);expect(result.ai3Life).toBe(37);expect(result.aiLife).toBe(40);
 });
});
