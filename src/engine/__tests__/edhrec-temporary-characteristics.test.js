import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-temporary-characteristics.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {compileAbilities} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {creatureTypeNames,CREATURE_TYPES} from '../creatureTypeEffects';
import {hasKeywordWithStatics} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {tokenCopySpec} from '../tokens';
import {generateDummyActions} from '../../services/dummyAi';
const entity='Mirror Entity',torque='Liquimetal Torque';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'ManaPool']:{C:8},[side+'Battlefield']:[card(entity,side),card(torque,side),card('Grizzly Bears',side),card('Forest',side)]});
const get=(s,name='Grizzly Bears',side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name===name);
const stats=(s,name='Grizzly Bears')=>effectiveStats(s,get(s,name));
const types=(s,name='Grizzly Bears')=>creatureTypeNames(get(s,name),computeStatics(s));
const activate=(s,name=entity,xValue=3,targetCardId=null)=>{
 const side=s.activePlayer,source=get(s,name),ability=compileAbilities(source).find(a=>a.kind==='activated');
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,xValue,targetCardId},side,'ai')).state,side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('temporary base values and type additions',()=>{
 it.each(SEATS)('%s pays chosen X and changes its creatures at resolution without granting changeling',side=>{
  let s=activate(setup(side));expect(s.stack.at(-1).xValue).toBe(3);expect(s[side+'ManaPool'].C).toBe(5);expect(stats(s).power).toBe(2);s=resolve(s);
  for(const n of [entity,'Grizzly Bears']){expect(stats(s,n)).toMatchObject({power:3,toughness:3});expect(types(s,n)).toEqual(CREATURE_TYPES);}
  expect(hasKeywordWithStatics(get(s),'changeling',computeStatics(s))).toBe(false);expect(effectiveTypeLine(get(s,torque),computeStatics(s))).toBe('Artifact');
 });
 it('Practice chooses a paid beneficial X and never automatically wipes its own board for zero',()=>{
  const s=setup('ai'),proposal=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(proposal?.xValue).toBeGreaterThan(2);
  const next=applyAiAction(s,proposal).state;expect(next.stack.at(-1).xValue).toBe(proposal.xValue);expect(resolve(next).aiBattlefield.filter(c=>/Creature/.test(c.typeLine))).toHaveLength(2);
  const broke={...s,aiManaPool:{},aiBattlefield:s.aiBattlefield.filter(c=>c.name!==torque&&c.name!=='Forest')};expect(generateDummyActions(broke).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
 it('Torque pays its tap cost, changes only its announced nonland target, and keeps the printed abilities',()=>{
  let s=setup();s.ai3Battlefield=[card('Grizzly Bears','ai3')];s=activate(s,torque,0,'ai3_Grizzly Bears');expect(get(s,torque).tapped).toBe(true);expect(s.ai2ManaPool.C).toBe(8);s=resolve(s);
  expect(effectiveTypeLine(s.ai3Battlefield[0],computeStatics(s))).toBe('Creature Artifact — Bear');expect(get(s,torque).rulesText).toContain('Add {C}');expect(effectiveTypeLine(get(s),computeStatics(s))).toBe('Creature — Bear');
  s=activate(setup(),torque,0,'ai2_Forest');expect(s.stack).toHaveLength(0);expect(get(s,torque).tapped).toBe(false);
 });
 it('Torque rechecks its announced target and cannot follow a blinked object',()=>{
  for(const response of ['blink','phase','land']){let s=activate(setup(),torque,0,'ai2_Grizzly Bears');
   if(response==='blink')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'exile'},{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'battlefield',controller:'ai2'}],'ai2');
   if(response==='phase')s={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.name==='Grizzly Bears'?{...c,phasedOut:true}:c)};
   if(response==='land')s=enterBattlefield(s,card('Song of the Dryads','ai3',{attachedTo:'ai2_Grizzly Bears'}),'ai3',{auraSpellEntry:true});
   s=resolve(s);expect(get(s).tempCharacteristics).toBeUndefined();expect(s.stack).toHaveLength(0);expect(get(s,torque).tapped).toBe(true);
  }
  let s=activate(setup(),torque,0,'ai2_Grizzly Bears');s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+torque,to:'exile'}],'ai2');s=resolve(s);expect(effectiveTypeLine(get(s),computeStatics(s))).toContain('Artifact');
 });
 it('reads the group at resolution, includes tokens, excludes phased objects, and lets X=0 kill its creatures',()=>{
  let s=activate(setup(),entity,0);s.ai2Battlefield.push(card('Grizzly Bears','ai2',{instanceId:'token',isToken:true}),card('Grizzly Bears','ai2',{instanceId:'phased',phasedOut:true}));s.ai3Battlefield=[card('Grizzly Bears','ai3')];s=resolve(s);
  expect(s.ai2Graveyard.map(c=>c.name).sort()).toEqual(['Grizzly Bears',entity].sort());expect(s.ai2Battlefield.some(c=>c.isToken)).toBe(false);expect(s.ai2Battlefield.some(c=>c.instanceId==='phased')).toBe(true);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('places base values below counters and type-based anthems, and above characteristic-defined bases',()=>{
  let s=setup();s.ai2Battlefield.push(card('Joraga Warcaller','ai2',{counters:{'+1/+1':2}}),card('Ashaya, Soul of the Wild'));s.ai2Battlefield=s.ai2Battlefield.map(c=>c.name==='Grizzly Bears'?{...c,counters:{'+1/+1':1}}:c);s=resolve(activate(s));
  expect(stats(s)).toMatchObject({power:6,toughness:6});expect(stats(s,'Ashaya, Soul of the Wild')).toMatchObject({power:5,toughness:5});
 });
 it('later type-setting and base-setting effects supersede earlier changes, while removing an Aura exposes the prior effect',()=>{
  let s=resolve(activate(setup()));s=enterBattlefield(s,card('Lignify','ai',{attachedTo:'ai2_Grizzly Bears'}),'ai',{auraSpellEntry:true});expect(stats(s)).toMatchObject({power:0,toughness:4});expect(types(s)).toEqual(['Treefolk']);
  s=resolve(activate(s,entity,4));expect(stats(s)).toMatchObject({power:4,toughness:4});expect(types(s)).toEqual(CREATURE_TYPES);expect(computeStatics(s).get('ai2_Grizzly Bears').losesAbilities).toBe(true);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Lignify',to:'exile'}],'ai2');expect(stats(s).power).toBe(4);expect(types(s)).toEqual(CREATURE_TYPES);
 });
 it('Torque adds artifact after an existing type-setting Aura, but a later Aura can replace the result',()=>{
  let s=setup();s.aiBattlefield=[card('Lignify','ai',{attachedTo:'ai2_Grizzly Bears'})];s=resolve(activate(s,torque,0,'ai2_Grizzly Bears'));expect(effectiveTypeLine(get(s),computeStatics(s))).toBe('Creature Artifact — Treefolk');
  s=enterBattlefield(s,card('Song of the Dryads','ai3',{attachedTo:'ai2_Grizzly Bears'}),'ai3',{auraSpellEntry:true});expect(effectiveTypeLine(get(s),computeStatics(s))).toBe('Land — Forest');
 });
 it('a subtype-only change preserves an earlier artifact addition',()=>{
  let s=resolve(activate(setup(),torque,0,'ai2_Grizzly Bears'));s=enterBattlefield(s,card('Lignify','ai',{attachedTo:'ai2_Grizzly Bears'}),'ai',{auraSpellEntry:true});expect(effectiveTypeLine(get(s),computeStatics(s))).toBe('Creature Artifact — Treefolk');expect(stats(s)).toMatchObject({power:0,toughness:4});
 });
 it('orders animation and permanent vanilla changes against the temporary base and type records',()=>{
  let s=resolve(activate(setup()));s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['ai2_Grizzly Bears'],power:7,toughness:7}],'ai2');expect(stats(s).power).toBe(7);
  s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_Grizzly Bears',color:'green',subtype:'Elk',power:3,toughness:3}],'ai2');expect(stats(s).power).toBe(3);expect(types(s)).toEqual(['Elk']);
  s=resolve(activate(s,entity,4));expect(stats(s).power).toBe(4);expect(types(s)).toEqual(CREATURE_TYPES);s=progressPhase({...s,currentPhase:'cleanup'});expect(effectiveStats(s,get(s,'Grizzly Bears','ai2')).power).toBe(3);
 });
 it('persists through control changes and capture, excludes later entries and copies, and expires on cleanup or a zone change',async()=>{
  let s=resolve(activate(setup()));const printed=tokenCopySpec(get(s),{controller:'ai2'});expect(printed.power).toBe('2');expect(printed.typeLine).toBe('Token Creature — Bear');
  s.ai2Battlefield.push(card('Grizzly Bears','ai2',{instanceId:'late'}));expect(creatureTypeNames(s.ai2Battlefield.at(-1),computeStatics(s))).toEqual(['Bear']);
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_Grizzly Bears',controller:'ai3'}],'ai2');const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);expect(effectiveStats(s,s.ai3Battlefield[0]).power).toBe(3);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'graveyard'}],'ai2');expect(s.ai2Graveyard[0].tempCharacteristics).toBeUndefined();expect(creatureTypeNames(s.ai2Graveyard[0])).toEqual(['Bear']);
  s=progressPhase({...s,currentPhase:'cleanup'});expect(get(s,entity,'ai2').tempCharacteristics).toBeUndefined();expect(effectiveStats(s,get(s,entity,'ai2')).power).toBe(1);
 });
});
