// EDHREC cluster 104 — cumulative upkeep (Mystic Remora, rank 93; Glacial
// Chasm's "Pay 2 life" form). Reported from a four-seat game: Elspeth's
// Remora was never asked to pay, because "Cumulative upkeep {1}" compiled as
// an unparsed spell line. It is echo's sibling on the same upkeep-payment
// rung: the age counter goes on at resolution, the cost is the line's cost
// times the counters, a human chooses, a seat the engine answers for pays
// while the card is worth it.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-cumulative-upkeep.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {resumeRequest} from '../requests';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {cumulativeUpkeepCost,multiplyManaCost,cumulativeUpkeepDue} from '../upkeepPaymentShape';
import {cumulativeUpkeepPolicy} from '../upkeepPayments';
import {normalizeCounters} from '../../services/rules';

const remora='Mystic Remora',chasm='Glacial Chasm',ctx={forceStackTriggers:true};
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const lands=(side,n=3)=>Array.from({length:n},(_,i)=>card('Island',side,{instanceId:side+'_land'+i}));
const setup=(side='ai2',n=3,name=remora)=>fourSeatState({[side+'Battlefield']:[card(name,side),...lands(side,n)]});
const upkeep=(s,side='ai2')=>emitEvent({...s,activePlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},ctx).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const untap=(s,side)=>({...s,[side+'Battlefield']:s[side+'Battlefield'].map(c=>({...c,tapped:false}))});
const ageOf=(s,side,name=remora)=>normalizeCounters(s[side+'Battlefield'].find(c=>c.name===name)||{}).age||0;
const tapped=(s,side)=>s[side+'Battlefield'].filter(c=>c.tapped).length;
const answer=(s,n)=>resumeRequest(s,s.pendingResolutionChoice,n,ctx).state;
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};

describe('the keyword line and its arithmetic',()=>{
 // EDHREC cluster 554 — a sacrifice cost is now read as an action done once per age counter (engine/cumulativeUpkeep.js); an unknown action still refuses.
 it('reads a mana cost and a life payment, and refuses an action it does not know rather than pricing it as free',()=>{
  expect(cumulativeUpkeepCost('Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)')).toEqual({kind:'mana',manaCost:'{1}'});
  expect(cumulativeUpkeepCost('Cumulative upkeep {W}{U}')).toEqual({kind:'mana',manaCost:'{W}{U}'});
  expect(cumulativeUpkeepCost('Cumulative upkeep—Pay 2 life.')).toEqual({kind:'life',amount:2});
  expect(cumulativeUpkeepCost('Cumulative upkeep—Sacrifice a creature.')).toMatchObject({kind:'action',action:'sacrifice',cardType:'creature'});
  expect(cumulativeUpkeepCost('Cumulative upkeep—Gain control of a land you don\'t control.')).toBeNull();
  expect(cumulativeUpkeepCost('Echo {3}{W}{W}')).toBeNull();
 });
 it('multiplies the cost by the age counters — generic pips summed, coloured ones repeated',()=>{
  expect(multiplyManaCost('{1}',3)).toBe('{3}');
  expect(multiplyManaCost('{W}{U}',2)).toBe('{W}{W}{U}{U}');
  expect(multiplyManaCost('{2}{G}',2)).toBe('{4}{G}{G}');
  expect(cumulativeUpkeepDue({kind:'life',amount:2},3)).toEqual({manaCost:null,lifeCost:6,costLabel:'6 life'});
  expect(cumulativeUpkeepDue({kind:'mana',manaCost:'{1}'},2)).toEqual({manaCost:'{2}',lifeCost:null,costLabel:'{2}'});
 });
 it('compiles to a served upkeep trigger, beside the tax trigger the card already had',()=>{
  const abilities=compileAbilities(card(remora));
  const cu=abilities.find(a=>a.keyword==='cumulativeUpkeep');
  expect(cu).toMatchObject({kind:'triggered',trigger:'At the beginning of your upkeep',confidence:'exact',effects:[{kind:'cumulativeUpkeep',cost:{kind:'mana',manaCost:'{1}'}}]});
  expect(decisionServedTrigger(cu)).toBe(true);
  expect(abilities.some(a=>/casts a noncreature spell/i.test(a.trigger||''))).toBe(true);
  const life=compileAbilities(card(chasm)).find(a=>a.keyword==='cumulativeUpkeep');
  expect(life?.effects[0].cost).toEqual({kind:'life',amount:2});
  const herald=compileAbilities(card(remora,'ai2',{name:'Herald of Leshrac',rulesText:'Cumulative upkeep—Gain control of a land you don\'t control.'}));
  expect(herald.some(a=>a.keyword==='cumulativeUpkeep')).toBe(false);
 });
});

