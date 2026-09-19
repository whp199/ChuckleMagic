import {describe,it,expect,vi} from 'vitest';
import fixture from './fixtures/edhrec-tax-emblem.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {attackTaxFor,attackTaxSources,computeStatics,effectiveStats,staticClauseServed} from '../statics';
import {attackOptionsFor,declareAttackers} from '../attackers';
import {compileAbilities,decisionServedActivated} from '../abilities';
import {anthemEmblemShape,parseAnthemEmblem} from '../anthemEmblem';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {hasKeywordWithStatics} from '../../services/rules';
import {toScenario,loadScenario} from '../../services/scenario';
import {nextEffectTimestamp} from '../effectTimestamps';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>({...fixture.cards.find(c=>c.name===name)})}));
const elspeth="Elspeth, Sun's Champion",sorin='Sorin, Lord of Innistrad',sphere='Sphere of Safety';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const taxState=(side='ai2')=>fourSeatState({currentPhase:'declareAttackers',activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card('Grizzly Bears',side)],playerBattlefield:[card(sphere,'player'),card('Propaganda','player'),card(elspeth,'player',{counters:{loyalty:4}})],[side+'ManaPool']:{C:4}});
const setup=(side='ai2',name=elspeth)=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side,{counters:{loyalty:name===elspeth?7:2}}),card('Grizzly Bears',side)]});
const activate=(s,side=s.activePlayer)=>{
 const source=s[side+'Battlefield'][0],ability=compileAbilities(source).find(anthemEmblemShape),a=swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id},side,'ai');
 expect(validateAiAction(viewFor(s,side),a).ok).toBe(true);return fromView(applyAiAction(viewFor(s,side),a).state,side);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const bear=(s,side=s.activePlayer)=>s[side+'Battlefield'].find(c=>c.name==='Grizzly Bears');
