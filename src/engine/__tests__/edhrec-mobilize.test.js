import {describe,it,expect,vi} from 'vitest';
import fixture from './fixtures/edhrec-mobilize.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {compileAbilities} from '../abilities';
import {declareAttackers} from '../attackers';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>({...fixture.cards.find(c=>c.name===name)})}));
const name='Voice of Victory';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'declareAttackers',[side+'Battlefield']:[card(name,side)]});
const attack=(s,side=s.activePlayer)=>declareAttackers(s,side,[{cardId:s[side+'Battlefield'][0].instanceId,defender:SEATS.find(p=>p!==side)}]).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const tokens=(s,side=s.activePlayer)=>(s[side+'Battlefield']||[]).filter(c=>c.isToken);
const end=s=>emitEvent({...s,currentPhase:'end'},{type:'endStep',controller:s.activePlayer}).state;
describe('mobilize and grouped delayed sacrifice',()=>{
 it('compiles the actual keyword and does not mint at declaration',()=>{
  expect(compileAbilities(card(name)).find(a=>a.keyword==='mobilize')).toMatchObject({kind:'triggered',effects:[{kind:'token',amount:2,attacking:true,delayedDeparture:{action:'sacrifice',group:true}}]});
  const s=attack(setup());expect(s.stack).toHaveLength(1);expect(tokens(s)).toEqual([]);
 });
 it.each(SEATS)('%s creates tapped attacking Warriors and sacrifices them in one delayed trigger',side=>{
  let s=resolve(attack(setup(side)));expect(tokens(s,side)).toHaveLength(2);expect(tokens(s,side).every(c=>c.attacking&&c.tapped&&c.attackingPlayer===SEATS.find(p=>p!==side))).toBe(true);
  expect(s.delayedDepartures).toHaveLength(1);expect(s.delayedDepartures[0].objects).toHaveLength(2);
  s=end(s);expect(s.stack).toHaveLength(1);expect(tokens(s,side)).toHaveLength(2);s=resolve(s);expect(tokens(s,side)).toEqual([]);expect(s.delayedDepartures).toEqual([]);
 });
 it('token doubling enlarges the one delayed group, and countering that trigger keeps all tokens',()=>{
  const start=setup();start.ai2Battlefield.push(card('Doubling Season'));let s=resolve(attack(start));expect(tokens(s)).toHaveLength(4);expect(s.delayedDepartures).toHaveLength(1);
  s=end(s);expect(s.stack).toHaveLength(1);s.stack=s.stack.map(i=>({...i,countered:true}));s=resolve(s);expect(tokens(s)).toHaveLength(4);expect(end({...s,turnNumber:5}).stack).toEqual([]);
 });
 it('a removed source does not remove its trigger and a countered attack trigger creates nothing',()=>{
  let s=attack(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'}],'ai2');expect(tokens(resolve(s))).toHaveLength(2);
  const pending=attack(setup());pending.stack=pending.stack.map(i=>({...i,countered:true}));expect(tokens(resolve(pending))).toEqual([]);
 });
 it('one copied attack trigger creates a separate token group without retriggering attack abilities',()=>{
  let s=attack(setup());s.stack=[s.stack[0],{...s.stack[0],instanceId:'copy_trigger',card:{...s.stack[0].card,isCopy:true}}];s=resolve(resolve(s));expect(tokens(s)).toHaveLength(4);expect(s.stack).toEqual([]);expect(s.delayedDepartures).toHaveLength(2);expect(end(s).stack).toHaveLength(2);
 });
 it('does not sacrifice a stolen or phased token and never sacrifices a later incarnation',()=>{
  let s=resolve(attack(setup()));const [a,b]=tokens(s);s={...s,ai2Battlefield:s.ai2Battlefield.filter(c=>c!==a).map(c=>c===b?{...c,enteredAt:(c.enteredAt||0)+20}:c),ai3Battlefield:[a]};
  s=resolve(end(s));expect(tokens(s)).toHaveLength(1);expect(tokens(s,'ai3')).toHaveLength(1);
  let t=resolve(attack(setup()));t={...t,ai2Battlefield:t.ai2Battlefield.map(c=>c.isToken?{...c,phasedOut:true}:c)};expect(tokens(resolve(end(t)))).toHaveLength(2);
 });
 it('lets the human choose a different defender per Warrior and preserves the delayed group through capture',async()=>{
  let s=setup('player');s.seats.player.kind='human';s=resolve(attack(s));expect(s.pendingAsEntersChoice.kind).toBe('attackingDefender');expect(canRestorePendingRequests(s)).toBe(true);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;
  s=completeAsEntersChoice(s,s.pendingAsEntersChoice.defenderOptions.findIndex(d=>d.controller==='ai2'&&!d.cardId));
  expect(canRestorePendingRequests(s)).toBe(true);s=JSON.parse(JSON.stringify(s));s=completeAsEntersChoice(s,s.pendingAsEntersChoice.defenderOptions.findIndex(d=>d.controller==='ai3'&&!d.cardId));
  expect(tokens(s,'player').map(c=>c.attackingPlayer)).toEqual(['ai2','ai3']);expect(s.delayedDepartures).toHaveLength(1);
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(tokens(resolve(end(restored.state)),'player')).toEqual([]);
 });
});
