// EDHREC cluster 107 — the shared searches: Field of Ruin's "each player
// searches" walk, The World Tree's "any number of God cards", Wishclaw
// Talisman's entry counters and its hand-over to an opponent of the
// controller's choice, and Finale of Devastation's library-or-graveyard
// search with its threshold pump.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-shared-searches.json';
import {fourSeatState,twoSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,soleSearchSpec} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,seedEnterCounters} from '../mutations';
import {completeLibraryEntry} from '../libraryEntry';
import {resumeRequest} from '../requests';
import {effectiveStats} from '../statics';
import {policySearchPicks} from '../searchPolicy';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const basic=(name,side,id)=>card(name,side,{instanceId:side+'_'+id});
const abilityItem=(source,index,controller,extra={})=>{
 const ability=compileAbilities(source)[index];
 return {instanceId:'stack_'+source.instanceId,card:{name:source.name+' Ability',typeLine:'Activated Ability',manaCost:'',cmc:0,
  rulesText:ability.effectText||ability.raw,instanceId:source.instanceId+'_ability',isAbility:true,originalCard:source,ability},
  controller,targetCardId:null,countered:false,isAbility:true,...extra};
};
const names=(cards)=>cards.map(c=>c.name);

describe('Field of Ruin — each player searches',()=>{
 const ruin=card('Field of Ruin','ai2');
 it('compiles whole: the destroy, then a basic-land search addressed to every player',()=>{
  const abilities=compileAbilities(ruin);
  expect(abilities.some(a=>a.confidence==='unparsed')).toBe(false);
  const search=abilities[1];
  expect(search.effects.map(e=>e.kind)).toEqual(['destroy','search']);
  expect(search.effects[1]).toMatchObject({who:'each',scope:'all',destination:'battlefield',tapped:false,filter:{types:['land'],basicOnly:true}});
  expect(soleSearchSpec([search])).toMatchObject({who:'each',riderEffects:[expect.objectContaining({kind:'destroy'})]});
 });
 it('at a table the engine plays alone: the land dies and every live seat fetches a basic by policy',()=>{
  const tower=card('Reliquary Tower','ai',{instanceId:'ai_tower'});
  let s=fourSeatState({ai2Battlefield:[ruin],aiBattlefield:[tower],
   playerLibrary:[basic('Forest','player','f1'),basic('Plains','player','p1')],aiLibrary:[basic('Island','ai','i1')],
   ai2Library:[card('Grizzly Bears','ai2'),basic('Plains','ai2','p2')],ai3Library:[basic('Forest','ai3','f3'),basic('Forest','ai3','f3b')]});
  const item=abilityItem(ruin,1,'ai2',{targetCardId:'ai_tower'});
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  expect(s.stack).toEqual([]);
  expect(names(s.aiGraveyard)).toContain('Reliquary Tower');
  expect(names(s.playerBattlefield)).toEqual(['Forest']);
  expect(names(s.aiBattlefield)).toEqual(['Island']);
  expect(names(s.ai2Battlefield)).toContain('Plains');
  expect(names(s.ai3Battlefield)).toEqual(['Forest']);
  expect(s.playerBattlefield[0].tapped).toBe(false);
  expect(s.ai2Library.map(c=>c.name)).toEqual(['Grizzly Bears']);
  expect(s.logHistory.filter(l=>/searches their library and puts ".*" onto the battlefield/.test(l))).toHaveLength(4);
 });
 it('with a human at the table: the human is asked, and the other seats\' policy searches ride the request as pre-atoms after the destruction',()=>{
  const tower=card('Reliquary Tower','ai',{instanceId:'ai_tower'});
  const s=human(fourSeatState({ai2Battlefield:[ruin],aiBattlefield:[tower],
   playerLibrary:[basic('Forest','player','f1')],aiLibrary:[basic('Island','ai','i1')],ai2Library:[basic('Plains','ai2','p2')],ai3Library:[basic('Forest','ai3','f3')]}),'player');
  const item=abilityItem(ruin,1,'ai2',{targetCardId:'ai_tower'});
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);
  const req=r.requests[0];
  expect(req).toMatchObject({type:'search',who:'player',spellController:'ai2',cardFilter:expect.objectContaining({basicOnly:true}),slotConfig:[expect.objectContaining({id:'battlefield',count:1,tapped:false})]});
  const policies=req.preMutations.filter(m=>m.type==='SEARCH_LIBRARY_POLICY');
  expect(policies.map(m=>m.controller).sort()).toEqual(['ai','ai2','ai3']);
  expect(req.preMutations.findIndex(m=>m.type==='SEARCH_LIBRARY_POLICY')).toBeGreaterThan(0);
  // What the table does with them before the picker opens.
  const after=applyMutations({...s,stack:[]},req.preMutations,'ai2',ctx);
  expect(names(after.aiGraveyard)).toContain('Reliquary Tower');
  expect(names(after.aiBattlefield)).toEqual(['Island']);
  expect(names(after.ai2Battlefield)).toContain('Plains');
  expect(names(after.ai3Battlefield)).toEqual(['Forest']);
  expect(after.playerLibrary).toHaveLength(1);
 });
 it('a seat whose library holds no basic finds nothing and still shuffles',()=>{
  const s=fourSeatState({ai2Battlefield:[ruin],aiLibrary:[card('Grizzly Bears','ai')]});
  const after=applyMutations(s,[{type:'SEARCH_LIBRARY_POLICY',controller:'ai',filter:{types:['land'],basicOnly:true},destination:'battlefield',amount:1,sourceName:'Field of Ruin'}],'ai2',ctx);
  expect(after.aiBattlefield).toEqual([]);
  expect(after.aiLibrary.map(c=>c.name)).toEqual(['Grizzly Bears']);
  expect(after.logHistory.some(l=>/AI searches their library for "Field of Ruin" and finds nothing/.test(l))).toBe(true);
 });
});