describe('variable attack taxes',()=>{
 it('serves Sphere, counts live effective enchantments, and taxes only its controller’s destinations',()=>{
  const s=taxState();expect(staticClauseServed(card(sphere),card(sphere).rulesText)).toBe(true);
  expect(attackTaxFor(s,'player')).toBe(4);expect(attackTaxFor(s,'player',true)).toBe(2);expect(attackTaxFor(s,'ai3')).toBe(0);
  expect(attackTaxSources(s,'player',true).map(c=>c.name)).toEqual([sphere]);
  const phased={...s,playerBattlefield:s.playerBattlefield.map(c=>c.name==='Propaganda'?{...c,phasedOut:true}:c)};expect(attackTaxFor(phased,'player')).toBe(1);
 });
 it('changes the tax with the live battlefield and suspends a source whose abilities are removed',()=>{
  const s=taxState();s.playerBattlefield=s.playerBattlefield.map(c=>c.name===sphere?{...c,typeLine:'Enchantment Creature — Spirit'}:c);
  s.aiBattlefield=[card('Darksteel Mutation','ai',{attachedTo:'player_'+sphere})];expect(attackTaxFor(s,'player',true)).toBe(0);expect(attackTaxFor(s,'player')).toBe(2);
  const departed=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Darksteel Mutation',to:'graveyard'}],'ai');expect(attackTaxFor(departed,'player',true)).toBe(2);
 });
 it.each(['player','walker'])('charges the right tax when declaring an attack at the %s',kind=>{
  const s=taxState(),walkerId=kind==='walker'?'player_'+elspeth:null,c=bear(s);
  const done=declareAttackers(s,'ai2',[{cardId:c.instanceId,defender:'player',walkerId}]);expect(done.refused).toEqual([]);expect(done.state.ai2ManaPool.C).toBe(kind==='walker'?2:0);expect(done.state.ai2Battlefield[0].attacking).toBe(true);
 });
 it('does not treat a taxed planeswalker as a free goad destination and rejects unpaid attacks in both validation and execution',()=>{
  const s={...taxState(),ai2ManaPool:{C:1}};const target='player_'+elspeth;
  expect(attackOptionsFor(s,'ai2',bear(s)).find(o=>o.walkerId===target).tax).toBe(2);
  const action=swapAction({type:'DECLARE_ATTACK',cardId:bear(s).instanceId,target},'ai2','ai');expect(validateAiAction(viewFor(s,'ai2'),action).ok).toBe(false);
  const result=declareAttackers(s,'ai2',[{cardId:bear(s).instanceId,walkerId:target}]);expect(result.refused).toHaveLength(1);expect(result.state.ai2ManaPool.C).toBe(1);
 });
 it('Propaganda alone still permits a free attack at its controller’s planeswalker',()=>{
  const s=taxState();s.playerBattlefield=s.playerBattlefield.filter(c=>c.name!==sphere);s.ai2ManaPool={};expect(attackTaxFor(s,'player',true)).toBe(0);
  expect(declareAttackers(s,'ai2',[{cardId:bear(s).instanceId,walkerId:'player_'+elspeth}]).refused).toEqual([]);
 });
 it.each(SEATS)('%s owns its own variable tax after JSON and seat transposition',side=>{
  const s=JSON.parse(JSON.stringify(fourSeatState({[side+'Battlefield']:[card(sphere,side)]})));expect(attackTaxFor(s,side,true)).toBe(1);
  for(const view of SEATS)expect(fromView(viewFor(s,view),view)).toEqual(s);
 });
});
describe('persistent creature anthem emblems',()=>{
 it('compiles the complete emblem text and refuses unsupported extra clauses',()=>{
  for(const name of [elspeth,sorin])expect(decisionServedActivated(compileAbilities(card(name)).find(anthemEmblemShape))).toBe(true);
  expect(parseAnthemEmblem('You get an emblem with "Creatures you control get +2/+2 and have flying. Draw a card."')).toBeNull();
 });
 it.each(SEATS)('%s pays loyalty, loses its planeswalker, and gets a persistent anthem on resolution',side=>{
  let s=activate(setup(side));expect(s[side+'Battlefield'].some(c=>c.name===elspeth)).toBe(false);expect(s.emblems||[]).toEqual([]);expect(effectiveStats(s,bear(s,side)).power).toBe(2);
  s=resolve(s);expect(s.emblems).toHaveLength(1);expect(s.emblems[0].controller).toBe(side);expect(effectiveStats(s,bear(s,side))).toMatchObject({power:4,toughness:4});expect(hasKeywordWithStatics(bear(s,side),'flying',computeStatics(s))).toBe(true);
  s={...s,activePlayer:SEATS.find(p=>p!==side),turnNumber:20};expect(effectiveStats(s,bear(s,side)).power).toBe(4);
 });
 it('applies to future creatures and control changes, stacks, and leaves other seats alone',()=>{
  let s=resolve(activate(setup()));s={...s,ai2Battlefield:[...s.ai2Battlefield,card(sorin,'ai2',{counters:{loyalty:2}})].reverse()};s=resolve(activate(s));expect(effectiveStats(s,bear(s)).power).toBe(5);
  s={...s,ai2Battlefield:[...s.ai2Battlefield,card('Grizzly Bears','ai2',{instanceId:'new'})],ai3Battlefield:[card('Grizzly Bears','ai3')]};expect(effectiveStats(s,s.ai2Battlefield.at(-1)).power).toBe(5);expect(effectiveStats(s,s.ai3Battlefield[0]).power).toBe(2);
  const stolen=s.ai2Battlefield.at(-1);s={...s,ai2Battlefield:s.ai2Battlefield.slice(0,-1),ai3Battlefield:[...s.ai3Battlefield,stolen]};expect(effectiveStats(s,stolen).power).toBe(2);
 });
 it('countering the loyalty ability produces no emblem and does not refund loyalty',()=>{
  let s=activate(setup());s.stack=s.stack.map(i=>({...i,countered:true}));s=resolve(s);expect(s.emblems||[]).toEqual([]);expect(s.ai2Graveyard.some(c=>c.name===elspeth)).toBe(true);
 });
 it('respects the order of granted flying and ability loss while retaining its power boost',()=>{
  let s=resolve(activate(setup()));const stamp=nextEffectTimestamp(s);s={...s,aiBattlefield:[card('Darksteel Mutation','ai',{attachedTo:bear(s).instanceId,attachedAt:stamp})]};
  expect(effectiveStats(s,bear(s))).toMatchObject({power:2,toughness:3});expect(hasKeywordWithStatics(bear(s),'flying',computeStatics(s))).toBe(false);
  s={...s,emblems:s.emblems.map(e=>({...e,enteredAt:stamp+1}))};expect(hasKeywordWithStatics(bear(s),'flying',computeStatics(s))).toBe(true);
 });
 it('round-trips the emblem through scenario capture and every seat view',async()=>{
  const s=resolve(activate(setup())),loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  const restored=loaded.state;expect(restored.emblems).toEqual(s.emblems);expect(effectiveStats(restored,bear(restored)).power).toBe(4);
  for(const side of SEATS)expect(fromView(viewFor(restored,side),side)).toEqual(restored);
 });
});
