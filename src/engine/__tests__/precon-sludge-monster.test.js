import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {computeStatics,effectiveStats,hasLostAllAbilities,counterTransformOf} from '../statics';
import {hasKeywordWithStatics,getManaProduction} from '../../services/rules';
import {applyMutations,enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {announceZoneTargets,chooseZoneTriggerTarget,announcedTriggerSpec,zoneTargetCandidates} from '../zoneTargets';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {attachEquipment} from '../equipment';
import {stripUntilEndOfTurn} from '../temporary';
import {protectionFrom} from '../targeting';
import {activeDamageGrants} from '../grantedTriggers';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Sludge Monster',sludge=(side='player',extra={})=>card(name,side,{enteredAt:2,...extra});
const setup=()=>{const s=podState();s.entryOrdinal=10;s.playerBattlefield=[sludge()];s.ai3Battlefield=[card('Steel Hellkite','ai3',{enteredAt:1,counters:{slime:1}})];return s;};
const stats=s=>effectiveStats(s,s.ai3Battlefield[0]);
const lost=(s,c=s.ai3Battlefield[0])=>hasLostAllAbilities(computeStatics(s),c);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const attack=(s,side='player')=>announceZoneTargets(emitEvent(s,{type:'attack',controller:side,subject:s[side+'Battlefield'][0]}).state);
const human=()=>{const s=setup();s.seats.player.kind='human';s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,counters:{}}));return s;};