describe('The World Tree — any number of God cards',()=>{
 const tree=card('The World Tree','ai');
 const gods=(side)=>[card('Erebos, God of the Dead',side),card('Heliod, Sun-Crowned',side)];
 it('compiles whole: the search takes any number of God cards onto the battlefield',()=>{
  const abilities=compileAbilities(tree);
  const search=abilities.find(a=>a.kind==='activated'&&a.effects?.[0]?.kind==='search');
  expect(search.effects[0]).toMatchObject({amount:'any',destination:'battlefield',filter:{subtypes:['god']}});
  expect(search.confidence).not.toBe('unparsed');
 });
 it('the policy takes every God and nothing else',()=>{
  const s=fourSeatState();
  const library=[...gods('ai'),card('Grizzly Bears','ai')];
  const picks=policySearchPicks(s,'ai',library.filter(c=>/God/.test(c.typeLine)),{amount:'any',filter:{subtypes:['god']}});
  expect(names(picks).sort()).toEqual(['Erebos, God of the Dead','Heliod, Sun-Crowned']);
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s activates it: both Gods enter, the Bears stay in the library',side=>{
  const src=card('The World Tree',side);
  let s=fourSeatState({[side+'Battlefield']:[src],[side+'Library']:[card('Grizzly Bears',side),...gods(side)]});
  const item=abilityItem(src,compileAbilities(src).findIndex(a=>a.kind==='activated'&&a.effects?.[0]?.kind==='search'),side);
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  expect(names(s[side+'Battlefield']).filter(n=>/God|Heliod/.test(n)).sort()).toEqual(['Erebos, God of the Dead','Heliod, Sun-Crowned']);
  expect(names(s[side+'Library'])).toEqual(['Grizzly Bears']);
 });
 it('the human\'s slot is sized by the Gods in the library',()=>{
  const src=card('The World Tree','player');
  const s=human(fourSeatState({playerBattlefield:[src],playerLibrary:[card('Grizzly Bears','player'),...gods('player')]}),'player');
  const item=abilityItem(src,compileAbilities(src).findIndex(a=>a.kind==='activated'&&a.effects?.[0]?.kind==='search'),'player');
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.requests[0]).toMatchObject({type:'search',slotConfig:[expect.objectContaining({id:'battlefield',count:2})]});
 });
});