describe('cumulative upkeep is a real upkeep payment',()=>{
 it.each(SEATS)('%s pays {1}, then {2}, then lets the Remora go at {3}',side=>{
  let s=setup(side,3);
  s=upkeep(s,side);expect(s.stack).toHaveLength(1);expect(s.stack[0].card.upkeepPayment).toMatchObject({kind:'cumulativeUpkeep',cost:{kind:'mana',manaCost:'{1}'},manaCost:null});
  s=resolve(s);expect(ageOf(s,side)).toBe(1);expect(tapped(s,side)).toBe(1);expect(s.stack).toHaveLength(0);
  expect(s.logHistory.some(l=>/has 1 age counter: .* pays \{1\} or sacrifices it/.test(l))).toBe(true);
  s=resolve(upkeep(untap(s,side),side));expect(ageOf(s,side)).toBe(2);expect(tapped(s,side)).toBe(2);
  s=resolve(upkeep(untap(s,side),side));
  expect(s[side+'Battlefield'].some(c=>c.name===remora)).toBe(false);expect(s[side+'Graveyard'].some(c=>c.name===remora)).toBe(true);
  expect(tapped(s,side)).toBe(0);expect(s.seats[side].eliminated).toBeFalsy();
  expect(s.logHistory.some(l=>/does not pay \{3\} for "Mystic Remora"/.test(l))).toBe(true);
 });
 it('another seat\'s upkeep is not its upkeep',()=>{
  const s=upkeep(setup('ai2'),'ai3');expect(s.stack).toHaveLength(0);expect(ageOf(s,'ai2')).toBe(0);
 });
 it('a seat that cannot pay still gets the age counter, then sacrifices',()=>{
  const s=resolve(upkeep(setup('ai2',0)));
  expect(s.ai2Graveyard.some(c=>c.name===remora)).toBe(true);expect(s.ai2Battlefield).toHaveLength(0);
  expect(s.seats.ai2.eliminated).toBeFalsy();
 });
 it('the policy pays a small bill and declines a large one',()=>{
  const item=(manaCost,lifeCost=null)=>({controller:'ai2',card:{upkeepPayment:{manaCost,lifeCost}}});
  const s=fourSeatState();
  expect(cumulativeUpkeepPolicy(s,item('{1}'))).toBe(true);expect(cumulativeUpkeepPolicy(s,item('{W}{U}'))).toBe(true);
  expect(cumulativeUpkeepPolicy(s,item('{3}'))).toBe(false);expect(cumulativeUpkeepPolicy(s,item('{2}{G}'))).toBe(false);
  expect(cumulativeUpkeepPolicy({...s,ai2Life:40},item(null,6))).toBe(true);expect(cumulativeUpkeepPolicy({...s,ai2Life:40},item(null,8))).toBe(false);
  expect(cumulativeUpkeepPolicy({...s,ai2Life:18},item(null,4))).toBe(false);
 });
 it('never ages or sacrifices a source that left, phased out, changed identity or changed controller',()=>{
  const start=upkeep(setup('ai2',3));
  for(const why of ['left','phase','identity','control']){
   let s=structuredClone(start);
   if(why==='left')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+remora,to:'hand'}],'ai2',ctx);
   if(why==='phase')s.ai2Battlefield[0].phasedOut=true;
   if(why==='identity')s.ai2Battlefield[0].enteredAt=99;
   if(why==='control')s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+remora,controller:'ai3'}],'ai2',ctx);
   s=resolve(s);
   expect(s.ai2Graveyard).toHaveLength(0);expect(s.ai3Graveyard).toHaveLength(0);expect(tapped(s,'ai2')).toBe(0);
   const anywhere=[...s.ai2Battlefield,...s.ai3Battlefield,...s.ai2Hand].find(c=>c.name===remora);
   expect(normalizeCounters(anywhere||{}).age||0).toBe(0);
   expect(s.logHistory.some(l=>/no age counter, nothing to pay/.test(l))).toBe(true);
  }
 });
 it('countering the trigger adds no counter and keeps the permanent',()=>{
  let s=upkeep(setup('ai2',3));s.stack[0].countered=true;s=resolve(s);
  expect(s.ai2Battlefield.some(c=>c.name===remora)).toBe(true);expect(ageOf(s,'ai2')).toBe(0);expect(tapped(s,'ai2')).toBe(0);
 });
});

