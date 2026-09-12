import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-death-grants.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {compiledSpellEffects} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {clearCleanupEffects} from '../../services/gameEngine';
const NAME='Malakir Rebirth // Malakir Mire';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card('Grizzly Bears',side)],
 [side+'Hand']:[card(NAME,side)],[side+'ManaPool']:{B:1}});
const move=(s,id,to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer,{forceStackTriggers:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const cast=(s,side=s.activePlayer,target=side+'_Grizzly Bears')=>act(s,side,{type:'CAST_SPELL',cardId:side+'_'+NAME,targetCardId:target});
describe('Malakir Rebirth: temporary granted death return',()=>{
 it.each(SEATS)('%s pays mana, loses life at resolution and gets one tapped return with a response window',side=>{
  let s=cast(setup(side));expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool'].B).toBe(0);expect(s[side+'Life']).toBe(40);
  s=resolve(s);expect(s[side+'Life']).toBe(38);expect(s[side+'Battlefield'][0].tempTriggeredAbilities).toHaveLength(1);
  s=move(s,side+'_Grizzly Bears');expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield']).toEqual([]);s=resolve(s);
  expect(s[side+'Battlefield'][0]).toMatchObject({name:'Grizzly Bears',tapped:true,summoningSickness:true});expect(s[side+'Battlefield'][0].tempTriggeredAbilities).toBeUndefined();
  s=move(s,side+'_Grizzly Bears');expect(s.stack).toEqual([]);
 });
 it('an opposing creature gets the ability, controls its trigger, and returns to its owner',()=>{
  let s=setup();s.ai3Battlefield=[{...s.ai2Battlefield[0]}];s.ai2Battlefield=[];
  s=resolve(cast(s,'ai2','ai2_Grizzly Bears'));expect(s.ai2Life).toBe(38);expect(s.ai3Life).toBe(40);expect(s.ai3Battlefield[0].tempTriggeredAbilities).toHaveLength(1);
  s=move(s,'ai2_Grizzly Bears');expect(s.stack[0].controller).toBe('ai3');s=resolve(s);expect(s.ai2Battlefield[0]).toMatchObject({owner:'ai2',tapped:true});expect(s.ai3Battlefield).toEqual([]);
 });
 it('the trigger follows a later control change while the spellcaster alone loses life',()=>{
  let s=resolve(cast(setup()));s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_Grizzly Bears',controller:'ai3'}],'ai2');
  s=move(s,'ai2_Grizzly Bears');expect(s.stack[0].controller).toBe('ai3');s=resolve(s);expect(s.ai2Battlefield[0].owner).toBe('ai2');expect(s.ai2Life).toBe(38);expect(s.ai3Life).toBe(40);
 });
 it('a creature death doubler doubles the granted ability',()=>{
  let s=resolve(cast(setup()));s.ai2Battlefield.push(card('Grizzly Bears','ai2',{name:'Teysa Karlov',instanceId:'ai2_teysa',power:'2',toughness:'4',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'}));
  s=move(s,'ai2_Grizzly Bears');expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.ai2Battlefield.filter(c=>c.name==='Grizzly Bears')).toHaveLength(1);
 });
 it('simultaneous deaths keep each creature’s separate grant and return link',()=>{
  let s=resolve(cast(setup()));s.ai3Battlefield=[{...card('Grizzly Bears','ai3'),tempTriggeredAbilities:s.ai2Battlefield[0].tempTriggeredAbilities}];
  s=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['creature'],side:'both'}}],'ai2',{forceStackTriggers:true});expect(s.stack).toHaveLength(2);
  s=resolve(resolve(s));expect(s.ai2Battlefield[0].tapped).toBe(true);expect(s.ai3Battlefield[0].tapped).toBe(true);
 });
 it('an illegal, removed or blinked target and a countered spell cause no life loss',()=>{
  for(const response of ['removed','blinked','countered']){
   let s=cast(setup());if(response==='countered')s.stack[0].countered=true;else{s=move(s,'ai2_Grizzly Bears');if(response==='blinked')s=move(s,'ai2_Grizzly Bears','battlefield');}
   s=resolve(s);expect(s.ai2Life).toBe(40);expect(s.ai2Battlefield[0]?.tempTriggeredAbilities).toBeUndefined();
  }
  const s=setup();s.ai2Battlefield=[card('Forest')];expect(cast(s,'ai2','ai2_Forest').stack).toEqual([]);expect(s.ai2Life).toBe(40);
 });
 it('cleanup removes the grant; a blink or exile does not count as dying',()=>{
  let s=clearCleanupEffects(resolve(cast(setup())));expect(move(s,'ai2_Grizzly Bears').stack).toEqual([]);
  s=resolve(cast(setup()));expect(move(s,'ai2_Grizzly Bears','exile').stack).toEqual([]);
  s=move(move(s,'ai2_Grizzly Bears','exile'),'ai2_Grizzly Bears','battlefield');expect(move(s,'ai2_Grizzly Bears').stack).toEqual([]);
 });
 it('ability loss removes an older grant, while a grant gained afterward still works',()=>{
  const aura=card('Rancor','ai2',{name:'Ability loss Aura',instanceId:'ai2_loss',attachedTo:'ai2_Grizzly Bears',enteredAt:20,
   rulesText:'Enchant creature\nEnchanted creature loses all abilities and has base power and toughness 1/1.'});
  let s=resolve(cast(setup()));s.ai2Battlefield.push(aura);expect(move(s,'ai2_Grizzly Bears').stack).toEqual([]);
  s=setup();s.ai2Battlefield.push(aura);s=resolve(cast(s));s=move(s,'ai2_Grizzly Bears');expect(s.stack).toHaveLength(1);expect(resolve(s).ai2Battlefield[0].tapped).toBe(true);
 });
 it('a pending granted trigger survives cleanup but cannot follow its card through another zone move',()=>{
  let s=move(resolve(cast(setup())),'ai2_Grizzly Bears');s=clearCleanupEffects(s);expect(resolve(s).ai2Battlefield[0].tapped).toBe(true);
  s=move(resolve(cast(setup())),'ai2_Grizzly Bears');s=move(move(s,'ai2_Grizzly Bears','exile'),'ai2_Grizzly Bears');expect(resolve(s).ai2Battlefield).toEqual([]);
 });
 it('two granted instances produce two triggers and return the card only once',()=>{
  let s=resolve(cast(setup()));s={...s,priorityPlayer:'ai2',ai2Hand:[card(NAME,'ai2',{instanceId:'ai2_again'})],ai2ManaPool:{B:1}};
  s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_again',targetCardId:'ai2_Grizzly Bears'});s=resolve(s);expect(s.ai2Life).toBe(36);
  s=move(s,'ai2_Grizzly Bears');expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('countering the granted trigger and a token death do not return anything',()=>{
  let s=move(resolve(cast(setup())),'ai2_Grizzly Bears');s.stack[0].countered=true;expect(resolve(s).ai2Battlefield).toEqual([]);
  s=setup();s.ai2Battlefield[0].isToken=true;s=move(resolve(cast(s)),'ai2_Grizzly Bears');expect(s.stack).toHaveLength(1);expect(resolve(s).ai2Battlefield).toEqual([]);
 });
 it('captures both the live grant and its later trigger, preserving mirrors and return identity',async()=>{
  let s=resolve(cast(setup('ai3')));for(const pending of [false,true]){
   if(pending)s=move(s,'ai3_Grizzly Bears');expect(canRestorePendingRequests(s)).toBe(true);
   const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
   for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  }
  expect(resolve(s).ai3Battlefield[0].tapped).toBe(true);
 });
 it('unknown extra instructions are not partially served',()=>{
  expect(compiledSpellEffects({...card(NAME),rulesText:card(NAME).rulesText+'\nChoose a dimension.'})).toEqual([]);
 });
});
