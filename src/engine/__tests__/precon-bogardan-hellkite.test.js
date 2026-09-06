import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {enterBattlefield,applyMutations} from '../mutations';
import {announcedTriggerSpec,zoneTargetCandidates,chooseZoneTriggerTarget,chooseDamageDivision} from '../zoneTargets';
import {dividedDamageShape,validDamageDivision} from '../damageDivision';
import {resolveScriptedItem} from '../resolution';
import {passPriority} from '../priority';
import {viewFor,fromView} from '../mirror';
import {stampPlayerProtection} from '../playerProtection';
import {stackCopy} from '../stackCopies';
import {observeTargetEvents} from '../targetEvents';
const name='Bogardan Hellkite',bodySide='player';
const setup=(human=true)=>{
 const s=podState();s.entryOrdinal=10;if(human)s.seats.player.kind='human';
 s.ai3Battlefield=[card('Steel Hellkite','ai3',{enteredAt:2}),card('Daretti, Scrap Savant','ai3',{enteredAt:3,counters:{loyalty:5}})];
 return enterBattlefield(s,card(name,bodySide),bodySide);
};
const item=s=>s.stack.find(i=>i.card.originalCard?.name===name);
const pick=(s,ids)=>chooseZoneTriggerTarget(s,ids);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const assignment=(targetId,amount)=>({targetId,amount});

