import {compileGameStatePrompt,compileJudgePrompt,compileEnactResolutionPrompt} from '../../services/gemini';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-land-animation.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {activatableAbilities,parseEffectAtoms} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {creatureTypeNames,CREATURE_TYPES} from '../creatureTypeEffects';
import {hasKeywordWithStatics,getManaProduction} from '../../services/rules';
import {canDeclareAttacker} from '../../services/rules';
import {viewFor,fromView,swapAction} from '../mirror';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
import {progressPhase} from '../../services/gameEngine';
import {tokenCopySpec} from '../tokens';
const spinner='Destiny Spinner';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(spinner,side),card('Rhythm of the Wild',side),card('Forest',side,{summoningSickness:true}),card('Plains',side)],[side+'ManaPool']:{C:3,G:1},[side+'Library']:Array.from({length:5},(_,i)=>card('Grizzly Bears',side,{instanceId:side+'_deck'+i}))});
const get=(s,n='Forest',side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name===n);
const action=(s,side=s.activePlayer,target=side+'_Forest')=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+spinner,abilityId:activatableAbilities(get(s,spinner,side),computeStatics(s))[0].id,targetCardId:target});
const activate=s=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction(action(s),s.activePlayer,'ai')).state,s.activePlayer);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer);
describe('targeted land animation',()=>{
 it.each(SEATS)('%s pays four mana, then animates only its announced land with fixed stats, trample and haste',side=>{
  let s=setup(side);expect(validateAiAction(viewFor(s,side),swapAction(action(s),side,'ai')).ok).toBe(true);s=activate(s);expect(s[side+'ManaPool']).toMatchObject({G:0,C:0});expect(s.stack).toHaveLength(1);expect(s.stack[0].targetEnteredAt).toBe(1);expect(get(s).tempCharacteristics).toBeUndefined();s=resolve(s);const land=get(s),map=computeStatics(s);expect(land.typeLine).toBe('Basic Land — Forest');expect(effectiveTypeLine(land,map)).toBe('Basic Land Creature — Forest Elemental');expect(effectiveStats(s,land)).toMatchObject({power:2,toughness:2});expect(creatureTypeNames(land,map)).toEqual(['Elemental']);for(const kw of ['trample','haste'])expect(hasKeywordWithStatics(land,kw,map)).toBe(true);expect(canDeclareAttacker(land,map).ok).toBe(true);expect(getManaProduction(land,{staticsMap:map}).options.some(o=>o.bundle.G===1)).toBe(true);expect(get(s,'Plains').tempCharacteristics).toBeUndefined();
 });
 it('refuses nonlands, opponents’ lands and unaffordable activations before payment',()=>{
  const s=setup();s.ai3Battlefield=[card('Forest','ai3')];for(const target of ['ai2_'+spinner,'ai3_Forest'])expect(validateAiAction(viewFor(s,'ai2'),swapAction(action(s,'ai2',target),'ai2','ai')).ok).toBe(false);const poor={...s,ai2ManaPool:{},ai2Battlefield:s.ai2Battlefield.map(c=>({...c,tapped:true}))};expect(activate(poor).stack).toHaveLength(0);
 });
 it('can activate during an opponent’s combat with priority',()=>{
  let s={...setup(),activePlayer:'ai3',priorityPlayer:'ai2',currentPhase:'beginCombat'};const a=action(s,'ai2');expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(true);s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).state,'ai2');s=resolve(s);expect(effectiveStats(s,get(s,'Forest','ai2')).power).toBe(2);
 });
 it('counts effective enchantments at resolution and retains that size after the count changes',()=>{
  let s=activate(setup());s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_Rhythm of the Wild',to:'graveyard'}]);s=resolve(s);expect(effectiveStats(s,get(s)).power).toBe(1);s=enterBattlefield(s,card('Rhythm of the Wild'),'ai2');expect(effectiveStats(s,get(s)).power).toBe(1);
  s={...s,ai2ManaPool:{C:3,G:1}};s=activate(s);s=enterBattlefield(s,card('Song of the Dryads','ai3',{attachedTo:'ai2_'+spinner}),'ai3',{auraSpellEntry:true});s=resolve(s);expect(effectiveStats(s,get(s)).power).toBe(1);
 });
 it('zero enchantments produces a 0/0 land creature and state-based actions put it into the graveyard',()=>{
  let s=activate(setup());s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+spinner,to:'graveyard'},{type:'MOVE_CARD',cardId:'ai2_Rhythm of the Wild',to:'graveyard'}]);s=resolve(s);expect(get(s)).toBeUndefined();expect(s.ai2Graveyard.some(c=>c.name==='Forest')).toBe(true);
 });
 it('a countered ability spends its mana; blinked, phased, stolen or no-longer-land targets fizzle',()=>{
  let s=activate(setup());s=mutate(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].id}]);expect(s.stack).toHaveLength(0);expect(get(s).tempCharacteristics).toBeUndefined();expect(s.ai2ManaPool.C).toBe(0);
  for(const change of ['blink','phase','control','type']){
   s=activate(setup());if(change==='blink')s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_Forest',to:'hand'},{type:'MOVE_CARD',cardId:'ai2_Forest',to:'battlefield',controller:'ai2'}]);if(change==='phase')s={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.name==='Forest'?{...c,phasedOut:true}:c)};if(change==='control')s=mutate(s,[{type:'GAIN_CONTROL',cardId:'ai2_Forest',controller:'ai3'}]);if(change==='type')s=mutate(s,[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_Forest',color:'green',subtype:'Elk',power:3,toughness:3}]);s=resolve(s);expect(SEATS.flatMap(side=>s[side+'Battlefield']).find(c=>c.instanceId==='ai2_Forest').tempCharacteristics).toBeUndefined();
  }
 });
 it('preserves Forest under Lignify, layers newer animation above its base and subtype changes, and retains counters',()=>{
  let s=setup();s.ai2Battlefield=s.ai2Battlefield.map(c=>c.name==='Forest'?{...c,counters:{'+1/+1':1}}:c);s=resolve(activate(s));expect(effectiveStats(s,get(s))).toMatchObject({power:3,toughness:3});s=enterBattlefield(s,card('Lignify','ai3',{attachedTo:'ai2_Forest'}),'ai3',{auraSpellEntry:true});let map=computeStatics(s);expect(effectiveStats(s,get(s))).toMatchObject({power:1,toughness:5});expect(effectiveTypeLine(get(s),map)).toContain('Forest');expect(creatureTypeNames(get(s),map)).toEqual(['Treefolk']);expect(hasKeywordWithStatics(get(s),'haste',map)).toBe(false);
  s={...s,ai2ManaPool:{C:3,G:1}};s=resolve(activate(s));map=computeStatics(s);expect(creatureTypeNames(get(s),map)).toEqual(['Elemental','Treefolk']);expect(effectiveStats(s,get(s))).toMatchObject({power:3,toughness:3});expect(hasKeywordWithStatics(get(s),'haste',map)).toBe(true);
 });
 it('the animated land participates in Nexus type grants and tribal bonuses without granting changeling',()=>{
  let s=setup();s.ai2Battlefield.push(card('Maskwood Nexus'),card('Coat of Arms'));s=resolve(activate(s));const map=computeStatics(s);expect(creatureTypeNames(get(s),map)).toEqual(CREATURE_TYPES);expect(effectiveStats(s,get(s)).power).toBe(3);expect(hasKeywordWithStatics(get(s),'changeling',map)).toBe(false);
 });
 it('exact capture and all seat perspectives preserve animation; control changes retain it and cleanup removes it',async()=>{
  let s=resolve(activate(setup()));const copied=tokenCopySpec(get(s),{controller:'ai2'});expect(copied.typeLine).not.toContain('Creature');expect(copied.power).toBeFalsy();const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=mutate(s,[{type:'GAIN_CONTROL',cardId:'ai2_Forest',controller:'ai3'}]);expect(effectiveStats(s,get(s,'Forest','ai3')).power).toBe(2);s=progressPhase({...s,currentPhase:'cleanup'});expect(effectiveTypeLine(get(s,'Forest','ai3'),computeStatics(s))).toBe('Basic Land — Forest');expect(get(s,'Forest','ai3').tempCharacteristics).toBeUndefined();
 });
 it('Practice chooses a fresh untapped land and does not repeatedly animate the same creature',()=>{
  let s=setup('ai');let a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.targetCardId).toBe('ai_Forest');s=resolve(applyAiAction(s,a).state);s={...s,aiManaPool:{C:3,G:1}};a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.targetCardId).toBe('ai_Plains');
 });
 it('actor, judge and enactor prompts show an animated land’s effective type and stats, and compress every-type grants',()=>{
  let s=resolve(activate(setup()));const pending=activate({...s,ai2ManaPool:{C:3,G:1}});
  for(const text of [compileGameStatePrompt(viewFor(s,'ai2'),'default'),compileJudgePrompt(s,[],'Describe the Forest'),compileEnactResolutionPrompt(pending,pending.stack.at(-1))]){
   expect(text).toMatch(/Basic Land Creature — Forest Elemental/);expect(text).toMatch(/P\/T: 2\/2 \(currently\)/);
  }
  s={...s,ai2Battlefield:[...s.ai2Battlefield,card('Maskwood Nexus')]};const prompt=compileGameStatePrompt(viewFor(s,'ai2'),'default');expect(prompt).toContain('every creature type');expect(prompt).not.toContain('Advisor Aetherborn');
 });
 it('unreadable variable definitions and keyword tails refuse the whole animation',()=>{
  const text=fixture.cards.find(c=>c.name===spinner).rulesText.split(': ')[1];for(const changed of [text.replace('the number of enchantments you control','the largest number ever chosen'),text.replace('trample and haste','ward {37} and haste'),text.replace('Elemental','Imaginarysubtype')])expect(parseEffectAtoms(changed).some(e=>e.kind==='unparsed')).toBe(true);
 });
});
