import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-power-effects.json';
import {applyMutations,enterBattlefield} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {compileAbilities,compiledSpellTargetSpec} from '../abilities';
import {effectiveStats} from '../statics';
import {stripUntilEndOfTurn} from '../temporary';
import {phaseInFor} from '../phasing';
import {fourSeatState,bear,basic,perm,spellItem} from './deckd.fixture';
const growth='Unnatural Growth',tribute='Tribute to the World Tree',krenko='Krenko, Tin Street Kingpin';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},...over});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,m)=>applyMutations(s,m,s.activePlayer,{forceStackTriggers:true});
const combat=(s,seat='ai2')=>emitEvent({...s,activePlayer:seat,currentPhase:'beginCombat'},{type:'beginCombat',controller:seat},{forceStackTriggers:true}).state;
const attack=(s,c)=>emitEvent(s,{type:'attack',controller:c.owner,subject:c},{forceStackTriggers:true}).state;
const enter=(s,c)=>enterBattlefield(s,c,c.owner,{forceStackTriggers:true});
const stats=(s,c)=>effectiveStats(s,s[c.owner+'Battlefield'].find(x=>x.instanceId===c.instanceId));
const tokens=s=>s.ai2Battlefield.filter(c=>c.isToken);
const library=Array.from({length:10},(_,i)=>basic('ai2','library'+i,'Forest','G'));
const setup=(c,over={})=>fourSeatState({[c.owner+'Battlefield']:[c],ai2Library:library,...over});
const branching=perm('ai2','branching','Branching Evolution','Enchantment',{rulesText:'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.'});