describe('Bogardan Hellkite divided damage',()=>{
 it('compiles the complete printed damage division and stacks the entry ability',()=>{
  expect(dividedDamageShape(compileAbilities(card(name)).find(a=>a.kind==='triggered'))).toMatchObject({kind:'dividedDamage',amount:5});
  const s=setup();expect(s.stack).toHaveLength(1);expect(s.pendingZoneTarget).toBeTruthy();expect(s.ai3Life).toBe(40);
 });
 it('offers players, creatures, itself, and planeswalkers with a maximum of five distinct targets',()=>{
  const s=setup(),spec=announcedTriggerSpec(item(s));expect(spec).toMatchObject({zone:'damageTargets',min:0,max:5});
  expect(zoneTargetCandidates(s,spec,'player').map(c=>c.instanceId)).toEqual([...seats,'player_Bogardan Hellkite','ai3_Steel Hellkite','ai3_Daretti, Scrap Savant']);
  expect(pick(s,['ai','ai'])).toBe(s);expect(pick(s,['missing'])).toBe(s);expect(pick(s,[...seats,'ai3_Steel Hellkite','ai3_Daretti, Scrap Savant'])).toBe(s);
 });
 it.each([0,1])('%s targets resolves without an unnecessary damage picker',count=>{
  const s=pick(setup(),count?['ai3']:[]);expect(s.pendingZoneTarget).toBeNull();expect(item(s).damageAssignments).toEqual(count?[assignment('ai3',5)]:[]);
  expect(resolve(s).ai3Life).toBe(count?35:40);
 });
 it('chooses every amount before priority, without dealing damage or announcing provisional targets',()=>{
  const waiting=pick(setup(),['ai3_Steel Hellkite','ai3','ai2']);expect(announcedTriggerSpec(item(waiting)).zone).toBe('damageDivision');
  expect(item(waiting).targetCardIds).toBeUndefined();expect(item(waiting).observedTargets).toBeUndefined();expect(passPriority(waiting).action).toBe('NONE');
  const s=chooseDamageDivision(waiting,[assignment('ai3_Steel Hellkite',2),assignment('ai3',1),assignment('ai2',2)]);
  expect(s.pendingZoneTarget).toBeNull();expect(item(s).observedTargets).toContain('ai3_Steel Hellkite');expect(s.ai3Battlefield[0].damageMarked).toBeUndefined();
  const done=resolve(s);expect(done.ai3Battlefield[0].damageMarked).toBe(2);expect(done.ai3Life).toBe(39);expect(done.ai2Life).toBe(38);
 });
 it.each([[0,5],[-1,6],[1.5,3.5],[1,3],[3,3],[NaN,5]])('rejects invalid division %s + %s',(a,b)=>{
  const s=pick(setup(),['ai','ai2']);expect(chooseDamageDivision(s,[assignment('ai',a),assignment('ai2',b)])).toBe(s);
 });
 it('rejects omitted, duplicate, or unchosen targets while assigning amounts',()=>{
  const s=pick(setup(),['ai','ai2']);for(const answers of [[],[assignment('ai',5)],[assignment('ai',2),assignment('ai',3)],[assignment('ai',2),assignment('ai3',3)]])expect(chooseDamageDivision(s,answers)).toBe(s);
 });
 it('may distribute one damage to each of five targets',()=>{
  const ids=[...seats,'ai3_Steel Hellkite'],waiting=pick(setup(),ids);const done=resolve(chooseDamageDivision(waiting,ids.map(id=>assignment(id,1))));
  for(const side of seats)expect(done[side+'Life']).toBe(39);expect(done.ai3Battlefield[0].damageMarked).toBe(1);
 });
 it('may target a player and multiple planeswalkers controlled by that player',()=>{
  let s=setup();s.ai3Battlefield=[...s.ai3Battlefield,card('Daretti, Scrap Savant','ai3',{name:'Second planeswalker fixture',instanceId:'ai3_walker2',enteredAt:4,counters:{loyalty:5}})];
  const ids=['ai3','ai3_Daretti, Scrap Savant','ai3_walker2'];s=chooseDamageDivision(pick(s,ids),ids.map((id,i)=>assignment(id,i===0?1:2)));s=resolve(s);
  expect(s.ai3Life).toBe(39);expect(s.ai3Battlefield.filter(c=>c.typeLine.includes('Planeswalker')).map(c=>c.counters.loyalty)).toEqual([3,3]);
 });
 it.each(['left','reentered','hexproof','phased'])('loses only the damage assigned to a target that has %s',kind=>{
  let s=chooseDamageDivision(pick(setup(),['ai3_Steel Hellkite','ai2']),[assignment('ai3_Steel Hellkite',3),assignment('ai2',2)]);
  const c=s.ai3Battlefield[0];s={...s,ai3Battlefield:kind==='left'?s.ai3Battlefield.slice(1):s.ai3Battlefield.map(x=>x!==c?x:{...c,
   ...(kind==='reentered'?{enteredAt:99}:kind==='hexproof'?{hexproof:true}:{phasedOut:true})})};
  const done=resolve(s);expect(done.ai2Life).toBe(38);expect(done.ai3Battlefield.find(c=>c.name==='Steel Hellkite')?.damageMarked||0).toBe(0);
 });
 it('an illegal protected player does not redirect their assigned damage',()=>{
  let s=chooseDamageDivision(pick(setup(),['ai','ai2']),[assignment('ai',3),assignment('ai2',2)]);s=stampPlayerProtection(s,'ai',{everything:true});
  const done=resolve(s);expect(done.aiLife).toBe(40);expect(done.ai2Life).toBe(38);
 });
 it('all targets illegal causes the ability not to resolve',()=>{
  let s=pick(setup(),['ai3']);s=stampPlayerProtection(s,'ai3',{everything:true});const done=resolve(s);expect(done.stack).toHaveLength(0);expect(done.ai3Life).toBe(40);
 });
 it('a countered ability deals no damage',()=>{
  let s=pick(setup(),['ai3']);s={...s,stack:s.stack.map(i=>({...i,countered:true}))};expect(resolve(s).ai3Life).toBe(40);
 });
 it('uses its source after departure and does not need the Hellkite to remain on the battlefield',()=>{
  let s=pick(setup(),['ai3']);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_Bogardan Hellkite',to:'hand'}],'player');expect(resolve(s).ai3Life).toBe(35);
 });
 it('an unchanged copy keeps both target count and assigned amounts',()=>{
  let s=chooseDamageDivision(pick(setup(),['ai','ai2']),[assignment('ai',3),assignment('ai2',2)]);s={...s,stack:[...s.stack,stackCopy(item(s),'player','copy')]};
  const done=resolve(resolve(s));expect(done.aiLife).toBe(34);expect(done.ai2Life).toBe(36);
 });
 it.each(seats)('AI seat %s announces targets and a legal division automatically',side=>{
  const s=podState();s.ai3Battlefield=[card('Steel Hellkite','ai3')];const done=enterBattlefield(s,card(name,side),side);const a=item(done);
  expect(done.pendingZoneTarget).toBeNull();expect(validDamageDivision(a.damageTargets,5,a.damageAssignments)).toBe(true);expect(a.damageTargets.every(t=>t.controller!==side)).toBe(true);resolve(done);
 });
 it('pending divisions and locked target identities survive JSON and every seat view',()=>{
  const waiting=pick(setup(),['ai3_Steel Hellkite','ai2']);for(const side of seats)expect(fromView(viewFor(waiting,side),side)).toEqual(waiting);
  const chosen=chooseDamageDivision(JSON.parse(JSON.stringify(waiting)),[assignment('ai3_Steel Hellkite',3),assignment('ai2',2)]);
  for(const side of seats){const done=fromView(resolve(JSON.parse(JSON.stringify(viewFor(chosen,side)))),side);expect(done.ai2Life).toBe(38);expect(done.ai3Battlefield[0].damageMarked).toBe(3);}
 });
 it('ward waits for the locked division and observes each target only once',()=>{
  let s=setup();s.ai3Battlefield=[...s.ai3Battlefield,card('Bronze Guardian','ai3')];s=pick(s,['ai3_Steel Hellkite','ai2']);
  expect(s.stack.filter(i=>i.ward)).toHaveLength(0);expect(observeTargetEvents(s).stack.filter(i=>i.ward)).toHaveLength(0);
  s=chooseDamageDivision(s,[assignment('ai3_Steel Hellkite',3),assignment('ai2',2)]);expect(s.stack.filter(i=>i.ward)).toHaveLength(1);
  expect(observeTargetEvents(s).stack.filter(i=>i.ward)).toHaveLength(1);
 });
 it('current source lifelink gives the damage source’s controller all dealt damage',()=>{
  let s=chooseDamageDivision(pick(setup(),['ai','ai2']),[assignment('ai',3),assignment('ai2',2)]);
  const source={...s.playerBattlefield[0],lifelink:true};s={...s,playerBattlefield:[],ai3Battlefield:[...s.ai3Battlefield,source]};
  const done=resolve(s);expect(done.ai3Life).toBe(45);expect(done.playerLife).toBe(40);
 });
 it('a split damage event uses deathtouch against each damaged creature',()=>{
  let s=setup();s.ai2Battlefield=[card('Steel Hellkite','ai2',{enteredAt:1})];s.playerBattlefield=s.playerBattlefield.map(c=>({...c,deathtouch:true}));
  s=chooseDamageDivision(pick(s,['ai3_Steel Hellkite','ai2_Steel Hellkite','ai']),[assignment('ai3_Steel Hellkite',1),assignment('ai2_Steel Hellkite',1),assignment('ai',3)]);
  s=resolve(s);expect(s.ai2Battlefield).toHaveLength(0);expect(s.ai3Battlefield.some(c=>c.name==='Steel Hellkite')).toBe(false);expect(s.aiLife).toBe(37);
 });
 it('a dying observer sees the other creatures dying from the same division',()=>{
  let s=setup();s.ai3Battlefield=[card('Death Tyrant','ai3',{enteredAt:2,attacking:true}),card('Anger','ai3',{enteredAt:3,attacking:true})];
  s.playerBattlefield=s.playerBattlefield.map(c=>({...c,deathtouch:true}));
  s=chooseDamageDivision(pick(s,['ai3_Death Tyrant','ai3_Anger','ai2']),[assignment('ai3_Death Tyrant',1),assignment('ai3_Anger',1),assignment('ai2',3)]);
  s=resolve(s);expect(s.ai3Graveyard.map(c=>c.name)).toEqual(['Death Tyrant','Anger']);
  expect(s.stack.filter(i=>i.card.originalCard?.name==='Death Tyrant')).toHaveLength(2);
 });
 it('damage and death triggers from one division enter the stack in combined turn order',()=>{
  let s=setup();s.ai3Battlefield=[card('Vrondiss, Rage of Ancients','ai3',{enteredAt:2})];s.ai2Battlefield=[card('Assault Intercessor','ai2')];
  s.playerBattlefield=s.playerBattlefield.map(c=>({...c,deathtouch:true}));
  s=chooseDamageDivision(pick(s,['ai3_Vrondiss, Rage of Ancients','ai']),[assignment('ai3_Vrondiss, Rage of Ancients',1),assignment('ai',4)]);
  s=resolve(s);expect(s.stack.map(i=>i.controller)).toEqual(['ai2','ai3']);
 });
});
