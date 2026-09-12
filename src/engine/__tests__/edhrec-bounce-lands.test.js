import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-bounce-lands.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {enterBattlefield,applyMutations} from '../mutations';
import {enterPlayedLand} from '../landPlay';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {landFaceForPlay} from '../modalFaces';
const LAND='Simic Growth Chamber';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,...over});
const entry=(s,side='ai2',name=LAND,over={})=>enterBattlefield(s,card(name,side),side,{},{...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const move=(s,id,to='hand')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer,{forceStackTriggers:true});
describe('bounce-land return triggers',()=>{
 it.each(SEATS)('%s gets a real trigger, can respond, and must return the only land',side=>{
  const pending=entry(fourSeatState(),side);expect(pending[side+'Battlefield'][0].tapped).toBe(true);expect(pending[side+'Hand']).toEqual([]);expect(pending.pendingLandRequests?.length||0).toBe(0);
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].controller).toBe(side);expect(pending.stack[0].targetCardId).toBeFalsy();
  const done=resolve(pending);expect(done[side+'Battlefield']).toEqual([]);expect(done[side+'Hand'][0].name).toBe(LAND);expect(done.stack).toEqual([]);
 });
 it.each(fixture.cards.filter(c=>/return a land you control/.test(c.rulesText)).map(c=>c.name))('%s returns another available land only when its trigger resolves',name=>{
  const s=entry(fourSeatState({ai2Battlefield:[card('Forest')]}),'ai2',name);expect(s.ai2Battlefield).toHaveLength(2);expect(s.stack).toHaveLength(1);
  const done=resolve(s);expect(done.ai2Battlefield.map(c=>c.name)).toEqual([name]);expect(done.ai2Hand[0].name).toBe('Forest');
 });
 it('a forced-tapped entry keeps its return trigger, and countering it keeps both lands',()=>{
  const s=entry(fourSeatState({ai2Battlefield:[card('Forest')]}),'ai2',LAND,{tapped:true});expect(s.stack).toHaveLength(1);s.stack[0].countered=true;
  const done=resolve(s);expect(done.ai2Battlefield).toHaveLength(2);expect(done.ai2Hand).toEqual([]);
 });
 it('chooses from the current battlefield after a response removes the source or another land',()=>{
  let s=entry(fourSeatState({ai2Battlefield:[card('Forest')]}));s=move(s,'ai2_'+LAND);expect(resolve(s).ai2Battlefield).toEqual([]);
  s=entry(fourSeatState({ai2Battlefield:[card('Forest')]}));s=move(s,'ai2_Forest');expect(resolve(s).ai2Battlefield).toEqual([]);
 });
 it('the trigger remains controlled by its original controller after the source changes control',()=>{
  let s=entry(fourSeatState({ai2Battlefield:[card('Forest')]}));s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+LAND,controller:'ai3'}],'ai2');
  const done=resolve(s);expect(done.ai2Battlefield).toEqual([]);expect(done.ai2Hand[0].name).toBe('Forest');expect(done.ai3Battlefield[0].name).toBe(LAND);
 });
 it('a human must select exactly one land, can choose the entering land, and can restore the choice',async()=>{
  let s=entry(human(fourSeatState({ai2Battlefield:[card('Forest')]}),'ai2'));s=resolve(s);expect(s.pendingResolutionChoice).toMatchObject({min:1,max:1,resumeKey:'returnControlledLand'});
  expect(answerResolutionChoice(s,[])).toBe(s);expect(answerResolutionChoice(s,['ai2_Forest','ai2_'+LAND])).toBe(s);expect(canRestorePendingRequests(s)).toBe(true);
  expect(canRestorePendingRequests({...s,pendingResolutionChoice:{...s.pendingResolutionChoice,min:0}})).toBe(false);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const done=answerResolutionChoice(s,['ai2_'+LAND]);expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Forest']);expect(done.ai2Hand[0].name).toBe(LAND);expect(done.pendingResolutionChoice).toBeFalsy();
 });
 it('a borrowed modal land returns front up to its owner, even with hexproof and protection',()=>{
  const mire=landFaceForPlay(card('Malakir Rebirth // Malakir Mire','ai3'),1);mire.keywords=['Hexproof','Protection from everything'];
  let s=entry(human(fourSeatState({ai2Battlefield:[mire]}),'ai2'));s=resolve(s);s=answerResolutionChoice(s,[mire.instanceId]);
  expect(s.ai3Hand[0]).toMatchObject({name:'Malakir Rebirth // Malakir Mire',typeLine:'Instant',owner:'ai3'});expect(s.ai2Hand).toEqual([]);
 });
 it('a land-entry doubler creates two independent returns and neither happens during entry',()=>{
  let s=entry(fourSeatState({ai2Battlefield:[card('Ancient Greenwarden'),card('Forest')]}));expect(s.stack).toHaveLength(2);expect(s.ai2Hand).toEqual([]);
  s=resolve(resolve(s));expect(s.ai2Battlefield.map(c=>c.name)).toEqual(['Ancient Greenwarden']);expect(s.ai2Hand).toHaveLength(2);
 });
 it('phased-out lands are unavailable, and a vanished source with no land resolves harmlessly',()=>{
  let s=entry(fourSeatState({ai2Battlefield:[card('Forest','ai2',{phasedOut:true})]}));s=move(s,'ai2_'+LAND);const done=resolve(s);expect(done.ai2Battlefield[0].phasedOut).toBe(true);expect(done.stack).toEqual([]);
 });
 it('returning a land emits leave events through the common zone-change path',()=>{
  const observer=card('Forest','ai2',{instanceId:'ai2_observer',name:'Land observer',typeLine:'Creature',power:'3',toughness:'3',rulesText:'Whenever a land you control leaves the battlefield, this creature deals 1 damage to each opponent.'});
  let s=entry(fourSeatState({ai2Battlefield:[observer,card('Forest')]}));s=resolve(s);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.playerLife).toBe(39);expect(s.aiLife).toBe(39);expect(s.ai3Life).toBe(39);expect(s.ai2Life).toBe(40);
 });
 it('landfall and bounce triggers are announced together without an extra inline return',()=>{
  let s=enterPlayedLand(fourSeatState({ai2Library:[card('Forest','ai2',{instanceId:'ai2_drawn'})],ai2Battlefield:[card('Tatyova, Benthic Druid'),card('Forest')]}),card(LAND),'ai2',false);
  expect(s.stack).toHaveLength(2);expect(s.ai2Hand).toEqual([]);expect(s.ai2Battlefield).toHaveLength(3);expect(s.ai2Life).toBe(40);
  s=resolve(resolve(s));expect(s.ai2Life).toBe(41);expect(s.ai2Hand).toHaveLength(2);expect(s.stack).toEqual([]);
 });
 it('unknown trailing instructions do not receive partial return coverage',()=>{
  const a=compileAbilities({...card(LAND),rulesText:'When this land enters, return a land you control to its owner\'s hand and choose a dimension.'}).find(a=>a.kind==='triggered');
  expect(decisionServedTrigger(a)).toBe(false);
 });
});