describe('resolution-time power effects',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it('Unnatural Growth triggers during '+seat+' combat',()=>{
  const c=card(growth),b=bear('ai2'),s=setup(c,{ai2Battlefield:[c,b],ai3Battlefield:[bear('ai3')]});
  const pending=combat(s,seat);expect(pending.stack).toHaveLength(1);expect(stats(pending,b).power).toBe(2);
  const done=resolve(pending);expect(stats(done,b)).toMatchObject({power:4,toughness:4});expect(done.ai3Battlefield).toEqual(s.ai3Battlefield);
 });
 it('doubling uses live stats and snapshots recipients, including negative power',()=>{
  const c=card(growth),b=bear('ai2','bear',{counters:{'+1/+1':1}}),negative=bear('ai2','negative',{power:'-2'}),s=setup(c,{ai2Battlefield:[c,b,negative]});
  const pending=mutate(combat(s),[{type:'GRANT_TEMP',cardIds:[b.instanceId],tempPower:2,tempToughness:0}]);
  const done=resolve(pending);expect(stats(done,b)).toMatchObject({power:10,toughness:6});expect(stats(done,negative)).toMatchObject({power:-4,toughness:4});
  const late=bear('ai2','late'),later=enter(done,late);expect(stats(later,late).power).toBe(2);
  const cleaned={...done,ai2Battlefield:done.ai2Battlefield.map(stripUntilEndOfTurn)};expect(stats(cleaned,b)).toMatchObject({power:3,toughness:3});
 });
 it('multiple Growth triggers double independently and countering one leaves the other',()=>{
  const c=card(growth),second=card(growth,'ai2',{instanceId:'ai2_second'}),b=bear('ai2'),pending=combat(setup(c,{ai2Battlefield:[c,second,b]}));
  expect(pending.stack).toHaveLength(2);expect(stats(resolve(resolve(pending)),b).power).toBe(8);
  const countered={...pending,stack:pending.stack.map((i,n)=>n?{...i,countered:true}:i)};expect(stats(resolve(resolve(countered)),b).power).toBe(4);
 });
 it('does not double phased or noncreature permanents and ignores inactive sources across seats',()=>{
  const c=card(growth),b=bear('ai2'),phased=bear('ai2','phase',{phasedOut:true}),song=perm('ai2','song','Song of the Dryads','Enchantment — Aura',{attachedTo:b.instanceId,rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.'});
  const s=setup(c,{ai2Battlefield:[c,b,phased,song]});expect(resolve(combat(s)).ai2Battlefield).toEqual(s.ai2Battlefield);
  expect(combat({...s,ai2Battlefield:[{...c,phasedOut:true},b]},'ai3').stack).toEqual([]);
  expect(combat({...s,ai2Battlefield:[c,b,{...song,attachedTo:c.instanceId}]},'ai3').stack).toEqual([]);
  const own={...c,rulesText:'At the beginning of combat on your turn, double the power and toughness of each creature you control until end of turn.'};
  expect(combat(setup(own),'ai3').stack).toEqual([]);
 });
 it('Tribute always triggers for own creature entries, including tokens, then chooses its branch',()=>{
  const c=card(tribute),small=bear('ai2'),large=bear('ai2','large',{power:'3'}),s=setup(c);
  const pending=enter(s,small);expect(pending.stack).toHaveLength(1);const done=resolve(pending);expect(stats(done,small).power).toBe(4);expect(done.ai2Hand).toEqual([]);
  expect(resolve(enter(s,large)).ai2Hand).toHaveLength(1);
  const token=bear('ai2','token',{isToken:true});expect(stats(resolve(enter(s,token)),token).power).toBe(4);
  expect(enter(s,bear('ai3')).stack).toEqual([]);
 });
 it('Tribute chooses using response-time power and lets counter replacements multiply its two counters',()=>{
  const c=card(tribute),b=bear('ai2'),s=setup(c,{ai2Battlefield:[c,branching]});
  expect(stats(resolve(enter(s,b)),b).power).toBe(6);
  const pumped=mutate(enter(s,b),[{type:'GRANT_TEMP',cardIds:[b.instanceId],tempPower:1,tempToughness:0}]);expect(resolve(pumped).ai2Hand).toHaveLength(1);
  const large=bear('ai2','large',{power:'3'}),shrunk=mutate(enter(setup(c),large),[{type:'GRANT_TEMP',cardIds:[large.instanceId],tempPower:-2,tempToughness:0}]);
  const done=resolve(shrunk);expect(done.ai2Hand).toEqual([]);expect(stats(done,large).power).toBe(3);
 });
 it('two Tributes can put counters first, then draw for the resulting power',()=>{
  const c=card(tribute),second=card(tribute,'ai2',{instanceId:'ai2_second'}),b=bear('ai2'),pending=enter(setup(c,{ai2Battlefield:[c,second]}),b);
  expect(pending.stack).toHaveLength(2);const done=resolve(resolve(pending));expect(stats(done,b).power).toBe(4);expect(done.ai2Hand).toHaveLength(1);
 });
 it('Tribute uses departed power and never adds counters to a later visit',()=>{
  const c=card(tribute),b=bear('ai2','large',{power:'3'}),pending=enter(setup(c),b);
  const exiled=mutate(pending,[{type:'MOVE_CARD',cardId:b.instanceId,to:'exile'}]);expect(resolve(exiled).ai2Hand).toHaveLength(1);
  const small=bear('ai2'),left=mutate(enter(setup(c),small),[{type:'MOVE_CARD',cardId:small.instanceId,to:'exile'},{type:'MOVE_CARD',cardId:small.instanceId,to:'battlefield',controller:'ai2'}]);
  const done=resolve(resolve(left));expect(done.ai2Hand).toEqual([]);expect(stats(done,small).power).toBe(4);
 });
 it('Tribute still resolves after its enchantment leaves and counters its subject after control changes',()=>{
  const c=card(tribute),b=bear('ai2'),pending=enter(setup(c),b),changed=mutate(pending,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'},{type:'GAIN_CONTROL',cardId:b.instanceId,controller:'ai3'}]);
  const done=resolve(changed);expect(done.ai3Battlefield.find(x=>x.instanceId===b.instanceId).counters['+1/+1']).toBe(2);
 });
 it('Krenko adds a counter before counting tokens, with counter and token replacements',()=>{
  const c=card(krenko),s=setup(c,{ai2Battlefield:[c,branching]});const pending=attack(s,c);expect(pending.stack).toHaveLength(1);
  const done=resolve(pending);expect(stats(done,c).power).toBe(3);expect(tokens(done)).toHaveLength(3);for(const token of tokens(done)){expect(token).toMatchObject({power:1,toughness:1});expect(token.typeLine).toMatch(/Goblin/);expect(token.attacking).toBeFalsy();}
  const doubling=perm('ai2','double','Parallel Lives','Enchantment',{rulesText:'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.'});
  expect(tokens(resolve(attack(setup(c,{ai2Battlefield:[c,doubling]}),c)))).toHaveLength(4);
 });
 it('Krenko uses last-known power after removal, including buffs, and never counts a new visit',()=>{
  const c=card(krenko),pending=attack(setup(c),c),pumped=mutate(pending,[{type:'GRANT_TEMP',cardIds:[c.instanceId],tempPower:3,tempToughness:0},{type:'MOVE_CARD',cardId:c.instanceId,to:'exile'}]);
  expect(tokens(resolve(pumped))).toHaveLength(4);
  const blink=mutate(pumped,[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai2'}]),done=resolve(blink);expect(tokens(done)).toHaveLength(4);expect(stats(done,c).power).toBe(1);
 });
 it('phasing preserves last-known power without placing counters on an absent creature',()=>{
  const c=card(krenko),pending=attack(setup(c),c),phased=mutate(pending,[{type:'GRANT_TEMP',cardIds:[c.instanceId],tempPower:3,tempToughness:0},{type:'PHASE_OUT',cardIds:[c.instanceId]}]);
  const done=resolve(phased);expect(tokens(done)).toHaveLength(4);expect(done.ai2PhasedOut[0].counters).toEqual({});
  const returned=phaseInFor(done,'ai2');expect(stats(returned,c).power).toBe(4);expect(returned.ai2Battlefield.find(x=>x.instanceId===c.instanceId).lastKnownPower).toBeUndefined();
  const t=card(tribute),large=bear('ai2','large',{power:'3'});expect(resolve(mutate(enter(setup(t),large),[{type:'PHASE_OUT',cardIds:[large.instanceId]}])).ai2Hand).toHaveLength(1);
 });
 it('Krenko makes no tokens for nonpositive power and a countered trigger does neither instruction',()=>{
  const c=card(krenko,'ai2',{power:'-3'}),pending=attack(setup(c),c),done=resolve(pending);expect(tokens(done)).toEqual([]);expect(stats(done,c).power).toBe(-2);
  const countered=resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))});expect(countered.ai2Battlefield[0].counters).toEqual({});expect(tokens(countered)).toEqual([]);
 });
 it('Defile counts current effective Swamps at resolution, excludes phased and opposing lands, and wears off',()=>{
  const c=card('Defile'),b=bear('ai3','large',{power:'6',toughness:'6'}),swamp=basic('ai2','swamp','Swamp','B'),forest=basic('ai2','forest','Forest','G');
  const urborg=perm('ai','urborg','Urborg, Tomb of Yawgmoth','Legendary Land',{rulesText:'Each land is a Swamp in addition to its other land types.'});
  const item=spellItem(c,'ai2',{targetCardId:b.instanceId,spellTargetEnteredAt:null});const s=fourSeatState({stack:[item],ai2Battlefield:[swamp,forest,{...forest,instanceId:'ai2_phase',phasedOut:true}],aiBattlefield:[urborg],ai3Battlefield:[b,basic('ai3','swamp','Swamp','B')]});
  expect(compiledSpellTargetSpec(c)).toBeTruthy();const done=resolve(s);expect(stats(done,b)).toMatchObject({power:4,toughness:4});expect(done.ai2Graveyard.some(x=>x.name==='Defile')).toBe(true);
  const cleaned={...done,ai3Battlefield:done.ai3Battlefield.map(stripUntilEndOfTurn)};expect(stats(cleaned,b).power).toBe(6);
 });
 it('Defile resolves with zero Swamps and refuses an illegal or new-visit target',()=>{
  const c=card('Defile'),b=bear('ai3','bear',{enteredAt:1}),item=spellItem(c,'ai2',{targetCardId:b.instanceId,spellTargetEnteredAt:1}),s=fourSeatState({stack:[item],ai3Battlefield:[b]});
  expect(stats(resolve(s),b).power).toBe(2);
  for(const changed of [{...b,enteredAt:2},{...b,typeLine:'Artifact'}, {...b,keywords:['Shroud'],rulesText:'Shroud'}]){
   const withSwamp={...s,ai2Battlefield:[basic('ai2','swamp','Swamp','B')],ai3Battlefield:[changed]};expect(resolve(withSwamp).ai3Battlefield[0]).toEqual(changed);
  }
 });
 it('unrecognized power text stays unserved instead of performing only the first instruction',()=>{
  const c=card(tribute,'ai2',{rulesText:'Whenever a creature you control enters, draw a card if its power is unknown. Otherwise, put two +1/+1 counters on it.'});expect(compileAbilities(c).some(a=>a.effects.some(e=>e.kind==='unparsed'))).toBe(true);
 });
});
