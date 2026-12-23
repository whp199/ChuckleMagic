import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-derived-mana.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {getManaProduction,parseManaCost,solveManaPayment} from '../../services/rules';
import {computeStatics,effectiveStats} from '../statics';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},summoningSickness:false,...over});
const context=(s,side)=>({battlefield:s[side+'Battlefield'],opponentBattlefields:SEATS.filter(x=>x!==side).map(x=>s[x+'Battlefield']),staticsMap:computeStatics(s)});
const production=(s,c)=>getManaProduction(c,context(s,c.owner));
const float=(s,side,c,color)=>{const view=viewFor(s,side),a=swapAction({type:'TAP_CARD',cardId:c.instanceId,addMana:color},side,'ai');const checked=validateAiAction(view,a);expect(checked.ok).toBe(true);expect(checked.action.addMana).toBe(color);return fromView(applyAiAction(view,checked.action).state,side);};
const yieldOf=(s,c,color='G')=>Math.max(0,...(production(s,c)?.options||[]).map(o=>o.bundle[color]||0));
describe('mana counts use current characteristics across the pod',()=>{
 it.each(SEATS)('%s Bloom Tender floats all colors in its one bundle, including changes and token colors',side=>{
  const tender=card('Bloom Tender',side),s=fourSeatState({[side+'Battlefield']:[tender,card('Grizzly Bears',side,{tempColors:['U','R']}),card('Sol Ring',side,{isToken:true,colors:['B'],manaCost:''}),card('Steel Overseer',side,{phasedOut:true,colors:['W']})]});
  expect(production(s,tender).options[0].bundle).toMatchObject({G:1,U:1,R:1,B:1,W:0,C:0});const done=float(s,side,tender,'U');expect(done[side+'ManaPool']).toMatchObject({G:1,U:1,R:1,B:1,W:0});expect(done[side+'Battlefield'][0].floatingFrom).toMatchObject({G:1,U:1,R:1,B:1});
 });
 it.each(SEATS)('%s Priest counts Elves at every seat and changeling, but not names, lost types or phased objects',side=>{
  const priest=card('Priest of Titania',side),other=side==='ai3'?'ai2':'ai3',elf=card('Elvish Mystic',other),s=fourSeatState({[side+'Battlefield']:[priest,card('Forest',side,{name:'Elf Lodge'})],
   [other+'Battlefield']:[elf,card('Realmwalker',other),card('Elvish Mystic',other,{instanceId:'phased_elf',phasedOut:true})]});
  expect(yieldOf(s,priest)).toBe(3);const changed={...s,[side+'Battlefield']:[...s[side+'Battlefield'],card('Song of the Dryads',side,{attachedTo:elf.instanceId})]};expect(yieldOf(changed,priest)).toBe(2);expect(float(changed,side,priest,'G')[side+'ManaPool'].G).toBe(2);
 });
 it('Cradle counts current creatures, excluding a creature turned into a Forest and phased creatures',()=>{
  const cradle=card("Gaea's Cradle"),bear=card('Grizzly Bears'),s=fourSeatState({ai2Battlefield:[cradle,bear,card('Steel Overseer'),card('Elvish Mystic','ai2',{phasedOut:true})],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:bear.instanceId})]});expect(yieldOf(s,cradle)).toBe(1);
  const animated={...s,ai2Battlefield:[...s.ai2Battlefield,card('Forest','ai2',{instanceId:'animated',typeLine:'Land Creature — Forest Elemental'})]};expect(yieldOf(animated,cradle)).toBe(2);
 });
 it('Coffers reads Swamp types granted by Urborg and excludes phased-out lands',()=>{
  const coffers=card('Cabal Coffers'),s=fourSeatState({ai2Battlefield:[coffers,card('Urborg, Tomb of Yawgmoth'),card('Forest'),card('Island','ai2',{phasedOut:true})]});expect(yieldOf(s,coffers,'B')).toBe(3);expect(production(s,coffers).options.some(o=>o.bundle.B===3&&o.cost===2)).toBe(true);
  const phased={...s,ai2Battlefield:s.ai2Battlefield.map(c=>c.name==='Urborg, Tomb of Yawgmoth'?{...c,phasedOut:true}:c)};expect(yieldOf(phased,coffers,'B')).toBe(0);
 });
 it('the mana solver actually pays Coffers’ activation cost to fund a larger spell',()=>{
  const coffers=card('Cabal Coffers'),field=[coffers,...Array.from({length:5},(_,i)=>card('Swamp','ai2',{instanceId:'swamp_'+i}))],s=fourSeatState({ai2Battlefield:field,ai2ManaPool:{G:2}});
  const payment=solveManaPayment(parseManaCost('{7}{G}{G}'),s.ai2ManaPool,field,0,context(s,'ai2'));expect(payment.ok).toBe(true);expect(payment.tapPlan.some(t=>t.instanceId===coffers.instanceId)).toBe(true);
  const done=fromView(applyAiAction(viewFor({...s,ai2Hand:[card('Decree of Savagery')]},'ai2'),swapAction({type:'CAST_SPELL',cardId:'ai2_Decree of Savagery'},'ai2','ai')).state,'ai2');expect(done.stack).toHaveLength(1);expect(done.ai2Battlefield[0].tapped).toBe(true);expect(done.ai2ManaPool.B).toBe(0);expect(done.ai2Battlefield.filter(c=>!c.tapped)).toHaveLength(1);
 });
 it('Three Tree City counts actual chosen creature types and changeling',()=>{
  const city=card('Three Tree City','ai2',{chosenType:'Elf'}),elf=card('Elvish Mystic'),s=fourSeatState({ai2Battlefield:[city,elf,card('Realmwalker'),card('Forest','ai2',{name:'Elf Forest'})]});expect(yieldOf(s,city)).toBe(2);
  const changed={...s,ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:elf.instanceId})]};expect(yieldOf(changed,city)).toBe(1);
 });
 it('devotion counts mana symbols even on a colorless transformed permanent, but ignores phased permanents',()=>{
  const shrine=card('Nykthos, Shrine to Nyx'),bear=card('Grizzly Bears'),s=fourSeatState({ai2Battlefield:[shrine,bear,card('Hardened Scales'),card('Nyxbloom Ancient','ai2',{phasedOut:true})],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:bear.instanceId})]});expect(yieldOf(s,shrine)).toBe(2);
 });
 it('color counting respects transformation Auras while devotion continues to see the printed cost',()=>{
  const tender=card('Bloom Tender'),blue=card('Grizzly Bears','ai2',{colors:['U'],manaCost:'{1}{U}'}),s=fourSeatState({ai2Battlefield:[tender,blue],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:blue.instanceId})]});expect(yieldOf(s,tender,'U')).toBe(0);expect(yieldOf(s,tender)).toBe(1);
 });
 it('Marwyn produces its current power including counters and static bonuses',()=>{
  const marwyn=card('Marwyn, the Nurturer','ai2',{counters:{'+1/+1':2}}),s=fourSeatState({ai2Battlefield:[marwyn]});expect(yieldOf(s,marwyn)).toBe(3);
  marwyn.tempPower=2;expect(yieldOf(s,marwyn)).toBe(5);
 });
 it('multipliers apply to every color once, and captured floated bundles stay spendable',async()=>{
  const tender=card('Bloom Tender'),s=fourSeatState({ai2Battlefield:[tender,card('Nyxbloom Ancient'),card('Grizzly Bears','ai2',{tempColors:['R']})]});const done=float(s,'ai2',tender,'G');expect(done.ai2ManaPool).toMatchObject({G:3,R:3});
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(done,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);expect(loaded.state.ai2ManaPool).toMatchObject({G:3,R:3});for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
 });
 it('Faeburrow Elder’s power and mana agree after a color-setting effect',()=>{
  const elder=card('Faeburrow Elder'),blue=card('Grizzly Bears','ai2',{colors:['U'],manaCost:'{U}'}),s=fourSeatState({ai2Battlefield:[elder,blue],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:blue.instanceId})]});
  expect(effectiveStats(s,elder).power).toBe(2);expect(production(s,elder).options[0].bundle).toMatchObject({G:1,W:1,U:0});
 });
 it('unknown count restrictions do not produce a fake single mana symbol',()=>{
  const source=card('Sol Ring','ai2',{rulesText:'{T}: Add {G} for each creature you controlled last summer.'}),s=fourSeatState({ai2Battlefield:[source,card('Grizzly Bears')]});expect(production(s,source)).toBeNull();
 });
});
