import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-boast-205.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, manaCostOf } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { toScenario, loadScenario } from '../../services/scenario';
let seq=0;
const card=(name,owner,extra={})=>({...fixture.cards.find(c=>c.name===name||c.cardFaces?.[0]?.name===name),instanceId:`${owner}_boast_${++seq}`,owner,summoningSickness:false,...extra});
const setup=who=>{const s=fourSeatState({activePlayer:who});s[who+'Battlefield']=[card('Usher of the Fallen',who,{attacksThisTurn:1})];s[who+'ManaPool']={W:5,C:10};return s;};
const act=(s,who)=>{const c=s[who+'Battlefield'].find(c=>c.name==='Usher of the Fallen'),a=compileAbilities(c).find(a=>a.keyword==='boast');expect(a).toBeTruthy();return fromView(applyAiAction(viewFor(s,who),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id},who,'ai')).state,who);};
const resolve=s=>resolveScriptedItem(s,s.stack.at(-1)).state;
describe('boast limits and Birgi',()=>{
 it.each(SEATS)('%s can boast only after attacking and only once without Birgi',who=>{
  let s=setup(who);delete s[who+'Battlefield'][0].attacksThisTurn;expect(act(s,who).stack).toHaveLength(0);
  s[who+'Battlefield']=[{...s[who+'Battlefield'][0],attacksThisTurn:1}];s=act(s,who);expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(s[who+'Battlefield'].filter(c=>c.isToken)).toHaveLength(1);expect(act(s,who).stack).toHaveLength(0);
 });
 it('Birgi raises the limit to two only during the controller’s turn, and multiple copies do not add uses',()=>{
  let s=setup('ai2');s.ai2Battlefield.push(card('Birgi, God of Storytelling','ai2'),card('Birgi, God of Storytelling','ai2'));
  s=act(s,'ai2');expect(s.stack).toHaveLength(1);s=resolve(s);s=act(s,'ai2');expect(s.stack).toHaveLength(1);s=resolve(s);expect(act(s,'ai2').stack).toHaveLength(0);
  s=setup('ai2');s.activePlayer='player';s.ai2Battlefield.push(card('Birgi, God of Storytelling','ai2'));s=resolve(act(s,'ai2'));expect(act(s,'ai2').stack).toHaveLength(0);
 });
 it('the use follows the object through control changes and capture, but blink resets both attack and use history',async()=>{
  let s=resolve(act(setup('ai2'),'ai2'));const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);s=restored.state;
  expect(act(s,'ai2').stack).toHaveLength(0);const c=s.ai2Battlefield.find(c=>!c.isToken);s.aiBattlefield=[c];s.ai2Battlefield=s.ai2Battlefield.filter(x=>x!==c);s.aiManaPool={W:2,C:2};expect(act(s,'ai').stack).toHaveLength(0);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai'}],'ai');expect(s.aiBattlefield[0].boastUses).toBeUndefined();expect(act(s,'ai').stack).toHaveLength(0);
 });
 it('Dragonkin discounts only boast’s generic mana, counting actual Dragons',()=>{
  const s=fourSeatState();const c=card('Dragonkin Berserker','ai2');s.ai2Battlefield=[c,...Array.from({length:5},(_,i)=>({instanceId:'dragon'+i,typeLine:'Creature — Dragon',name:'Dragon',owner:'ai2'}))];
  const a=compileAbilities(c).find(a=>a.keyword==='boast');expect(manaCostOf(a,s,'ai2')).toMatchObject({generic:0,pips:{R:1}});
 });
 it.each(['Fearless Liberator','Axgard Braggart','Tuskeri Firewalker'])('%s resolves its printed boast after paying the shared cost',name=>{
  let s=fourSeatState({activePlayer:'ai2'});const c=card(name,'ai2',{attacksThisTurn:1,tapped:true});s.ai2Battlefield=[c];s.ai2Library=[card('Mountain','ai2')];s.ai2ManaPool={R:2,W:2,C:5};
  const a=compileAbilities(c).find(a=>a.keyword==='boast');s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id},'ai2','ai')).state,'ai2');s=resolve(s);
  if(name==='Fearless Liberator')expect(s.ai2Battlefield.find(c=>c.isToken)).toMatchObject({power:2,toughness:1});
  if(name==='Axgard Braggart')expect(s.ai2Battlefield[0]).toMatchObject({tapped:false,counters:{'+1/+1':1}});
  if(name==='Tuskeri Firewalker')expect(s.ai2Exile[0]).toMatchObject({name:'Mountain',castPermission:{includeLands:true}});
 });
 it('putting a creature onto the battlefield attacking does not satisfy boast, and countering a boast does not refund its use',()=>{
  let s=setup('ai2');delete s.ai2Battlefield[0].attacksThisTurn;s.ai2Battlefield[0].attacking=true;expect(act(s,'ai2').stack).toHaveLength(0);
  s=act(setup('ai2'),'ai2');s.stack=[];expect(act(s,'ai2').stack).toHaveLength(0);
  s={...s,turnNumber:6};expect(act(s,'ai2').stack).toHaveLength(1);
 });
 it('Frenzied Raider triggers above the boast ability, only for its controller',()=>{
  const s=setup('ai2');s.ai2Battlefield.push(card('Frenzied Raider','ai2'));s.aiBattlefield=[card('Frenzied Raider','ai')];const done=act(s,'ai2');
  expect(done.stack).toHaveLength(2);expect(done.stack.at(-1).controller).toBe('ai2');expect(resolve(done).ai2Battlefield.find(c=>c.name==='Frenzied Raider').counters).toMatchObject({'+1/+1':1});
 });
});
