import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-combat-evasion.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {blockPairError,isUnblockableAttacker,combatRestrictionClauseServed,assignAiBlocks,blockDeclarationError} from '../../services/combat';
import {computeStatics,ownsStaticGrant} from '../statics';
import {selfBlockingRestriction} from '../evasion';
import {activatableAbilities} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const boots="Trailblazer's Boots";
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2',defender='ai3')=>{const a=card('Grizzly Bears',side),b=card('Grizzly Bears',defender),gear=card(boots,side,{attachedTo:a.instanceId,enteredAt:2,attachedAt:2});return {s:fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[a,gear],[defender+'Battlefield']:[b,card('Urborg, Tomb of Yawgmoth',defender)]}),a,b,gear};};
const blocked=(s,a,b)=>blockPairError(a,b,computeStatics(s),{defendingField:s[b.owner+'Battlefield']});
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('landwalk and complete self-blocking restrictions',()=>{
 it.each(SEATS)('%s pays to cast and equip Boots, and uses the actual defending seat’s nonbasic lands',side=>{
  const defender=SEATS.find(x=>x!==side),{s,a,b}=setup(side,defender);s[side+'Battlefield']=[a];s[side+'Hand']=[card(boots,side)];s[side+'ManaPool']={G:4};
  let next=resolve(act(s,side,{type:'CAST_SPELL',cardId:side+'_'+boots}));const gear=next[side+'Battlefield'].find(c=>c.name===boots),ability=activatableAbilities(gear)[0];
  next=resolve(act(next,side,{type:'ACTIVATE_ABILITY',cardId:gear.instanceId,abilityId:ability.id,targetCardId:a.instanceId}));expect(next[side+'ManaPool'].G).toBe(0);expect(blocked(next,a,b)).toMatch(/Nonbasic landwalk/);expect(ownsStaticGrant(gear)).toBe(true);
  const third=SEATS.find(x=>x!==side&&x!==defender);next[third+'Battlefield']=[card('Grizzly Bears',third),card('Forest',third)];expect(blocked(next,a,next[third+'Battlefield'][0])).toBeNull();
 });
 it('requires a live nonbasic land, excluding basics, nonlands and phased lands while accepting lands with basic land types',()=>{
  const {s,a,b}=setup();for(const [land,expected] of [[card('Forest','ai3'),false],[card('Sol Ring','ai3'),false],[card('Urborg, Tomb of Yawgmoth','ai3',{phasedOut:true}),false],[card('Urborg, Tomb of Yawgmoth','ai3'),true],[card('Forest','ai3',{typeLine:'Land — Forest'}),true]]){
   const next={...s,ai3Battlefield:[b,land]};expect(!!blocked(next,a,b)).toBe(expected);
  }
 });
 it('uses current land types, including a nonland made into a Forest and a land that loses its land type',()=>{
  const {s,a,b}=setup(),rock=card('Sol Ring','ai3');s.ai3Battlefield=[b,rock,card('Song of the Dryads','ai3',{attachedTo:rock.instanceId})];expect(blocked(s,a,b)).toMatch(/Nonbasic landwalk/);
  const map=computeStatics(s);map.set(rock.instanceId,{...map.get(rock.instanceId),typeLineOverride:'Artifact'});expect(blockPairError(a,b,map,{defendingField:s.ai3Battlefield})).toBeNull();
 });
 it('removes landwalk when the attachment leaves, detaches, phases or loses its abilities',()=>{
  for(const why of ['leave','detach','phase','lose']){const {s,a,b,gear}=setup();if(why==='leave')s.ai2Battlefield=[a];if(why==='detach')delete gear.attachedTo;if(why==='phase')gear.phasedOut=true;
   const map=computeStatics(s);if(why==='lose')map.set(a.instanceId,{...map.get(a.instanceId),losesAbilities:true,grantedKeywords:[]});expect(blockPairError(a,b,map,{defendingField:s.ai3Battlefield})).toBeNull();
  }
 });
 it('basic landwalk reads static and temporary grants, current land types, phasing and ability loss',()=>{
  const {s,a,b}=setup();s.ai2Battlefield=[a];s.ai3Battlefield=[b,card('Forest','ai3')];const granted=applyMutations(s,[{type:'GRANT_TEMP',cardIds:[a.instanceId],flags:['swampwalk']}],'ai2');const attacker=granted.ai2Battlefield[0];expect(blocked(granted,attacker,b)).toBeNull();
  const withUrborg={...granted,ai2Battlefield:[...granted.ai2Battlefield,card('Urborg, Tomb of Yawgmoth')]};expect(blocked(withUrborg,attacker,b)).toMatch(/Swampwalk/);
  const phased={...withUrborg,ai3Battlefield:[b,{...withUrborg.ai3Battlefield[1],phasedOut:true}]};expect(blocked(phased,attacker,b)).toBeNull();
  const printed=card('Sheoldred, Whispering One'),map=new Map([[printed.instanceId,{losesAbilities:true,grantedKeywords:[]}]]);expect(blockPairError(printed,b,map,{defendingField:[card('Swamp','ai3')]})).toBeNull();
  const grant=card('Aqueous Form','ai2',{rulesText:'Enchanted creature has islandwalk.',attachedTo:a.instanceId});const staticGrant={...s,ai2Battlefield:[a,grant],ai3Battlefield:[b,card('Island','ai3')]};expect(blocked(staticGrant,a,b)).toMatch(/Islandwalk/);
 });
 it.each(SEATS)('%s Changeling Outcast cannot block or be blocked, including the AI assignment path',side=>{
  const other=SEATS.find(x=>x!==side),outcast=card('Changeling Outcast',side),bear=card('Grizzly Bears',other);expect(isUnblockableAttacker(outcast)).toBe(true);expect(blockPairError(outcast,bear)).toMatch(/can't be blocked/);expect(blockPairError(bear,outcast)).toMatch(/can't block/);
  expect(assignAiBlocks({attackers:[{...outcast,attacking:true}],blockers:[bear],aiLife:1}).assignments).toEqual({});expect(assignAiBlocks({attackers:[{...bear,attacking:true}],blockers:[outcast],aiLife:1}).assignments).toEqual({});
 });
 it('removing printed abilities restores blocking in both directions without removing later evasion grants',()=>{
  for(const name of ['Changeling Outcast','Blighted Agent']){const outcast=card(name),bear=card('Grizzly Bears','ai3'),map=new Map([[outcast.instanceId,{losesAbilities:true,grantedKeywords:[]}]]);expect(isUnblockableAttacker(outcast,map)).toBe(false);expect(blockPairError(outcast,bear,map)).toBeNull();expect(blockPairError(bear,outcast,map)).toBeNull();map.get(outcast.instanceId).grantedKeywords=['unblockable'];expect(isUnblockableAttacker(outcast,map)).toBe(true);}
 });
 it('declares no block through a nonbasic-landwalk grant and lets the AI reach the same decision',()=>{
  const {s,a,b}=setup(),map=computeStatics(s),attacker={...a,attacking:true,blockedBy:[b.instanceId]},blocker={...b,blocking:a.instanceId};
  expect(blockDeclarationError(attacker,blocker,{staticsMap:map,defendingField:s.ai3Battlefield})).toMatch(/Nonbasic landwalk/);
  expect(assignAiBlocks({attackers:[attacker],blockers:[b],staticsMap:map,defendingField:s.ai3Battlefield,aiLife:1}).assignments).toEqual({});
 });
 it('retains the attached grant and defending-board distinctions through capture and all seat views',async()=>{
  const {s,a,b}=setup(),saved=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;for(const side of SEATS)expect(fromView(viewFor(saved,side),side)).toEqual(saved);expect(blocked(saved,a,b)).toMatch(/Nonbasic landwalk/);
 });
 it('credits only complete self-restrictions and refuses conditions, other subjects and additional instructions',()=>{
  expect(combatRestrictionClauseServed({rulesText:"This creature can't block and can't be blocked."})).toBe(true);expect(combatRestrictionClauseServed({rulesText:"This creature can't be blocked."})).toBe(true);
  for(const text of ["This creature can't be blocked as long as you control an Island.","Other creatures can't be blocked.","This creature can't block and can't be blocked. Draw a card.","This creature can't be blocked except by Walls."]){expect(selfBlockingRestriction(text)).toBeNull();expect(isUnblockableAttacker({rulesText:text})).toBe(false);expect(combatRestrictionClauseServed({rulesText:text})).toBe(false);}
 });
});