describe('the human\'s choice',()=>{
 it('is asked with the priced cost, survives capture, and either arm has its consequence',async()=>{
  let s=resolve(upkeep(human(setup('player',3),'player'),'player'));
  expect(s.pendingResolutionChoice).toMatchObject({resumeKey:'upkeepPayment',choiceLabel:'Cumulative upkeep',labels:['Pay {1}','Do not pay — sacrifice it']});
  expect(ageOf(s,'player')).toBe(1);
  s=await capture(s);
  expect(s.pendingResolutionChoice.labels).toEqual(['Pay {1}','Do not pay — sacrifice it']);
  const paid=answer(s,0);expect(paid.playerBattlefield.some(c=>c.name===remora)).toBe(true);expect(tapped(paid,'player')).toBe(1);expect(paid.stack).toHaveLength(0);
  const declined=answer(s,1);expect(declined.playerGraveyard[0].name).toBe(remora);expect(tapped(declined,'player')).toBe(0);expect(declined.seats.player.eliminated).toBeFalsy();
  for(const side of SEATS){const v=viewFor(s,side);expect(fromView(v,side)).toEqual(s);}
  // The second upkeep asks for {2}.
  const second=resolve(upkeep(untap(paid,'player'),'player'));
  expect(second.pendingResolutionChoice.labels).toEqual(['Pay {2}','Do not pay — sacrifice it']);expect(ageOf(second,'player')).toBe(2);
 });
 it('refuses altered captured terms: the age, the priced cost, the line\'s cost, the object',()=>{
  const s=resolve(upkeep(human(setup('player',3),'player'),'player'));
  expect(canRestorePendingRequests(s)).toBe(true);
  const tamper=(f)=>{const bad=structuredClone(s);f(bad);return canRestorePendingRequests(bad);};
  expect(tamper(b=>{b.stack[0].card.upkeepPayment.age=2;})).toBe(false);
  expect(tamper(b=>{b.stack[0].card.upkeepPayment.manaCost='{9}';b.stack[0].card.upkeepPayment.costLabel='{9}';})).toBe(false);
  expect(tamper(b=>{b.stack[0].card.upkeepPayment.cost={kind:'mana',manaCost:'{0}'};})).toBe(false);
  expect(tamper(b=>{b.stack[0].card.upkeepPayment.enteredAt=99;})).toBe(false);
  expect(tamper(b=>{b.playerBattlefield[0].counters={age:3};})).toBe(false);
  expect(tamper(b=>{b.pendingResolutionChoice.labels=['Pay {1}','Keep it free'];})).toBe(false);
 });
 it('an unaffordable bill is not asked — the counter goes on and the permanent is sacrificed',()=>{
  const s=resolve(upkeep(human(setup('player',0),'player'),'player'));
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.playerGraveyard.some(c=>c.name===remora)).toBe(true);
 });
});

describe('the life form (Glacial Chasm)',()=>{
 it('charges 2 life per age counter and the engine seat stops once the bill passes its comfort',()=>{
  let s=setup('ai2',0,chasm);s.ai2Life=40;
  s=resolve(upkeep(s));expect(s.ai2Life).toBe(38);expect(ageOf(s,'ai2',chasm)).toBe(1);
  s=resolve(upkeep(s));expect(s.ai2Life).toBe(34);
  s=resolve(upkeep(s));expect(s.ai2Life).toBe(28);expect(ageOf(s,'ai2',chasm)).toBe(3);
  // 8 life at four counters is past the policy's comfort: sacrificed, life untouched.
  s=resolve(upkeep(s));expect(s.ai2Life).toBe(28);expect(s.ai2Graveyard.some(c=>c.name===chasm)).toBe(true);
 });
 it('asks the human in life, and a seat without the life to pay sacrifices instead',async()=>{
  let s=human(setup('player',0,chasm),'player');s.playerLife=40;
  s=resolve(upkeep(s,'player'));expect(s.pendingResolutionChoice.labels).toEqual(['Pay 2 life','Do not pay — sacrifice it']);
  s=await capture(s);const paid=answer(s,0);expect(paid.playerLife).toBe(38);expect(paid.playerBattlefield.some(c=>c.name===chasm)).toBe(true);
  let poor=human(setup('player',0,chasm),'player');poor.playerLife=1;
  poor=resolve(upkeep(poor,'player'));expect(poor.pendingResolutionChoice).toBeFalsy();expect(poor.playerGraveyard.some(c=>c.name===chasm)).toBe(true);expect(poor.playerLife).toBe(1);
 });
});
