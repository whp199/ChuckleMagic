import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-entry-equipment.json';
import {fourSeatState,SEATS,bear,legend,human,perm} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {computeStatics,effectiveStats} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const act=(s,side,a)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const field=(s,c)=>SEATS.flatMap(side=>s[side+'Battlefield']).find(p=>p.instanceId===c.instanceId);
const aid=(side='ai2')=>card("Sigarda's Aid",side);

describe('Equipment entry attachments',()=>{
 it.each(SEATS)('%s pays for Mithril Coat, announces its own legendary target, and attaches on resolution',side=>{
  const c=card('Mithril Coat',side),host=legend(side),other=side==='ai3'?'ai2':'ai3',s=fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[c],[side+'ManaPool']:{C:3},[side+'Battlefield']:[host,bear(side)],[other+'Battlefield']:[legend(other)]});
  const cast=act(s,side,{type:'CAST_SPELL',cardId:c.instanceId});expect(cast.stack).toHaveLength(1);expect(cast[side+'ManaPool'].C).toBe(0);
  const pending=resolve(cast);expect(pending.stack).toHaveLength(1);expect(pending.stack[0]).toMatchObject({targetCardId:host.instanceId,zoneTargetAnnounced:true});expect(field(pending,c).attachedTo).toBeUndefined();
  const done=resolve(pending);expect(field(done,c).attachedTo).toBe(host.instanceId);expect(hasKeywordWithStatics(field(done,host),'indestructible',computeStatics(done))).toBe(true);
 });
 it('Hammer sees its own entry and other Equipment, with no creature or opposing entry trigger',()=>{
  const host=bear('ai2'),hammer=card('Hammer of Nazahn'),s=fourSeatState({ai2Battlefield:[host]});
  const pending=enterBattlefield(s,hammer,'ai2');expect(pending.stack).toHaveLength(1);let done=resolve(pending);expect(field(done,hammer).attachedTo).toBe(host.instanceId);expect(effectiveStats(done,field(done,host)).power).toBe(4);
  const spear=card('Shadowspear');done=resolve(enterBattlefield(done,spear,'ai2'));expect(field(done,spear).attachedTo).toBe(host.instanceId);
  expect(enterBattlefield(done,bear('ai2','extra'),'ai2').stack).toEqual([]);expect(enterBattlefield(done,card('Lightning Greaves','ai3'),'ai3').stack).toEqual([]);
 });
 it('Aid watches only its controller’s entering Equipment and does not target opponents',()=>{
  const host=bear('ai2'),s=fourSeatState({ai2Battlefield:[aid(),host],ai3Battlefield:[legend('ai3')]}),spear=card('Shadowspear');
  const pending=enterBattlefield(s,spear,'ai2');expect(pending.stack).toHaveLength(1);expect(pending.stack[0].targetCardId).toBe(host.instanceId);expect(field(resolve(pending),spear).attachedTo).toBe(host.instanceId);
  for(const c of [bear('ai2'),card('Sol Ring'),card('Shadowspear','ai3')])expect(enterBattlefield(s,c,c.owner).stack).toEqual([]);
 });
 it('optional attachment still needs a target, while Coat specifically needs a legendary creature',()=>{
  for(const equipment of ['Mithril Coat','Hammer of Nazahn']){
   const s=fourSeatState({ai3Battlefield:[legend('ai3')]}),pending=enterBattlefield(s,card(equipment),'ai2');expect(pending.stack).toEqual([]);expect(pending.ai2Battlefield).toHaveLength(1);
  }
  const s=fourSeatState({ai2Battlefield:[bear('ai2')]});expect(enterBattlefield(s,card('Mithril Coat'),'ai2').stack).toEqual([]);
 });
 it('the human may decline a saved attachment after announcing its target',async()=>{
  const host=bear('player'),spear=card('Shadowspear','player'),s=human(fourSeatState({playerBattlefield:[aid('player'),host]}),'player');
  const pending=enterBattlefield(s,spear,'player');expect(pending.pendingZoneTarget).toBeTruthy();expect(canRestorePendingRequests(pending)).toBe(true);
  const chosen=chooseZoneTriggerTarget(pending,host.instanceId),choice=resolve(chosen);expect(choice.pendingResolutionChoice?.resumeKey).toBe('entryAttachment');expect(canRestorePendingRequests(choice)).toBe(true);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(choice,{mode:'capture'}))));expect(saved.warnings).toEqual([]);
  for(const side of SEATS)expect(fromView(viewFor(saved.state,side),side)).toEqual(saved.state);
  const done=answerResolutionChoice(saved.state,1);expect(field(done,spear).attachedTo).toBeUndefined();expect(done.stack).toEqual([]);
  expect(field(answerResolutionChoice(saved.state,0),spear).attachedTo).toBe(host.instanceId);
 });
 it('removing the observer preserves the trigger, and changing Equipment control does not invalidate attachment',()=>{
  const host=bear('ai2'),a=aid(),spear=card('Shadowspear'),pending=enterBattlefield(fourSeatState({ai2Battlefield:[a,host]}),spear,'ai2');
  const changed=mutate(pending,[{type:'MOVE_CARD',cardId:a.instanceId,to:'graveyard'},{type:'GAIN_CONTROL',cardId:spear.instanceId,controller:'ai3'}]);
  const done=resolve(changed);expect(done.ai3Battlefield[0].attachedTo).toBe(host.instanceId);
 });
 it('a blinked Equipment or target is a new object and cannot replace the announced one',()=>{
  const host=bear('ai2','host',{enteredAt:1}),spear=card('Shadowspear'),pending=enterBattlefield(fourSeatState({ai2Battlefield:[aid(),host]}),spear,'ai2');
  for(const c of [host,spear]){
   const moved=mutate(pending,[{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai2'}]);
   const original=pending.stack[0];const done=resolve({...moved,stack:[original]});expect(field(done,spear).attachedTo).toBeUndefined();
  }
 });
 it('changed target control, shroud, phasing, or lost legendary status invalidates the Coat target',()=>{
  const host=legend('ai2','host',{enteredAt:1}),c=card('Mithril Coat'),pending=enterBattlefield(fourSeatState({ai2Battlefield:[host]}),c,'ai2');
  for(const changed of [mutate(pending,[{type:'GAIN_CONTROL',cardId:host.instanceId,controller:'ai3'}]),
   {...pending,ai2Battlefield:pending.ai2Battlefield.map(p=>p.instanceId===host.instanceId?{...p,keywords:['Shroud']}:p)},
   {...pending,ai2Battlefield:pending.ai2Battlefield.map(p=>p.instanceId===host.instanceId?{...p,phasedOut:true}:p)},
   {...pending,ai2Battlefield:pending.ai2Battlefield.map(p=>p.instanceId===host.instanceId?{...p,typeLine:'Creature — Human Knight'}:p)}])expect(field(resolve(changed),c).attachedTo).toBeUndefined();
 });
 it('target protection checks the observer, while attachment protection checks the Equipment',()=>{
  const whiteProtected=bear('ai2','white',{tempProtection:['white']}),redProtected=bear('ai2','red',{tempProtection:['red']}),spear=card('Shadowspear','ai2',{colors:['R'],manaCost:'{R}'});
  const s=human(fourSeatState({ai2Battlefield:[aid(),whiteProtected,redProtected]}),'ai2'),pending=enterBattlefield(s,spear,'ai2');
  const pool=zoneTargetCandidates(pending,announcedTriggerSpec(pending.stack[0]),'ai2');expect(pool.map(c=>c.instanceId)).toEqual([redProtected.instanceId]);
  const done=resolve(chooseZoneTriggerTarget(pending,redProtected.instanceId));expect(done.pendingResolutionChoice).toBeFalsy();expect(field(done,spear).attachedTo).toBeUndefined();
 });
 it('an Equipment with shroud is not targeted, but a creature Equipment cannot attach without reconfigure',()=>{
  const host=bear('ai2'),s=fourSeatState({ai2Battlefield:[aid(),host]}),spear=card('Shadowspear','ai2',{keywords:['Shroud']});
  expect(field(resolve(enterBattlefield(s,spear,'ai2')),spear).attachedTo).toBe(host.instanceId);
  const animated={...spear,typeLine:'Artifact Creature — Equipment',power:'1',toughness:'1'};expect(field(resolve(enterBattlefield(s,animated,'ai2')),animated).attachedTo).toBeUndefined();
 });
 it('phased or silenced observers do not trigger, and a countered trigger does not attach',()=>{
  const host=bear('ai2'),a=aid(),spear=card('Shadowspear'),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:a.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  for(const board of [[{...a,phasedOut:true},host],[a,host,song]])expect(enterBattlefield(fourSeatState({ai2Battlefield:board}),spear,'ai2').stack).toEqual([]);
  const pending=enterBattlefield(fourSeatState({ai2Battlefield:[a,host]}),spear,'ai2');expect(field(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}),spear).attachedTo).toBeUndefined();
 });
 it('Hammer entering simultaneously with another Equipment sees both entries in either input order',()=>{
  const host=bear('ai2'),hammer=card('Hammer of Nazahn'),spear=card('Shadowspear');
  for(const cards of [[hammer,spear],[spear,hammer]]){
   const s=fourSeatState({ai2Battlefield:[host],ai2Graveyard:cards});
   const pending=mutate(s,[{type:'RETURN_ALL_GRAVEYARD',controller:'ai2',cardType:'artifact'}]);
   expect(pending.stack).toHaveLength(2);const done=resolve(resolve(pending));
   expect(field(done,hammer).attachedTo).toBe(host.instanceId);expect(field(done,spear).attachedTo).toBe(host.instanceId);
  }
 });
});
