import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-departure-returns.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {departureReturnShape} from '../departureReturnShape';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {canEnchant} from '../auras';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const setup=(name,side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,
 [side+'Battlefield']:[card('Grizzly Bears',side),card(name,side,{attachedTo:side+'_Grizzly Bears'})],...over});
const move=(s,id,to='graveyard',extra={})=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to,...extra}],s.activePlayer,{forceStackTriggers:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
describe('departure returns: first destination and ownership',()=>{
 it.each(SEATS)('%s pays for Ghostform, attaches it, and returns the creature after a real death',side=>{
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card("Kaya's Ghostform",side)],
   [side+'Battlefield']:[card('Grizzly Bears',side)],[side+'ManaPool']:{B:1}});
  s=act(s,side,{type:'CAST_SPELL',cardId:side+"_Kaya's Ghostform",targetCardId:side+'_Grizzly Bears'});
  expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool'].B).toBe(0);s=resolve(s);
  expect(s[side+'Battlefield'].find(c=>c.name==="Kaya's Ghostform").attachedTo).toBe(side+'_Grizzly Bears');
  s=resolve(move(s,side+'_Grizzly Bears'));expect(s[side+'Battlefield'].map(c=>c.name)).toEqual(['Grizzly Bears']);
 });
 it.each(SEATS)('%s returns Rancor after its host dies, with a response window',side=>{
  const pending=move(setup('Rancor',side),side+'_Grizzly Bears');expect(pending.stack).toHaveLength(1);
  expect(pending[side+'Graveyard'].map(c=>c.name)).toEqual(['Grizzly Bears','Rancor']);expect(pending[side+'Hand']).toEqual([]);
  expect(pending.stack[0].card.ability.effects[0].kind).toBe('returnSubjectHand');
  const done=resolve(pending);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Rancor']);expect(done[side+'Hand'][0].departureReturn).toBeUndefined();
 });
 it.each(SEATS)('%s returns the Ghostform host to its controller from the owner’s graveyard or exile',side=>{
  for(const to of ['graveyard','exile']){
   const owner=SEATS.find(s=>s!==side),s=setup("Kaya's Ghostform",side);s[side+'Battlefield'][0].owner=owner;
   const pending=move(s,side+'_Grizzly Bears',to);expect(pending.stack).toHaveLength(1);expect(pending.stack[0].controller).toBe(side);
   expect(pending[side+'Graveyard'].map(c=>c.name)).toEqual(["Kaya's Ghostform"]);
   const done=resolve(pending);expect(done[side+'Battlefield'].map(c=>c.name)).toEqual(['Grizzly Bears']);expect(done[side+'Battlefield'][0]).toMatchObject({owner,summoningSickness:true});
   expect(done[owner+(to==='graveyard'?'Graveyard':'Exile')]).toEqual([]);expect(done[side+'Battlefield'][0].departureReturn).toBeUndefined();
  }
 });
 it('a destroyed Rancor returns to its owner, even under another player’s control',()=>{
  const s=setup('Rancor');s.ai2Battlefield[1].owner='ai3';const done=resolve(move(s,'ai2_Rancor'));
  expect(done.ai3Hand.map(c=>c.name)).toEqual(['Rancor']);expect(done.ai2Hand).toEqual([]);
 });
 it('neither milled/discarded Rancor nor one removed directly to exile triggers',()=>{
  let s=fourSeatState({ai2Hand:[card('Rancor')]});expect(move(s,'ai2_Rancor').stack).toEqual([]);
  s=fourSeatState({ai2Library:[card('Rancor')]});expect(move(s,'ai2_Rancor').stack).toEqual([]);
  expect(move(setup('Rancor'),'ai2_Rancor','exile').stack).toEqual([]);
 });
 it('countering Rancor as a spell never creates a battlefield return trigger',()=>{
  let s=fourSeatState({ai2Hand:[card('Rancor')],ai2Battlefield:[card('Grizzly Bears')],ai2ManaPool:{G:1}});
  s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_Rancor',targetCardId:'ai2_Grizzly Bears'});expect(s.stack).toHaveLength(1);
  s.stack[0].countered=true;s=resolve(s);expect(s.stack).toEqual([]);expect(s.ai2Hand).toEqual([]);expect(s.ai2Graveyard[0].name).toBe('Rancor');
 });
 it('Rancor’s illegal target makes the Aura spell fail without a return trigger',()=>{
  let s=fourSeatState({ai2Hand:[card('Rancor')],ai2Battlefield:[card('Grizzly Bears')],ai2ManaPool:{G:1}});
  s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_Rancor',targetCardId:'ai2_Grizzly Bears'});s=move(s,'ai2_Grizzly Bears');
  s=resolve(s);expect(s.stack).toEqual([]);expect(s.ai2Hand).toEqual([]);expect(s.ai2Graveyard.map(c=>c.name)).toEqual(['Grizzly Bears','Rancor']);
 });
 it('Ghostform accepts its controller’s creature or planeswalker and falls off after a control change',()=>{
  const aura=card("Kaya's Ghostform");for(const name of ['Grizzly Bears','Narset, Parter of Veils']){
   expect(canEnchant(aura,card(name),null,{auraController:'ai2',hostController:'ai2'})).toBe(true);
   expect(canEnchant(aura,card(name),null,{auraController:'ai2',hostController:'ai3'})).toBe(false);
  }
  expect(canEnchant(aura,card('Forest'),null,{auraController:'ai2',hostController:'ai2'})).toBe(false);
  const moved=applyMutations(setup("Kaya's Ghostform"),[{type:'GAIN_CONTROL',cardId:'ai2_Grizzly Bears',controller:'ai3'}],'ai2');
  expect(moved.ai2Graveyard[0].name).toBe("Kaya's Ghostform");expect(move(moved,'ai2_Grizzly Bears').stack).toEqual([]);
 });
 it('a simultaneous exile returns only the Ghostform host',()=>{
  const pending=applyMutations(setup("Kaya's Ghostform"),[{type:'DESTROY_ALL',exile:true,filter:{side:'both'}}],'ai2',{forceStackTriggers:true});
  expect(pending.stack).toHaveLength(1);const done=resolve(pending);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Grizzly Bears']);expect(done.ai2Exile[0].name).toBe("Kaya's Ghostform");
 });
 it('an exile/graveyard/exile round trip cannot be claimed, and a bounced token does not trigger',()=>{
  let s=move(setup("Kaya's Ghostform"),'ai2_Grizzly Bears','exile');s=move(move(s,'ai2_Grizzly Bears'),'ai2_Grizzly Bears','exile');
  expect(resolve(s).ai2Battlefield).toEqual([]);s=setup("Kaya's Ghostform");s.ai2Battlefield[0].isToken=true;
  expect(move(s,'ai2_Grizzly Bears','hand').stack).toEqual([]);
 });
 it('a returned-and-killed-again card cannot be claimed by its earlier Ghostform trigger',()=>{
  let s=move(setup("Kaya's Ghostform"),'ai2_Grizzly Bears');s=move(s,'ai2_Grizzly Bears','battlefield');s=move(s,'ai2_Grizzly Bears');
  const done=resolve(s);expect(done.ai2Battlefield).toEqual([]);expect(done.ai2Graveyard.some(c=>c.name==='Grizzly Bears')).toBe(true);
 });
 it('a graveyard/exile round trip breaks both return links',()=>{
  for(const name of ['Rancor',"Kaya's Ghostform"]){
   const id=name==='Rancor'?'ai2_Rancor':'ai2_Grizzly Bears';let s=move(setup(name),id);
   s=move(move(s,id,'exile'),id);const done=resolve(s);expect(done.ai2Hand).toEqual([]);expect(done.ai2Graveyard.some(c=>c.instanceId===id)).toBe(true);
  }
 });
 it('Ghostform does not trigger on a bounce, and the unattached Aura still dies',()=>{
  const done=move(setup("Kaya's Ghostform"),'ai2_Grizzly Bears','hand');expect(done.stack).toEqual([]);expect(done.ai2Hand[0].name).toBe('Grizzly Bears');expect(done.ai2Graveyard[0].name).toBe("Kaya's Ghostform");
 });
 it('tokens produce the trigger on death or exile, but cannot return',()=>{
  for(const to of ['graveyard','exile']){const s=setup("Kaya's Ghostform");s.ai2Battlefield[0].isToken=true;
   const pending=move(s,'ai2_Grizzly Bears',to);expect(pending.stack).toHaveLength(1);expect(resolve(pending).ai2Battlefield).toEqual([]);}
 });
 it('the enchantment sees a simultaneous wipe, including a planeswalker host',()=>{
  const s=setup("Kaya's Ghostform");s.ai2Battlefield[0]=card('Narset, Parter of Veils','ai2',{counters:{loyalty:3}});s.ai2Battlefield[1].attachedTo=s.ai2Battlefield[0].instanceId;
  const pending=applyMutations(s,[{type:'DESTROY_ALL',filter:{side:'both'}}],'ai2',{forceStackTriggers:true});expect(pending.stack).toHaveLength(1);
  const done=resolve(pending);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Narset, Parter of Veils']);expect(done.ai2Battlefield[0].counters.loyalty).toBe(5);
 });
 it.each(SEATS)('%s gets a real return trigger after Bolt reduces its planeswalker to zero loyalty',side=>{
  const walker=card('Narset, Parter of Veils',side,{counters:{loyalty:3}});
  let s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card('Lightning Bolt',side)],
   [side+'Battlefield']:[walker,card("Kaya's Ghostform",side,{attachedTo:walker.instanceId})],[side+'ManaPool']:{R:1}});
  s=act(s,side,{type:'CAST_SPELL',cardId:side+'_Lightning Bolt',targetCardId:walker.instanceId});expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(s[side+'Battlefield']).toEqual([]);expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(s[side+'Battlefield'][0]).toMatchObject({name:walker.name,counters:{loyalty:5}});
 });
 it('zero-loyalty departure does not trigger a creature-only observer or remove a phased walker',()=>{
  const observer=card('Grizzly Bears','ai2',{name:'Blood Artist',instanceId:'ai2_artist',rulesText:'Whenever this creature or another creature dies, target player loses 1 life and you gain 1 life.'});
  let s=fourSeatState({ai2Battlefield:[observer,card('Narset, Parter of Veils','ai2',{counters:{loyalty:0}})]});
  s=applyMutations(s,[],'ai2');expect(s.stack).toEqual([]);expect(s.ai2Life).toBe(40);
  s=fourSeatState({ai2Battlefield:[card('Narset, Parter of Veils','ai2',{counters:{loyalty:0},phasedOut:true})]});
  expect(applyMutations(s,[],'ai2').ai2Battlefield).toHaveLength(1);
 });
 it('a creature death doubler adds independent Ghostform triggers, and the card returns once',()=>{
  const s=setup("Kaya's Ghostform");s.ai2Battlefield.push(card('Grizzly Bears','ai2',{instanceId:'ai2_teysa',name:'Teysa Karlov',power:'2',toughness:'4',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'}));const pending=move(s,'ai2_Grizzly Bears');expect(pending.stack).toHaveLength(2);
  const done=resolve(resolve(pending));expect(done.ai2Battlefield.filter(c=>c.name==='Grizzly Bears')).toHaveLength(1);
 });
 it('countering the return trigger leaves the card in its destination',()=>{
  const s=move(setup("Kaya's Ghostform"),'ai2_Grizzly Bears','exile');s.stack[0].countered=true;expect(resolve(s).ai2Exile[0].name).toBe('Grizzly Bears');
 });
 it('a saved pending return preserves destination identity and mirrors for every seat',async()=>{
  const s=move(setup("Kaya's Ghostform",'ai3'),'ai3_Grizzly Bears','exile');expect(canRestorePendingRequests(s)).toBe(true);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
  expect(resolve(loaded.state).ai3Battlefield[0].name).toBe('Grizzly Bears');
 });
 it('only the complete recognized trigger is credited',()=>{
  for(const name of ['Rancor',"Kaya's Ghostform"]){const a=compileAbilities(card(name)).find(departureReturnShape);expect(a).toBeTruthy();expect(decisionServedTrigger(a)).toBe(true);}
 });
});