describe('Wishclaw Talisman — the counters and the hand-over',()=>{
 it('enters with three wish counters: the name guard no longer mistakes "wish" for "Wishclaw"',()=>{
  expect(seedEnterCounters(card('Wishclaw Talisman')).counters).toEqual({wish:3});
 });
 it('compiles whole: the search to hand, then the hand-over as an after-search effect, only during its controller\'s turn',()=>{
  const talisman=card('Wishclaw Talisman');
  const ability=compileAbilities(talisman).find(a=>a.kind==='activated');
  expect(ability.effects.map(e=>e.kind)).toEqual(['search','passControlToOpponent']);
  expect(ability.activationTurn).toBe('own');
  expect(ability.costs).toEqual(expect.arrayContaining([expect.objectContaining({kind:'removeCounter',counterType:'wish'})]));
  expect(soleSearchSpec([ability])).toMatchObject({destination:'hand',afterSearchEffects:[expect.objectContaining({kind:'passControlToOpponent'})]});
 });
 it('two seats: the engine seat tutors its biggest card to hand and the one opponent takes the Talisman',()=>{
  const talisman=card('Wishclaw Talisman','ai',{counters:{wish:3}});
  let s=twoSeatState({aiBattlefield:[talisman],aiLibrary:[card('Grizzly Bears','ai'),card('Craterhoof Behemoth','ai'),basic('Forest','ai','f1')]});
  const item=abilityItem(talisman,compileAbilities(talisman).findIndex(a=>a.kind==='activated'),'ai');
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  expect(names(s.aiHand)).toEqual(['Craterhoof Behemoth']);
  expect(names(s.aiBattlefield)).toEqual([]);
  expect(names(s.playerBattlefield)).toEqual(['Wishclaw Talisman']);
  expect(s.logHistory.some(l=>/"Wishclaw Talisman": PLAYER gains control of it\./.test(l))).toBe(true);
 });
 it('a pod: the engine seat hands it to its weakest opponent; a human controller is asked which opponent before the search',()=>{
  const talisman=card('Wishclaw Talisman','ai',{counters:{wish:3}});
  const s=fourSeatState({aiBattlefield:[talisman],aiLibrary:[card('Craterhoof Behemoth','ai')],
   playerBattlefield:[card('Craterhoof Behemoth','player'),card('Grizzly Bears','player')],ai2Battlefield:[card('Grizzly Bears','ai2')],ai3Battlefield:[]});
  const item=abilityItem(talisman,compileAbilities(talisman).findIndex(a=>a.kind==='activated'),'ai');
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.requests).toBeUndefined();
  const holder=SEATS.find(seat=>r.state[seat+'Battlefield'].some(c=>c.name==='Wishclaw Talisman'));
  expect(holder).toBe('ai3');
  // The human controller: the choice parks with the item on the stack; the answer re-enters and the search opens with the seat stamped.
  const mine=card('Wishclaw Talisman','player',{counters:{wish:3}});
  const h=human(fourSeatState({playerBattlefield:[mine],playerLibrary:[card('Craterhoof Behemoth','player')]}),'player');
  const hItem=abilityItem(mine,compileAbilities(mine).findIndex(a=>a.kind==='activated'),'player');
  const parked=resolveScriptedItem({...h,stack:[hItem]},hItem,ctx);
  expect(parked.handled).toBe(true);expect(parked.requests).toBeUndefined();
  expect(parked.state.pendingPlayerChoice).toMatchObject({type:'choosePlayer',purpose:'passControl',among:['ai','ai2','ai3'],sourceCardName:'Wishclaw Talisman'});
  expect(parked.state.stack).toHaveLength(1);
  const resumed=resumeRequest(parked.state,parked.state.pendingPlayerChoice,'ai2',ctx);
  expect(resumed.request).toBeNull();
  const stamped=resumed.state.stack[0];
  expect(stamped.chosenSeat).toBe('ai2');
  const again=resolveScriptedItem(resumed.state,stamped,ctx);
  expect(again.requests[0]).toMatchObject({type:'search',cardFilter:{any:true},afterSearchEffects:[{kind:'passControlToOpponent',chosenSeat:'ai2'}],slotConfig:[expect.objectContaining({id:'hand'})]});
 });
});

