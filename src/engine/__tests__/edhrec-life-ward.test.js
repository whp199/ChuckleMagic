import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-life-ward.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {resumeRequest} from '../requests';
import {observeTargetEvents} from '../targetEvents';
import {applyMutations} from '../mutations';
import {computeStatics,staticClauseServed} from '../statics';
import {wardCosts,wardClauseServed} from '../targeting';
import {lifeWardGrantOf,lifeWardCost} from '../wardShape';
import {stampPlayerProtection} from '../playerProtection';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const squelcher='Hexing Squelcher';
const card=(name,side='ai3',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',target=SEATS.find(s=>s!==side))=>{
 const s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card('Terminate',side)],[side+'ManaPool']:{B:1,R:1,C:9},[target+'Battlefield']:[card(squelcher,target)]});
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Terminate',targetCardId:target+'_'+squelcher},side,'ai')).state,side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const answer=(s,n)=>resumeRequest(s,s.pendingResolutionChoice,n).state;
const bareTarget=(s,targetId,side='ai2')=>observeTargetEvents({...s,stack:[{instanceId:'spell',controller:side,card:card('Terminate',side),targetCardId:targetId}]});
describe('life-paid ward and its creature grants',()=>{
 it.each(SEATS)('%s pays its casting mana first and then pays exactly two life for ward',side=>{
  const target=SEATS.find(s=>s!==side);let s=setup(side,target);expect(s.stack).toHaveLength(2);expect(s.stack.at(-1).ward).toMatchObject({lifeCost:2,who:side});
  expect(s[side+'ManaPool']).toMatchObject({B:0,R:0,C:9});s=resolve(s);expect(s[side+'Life']).toBe(38);expect(s[side+'ManaPool'].C).toBe(9);
  s=resolve(s);expect(s[target+'Graveyard'][0].name).toBe(squelcher);
 });
 it('offers a human payment or decline, with exact capture and seat transposition',async()=>{
  const s=resolve(human(setup('player','ai3'),'player'));expect(s.pendingResolutionChoice.labels).toEqual(['Pay 2 life','Do not pay']);expect(canRestorePendingRequests(s)).toBe(true);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
  expect(answer(restored,0).playerLife).toBe(38);const declined=answer(restored,1);expect(declined.playerLife).toBe(40);expect(declined.playerGraveyard[0].name).toBe('Terminate');
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const bad=structuredClone(s);bad.pendingResolutionChoice.payload.item.ward.lifeCost=1;expect(canRestorePendingRequests(bad)).toBe(false);
 });
 it('allows an explicit human lethal payment but the Practice policy declines one',()=>{
  let s=setup();s.ai2Life=2;s=resolve(s);expect(s.ai2Life).toBe(2);expect(s.ai2Graveyard[0].name).toBe('Terminate');
  s=human(setup('player','ai3'),'player');s.playerLife=2;s=resolve(s);expect(s.pendingResolutionChoice.labels[0]).toBe('Pay 2 life');s=answer(s,0);expect(s.seats.player.eliminated).toBeTruthy();
 });
 it('cannot use excess mana or locked life, and rechecks life when the human answers',()=>{
  let s=setup();s.ai2Life=1;s=resolve(s);expect(s.ai2Life).toBe(1);expect(s.ai2Graveyard[0].name).toBe('Terminate');
  s=stampPlayerProtection(setup(),'ai2',{lifeLock:true});s=resolve(s);expect(s.ai2Life).toBe(40);expect(s.ai2Graveyard[0].name).toBe('Terminate');
  s=resolve(human(setup('player','ai3'),'player'));s={...s,playerLife:1};s=answer(s,0);expect(s.playerLife).toBe(1);expect(s.playerGraveyard[0].name).toBe('Terminate');
 });
 it('keeps printed and granted instances separate and excludes the grant source itself',()=>{
  const a=card(squelcher),b=card(squelcher,'ai3',{instanceId:'ai3_second'}),bear=card('Grizzly Bears');
  const s=fourSeatState({ai3Battlefield:[a,b,bear,card('Forest')]});
  for(const c of [a,b,bear])expect(wardCosts(c,computeStatics(s))).toEqual([{life:2},{life:2}]);
  expect(wardCosts(s.ai3Battlefield.at(-1),computeStatics(s))).toEqual([]);
  let done=bareTarget(s,bear.instanceId);expect(done.stack).toHaveLength(3);done=resolve(done);done=resolve(done);expect(done.ai2Life).toBe(36);
  expect(bareTarget(s,bear.instanceId,'ai3').stack).toHaveLength(1);
 });
 it('respects ability loss, later grants, phasing and source departure',()=>{
  const bear=card('Grizzly Bears'),aura=card('Darksteel Mutation','ai',{attachedTo:bear.instanceId,enteredAt:3});
  let s=fourSeatState({ai3Battlefield:[card(squelcher),bear],aiBattlefield:[aura]});expect(wardCosts(bear,computeStatics(s))).toEqual([]);
  s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],enteredAt:4},bear]};expect(wardCosts(bear,computeStatics(s))).toEqual([{life:2}]);
  s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],phasedOut:true},bear]};expect(wardCosts(bear,computeStatics(s))).toEqual([]);
  s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.stack.at(-1).card.originalCard.instanceId,to:'exile'}],'ai2');s=resolve(s);expect(s.ai2Life).toBe(38);
 });
 it('copies and abilities trigger ward, repeated target observation does not, and countering ward is independent',()=>{
  let s=setup();expect(observeTargetEvents(s)).toBe(s);s.stack.at(-1).countered=true;s=resolve(s);expect(s.ai2Life).toBe(40);expect(s.stack).toHaveLength(1);
  const board=fourSeatState({ai3Battlefield:[card(squelcher)]});s=bareTarget(board,'ai3_'+squelcher);const source=s.stack[0];
  s=observeTargetEvents({...s,stack:[...s.stack,{...source,instanceId:'copy',observedTargets:[],card:{...source.card,isCopy:true}}]});expect(s.stack.filter(i=>i.ward)).toHaveLength(2);
  s=observeTargetEvents({...board,stack:[{...source,observedTargets:[],card:{...source.card,isAbility:true},isAbility:true}]});expect(s.stack.at(-1).ward.lifeCost).toBe(2);
 });
 it('declining does not counter an uncounterable spell and source-controller loss removes ward',()=>{
  let s=human(setup('player','ai3'),'player');s.stack[0].cantBeCountered=true;s=resolve(s);s=answer(s,1);expect(s.stack[0].countered).toBeFalsy();
  s=setup('ai2','ai3');s=applyMutations(s,[{type:'LOSE_GAME',loser:'ai3'}],'ai2');expect(s.stack.some(i=>i.ward)).toBe(false);expect(s.ai2Life).toBe(40);
 });
 it('the actual clauses are served without claiming other nonmana ward or broader grants',()=>{
  const c=card(squelcher),line=c.rulesText.split('\n').at(-1);expect(staticClauseServed(c,line)).toBe(true);
  expect(wardClauseServed({...c,rulesText:'Ward—Pay 2 life.'})).toBe(true);
  expect(lifeWardCost('Ward—Discard a card.')).toBeNull();expect(lifeWardGrantOf('Creatures you control have "Ward—Pay 2 life." if you control an artifact.')).toBeNull();
 });
});
