import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-pact-payments.json';
import {fourSeatState,SEATS,human,spellItem} from './deckd.fixture';
import {compileAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {resumeRequest} from '../requests';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {upkeepPaymentCost} from '../upkeepPaymentShape';
const names=['Pact of Negation',"Summoner's Pact",'Slaughter Pact','Pact of the Titan','Intervention Pact'];
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const ctx={forceStackTriggers:true};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai'),ctx).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled,s.stack.at(-1)?.card.name).toBe(true);return r.state;};
const upkeep=(s,side)=>emitEvent({...s,activePlayer:side,priorityPlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},ctx).state;
const answer=(s,n)=>resumeRequest(s,s.pendingResolutionChoice,n,ctx).state;
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};
const setup=(side='ai2')=>{const other=SEATS.find(x=>x!==side);return fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card('Pact of Negation',side)],stack:[spellItem(card('Giant Growth',other),other,{targetCardId:other+'_Grizzly Bears'})],[other+'Battlefield']:[card('Grizzly Bears',other)]});};
const castPact=(s,side=s.activePlayer)=>act(s,side,{type:'CAST_SPELL',cardId:side+'_Pact of Negation',targetCardId:s.stack.at(-1).instanceId});
const scheduled=(side='ai2')=>resolve(castPact(setup(side),side));
const manaBoard=side=>['Forest','Forest','Forest','Island','Island'].map((n,i)=>card(n,side,{instanceId:side+'_land'+i}));
describe('Pacts create independent next-upkeep payments only when they resolve',()=>{
 it.each(names)('%s compiles the whole delayed payment into a spell effect',name=>{
  const a=compileAbilities(card(name));expect(a.at(-1)).toMatchObject({kind:'spell',effects:[{kind:'scheduleUpkeepPayment',manaCost:expect.any(String)}]});expect(a.some(a=>a.kind==='triggered')).toBe(false);
 });
 it.each(SEATS)('%s casts a zero-cost Pact, counters a real spell, and pays from five real lands at its own next upkeep',side=>{
  let s=scheduled(side);expect(s.upkeepPayments).toEqual([{controller:side,manaCost:'{3}{U}{U}',sourceName:'Pact of Negation'}]);expect(s.stack).toEqual([]);expect(s[SEATS.find(x=>x!==side)+'Graveyard'].some(c=>c.name==='Giant Growth')).toBe(true);expect(s[side+'Graveyard'].some(c=>c.name==='Pact of Negation')).toBe(true);
  const other=SEATS.find(x=>x!==side);s=upkeep(s,other);expect(s.stack).toEqual([]);expect(s.upkeepPayments).toHaveLength(1);
  s=upkeep({...s,[side+'Battlefield']:manaBoard(side)},side);expect(s.upkeepPayments).toEqual([]);expect(s.stack.at(-1).card.upkeepPayment.manaCost).toBe('{3}{U}{U}');s=resolve(s);expect(s.seats[side].eliminated).toBeFalsy();expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(upkeep(s,side).stack).toEqual([]);
 });
 it.each(SEATS)('%s loses for nonpayment instead of borrowing another seat’s mana',side=>{
  let s=scheduled(side);const other=SEATS.find(x=>x!==side);s[other+'Battlefield']=manaBoard(other);const done=resolve(upkeep(s,side));expect(done.seats[side].eliminated).toBeTruthy();expect(done.seats[other].eliminated).toBeFalsy();expect(done[other+'Battlefield'].every(c=>!c.tapped)).toBe(true);
 });
 it('creates no payment when the Pact is countered or has lost its target',()=>{
  for(const why of ['countered','fizzle']){let s=castPact(setup());if(why==='countered')s.stack.at(-1).countered=true;else s.stack=s.stack.slice(1);s=resolve(s);expect(s.upkeepPayments||[]).toEqual([]);}
 });
 it('consumes the debt when its trigger is countered, and the original spell can leave the graveyard',()=>{
  let s=scheduled();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Pact of Negation',to:'exile'}],'ai2',ctx);s=upkeep(s,'ai2');expect(s.stack).toHaveLength(1);s.stack[0].countered=true;s=resolve(s);expect(s.seats.ai2.eliminated).toBeFalsy();expect(upkeep(s,'ai2').stack).toEqual([]);
 });
 it('handles an extra upkeep in the same turn and keeps multiple Pact copies as separate payments',()=>{
  let s=fourSeatState({ai2Hand:[card('Pact of the Titan')]});s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_Pact of the Titan'});s.stack.push({...s.stack.at(-1),instanceId:'pact_copy',card:{...s.stack.at(-1).card,isCopy:true}});s=resolve(s);s=resolve(s);expect(s.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(2);expect(s.upkeepPayments).toHaveLength(2);const pending=upkeep(s,'ai2');expect(pending.turnNumber).toBe(s.turnNumber);expect(pending.stack).toHaveLength(2);expect(new Set(pending.stack.map(i=>i.instanceId)).size).toBe(2);
 });
 it('offers a human payment or an explicit decline, preserving both the pending debt and the choice through capture',async()=>{
  let s=await capture(human(scheduled('player'),'player'));s=await capture(resolve(upkeep({...s,playerBattlefield:manaBoard('player')},'player')));expect(s.pendingResolutionChoice.resumeKey).toBe('upkeepPayment');
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const paid=answer(s,0);expect(paid.playerBattlefield.every(c=>c.tapped)).toBe(true);expect(paid.pendingResolutionChoice).toBeNull();expect(paid.seats.player.eliminated).toBeFalsy();
  const declined=answer(s,1);expect(declined.seats.player.eliminated).toBeTruthy();
 });
 it('cannot spend the same mana twice for two human payments',()=>{
  let s=scheduled('player');s={...human(s,'player'),playerBattlefield:manaBoard('player'),upkeepPayments:[...s.upkeepPayments,...s.upkeepPayments]};s=resolve(upkeep(s,'player'));s=answer(s,0);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.seats.player.eliminated).toBeTruthy();
 });
 it('clears untriggered debts when their controller leaves the game',()=>{
  const s=applyMutations(scheduled(),[{type:'LOSE_GAME',loser:'ai2',sourceName:'Test'}],'ai2',ctx);expect(s.upkeepPayments).toEqual([]);
 });
 it('revalidates payment on the answer and rejects capture with a missing trigger or altered terms',()=>{
  const s=resolve(upkeep({...human(scheduled('player'),'player'),playerBattlefield:manaBoard('player')},'player'));
  for(const change of ['missing','controller','labels','cost']){const bad=structuredClone(s);if(change==='missing')bad.stack=[];if(change==='controller')bad.stack[0].controller='ai3';if(change==='labels')bad.pendingResolutionChoice.labels=['Free'];if(change==='cost')bad.stack[0].card.upkeepPayment.manaCost='{X}';expect(canRestorePendingRequests(bad)).toBe(false);}
  const done=answer({...s,playerBattlefield:[]},0);expect(done.seats.player.eliminated).toBeTruthy();
 });
 it('resolves a real Slaughter Pact and Summoner’s Pact with their separate delayed terms',()=>{
  for(const name of ['Slaughter Pact',"Summoner's Pact"]){let s=fourSeatState({ai2Hand:[card(name)],ai2Library:[card('Grizzly Bears'),card('Island')],ai3Battlefield:[card('Grizzly Bears','ai3')]});s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_'+name,...(name==='Slaughter Pact'?{targetCardId:'ai3_Grizzly Bears'}:{})});s=resolve(s);expect(s.upkeepPayments).toHaveLength(1);expect(s.upkeepPayments[0].sourceName).toBe(name);if(name==='Slaughter Pact')expect(s.ai3Graveyard[0].name).toBe('Grizzly Bears');else expect(s.ai2Hand[0].name).toBe('Grizzly Bears');}
 });
 it('refuses partial payments, other timing and extra consequences as whole clauses',()=>{
  for(const text of ["At the beginning of your next upkeep, pay {3}{U}{U}.","At the beginning of each upkeep, pay {3}{U}{U}. If you don't, you lose the game.","At the beginning of your next upkeep, pay {X}. If you don't, you lose the game.","At the beginning of your next upkeep, pay {3}{U}{U}. If you don't, you lose the game. Draw a card."])expect(upkeepPaymentCost(text)).toBeNull();
 });
});