describe('Finale of Devastation — library and/or graveyard',()=>{
 it('compiles whole: the two-zone search capped at X, the conditional shuffle, and the threshold pump after it',()=>{
  const finale=card('Finale of Devastation');
  const spell=compiledSpellEffects(finale);
  expect(spell).toHaveLength(1);
  expect(spell[0].effects.map(e=>e.kind)).toEqual(['search','shuffle','massPump']);
  expect(spell[0].effects[0]).toMatchObject({zones:['library','graveyard'],destination:'battlefield',filter:{types:['creature'],mvMax:'X'}});
  expect(spell[0].effects[2]).toMatchObject({power:'X',toughness:'X',xMin:10,keywords:['haste'],xFrom:{kind:'ownX'}});
  expect(soleSearchSpec(spell)).toMatchObject({zones:['library','graveyard'],afterSearchEffects:[expect.objectContaining({kind:'massPump'})]});
 });
 it('an engine seat takes the biggest creature within X from either zone — here the library — and X below ten pumps nothing',()=>{
  let s=fourSeatState({aiLibrary:[card('Trained Armodon','ai'),card('Craterhoof Behemoth','ai'),basic('Forest','ai','f1')],aiGraveyard:[card('Grizzly Bears','ai'),card('Llanowar Elves','ai')]});
  const item={instanceId:'stack_finale',card:card('Finale of Devastation','ai',{xValue:3}),controller:'ai',targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  s=r.state;
  expect(names(s.aiBattlefield)).toEqual(['Trained Armodon']);
  expect(names(s.aiGraveyard).sort()).toEqual(['Finale of Devastation','Grizzly Bears','Llanowar Elves']);
  expect(s.aiLibrary).toHaveLength(2);
  expect(s.logHistory.some(l=>/"Finale of Devastation": X is 3, below 10/.test(l))).toBe(true);
  expect(effectiveStats(s,s.aiBattlefield[0]).power).toBe(3);
 });
 it('… and from the graveyard when the best legal card sits there; at X ten or more every creature gets +X/+X and haste, the fetched one included',()=>{
  let s=fourSeatState({aiBattlefield:[card('Grizzly Bears','ai',{instanceId:'ai_bears_field'})],aiLibrary:[basic('Forest','ai','f1')],aiGraveyard:[card('Craterhoof Behemoth','ai'),card('Llanowar Elves','ai')]});
  const item={instanceId:'stack_finale',card:card('Finale of Devastation','ai',{xValue:10}),controller:'ai',targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);
  s=r.state;
  expect(names(s.aiBattlefield).sort()).toEqual(['Craterhoof Behemoth','Grizzly Bears']);
  expect(names(s.aiGraveyard).sort()).toEqual(['Finale of Devastation','Llanowar Elves']);
  expect(s.logHistory.some(l=>/AI takes "Craterhoof Behemoth" from their graveyard\./.test(l))).toBe(true);
  const hoof=s.aiBattlefield.find(c=>c.name==='Craterhoof Behemoth'),bears=s.aiBattlefield.find(c=>c.name==='Grizzly Bears');
  expect(effectiveStats(s,hoof).power).toBe(15);
  expect(effectiveStats(s,bears).power).toBe(12);
  expect(hoof.tempGrants).toContain('haste');
  expect(bears.tempGrants).toContain('haste');
 });
 it('the human is offered both zones; a graveyard pick leaves the graveyard and enters, the pump riding after it',()=>{
  const s=human(fourSeatState({playerLibrary:[basic('Forest','player','f1'),card('Llanowar Elves','player')],playerGraveyard:[card('Trained Armodon','player'),card('Craterhoof Behemoth','player')]}),'player');
  const item={instanceId:'stack_finale',card:card('Finale of Devastation','player',{xValue:10}),controller:'player',targetCardId:null,countered:false};
  const r=resolveScriptedItem({...s,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);
  const req=r.requests[0];
  expect(req).toMatchObject({type:'search',alsoGraveyard:true,cardFilter:expect.objectContaining({mvMax:10}),afterSearchEffects:[expect.objectContaining({kind:'massPump',xMin:10})]});
  const hoof=s.playerGraveyard.find(c=>c.name==='Craterhoof Behemoth');
  const done=completeLibraryEntry({...s,stack:[]},{assignments:{battlefield:[hoof]},newLibrary:[...s.playerLibrary],
   request:{card:item.card,newStack:[],afterSearchEffects:req.afterSearchEffects,spellController:'player',alsoGraveyard:true,slotConfig:req.slotConfig},controller:'player'},ctx);
  expect(names(done.playerBattlefield)).toEqual(['Craterhoof Behemoth']);
  expect(names(done.playerGraveyard).sort()).toEqual(['Finale of Devastation','Trained Armodon']);
  expect(done.playerLibrary).toHaveLength(2);
  expect(done.logHistory.some(l=>/PLAYER takes "Craterhoof Behemoth" from their graveyard\./.test(l))).toBe(true);
  expect(effectiveStats(done,done.playerBattlefield[0]).power).toBe(15);
 });
});
