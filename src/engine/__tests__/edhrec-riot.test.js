import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-riot.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {entryRiotCount} from '../riot';
import {riotChoices} from '../riotShape';
import {applyMutations,enterBattlefield,enterBattlefieldBatch,completeAsEntersChoice} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics,canDeclareAttacker,getStats} from '../../services/rules';
import {viewFor,fromView,swapAction} from '../mirror';
import {clearCleanupEffects} from '../../services/gameEngine';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const rhythm='Rhythm of the Wild',goblin='Zhur-Taa Goblin';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(rhythm,side)],[side+'ManaPool']:{G:3,R:3,C:3},[side+'Library']:Array.from({length:15},(_,i)=>card('Forest',side,{instanceId:'library_'+side+i}))});
const cast=(s,n,side='ai2')=>{s={...s,[side+'Hand']:[card(n,side)]};return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+n},side,'ai')).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const arrived=s=>s[s.activePlayer+'Battlefield'].at(-1);
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);return loaded.state;};
describe('riot entry choices',()=>{
 it.each(SEATS)('%s pays and receives printed plus granted riot counters before entry',side=>{
  let s=cast(setup(side),goblin,side);expect(s.stack).toHaveLength(1);s=resolve(s);expect(arrived(s).counters['+1/+1']).toBe(2);expect(hasKeywordWithStatics(arrived(s),'haste',computeStatics(s))).toBe(false);expect(s.stack).toHaveLength(0);
 });
 it('each riot instance can choose counters or haste, with all choices reflected before the creature appears',()=>{
  for(let count=0;count<=3;count++){
   let s=setup('player');s.playerBattlefield.push(card(rhythm,'player',{instanceId:'extra_rhythm'}));s=human(cast(s,goblin,'player'),'player');s=resolve(s);expect(s.pendingAsEntersChoice.kind).toBe('riot');expect(s.playerBattlefield).toHaveLength(2);expect(s.pendingAsEntersChoice.options).toHaveLength(4);
   s=completeAsEntersChoice(s,riotChoices(3)[3-count]);expect(arrived(s).counters['+1/+1']||0).toBe(count);expect(hasKeywordWithStatics(arrived(s),'haste',computeStatics(s))).toBe(count<3);expect(s.pendingAsEntersChoice).toBeNull();
  }
 });
 it('haste enables an immediate attack, survives cleanup and source/control changes, and ends on zone change',()=>{
  let s=human(setup('player'),'player');s=enterBattlefield(s,card('Grizzly Bears','player'),'player');s=completeAsEntersChoice(s,riotChoices(1)[1]);const id=arrived(s).instanceId;expect(hasKeywordWithStatics(arrived(s),'haste',computeStatics(s))).toBe(true);
  s={...s,currentPhase:'declareAttackers'};expect(canDeclareAttacker(arrived(s),computeStatics(s)).ok).toBe(true);s=clearCleanupEffects(s);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_'+rhythm,to:'exile'}],'player');expect(hasKeywordWithStatics(arrived(s),'haste',computeStatics(s))).toBe(true);
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai3'}],'ai3');expect(hasKeywordWithStatics(s.ai3Battlefield[0],'haste',computeStatics(s))).toBe(true);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],'ai3');expect(s.playerGraveyard[0].riotHaste).toBeUndefined();s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'player'}],'player');expect(hasKeywordWithStatics(arrived(s),'haste',computeStatics(s))).toBe(false);
 });
 it('ordinary tokens do not gain Rhythm’s riot but token copies retain printed riot and choose before minting',async()=>{
  let s=setup('player');s=applyMutations(s,[{type:'CREATE_TOKEN',name:'Bear',power:'2',toughness:'2',controller:'player'}],'player');expect(arrived(s).counters['+1/+1']||0).toBe(0);
  s=human(s,'player');const source=card(goblin);s=applyMutations(s,[{type:'CREATE_TOKEN',controller:'player',name:source.name,typeLine:source.typeLine,power:source.power,toughness:source.toughness,rulesText:source.rulesText,keywords:source.keywords}],'player');expect(s.pendingAsEntersChoice.kind).toBe('riot');expect(s.playerBattlefield).toHaveLength(2);s=await capture(s);s=completeAsEntersChoice(s,riotChoices(1)[1]);expect(arrived(s).isToken).toBe(true);expect(arrived(s).riotHaste).toBe(true);expect(s.pendingAsEntersChoice).toBeNull();
 });
 it('simultaneous entrants only receive grants from the pre-entry battlefield, and opponents receive no grant',()=>{
  let s=fourSeatState();s=enterBattlefieldBatch(s,[card(rhythm),card('Grizzly Bears')],'ai2');expect(arrived(s).counters['+1/+1']||0).toBe(0);s=enterBattlefield(s,card('Grizzly Bears','ai3'),'ai3');expect(s.ai3Battlefield[0].counters['+1/+1']||0).toBe(0);
  s.ai2Battlefield[0].phasedOut=true;expect(entryRiotCount(s,card('Grizzly Bears'),'ai2')).toBe(0);
 });
 it('entry counter replacements see riot counters, and entry triggers see the completed size',()=>{
  let s=setup();s.ai2Battlefield.push(card('Doubling Season'));s=enterBattlefield(s,card(goblin),'ai2');expect(arrived(s).counters['+1/+1']).toBe(4);
  s=setup();s.ai2Battlefield.push(card('Hardened Scales'));s=enterBattlefield(s,card(goblin),'ai2');expect(arrived(s).counters['+1/+1']).toBe(3);
  s=setup();s=enterBattlefield(s,card('Prime Speaker Zegana'),'ai2');expect(getStats(arrived(s),s.ai2Battlefield,computeStatics(s)).power).toBe(2);while(s.stack.length)s=resolve(s);expect(s.ai2Hand).toHaveLength(2);
 });
 it('an as-enters creature-type choice and riot both persist without replacing each other',async()=>{
  let s=human(setup('player'),'player');s=applyMutations({...s,playerGraveyard:[card('Realmwalker','player')]},[{type:'MOVE_CARD',cardId:'player_Realmwalker',to:'battlefield',controller:'player'}],'player');expect(s.pendingAsEntersChoice.kind).toBe('riot');s=await capture(s);s=completeAsEntersChoice(s,riotChoices(1)[1]);expect(arrived(s).riotHaste).toBe(true);expect(s.pendingAsEntersChoice.kind).toBe('creatureType');
 });
 it('a batch retains an already answered creature type while its independent riot choice is saved and answered',async()=>{
  let s=human(setup('player'),'player');s=enterBattlefieldBatch(s,[card('Realmwalker','player')],'player',{}, {allAsEntersChoices:true});expect(s.pendingAsEntersChoice.kind).toBe('creatureType');s=completeAsEntersChoice(s,'Elf');expect(s.pendingAsEntersChoice.kind).toBe('riot');expect(s.playerBattlefield).toHaveLength(1);s=await capture(s);s=completeAsEntersChoice(s,riotChoices(1)[1]);expect(arrived(s).chosenType).toBe('Elf');expect(arrived(s).riotHaste).toBe(true);expect(s.pendingAsEntersChoice).toBeNull();
 });
 it('a deferred cast restores before entry, and later ability loss suppresses its granted haste',async()=>{
  let s=resolve(human(cast(setup('player'),goblin,'player'),'player'));s=await capture(s);expect(s.playerBattlefield).toHaveLength(1);s=completeAsEntersChoice(s,riotChoices(2)[1]);const c=arrived(s);expect(c.counters['+1/+1']).toBe(1);expect(c.riotHaste).toBe(true);
  s=enterBattlefield(s,card('Lignify','player',{attachedTo:c.instanceId}),'player',{auraSpellEntry:true});expect(hasKeywordWithStatics(c,'haste',computeStatics(s))).toBe(false);
 });
 it('Rhythm’s existing creature-spell counter prohibition remains active while riot awaits entry',()=>{
  const s=cast(setup(),goblin),next=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');expect(next.stack).toHaveLength(1);
 });
});
