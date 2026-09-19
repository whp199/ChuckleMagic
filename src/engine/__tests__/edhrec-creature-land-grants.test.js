import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-creature-land-grants.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {compileAbilities} from '../abilities';
import {applyMutations,enterBattlefield,enterBattlefieldBatch} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {getManaProduction,isUsableManaSource,canDeclareAttacker} from '../../services/rules';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const ashaya='Ashaya, Soul of the Wild';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(ashaya,side),card('Grizzly Bears',side),card('Forest',side)]});
const type=(s,c)=>effectiveTypeLine(c,computeStatics(s));
const act=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('continuous creature-to-land grants',()=>{
 it.each(SEATS)('%s controls nontoken creature Forests with correct stats, mana and combat',side=>{
  const s=setup(side),field=s[side+'Battlefield'];s[side+'Hand']=[card('Grizzly Bears',side,{instanceId:'hand'})];field.push(card('Grizzly Bears','ai3',{instanceId:'borrowed'}),card('Grizzly Bears',side,{instanceId:'token',isToken:true}),card('Grizzly Bears',side,{instanceId:'phased',phasedOut:true}));
  expect(type(s,field[1])).toBe('Creature Land — Bear Forest');expect(type(s,field[3])).toContain('Land');expect(type(s,field[4])).toBe('Creature — Bear');expect(type(s,field[5])).toBe('Creature — Bear');expect(type(s,s[side+'Hand'][0])).toBe('Creature — Bear');
  expect(effectiveStats(s,field[0])).toMatchObject({power:4,toughness:4});expect(field[1].typeLine).toBe('Creature — Bear');
  const ctx={battlefield:field,staticsMap:computeStatics(s)};expect(getManaProduction(field[1],ctx).options.some(o=>o.bundle.G===1)).toBe(true);expect(isUsableManaSource(field[1],ctx)).toBe(true);expect(canDeclareAttacker(field[1],ctx.staticsMap).ok).toBe(true);
 });
 it('pays an actual cast from an established Bear, but respects a newly entered creature’s sickness',()=>{
  let s=setup();s.ai2Battlefield=s.ai2Battlefield.filter(c=>c.name!=='Forest');s.ai2Hand=[card('Grizzly Bears','ai2',{instanceId:'cast_bear'})];
  s=act(s,'ai2',{type:'CAST_SPELL',cardId:'cast_bear'});expect(s.stack).toHaveLength(1);expect(s.ai2Battlefield[1].tapped).toBe(true);s=resolve(s);const fresh=s.ai2Battlefield.find(c=>c.instanceId==='cast_bear');expect(fresh.summoningSickness).toBe(true);expect(isUsableManaSource(fresh,{staticsMap:computeStatics(s)})).toBe(false);
  s=enterBattlefield(s,card('Lightning Greaves','ai2',{attachedTo:fresh.instanceId}),'ai2');expect(isUsableManaSource(fresh,{staticsMap:computeStatics(s)})).toBe(true);
 });
 it('fires landfall for Ashaya and later nontoken creatures, without firing it for existing creatures or tokens',()=>{
  let s=fourSeatState({ai2Battlefield:[card('Grizzly Bears'),card('Soul Warden'),card('Tireless Provisioner')]});s=enterBattlefield(s,card(ashaya),'ai2',{forceStackTriggers:true});expect(s.stack.map(i=>i.card.originalCard?.name).sort()).toEqual(['Soul Warden','Tireless Provisioner']);
  s=enterBattlefield({...s,stack:[]},card('Grizzly Bears','ai2',{instanceId:'new_bear'}),'ai2',{forceStackTriggers:true});expect(s.stack.map(i=>i.card.originalCard?.name).sort()).toEqual(['Soul Warden','Tireless Provisioner']);
  s=enterBattlefield({...s,stack:[]},card('Grizzly Bears','ai2',{instanceId:'token',isToken:true}),'ai2',{forceStackTriggers:true});expect(s.stack.map(i=>i.card.originalCard?.name)).toEqual(['Soul Warden']);
 });
 it('sees all simultaneous entrants when determining whether their entries are lands',()=>{
  let s=fourSeatState({ai2Battlefield:[card('Tireless Provisioner')]});s=enterBattlefieldBatch(s,[card(ashaya),card('Grizzly Bears')],'ai2',{forceStackTriggers:true});expect(s.stack.filter(i=>i.card.originalCard?.name==='Tireless Provisioner')).toHaveLength(2);
 });
 it('makes a Forest-check land enter untapped and rejects nonland targeting at a creature land',()=>{
  let s=setup();s.ai2Battlefield=s.ai2Battlefield.filter(c=>c.name!=='Forest');s=enterBattlefield(s,card('Hinterland Harbor'),'ai2');expect(s.ai2Battlefield.find(c=>c.name==='Hinterland Harbor').tapped).toBe(false);
  s.ai2Battlefield.push(card('Liquimetal Torque'));const source=s.ai2Battlefield.at(-1),ability=compileAbilities(source).find(a=>a.kind==='activated');s=act(s,'ai2',{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:'ai2_Grizzly Bears'});expect(s.stack).toHaveLength(0);expect(s.ai2Battlefield.at(-1).tapped).toBe(false);
 });
 it('removes grants on departure, phasing and control changes, without removing printed land types',()=>{
  const initial=setup();initial.ai2Battlefield.push(card('Dryad Arbor'));let s=applyMutations(initial,[{type:'MOVE_CARD',cardId:'ai2_'+ashaya,to:'exile'}],'ai2');expect(type(s,s.ai2Battlefield[0])).toBe('Creature — Bear');expect(type(s,s.ai2Battlefield.find(c=>c.name==='Dryad Arbor'))).toContain('Land');
  s={...initial,ai2Battlefield:initial.ai2Battlefield.map(c=>c.name===ashaya?{...c,phasedOut:true}:c)};expect(type(s,s.ai2Battlefield[1])).toBe('Creature — Bear');
  s=applyMutations(initial,[{type:'GAIN_CONTROL',cardId:'ai2_'+ashaya,controller:'ai3'}],'ai2');expect(type(s,s.ai2Battlefield[0])).toBe('Creature — Bear');expect(type(s,s.ai3Battlefield[0])).toContain('Land');
 });
 it('orders the grant against subtype changes, full type changes and ordinary ability loss',()=>{
  let s=setup();s.aiBattlefield=[card('Lignify','ai',{attachedTo:'ai2_'+ashaya,enteredAt:2})];expect(type(s,s.ai2Battlefield[0])).toBe('Legendary Creature Land — Treefolk Forest');expect(type(s,s.ai2Battlefield[1])).toContain('Land');expect(effectiveStats(s,s.ai2Battlefield[0])).toMatchObject({power:0,toughness:4});expect(getManaProduction(s.ai2Battlefield[0],{staticsMap:computeStatics(s)})).toBeNull();
  s={...s,aiBattlefield:[card('Song of the Dryads','ai',{attachedTo:'ai2_'+ashaya,enteredAt:3})]};expect(type(s,s.ai2Battlefield[1])).toBe('Creature — Bear');
  s=applyMutations(setup(),[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_'+ashaya,color:'green',subtype:'Elk',power:3,toughness:3}],'ai2');expect(type(s,s.ai2Battlefield[0])).not.toContain('Land');expect(type(s,s.ai2Battlefield[1])).toContain('Land');
 });
 it('restores derived types, counts and all four seat views without stamping raw cards',async()=>{
  const s=setup('player'),saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);expect(type(saved.state,saved.state.playerBattlefield[1])).toBe('Creature Land — Bear Forest');expect(effectiveStats(saved.state,saved.state.playerBattlefield[0]).power).toBe(3);
  for(const side of SEATS)expect(fromView(viewFor(saved.state,side),side)).toEqual(saved.state);
 });
});