describe('Sludge Monster',()=>{
 it('recognizes only the complete static shape and an optional other-creature counter trigger',()=>{
  const c=sludge();expect(counterTransformOf(c.rulesText.split('\n')[1])).toEqual({exceptType:'horror',counter:'slime',power:2,toughness:2});
  expect(counterTransformOf('Non-Horror creatures with slime counters on them lose all abilities.')).toBeNull();
  expect(compileAbilities(c).find(a=>a.kind==='triggered')).toMatchObject({optionalOtherCounter:true,effects:[{kind:'counter',counterType:'slime',amount:1}]});
 });
 it.each(seats)('a source controlled by %s suppresses marked creatures across all four seats',side=>{
  const s=podState();for(const seat of seats)s[seat+'Battlefield']=[card('Steel Hellkite',seat,{counters:{slime:1}})];s[side+'Battlefield'].push(sludge(side));
  for(const seat of seats){const c=s[seat+'Battlefield'][0];expect(effectiveStats(s,c)).toEqual({power:2,toughness:2});expect(lost(s,c)).toBe(true);expect(hasKeywordWithStatics(c,'flying',computeStatics(s))).toBe(false);}
 });
 it.each(['unmarked','Horror','changeling','phased','noncreature'])('does not suppress a %s permanent',kind=>{
  const s=setup();let c=s.ai3Battlefield[0];
  if(kind==='unmarked')c={...c,counters:{}};
  if(kind==='Horror')c={...c,typeLine:'Creature — Horror'};
  if(kind==='changeling')c={...c,keywords:['Changeling','Flying']};
  if(kind==='phased')c={...c,phasedOut:true};
  if(kind==='noncreature')c={...c,typeLine:'Artifact'};
  s.ai3Battlefield=[c];expect(lost(s)).toBe(false);
 });
 it('slime counters from any source work, and additional slime counters do not repeat the base setting',()=>{
  const s=setup();s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,counters:{slime:9,'+1/+1':2},tempPower:3,tempToughness:1}));expect(stats(s)).toEqual({power:7,toughness:5});
 });
 it.each(['leaves','phased','loses abilities','loses last counter','becomes Horror'])('restores the creature when the source %s or the target stops qualifying',kind=>{
  let s=setup();
  if(kind==='leaves')s={...s,playerBattlefield:[]};
  if(kind==='phased')s={...s,playerBattlefield:[sludge('player',{phasedOut:true})]};
  if(kind==='loses abilities')s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:s.playerBattlefield[0].instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai3');
  if(kind==='loses last counter')s={...s,ai3Battlefield:s.ai3Battlefield.map(c=>({...c,counters:{slime:0}}))};
  if(kind==='becomes Horror')s={...s,ai3Battlefield:s.ai3Battlefield.map(c=>({...c,typeLine:'Artifact Creature — Dragon Horror'}))};
  expect(lost(s)).toBe(false);expect(stats(s)).toEqual({power:5,toughness:5});
 });
 it('a transform Aura on the source suppresses the global ability in any seat order',()=>{
  for(const side of seats){const s=setup();s[side+'Battlefield']=[...s[side+'Battlefield'],{name:'Blank fixture',instanceId:'aura',owner:side,typeLine:'Enchantment — Aura',attachedTo:s.playerBattlefield[0].instanceId,rulesText:'Enchanted creature loses all abilities.'}];expect(lost(s)).toBe(false);}
 });
 it('a affected source may remove its own ability without oscillating or ending its started effect',()=>{
  const s=setup();s.playerBattlefield=[sludge('player',{typeLine:'Creature — Bear',counters:{slime:1}})];expect(lost(s,s.playerBattlefield[0])).toBe(true);expect(stats(s)).toEqual({power:2,toughness:2});
 });
 it('suppresses continuous lord abilities instead of only hiding the printed keyword',()=>{
  const s=setup();s.ai3Battlefield=[creature('lord',{rulesText:'Other creatures you control get +1/+1 and have deathtouch.',counters:{slime:1}}),creature('bystander',{power:'1',toughness:'1'})];
  expect(effectiveStats(s,s.ai3Battlefield[1])).toEqual({power:1,toughness:1});expect(hasKeywordWithStatics(s.ai3Battlefield[1],'deathtouch',computeStatics(s))).toBe(false);
 });
 it('suppresses a marked creature’s mana ability',()=>{
  const s=setup();s.ai3Battlefield=[creature('mana',{rulesText:'{T}: Add {G}.',counters:{slime:1}})];expect(getManaProduction(s.ai3Battlefield[0],{staticsMap:computeStatics(s)})).toBeNull();
 });
 it.each(seats)('announces an AI attack target for %s before the counter resolves',side=>{
  const s=podState();s[side+'Battlefield']=[sludge(side)];
  const victim=seats.find(seat=>seat!==side);s[victim+'Battlefield']=[card('Steel Hellkite',victim,{enteredAt:1})];
  const waiting=attack(s,side);expect(waiting.stack).toHaveLength(1);expect(waiting.stack[0].targetCardId).toBe(s[victim+'Battlefield'][0].instanceId);
  expect(s[victim+'Battlefield'][0].counters).toBeUndefined();const done=resolve(waiting);expect(done[victim+'Battlefield'][0].counters.slime).toBe(1);
 });
 it.each([true,false])('the human announces %s target before responding to an entry trigger',choose=>{
  let s=human();s.playerBattlefield=[];s=announceZoneTargets(enterBattlefield(s,sludge(),'player'));expect(s.pendingZoneTarget).toBeTruthy();expect(s.ai3Battlefield[0].counters).toEqual({});
  const spec=announcedTriggerSpec(s.stack.at(-1));expect(zoneTargetCandidates(s,spec,'player').map(c=>c.name)).toEqual(['Steel Hellkite']);
  s=chooseZoneTriggerTarget(s,choose?[s.ai3Battlefield[0].instanceId]:[]);expect(s.pendingZoneTarget).toBeNull();const done=resolve(s);expect(done.ai3Battlefield[0].counters.slime||0).toBe(choose?1:0);
 });
 it('a trigger survives its source leaving, but the resulting counter alone has no effect',()=>{
  let s=attack(setup());s={...s,playerBattlefield:[]};s=resolve(s);expect(s.ai3Battlefield[0].counters.slime).toBe(2);expect(lost(s)).toBe(false);
 });
 it.each(['left','reentered','hexproof','phased','not a creature'])('does not affect a target that has %s at resolution',kind=>{
  let s=chooseZoneTriggerTarget(attack(human()),['ai3_Steel Hellkite']);const c=s.ai3Battlefield[0];
  if(kind==='left')s={...s,ai3Battlefield:[]};
  else s={...s,ai3Battlefield:[{...c,...(kind==='reentered'?{enteredAt:30}:kind==='hexproof'?{hexproof:true}:kind==='phased'?{phasedOut:true}:{typeLine:'Artifact'})}]};
  const done=resolve(s);expect(done.ai3Battlefield[0]?.counters?.slime||0).toBe(0);
 });
 it('source loss and JSON/seat views preserve a previously announced trigger',()=>{
  const s=chooseZoneTriggerTarget(attack(human()),['ai3_Steel Hellkite']);for(const side of seats){expect(fromView(viewFor(s,side),side)).toEqual(s);expect(fromView(resolve(JSON.parse(JSON.stringify(viewFor(s,side)))),side).ai3Battlefield[0].counters.slime).toBe(1);}
 });
 it('scenario reload keeps counters and derives the suppression again',async()=>{
  const {state:s}=await loadScenario(toScenario(setup()));expect(stats(s)).toEqual({power:2,toughness:2});expect(lost(s)).toBe(true);
 });
 it.each([1,3])('Equipment grants follow their attachment timestamp %s relative to Sludge Monster',timestamp=>{
  const s=setup(),host=s.ai3Battlefield[0];s.ai3Battlefield.push(card('Lightning Greaves','ai3',{enteredAt:1,attachedAt:timestamp,attachedTo:host.instanceId}));
  expect(hasKeywordWithStatics(host,'haste',computeStatics(s))).toBe(timestamp>2);
  expect(hasKeywordWithStatics(host,'shroud',computeStatics(s))).toBe(timestamp>2);
 });
 it('reattaching Equipment gives its grants a new timestamp',()=>{
  const s=setup(),host=s.ai3Battlefield[0],boots=card('Lightning Greaves','ai3',{enteredAt:1,attachedAt:1,attachedTo:host.instanceId});
  s.ai3Battlefield.push(boots);expect(hasKeywordWithStatics(host,'haste',computeStatics(s))).toBe(false);
  const detached={...boots,attachedTo:undefined};
  const next={...s,ai3Battlefield:[host,attachEquipment(detached,host,s)]};expect(hasKeywordWithStatics(host,'haste',computeStatics(next))).toBe(true);
 });
 it('later temporary abilities work, survive reload, and expire at cleanup',async()=>{
  let s=setup();s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[s.ai3Battlefield[0].instanceId],flags:['haste'],protection:['blue']}],'ai3');
  expect(hasKeywordWithStatics(s.ai3Battlefield[0],'haste',computeStatics(s))).toBe(true);expect(protectionFrom(s.ai3Battlefield[0],computeStatics(s))).toEqual(['blue']);
  const {state:loaded}=await loadScenario(toScenario(s));expect(hasKeywordWithStatics(loaded.ai3Battlefield[0],'haste',computeStatics(loaded))).toBe(true);expect(protectionFrom(loaded.ai3Battlefield[0],computeStatics(loaded))).toEqual(['blue']);
  const clean={...loaded,ai3Battlefield:loaded.ai3Battlefield.map(stripUntilEndOfTurn)};expect(hasKeywordWithStatics(clean.ai3Battlefield[0],'haste',computeStatics(clean))).toBe(false);
 });
 it('a later-entering Sludge Monster suppresses an older temporary grant',()=>{
  let s=setup();s.playerBattlefield=[];s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[s.ai3Battlefield[0].instanceId],flags:['haste']}],'ai3');
  s=enterBattlefield(s,sludge(),'player');expect(hasKeywordWithStatics(s.ai3Battlefield[0],'haste',computeStatics(s))).toBe(false);
 });
 it('adding a slime counter later does not give the existing static effect a new timestamp',()=>{
  let s=human();s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[s.ai3Battlefield[0].instanceId],flags:['haste']}],'ai3');
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:s.ai3Battlefield[0].instanceId,counterType:'slime',amount:1}],'player');
  expect(hasKeywordWithStatics(s.ai3Battlefield[0],'haste',computeStatics(s))).toBe(true);expect(stats(s)).toEqual({power:2,toughness:2});
 });
 it.each([1,3])('competing base-setting Auras follow timestamp %s and modifiers apply afterward',timestamp=>{
  const s=setup();s.ai3Battlefield[0]={...s.ai3Battlefield[0],counters:{slime:1,'+1/+1':1}};
  s.ai2Battlefield=[{name:'Lignify fixture',instanceId:'aura',enteredAt:timestamp,typeLine:'Enchantment — Aura',attachedTo:s.ai3Battlefield[0].instanceId,rulesText:'Enchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.'}];
  expect(stats(s)).toEqual(timestamp>2?{power:1,toughness:5}:{power:3,toughness:3});
 });
 it('an existing Sludge effect cannot suppress a later Hellish Rebuke grant when a counter is added afterward',()=>{
  let s=human(),id=s.ai3Battlefield[0].instanceId;s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[id],triggeredAbilities:[{kind:'damageSacrifice',castBy:'player',lifeLoss:2}]}],'player');
  s=applyMutations(s,[{type:'ADD_COUNTER',cardId:id,counterType:'slime',amount:1}],'player');expect(activeDamageGrants(s.ai3Battlefield[0],computeStatics(s))).toHaveLength(1);
 });
});
