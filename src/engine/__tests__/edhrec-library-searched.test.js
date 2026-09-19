import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-library-searched.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {compileAbilities,handActivatableAbilities} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {completeLibraryEntry} from '../libraryEntry';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const archivist='Archivist of Oghma';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),owner:side,instanceId:side+'_'+n,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>{const s=fourSeatState({activePlayer:side,priorityPlayer:side});for(const p of SEATS){s[p+'Battlefield']=[card(archivist,p)];s[p+'Library']=[card('Forest',p),card('Sol Ring',p),card('Grizzly Bears',p)];}return s;};
const triggers=s=>s.stack.filter(x=>x.triggerContext?.eventType==='librarySearched');
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const cast=(s,n,side='ai2',extra={})=>{s={...s,[side+'Hand']:[card(n,side)],[side+'ManaPool']:{W:5,U:5,B:5,R:5,G:5,C:5}};return fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+n,...extra},side,'ai')).state,side);};
describe('searched-library event',()=>{
 it.each(SEATS)('%s searches once and every opposing Archivist waits on the stack to gain life and draw',side=>{
  let s=resolve(cast(setup(side),'Demonic Tutor',side));expect(triggers(s)).toHaveLength(3);expect(triggers(s).map(t=>t.controller)).not.toContain(side);expect(SEATS.map(p=>s[p+'Life'])).toEqual([40,40,40,40]);
  expect(s[side+'Hand']).toHaveLength(1);while(s.stack.length)s=resolve(s);for(const p of SEATS){expect(s[p+'Life']).toBe(p===side?40:41);expect(s[p+'Hand']).toHaveLength(1);}
 });
 it('failed finds still search; a plain shuffle and a declined or looked-at library do not',()=>{
  let s=setup();s.ai2Library=[];s=resolve(cast(s,'Demonic Tutor'));expect(triggers(s)).toHaveLength(3);
  s=applyMutations(setup(),[{type:'SHUFFLE_LIBRARY',controller:'ai2'}],'ai2');expect(triggers(s)).toHaveLength(0);
  for(const request of [{declined:true},{mode:'lookPick',lookedIds:[]}]){s=setup();s=completeLibraryEntry(s,{controller:'ai2',assignments:{},newLibrary:s.ai2Library,request});expect(triggers(s)).toHaveLength(0);}
  s=setup();s=completeLibraryEntry(s,{controller:'ai2',assignments:{},newLibrary:s.ai2Library,request:{}});expect(triggers(s)).toHaveLength(3);
 });
 it('Path to Exile reports the searched library’s controller, not the caster',()=>{
  let s=setup();s.ai3Battlefield.push(card('Grizzly Bears','ai3'));s=resolve(cast(s,'Path to Exile','ai2',{targetCardId:'ai3_Grizzly Bears'}));expect(triggers(s)).toHaveLength(3);expect(triggers(s).map(t=>t.controller)).not.toContain('ai3');expect(s.ai3Battlefield.some(c=>c.name==='Forest')).toBe(true);
 });
 it('legacy Cultivate searches once for multiple cards and preserves the opposing triggers above resolution',()=>{
  const s=resolve(cast(setup(),'Cultivate'));expect(triggers(s)).toHaveLength(3);expect(s.ai2Battlefield.some(c=>c.name==='Forest')).toBe(true);
 });
 it('fetch lands and hand transmute emit the same event only when their abilities resolve',()=>{
  for(const name of ['Evolving Wilds','Muddle the Mixture']){
   let s=setup();s.ai2ManaPool={U:3};const c=card(name),ability=name==='Evolving Wilds'?compileAbilities(c).find(a=>a.kind==='activated'):handActivatableAbilities(c)[0];s['ai2'+(name==='Evolving Wilds'?'Battlefield':'Hand')].push(c);
   s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:name==='Evolving Wilds'?'ACTIVATE_ABILITY':'CYCLE_CARD',cardId:c.instanceId,abilityId:ability.id},'ai2','ai')).state,'ai2');expect(triggers(s)).toHaveLength(0);s=resolve(s);expect(triggers(s)).toHaveLength(3);
  }
 });
 it('split searches and creature-type ETB searches report exactly one search each',()=>{
  for(const name of ['Burning-Rune Demon','Elvish Harbinger']){let s=setup();s=enterBattlefield(s,card(name),'ai2');while(s.stack.at(-1)&&s.stack.at(-1).triggerContext?.eventType!=='librarySearched')s=resolve(s);expect(triggers(s)).toHaveLength(3);}
 });
 it('phased and ability-less observers stay silent, and a removed source’s stacked trigger still resolves',()=>{
  let s=setup();s.playerBattlefield[0].phasedOut=true;s=enterBattlefield(s,card('Lignify','ai2',{attachedTo:'ai_Archivist of Oghma'}),'ai2',{auraSpellEntry:true});s=resolve(cast(s,'Demonic Tutor'));expect(triggers(s).map(t=>t.controller)).toEqual(['ai3']);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Archivist of Oghma',to:'exile'}],'ai2');s=resolve(s);expect(s.ai3Life).toBe(41);expect(s.ai3Hand).toHaveLength(1);
 });
 it('exact capture retains pending search triggers and all four mirrored seats',async()=>{
  let s=resolve(cast(setup(),'Demonic Tutor'));const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);s=loaded.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);expect(triggers(s)).toHaveLength(3);while(s.stack.length)s=resolve(s);expect(s.ai3Life).toBe(41);
 });
});
