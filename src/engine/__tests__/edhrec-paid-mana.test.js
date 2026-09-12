import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-paid-mana.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {getManaProduction,parseManaCost,solveManaPayment,manaRestrictionAllows} from '../../services/rules';
import {computeStatics} from '../statics';
import {manuallyActivatedAbilities,manaAbilityProduction,activatableAbilities} from '../abilities';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},summoningSickness:false,...over});
const ctx=(s,side)=>({battlefield:s[side+'Battlefield'],staticsMap:computeStatics(s)});
const activate=(s,side,name,extra={})=>{const c=s[side+'Battlefield'].find(c=>c.name===name),a=manuallyActivatedAbilities(c,'battlefield',computeStatics(s))[0];expect(a).toBeTruthy();
 const view=viewFor(s,side),action=swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id,...extra},side,'ai');const check=validateAiAction(view,action);expect(check.ok,check.reason).toBe(true);return fromView(applyAiAction(view,check.action).state,side);};
const yieldOf=(s,c)=>Math.max(0,...(getManaProduction(c,ctx(s,c.owner))?.options||[]).map(o=>o.bundle.G||0));
const forest=(side,i)=>card('Forest',side,{instanceId:side+'_forest_'+i});
describe('paid and conditional mana activations',()=>{
 it('Springleaf Drum cannot auto-tap for free; its manual activation taps the chosen creature too',()=>{
  const drum=card('Springleaf Drum'),bear=card('Grizzly Bears','ai2',{summoningSickness:true}),s=fourSeatState({ai2Battlefield:[drum,bear]});expect(getManaProduction(drum,ctx(s,'ai2'))).toBeNull();
  const done=activate(s,'ai2',drum.name,{manaColors:'G'});expect(done.ai2Battlefield.every(c=>c.tapped)).toBe(true);expect(done.ai2ManaPool.G).toBe(1);expect(done.stack).toHaveLength(0);
 });
 it('unknown mana amounts and an unpaid X cost never become one free mana',()=>{
  for(const rulesText of ['{T}: Add infinite {G}.','{X}, {T}: Add {G}.'])expect(getManaProduction(card('Sol Ring','ai2',{rulesText}))).toBeNull();
 });
 it.each(fixture.cards.filter(c=>/Activate only if you control an? (Swamp|Island|Plains|Forest|Mountain)/.test(c.rulesText)).map(c=>[c.name]))('%s only offers conditional colors with either required current land type',name=>{
  const source=card(name),s=fourSeatState({ai2Battlefield:[source]}),a=manuallyActivatedAbilities(source)[0];
  expect(getManaProduction(source,ctx(s,'ai2')).options).toHaveLength(1);
  const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:a.id};expect(validateAiAction(viewFor(s,'ai2'),action).ok).toBe(false);
  const types=[...source.rulesText.matchAll(/\b(Plains|Island|Swamp|Mountain|Forest)\b/g)].map(m=>m[1]);
  for(const type of types){
   const land=card('Forest','ai2',{name:type+' Sanctuary',typeLine:'Land — '+type}),live={...s,ai2Battlefield:[source,land]};
   expect(getManaProduction(source,ctx(live,'ai2')).options.length).toBeGreaterThan(1);const done=activate(live,'ai2',name);expect(done.ai2Battlefield[0].tapped).toBe(true);expect(Object.values(done.ai2ManaPool).filter(Number.isInteger).reduce((n,x)=>n+x,0)).toBe(1);
   const phased={...live,ai2Battlefield:[source,{...land,phasedOut:true}]};expect(getManaProduction(source,ctx(phased,'ai2')).options).toHaveLength(1);
  }
 });
 it('Tainted mana recognizes an Urborg-granted Swamp, including itself, and loses it when Urborg phases out',()=>{
  const source=card('Tainted Wood'),urborg=card('Urborg, Tomb of Yawgmoth'),s=fourSeatState({ai2Battlefield:[source],ai3Battlefield:[{...urborg,owner:'ai3'}]});expect(getManaProduction(source,ctx(s,'ai2')).options.some(o=>o.bundle.G===1)).toBe(true);
  const lost={...s,ai3Battlefield:[{...urborg,owner:'ai3',phasedOut:true}]};expect(getManaProduction(source,ctx(lost,'ai2')).options.some(o=>o.bundle.G===1)).toBe(false);
 });
 it.each(SEATS)('%s Castle pays four other lands and immediately banks six restricted green',side=>{
  const castle=card('Castle Garenbrig',side),s=fourSeatState({[side+'Battlefield']:[castle,...Array.from({length:4},(_,i)=>forest(side,i))]});
  const done=activate(s,side,castle.name);expect(done.stack).toHaveLength(0);expect(done[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(done[side+'ManaPool'].G).toBe(6);expect(done[side+'ManaPool'].lots[0].restriction.creatureSpellsOrAbilities).toBe(true);
  expect(solveManaPayment(parseManaCost('{5}{G}'),done[side+'ManaPool'],[],0,{...ctx(done,side),spell:card('Grizzly Bears',side)}).ok).toBe(true);
  expect(solveManaPayment(parseManaCost('{1}'),done[side+'ManaPool'],[],0,{...ctx(done,side),spell:card('Sol Ring',side)}).ok).toBe(false);
 });
 it.each(SEATS)('%s Fanatic only produces four with a currently controlled power-four creature',side=>{
  const fanatic=card('Fanatic of Rhonas',side),s=fourSeatState({[side+'Battlefield']:[fanatic,card('Grizzly Bears',side)],ai3Battlefield:side==='ai3'?[fanatic,card('Grizzly Bears',side)]:[card('Nyxbloom Ancient','ai3')]});
  expect(yieldOf(s,fanatic)).toBe(1);
  const strong={...s,[side+'Battlefield']:s[side+'Battlefield'].map(c=>c.name==='Grizzly Bears'?{...c,counters:{'+1/+1':2}}:c)};
  expect(yieldOf(strong,fanatic)).toBe(4);expect(activate(strong,side,fanatic.name)[side+'ManaPool'].G).toBe(4);
 });
 it('Castle cannot tap itself to fund its paid ability, nor replace green pips with generic mana',()=>{
  const castle=card('Castle Garenbrig'),s=fourSeatState({ai2Battlefield:[castle,...Array.from({length:3},(_,i)=>forest('ai2',i))]}),a=manuallyActivatedAbilities(castle)[0];
  for(const state of [s,fourSeatState({ai2Battlefield:[castle],ai2ManaPool:{C:4}})]){
   const done=fromView(applyAiAction(viewFor(state,'ai2'),{type:'ACTIVATE_ABILITY',cardId:castle.instanceId,abilityId:a.id}).state,'ai2');expect(done.ai2Battlefield[0].tapped).not.toBe(true);expect(done.ai2ManaPool.G||0).toBe(0);
  }
 });
 it('Castle mana pays a real Walking Ballista activation and refuses a noncreature activation',()=>{
  const castle=card('Castle Garenbrig'),ballista=card('Walking Ballista','ai2',{counters:{'+1/+1':1}}),s=fourSeatState({ai2Battlefield:[castle,ballista],ai2ManaPool:{G:2,C:2}}),banked=activate(s,'ai2',castle.name),done=activate(banked,'ai2',ballista.name);
  expect(done.stack).toHaveLength(1);expect(done.ai2ManaPool.G).toBe(2);
  expect(solveManaPayment(parseManaCost('{1}'),banked.ai2ManaPool,[],0,{...ctx(banked,'ai2'),abilitySource:castle}).ok).toBe(false);
  const changed={...banked,ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:ballista.instanceId})]};
  expect(solveManaPayment(parseManaCost('{1}'),changed.ai2ManaPool,[],0,{...ctx(changed,'ai2'),abilitySource:ballista}).ok).toBe(false);
 });
 it('a captured Castle lot remains restricted and spendable at every seat',async()=>{
  const s=fourSeatState({ai2Battlefield:[card('Castle Garenbrig')],ai2ManaPool:{G:2,C:2}}),done=activate(s,'ai2','Castle Garenbrig');
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(done,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);expect(loaded.state.ai2ManaPool).toEqual(done.ai2ManaPool);
  for(const side of SEATS)expect(fromView(viewFor(loaded.state,side),side)).toEqual(loaded.state);
 });
 it('paid production receives mana multipliers exactly once',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Castle Garenbrig'),card('Nyxbloom Ancient')],ai2ManaPool:{G:2,C:2}}),done=activate(s,'ai2','Castle Garenbrig');expect(done.ai2ManaPool.G).toBe(18);expect(done.ai2ManaPool.lots[0].mana.G).toBe(18);
 });
 it('manual Signet activation pays one and produces both colors',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Gruul Signet'),forest('ai2',0)]}),done=activate(s,'ai2','Gruul Signet');expect(done.ai2ManaPool).toMatchObject({R:1,G:1});expect(done.ai2Battlefield.every(c=>c.tapped)).toBe(true);expect(done.stack).toHaveLength(0);
 });
 it('manual Coffers and Nykthos use actual board counts and their paid costs',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Cabal Coffers'),...Array.from({length:3},(_,i)=>card('Swamp','ai2',{instanceId:'swamp_'+i}))],ai2ManaPool:{C:2}});expect(activate(s,'ai2','Cabal Coffers').ai2ManaPool.B).toBe(3);
  const nyx=fourSeatState({ai2Battlefield:[card('Nykthos, Shrine to Nyx'),card('Grizzly Bears'),card('Hardened Scales')],ai2ManaPool:{C:2}});expect(activate(nyx,'ai2','Nykthos, Shrine to Nyx',{manaColors:'G'}).ai2ManaPool.G).toBe(2);
 });
 it('a paid zero-yield ability is a legal immediate activation',()=>{
  const s=fourSeatState({ai2Battlefield:[card('Cabal Coffers')],ai2ManaPool:{C:2}}),done=activate(s,'ai2','Cabal Coffers');expect(done.ai2Battlefield[0].tapped).toBe(true);expect(done.ai2ManaPool.C).toBe(0);expect(done.stack).toHaveLength(0);
 });
 it('ferocious rejects phased, transformed and no-longer-large creatures',()=>{
  const fanatic=card('Fanatic of Rhonas'),bear=card('Grizzly Bears','ai2',{counters:{'+1/+1':2}});
  for(const over of [{ai2Battlefield:[fanatic,{...bear,phasedOut:true}]},{ai2Battlefield:[fanatic,{...bear,tempPower:-1}]},{ai2Battlefield:[fanatic,bear],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:bear.instanceId})]}])expect(yieldOf(fourSeatState(over),fanatic)).toBe(1);
 });
 it('the validator and executor refuse a ferocious activation that no longer qualifies',()=>{
  const fanatic=card('Fanatic of Rhonas'),s=fourSeatState({ai2Battlefield:[fanatic]}),ability=manuallyActivatedAbilities(fanatic)[0],action={type:'ACTIVATE_ABILITY',cardId:fanatic.instanceId,abilityId:ability.id};
  expect(validateAiAction(viewFor(s,'ai2'),action).ok).toBe(false);const done=fromView(applyAiAction(viewFor(s,'ai2'),action).state,'ai2');expect(done.ai2ManaPool.G||0).toBe(0);expect(done.ai2Battlefield[0].tapped).not.toBe(true);
 });
 it('unknown activation restrictions never become free mana',()=>{
  const c=card('Sol Ring','ai2',{rulesText:'{T}: Add {C}{C}. Activate only while the moon is green.'}),s=fourSeatState({ai2Battlefield:[c]});expect(getManaProduction(c,ctx(s,'ai2'))).toBeNull();
 });
 it('paid mana stays out of stack-response abilities and keeps the ordinary Castle tap',()=>{
  const c=card('Castle Garenbrig'),s=fourSeatState({ai2Battlefield:[c]});expect(activatableAbilities(c)).toEqual([]);expect(getManaProduction(c,ctx(s,'ai2')).options[0].bundle.G).toBe(1);expect(manaAbilityProduction(manuallyActivatedAbilities(c)[0],{source:c,state:s,side:'ai2'}).mana.G).toBe(6);
 });
 it('creature mana refuses missing or phased activation sources',()=>{
  const restriction={creatureSpellsOrAbilities:true},bear=card('Grizzly Bears');expect(manaRestrictionAllows(restriction,null,null,{abilitySource:bear,battlefield:[]})).toBe(false);expect(manaRestrictionAllows(restriction,null,null,{abilitySource:bear,battlefield:[{...bear,phasedOut:true}]})).toBe(false);
 });
});
