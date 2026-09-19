import {creatureTypeNames} from '../creatureTypeEffects';
import {effectiveTypeLine} from '../replacements';
import {wardCosts} from '../targeting';
import {hasKeywordWithStatics} from '../../services/rules';
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-equip-grants.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {activatableAbilities,manaCostOf,triggerTargetSpec} from '../abilities';
import {effectiveStats,unclaimedStaticRestriction,computeStatics} from '../statics';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {equipActivationError} from '../equipment';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
const paladin='Puresteel Paladin',hammer='Colossus Hammer',regalia='Brotherhood Regalia',legend='Isamaru, Hound of Konda';
const card=(n,side='ai2',extra={})=>{const c=fixture.cards.find(c=>c.name===n);expect(c,n).toBeTruthy();return {...c,owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra};};
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[paladin,hammer,regalia,'Sol Ring','Grizzly Bears',legend].map(n=>card(n,side)),[side+'Library']:[card('Forest',side)]});
const abilities=(s,n=hammer,side=s.activePlayer)=>activatableAbilities(s[side+'Battlefield'].find(c=>c.name===n),computeStatics(s));
const act=(s,a,n=hammer,target='Grizzly Bears',side=s.activePlayer)=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+n,abilityId:a.id,targetCardId:side+'_'+target});
const activate=(s,a,n=hammer,target='Grizzly Bears',side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(act(s,a,n,target,side),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('granted and restricted equip abilities',()=>{
 it.each(SEATS)('%s may use its independent equip {0} grant and retains the printed equip {8}',side=>{
  let s=setup(side);const list=abilities(s);expect(list).toHaveLength(2);expect(list.map(a=>manaCostOf(a,s,side).generic)).toEqual([8,0]);const free=list.find(a=>a.equipGrant);expect(validateAiAction(viewFor(s,side),swapAction(act(s,free),side,'ai')).ok).toBe(true);s=activate(s,free);expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'].every(c=>!c.tapped)).toBe(true);expect(s[side+'Battlefield'][1].attachedTo).toBeUndefined();s=resolve(s);expect(s[side+'Battlefield'][1].attachedTo).toBe(side+'_Grizzly Bears');
 });
 it('loss of metalcraft before activation refuses a stale free ability instead of falling back to equip {8}',()=>{
  let s=setup();const free=abilities(s).find(a=>a.equipGrant);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Sol Ring',to:'graveyard'}],'ai2');s.ai2ManaPool={C:8};expect(abilities(s)).toHaveLength(1);expect(validateAiAction(viewFor(s,'ai2'),swapAction(act(s,free),'ai2','ai')).ok).toBe(false);const next=activate(s,free);expect(next.ai2ManaPool.C).toBe(8);expect(next.stack).toHaveLength(0);
 });
 it('loss of the granting permanent after activation leaves the announced equip ability on the stack',()=>{
  let s=setup();s=activate(s,abilities(s).find(a=>a.equipGrant));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+paladin,to:'graveyard'}],'ai2');s=resolve(s);expect(s.ai2Battlefield.find(c=>c.name===hammer).attachedTo).toBe('ai2_Grizzly Bears');
 });
 it('grants track effective artifact count, controller, phased sources, and ability loss',()=>{
  let s=setup();s.ai2Battlefield.find(c=>c.name==='Sol Ring').phasedOut=true;expect(abilities(s)).toHaveLength(1);s.ai2Battlefield.find(c=>c.name==='Sol Ring').phasedOut=false;
  s=enterBattlefield(s,card('Lignify','ai2',{attachedTo:'ai2_'+paladin}),'ai2',{auraSpellEntry:true});expect(abilities(s)).toHaveLength(1);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Lignify',to:'graveyard'}],'ai2');expect(abilities(s)).toHaveLength(2);
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+paladin,controller:'ai3'}],'ai3');expect(abilities(s)).toHaveLength(1);s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+paladin,controller:'ai2'}],'ai2');expect(abilities(s)).toHaveLength(2);
  s=enterBattlefield(s,card('Song of the Dryads','ai2',{attachedTo:'ai2_Sol Ring'}),'ai2',{auraSpellEntry:true});expect(abilities(s)).toHaveLength(1);
 });
 it.each([[regalia,1,3],['Blackblade Reforged',3,7]])('%s has a restricted cost %s and normal cost %s', (name,cheap,normal)=>{
  let s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',ai2Battlefield:[card(name),card(legend),card('Grizzly Bears')],ai2ManaPool:{C:normal}});const list=abilities(s,name);expect(list.map(a=>manaCostOf(a,s,'ai2').generic)).toEqual([cheap,normal]);const restricted=list.find(a=>a.effects[0].legendary),host=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(triggerTargetSpec(restricted).legal(host,computeStatics(s))).toBe(false);
  expect(equipActivationError(s,s.ai2Battlefield[0],'ai2',host.instanceId,{ability:restricted})).toBeTruthy();expect(validateAiAction(viewFor(s,'ai2'),swapAction(act(s,restricted,name),'ai2','ai')).ok).toBe(false);expect(activate(s,restricted,name).ai2ManaPool.C).toBe(normal);
  s=activate(s,restricted,name,legend);expect(s.ai2ManaPool.C).toBe(normal-cheap);s=resolve(s);expect(s.ai2Battlefield[0].attachedTo).toBe('ai2_'+legend);
 });
 it('restricted equip rechecks target qualities and object identity at resolution',()=>{
  let s=setup();s.ai2ManaPool={C:1};s=activate(s,abilities(s,regalia).find(a=>a.effects[0].legendary),regalia,legend);s={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.name===legend?{...c,typeLine:'Creature — Hound'}:c)};s=resolve(s);expect(s.ai2Battlefield.find(c=>c.name===regalia).attachedTo).toBeUndefined();expect(s.ai2ManaPool.C).toBe(0);
  s=setup();s=activate(s,abilities(s).find(a=>a.equipGrant));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'hand'},{type:'MOVE_CARD',cardId:'ai2_Grizzly Bears',to:'battlefield',controller:'ai2'}],'ai2');s=resolve(s);expect(s.ai2Battlefield.find(c=>c.name===hammer).attachedTo).toBeUndefined();
 });
 it('the free grant still uses sorcery timing and obeys shroud',()=>{
  let s=setup();const free=abilities(s).find(a=>a.equipGrant);expect(activate({...s,currentPhase:'beginCombat'},free).stack).toHaveLength(0);s=enterBattlefield(s,card('Lightning Greaves','ai2',{attachedTo:'ai2_Grizzly Bears'}),'ai2');expect(validateAiAction(viewFor(s,'ai2'),swapAction(act(s,free),'ai2','ai')).ok).toBe(false);
 });
 it('Regalia grants Assassin to the equipped creature and actual tribal bonuses update when it moves',()=>{
  let s=setup();s.aiBattlefield=[card('Coat of Arms','ai'),card('Roaming Throne','ai',{chosenType:'Assassin'})];
  s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia));let bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');const map=computeStatics(s);
  expect(creatureTypeNames(bear,map)).toEqual(['Assassin','Bear']);expect(bear.typeLine).toBe('Creature — Bear');expect(effectiveStats(s,bear)).toMatchObject({power:3,toughness:3});expect(wardCosts(bear,map)).toEqual([2]);expect(hasKeywordWithStatics(bear,'unblockable',map)).toBe(true);expect(unclaimedStaticRestriction(s.ai2Battlefield.find(c=>c.name===regalia))).toBeNull();
  s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia,legend));bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(creatureTypeNames(bear,computeStatics(s))).toEqual(['Bear']);expect(effectiveStats(s,bear).power).toBe(2);expect(effectiveStats(s,s.ai2Battlefield.find(c=>c.name===legend)).power).toBe(3);
 });
 it('a later Lignify replaces the subtype grant, and reattachment grants Assassin after the Treefolk change',()=>{
  let s=setup();s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia));s=enterBattlefield(s,card('Lignify','ai2',{attachedTo:'ai2_Grizzly Bears'}),'ai2',{auraSpellEntry:true});let bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(effectiveTypeLine(bear,computeStatics(s))).toBe('Creature — Treefolk');expect(wardCosts(bear,computeStatics(s))).toEqual([]);
  s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia));expect(creatureTypeNames(bear,computeStatics(s))).toEqual(['Treefolk']);
  s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia,legend));s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia));bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(creatureTypeNames(bear,computeStatics(s))).toEqual(['Assassin','Treefolk']);expect(wardCosts(bear,computeStatics(s))).toEqual([2]);expect(effectiveStats(s,bear)).toMatchObject({power:0,toughness:4});
 });
 it('capture, control changes, phasing and removal preserve the live attachment type effect',async()=>{
  let s=setup();s=resolve(activate(s,abilities(s,regalia).find(a=>a.equipGrant),regalia));const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+regalia,controller:'ai3'}],'ai3');let bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(creatureTypeNames(bear,computeStatics(s))).toContain('Assassin');for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const phased={...s,ai3Battlefield:s.ai3Battlefield.map(c=>c.name===regalia?{...c,phasedOut:true}:c)};expect(creatureTypeNames(bear,computeStatics(phased))).not.toContain('Assassin');s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+regalia,to:'graveyard'}],'ai3');bear=s.ai2Battlefield.find(c=>c.name==='Grizzly Bears');expect(creatureTypeNames(bear,computeStatics(s))).not.toContain('Assassin');
 });
 it('Practice proposes the free grant and exact capture preserves its stacked identity after losing metalcraft',async()=>{
  let s=setup('ai');const action=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(action.abilityId).toContain('#equipGrant.');s=applyAiAction(s,action).state;s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Sol Ring',to:'graveyard'}],'ai');const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);s=resolve(s);expect(s.aiBattlefield.some(c=>c.attachedTo)).toBe(true);
 });
});
