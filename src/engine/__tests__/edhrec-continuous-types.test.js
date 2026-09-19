import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-continuous-types.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {computeStatics,effectiveStats,costAdjustmentFor,staticClauseServed} from '../statics';
import {creatureTypeNames,CREATURE_TYPES,creatureCardHasType} from '../creatureTypeEffects';
import {effectiveTypeLine} from '../replacements';
import {compileAbilities,matchesSearchFilter} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {canCastFromTop} from '../libraryCasting';
import {manaRestrictionAllows,hasKeywordWithStatics} from '../../services/rules';
import {buildSelectableCheck} from '../../components/librarySearchFilter';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const nexus='Maskwood Nexus';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(nexus,side),card('Grizzly Bears',side)],[side+'Hand']:[card('Grizzly Bears',side,{instanceId:side+'_hand'})],[side+'Library']:[card('Grizzly Bears',side,{instanceId:side+'_library'})]});
const types=(s,c)=>creatureTypeNames(c,computeStatics(s));
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const cast=(s,c,from)=>fromView(applyAiAction(viewFor(s,s.activePlayer),swapAction({type:'CAST_SPELL',cardId:c.instanceId,from},s.activePlayer,'ai')).state,s.activePlayer);
describe('continuous creature types throughout the game zones',()=>{
 it.each(SEATS)('%s grants by battlefield/spell control and by off-battlefield ownership',side=>{
  const other=SEATS.find(p=>p!==side);const s=setup(side);
  for(const zone of ['Graveyard','Exile'])s[side+zone]=[card('Grizzly Bears',side,{instanceId:side+'_'+zone})];
  s[side+'CommandZone']={commander:card('Grizzly Bears',side,{instanceId:'commander'}),inZone:true,taxCount:0};
  const borrowed=card('Grizzly Bears',other,{instanceId:'borrowed_spell'});s.stack=[{instanceId:'stack_spell',controller:side,card:borrowed}];
  s[other+'Battlefield']=[card('Grizzly Bears',side,{instanceId:'stolen_permanent'})];s[other+'Hand']=[card('Grizzly Bears',side,{instanceId:'owned_elsewhere'})];s[side+'Hand'].push(card('Grizzly Bears',other,{instanceId:'their_card'}),card('Forest',side),card('Forest',side,{instanceId:'kindred',typeLine:'Kindred Enchantment — Elf'}));
  for(const c of [s[side+'Battlefield'][1],s[side+'Hand'][0],s[side+'Library'][0],s[side+'Graveyard'][0],s[side+'Exile'][0],s[side+'CommandZone'].commander,borrowed,s[other+'Hand'][0]])expect(types(s,c)).toEqual(CREATURE_TYPES);
  expect(types(s,s[other+'Battlefield'][0])).toEqual(['Bear']);expect(types(s,s[side+'Hand'][1])).toEqual(['Bear']);expect(types(s,s[side+'Hand'][2])).toEqual([]);expect(types(s,s[side+'Hand'][3])).toEqual(['Elf']);
  expect(hasKeywordWithStatics(s[side+'Battlefield'][1],'changeling',computeStatics(s))).toBe(false);
 });
 it('changes tribal anthems and discounts without rewriting card data',()=>{
  const s=setup();s.ai2Battlefield.push(card('Joraga Warcaller','ai2',{counters:{'+1/+1':2}}),card("Herald's Horn",'ai2',{chosenType:'Elf'}));
  expect(effectiveStats(s,s.ai2Battlefield[1]).power).toBe(4);expect(costAdjustmentFor(s.ai2Hand[0],s,'ai2')).toBe(-1);expect(s.ai2Hand[0].typeLine).toBe('Creature — Bear');
  expect(staticClauseServed(s.ai2Battlefield[0],s.ai2Battlefield[0].rulesText.split('\n')[0])).toBe(true);
 });
 it('allows a creature on top to be cast as the chosen type, with its real tribal discount and cast trigger',()=>{
  let s=setup();s.ai2ManaPool={G:1};s.ai2Battlefield.push(card('Realmwalker','ai2',{chosenType:'Elf'}),card("Herald's Horn",'ai2',{chosenType:'Elf'}),card('Reflections of Littjara','ai2',{chosenType:'Elf'}));
  const bear=s.ai2Library[0];expect(canCastFromTop(s,bear,'ai2')).toBe(true);s=cast(s,bear,'library');expect(s.ai2Library).toHaveLength(0);expect(s.ai2ManaPool.G).toBe(0);expect(s.stack.some(i=>i.card.name==='Grizzly Bears')).toBe(true);expect(s.stack.some(i=>i.card.originalCard?.name==='Reflections of Littjara')).toBe(true);
 });
 it('uses effective types for restricted mana and for both search filters',()=>{
  const s=setup(),bear=s.ai2Library[0],map=computeStatics(s),filter={subtypes:['elf']};
  expect(manaRestrictionAllows({chosenType:true},s.ai2Hand[0],card('Cavern of Souls','ai2',{chosenType:'Elf'}),{staticsMap:map})).toBe(true);
  expect(manaRestrictionAllows({dragonSpellsOrAbilities:true},s.ai2Hand[0],null,{staticsMap:map})).toBe(true);
  expect(matchesSearchFilter(bear,filter,map)).toBe(true);expect(buildSelectableCheck({cardFilter:filter,statics:map})(bear)).toBe(true);expect(creatureCardHasType(bear,['Elf'],map)).toBe(true);
  expect(matchesSearchFilter(card('Forest'),filter,map)).toBe(false);
 });
 it('casts another player’s Bear using an Elf discount and only Cavern’s restricted green mana',()=>{
  let s=setup();s.ai2Hand=[card('Grizzly Bears','ai3',{instanceId:'borrowed_hand'})];s.ai2Battlefield.push(card("Herald's Horn",'ai2',{chosenType:'Elf'}),card('Cavern of Souls','ai2',{chosenType:'Elf'}),card('Reflections of Littjara','ai2',{chosenType:'Elf'}));
  expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);expect(costAdjustmentFor(s.ai2Hand[0],s,'ai2')).toBe(-1);
  s=cast(s,s.ai2Hand[0],'hand');expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Battlefield.find(c=>c.name==='Cavern of Souls').tapped).toBe(true);expect(s.stack.some(i=>i.card.originalCard?.name==='Reflections of Littjara')).toBe(true);
  const spell=s.stack.find(i=>i.card.name==='Grizzly Bears');expect(spell.card.owner).toBe('ai3');expect(types(s,spell.card)).toEqual(CREATURE_TYPES);
 });
 it('keeps an owned card’s grant on another player’s stack, but not on their battlefield',()=>{
  let s=setup();const bear=card('Grizzly Bears','ai2',{instanceId:'owned_spell'});s.stack=[{instanceId:'owned_stack',controller:'ai3',card:bear}];expect(types(s,bear)).toEqual(CREATURE_TYPES);
  s=enterBattlefield({...s,stack:[]},bear,'ai3');expect(types(s,s.ai3Battlefield[0])).toEqual(['Bear']);
 });
 it('uses the incoming controller’s types for Metallic Mimic’s entry counter',()=>{
  let s=setup();s.ai2Battlefield.push(card('Metallic Mimic','ai2',{chosenType:'Elf'}));s.ai3Battlefield=[card('Metallic Mimic','ai3',{chosenType:'Elf'})];
  s=enterBattlefield(s,card('Grizzly Bears','ai3',{instanceId:'incoming_borrowed'}),'ai2');expect(s.ai2Battlefield.find(c=>c.instanceId==='incoming_borrowed').counters['+1/+1']).toBe(1);
  s=enterBattlefield(s,card('Grizzly Bears','ai2',{instanceId:'outgoing_owned'}),'ai3');expect(s.ai3Battlefield.find(c=>c.instanceId==='outgoing_owned').counters['+1/+1']||0).toBe(0);
 });
 it('creates a token whose printed changeling survives losing the Nexus',()=>{
  let s=setup();s.ai2ManaPool={C:3};const ability=compileAbilities(s.ai2Battlefield[0]).find(a=>a.kind==='activated');
  s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'ACTIVATE_ABILITY',cardId:'ai2_'+nexus,abilityId:ability.id},'ai2','ai')).state,'ai2');expect(s.stack).toHaveLength(1);s=resolve(s);
  const token=s.ai2Battlefield.find(c=>c.isToken);expect(token).toBeTruthy();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+nexus,to:'exile'}],'ai2');expect(types(s,token)).toEqual(CREATURE_TYPES);expect(types(s,s.ai2Battlefield.find(c=>c.name==='Grizzly Bears'))).toEqual(['Bear']);
 });
 it('the AI’s actual look-pick finds a newly eligible creature among the looked-at cards',()=>{
  let s=setup();s.ai2Library=[card('Forest','ai2',{instanceId:'land1'}),...s.ai2Library,card('Forest','ai2',{instanceId:'land2'})];s=enterBattlefield(s,card('Harald, King of Skemfar'),'ai2');expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand.map(c=>c.instanceId)).toContain('ai2_library');expect(s.ai2Library).toHaveLength(2);
 });
 it('rebuilds eligibility on source departure, phasing, control changes and ability loss',()=>{
  const initial=setup();let s=applyMutations(initial,[{type:'MOVE_CARD',cardId:'ai2_'+nexus,to:'exile'}],'ai2');expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);
  s={...initial,ai2Battlefield:initial.ai2Battlefield.map(c=>c.name===nexus?{...c,phasedOut:true}:c)};expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);
  s=applyMutations(initial,[{type:'GAIN_CONTROL',cardId:'ai2_'+nexus,controller:'ai3'}],'ai2');s.ai3Hand=[card('Grizzly Bears','ai3')];expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);expect(types(s,s.ai3Hand[0])).toEqual(CREATURE_TYPES);
  s={...initial,aiBattlefield:[card('Song of the Dryads','ai',{attachedTo:'ai2_'+nexus})]};expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);
 });
 it('establishes type grants before ordinary ability removal, but after dependent basic-land conversion',()=>{
  let s=setup();s=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:'ai2_'+nexus,color:'green',subtype:'Elk',power:3,toughness:3}],'ai2');
  expect(types(s,s.ai2Hand[0])).toEqual(CREATURE_TYPES);expect(types(s,s.ai2Battlefield[0])).toEqual(['Elk']);
  s.aiBattlefield=[card('Lignify','ai',{attachedTo:'ai2_'+nexus,enteredAt:20})];expect(types(s,s.ai2Hand[0])).toEqual(CREATURE_TYPES);expect(types(s,s.ai2Battlefield[0])).toEqual(['Treefolk']);
  s.aiBattlefield=[card('Song of the Dryads','ai',{attachedTo:'ai2_'+nexus,enteredAt:30})];expect(types(s,s.ai2Hand[0])).toEqual(['Bear']);
 });
 it('does not grant creature types to a creature made into a land, and captures grants without stamping zone objects',async()=>{
  let s=setup('player');s.aiBattlefield=[card('Song of the Dryads','ai',{attachedTo:'player_Grizzly Bears'})];expect(effectiveTypeLine(s.playerBattlefield[1],computeStatics(s))).toBe('Land — Forest');expect(types(s,s.playerBattlefield[1])).toEqual([]);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;expect(types(s,s.playerLibrary[0])).toEqual(CREATURE_TYPES);
  for(const side of SEATS){const view=viewFor(s,side);expect(fromView(view,side)).toEqual(s);}
  const later={...s,playerLibrary:[card('Grizzly Bears','player',{instanceId:'new_top'})]};expect(types(later,later.playerLibrary[0])).toEqual(CREATURE_TYPES);
 });
});
