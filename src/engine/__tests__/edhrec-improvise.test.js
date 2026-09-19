import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-improvise.json';
import {fourSeatState,SEATS,abilityItem} from './deckd.fixture';
import {parseManaCost,solveManaPayment} from '../../services/rules';
import {hasImprovise,improvisePaymentProblem} from '../improvise';
import {computeStatics,staticClauseServed,effectiveCost} from '../statics';
import {compileAbilities,castCostUnderPermission} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {progressPhase} from '../../services/gameEngine';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
const kappa='Kappa Cannoneer',statuary='Inspiring Statuary',archway='Archway of Innovation';
const card=(name,side='ai2',id=name,extra={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+id,counters:{},tapped:false,summoningSickness:false,...extra});
const artifacts=(side='ai2',n=5)=>Array.from({length:n},(_,i)=>card('Ornithopter',side,'thopter'+i,{summoningSickness:true}));
const solve=(cards,cost='{5}{U}',pool={U:1},extra={})=>solveManaPayment(parseManaCost(cost),pool,cards,0,{spell:card(kappa),battlefield:cards,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Hand']:[card(kappa,side)],[side+'ManaPool']:{U:1},[side+'Battlefield']:artifacts(side)});
const cast=(s,side=s.activePlayer,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:s[side+'Hand'][0].instanceId,...extra},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('improvise mana payment',()=>{
 it('recognizes the keyword, generic static grant, and next-spell instruction',()=>{
  expect(hasImprovise(card(kappa))).toBe(true);expect(compileAbilities(card(kappa)).some(a=>a.property==='improvise')).toBe(true);
  expect(staticClauseServed(card(statuary),card(statuary).rulesText)).toBe(true);
  expect(compileAbilities(card(archway)).some(a=>a.effects?.some(e=>e.kind==='nextSpellImprovise'))).toBe(true);
 });
 it('pays generic costs with summoning-sick artifacts without generating mana',()=>{
  const p=solve(artifacts());expect(p.ok).toBe(true);expect(p.improvise).toHaveLength(5);expect(p.poolSpend.U).toBe(1);
  expect(p.tapPlan.every(t=>t.improvise&&!t.produces)).toBe(true);
 });
 it.each(['{U}','{C}','{U/B}'])('cannot pay %s with artifacts, including a large army missing the color',cost=>{
  expect(solve(artifacts('ai2',80),cost,{}).ok).toBe(false);
 });
 it('does not count a mana rock twice or produce mana to activate another source',()=>{
  expect(solve([card('Sol Ring')],'{3}',{}).ok).toBe(false);
  expect(solve([card('Sol Ring'),...artifacts('ai2',1)],'{3}',{}).ok).toBe(true);
 });
 it('rejects tapped, phased, duplicate, foreign and overpaying choices; permits no improvise',()=>{
  for(const extra of [{tapped:true},{phasedOut:true},{typeLine:'Creature — Thopter'}])expect(solve([card('Ornithopter','ai2','a',extra)],'{1}',{}).ok).toBe(false);
  for(const ids of [['other'],['ai2_thopter0','ai2_thopter0'],['ai2_thopter0','ai2_thopter1']])expect(solve(artifacts('ai2',2),'{1}',{},{improviseIds:ids}).ok).toBe(false);
  expect(solve(artifacts(),'{1}',{C:1},{improviseIds:[]}).improvise).toEqual([]);
 });
 it('reserves additional tap costs and permits tapping before an additional sacrifice',()=>{
  const field=artifacts('ai2',1);expect(solve(field,'{1}',{},{reservedTapIds:['ai2_thopter0']}).ok).toBe(false);
  expect(solve(field,'{1}',{},{reservedSacrificeIds:['ai2_thopter0']}).ok).toBe(true);
 });
 it('combines convoke and improvise without using one artifact creature twice',()=>{
  const field=artifacts('ai2',2).map(c=>({...c,colors:['G']}));
  const spell={...card('Chord of Calling'),rulesText:'Convoke\nImprovise',keywords:['Convoke','Improvise']};
  const p=solve(field,'{1}{G}',{},{spell,improviseIds:['ai2_thopter0'],convokeIds:['ai2_thopter1']});
  expect(p.ok).toBe(true);expect(p.improvise).toHaveLength(1);expect(p.convoke).toHaveLength(1);
  expect(solve(field,'{1}{G}',{},{spell,improviseIds:['ai2_thopter0'],convokeIds:['ai2_thopter0']}).ok).toBe(false);
 });
 it('does not let any-color spending permission turn colored pips into improvisable generic cost',()=>{
  const c=card('Reverse Engineer','ai2','spell',{castPermission:{by:'ai2',anyColor:true}}),field=artifacts('ai2',5),s=fourSeatState({ai2Exile:[c],ai2Battlefield:field});
  const cost=castCostUnderPermission(c,s,'ai2',parseManaCost(c.manaCost));
  expect(solveManaPayment(cost,{},field,0,{spell:c,battlefield:field}).ok).toBe(false);
  expect(solveManaPayment(cost,{G:2},field,0,{spell:c,battlefield:field}).ok).toBe(true);
 });
 it('validates the live incarnation and effective artifact type at payment commit',()=>{
  const field=artifacts(),p=solve(field);expect(improvisePaymentProblem(card(kappa),field,p)).toBeNull();
  expect(improvisePaymentProblem(card(kappa),field.map(c=>({...c,enteredAt:2})),p)).toBeTruthy();
  expect(improvisePaymentProblem(card(kappa),field,p,{staticsMap:new Map([[field[0].instanceId,{typeLineOverride:'Creature — Insect'}]])})).toBeTruthy();
 });
 it.each(SEATS)('%s casts a real Kappa using artifacts, pays blue mana, and resolves its entry trigger',side=>{
  let s=cast(setup(side));expect(s.stack).toHaveLength(1);expect(s[side+'Battlefield'].every(c=>c.tapped)).toBe(true);expect(s[side+'ManaPool'].U).toBe(0);
  s=resolve(s);while(s.stack.length)s=resolve(s);expect(s[side+'Battlefield'].find(c=>c.name===kappa).counters['+1/+1']).toBe(1);
 });
 it('Practice finds an affordable improvise cast',()=>{const view=viewFor(setup(),'ai2');expect(generateDummyActions(view).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===view.aiHand[0].instanceId)).toBe(true);});
 it('Statuary grants only nonartifact spells and stops when phased or stripped of abilities',()=>{
  const field=[card(statuary),...artifacts('ai2',1)],spell=card('Grizzly Bears');
  expect(solve(field,'{1}{G}',{G:1},{spell}).ok).toBe(true);
  expect(solve(field,'{1}',{},{spell:card('Sol Ring')}).ok).toBe(false);
  for(const disabled of [{phasedOut:true}])expect(solve([{...field[0],...disabled},field[1]],'{1}{G}',{G:1},{spell}).ok).toBe(false);
  expect(solve(field,'{1}{G}',{G:1},{spell,staticsMap:new Map([[field[0].instanceId,{losesAbilities:true}]])}).ok).toBe(false);
 });
 it('Archway applies once to the next spell, is saved and mirrored, and expires at turn end',async()=>{
  let s=setup();const land=card(archway),a=compileAbilities(land).find(a=>a.effects?.some(e=>e.kind==='nextSpellImprovise'));
  s.stack=[abilityItem(land,a,'ai2')];s=resolve(s);expect(s.nextSpellImprovise.ai2).toBe(archway);
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s.ai2Hand=[card('Grizzly Bears')];s.ai2ManaPool={G:1};expect(effectiveCost(s.ai2Hand[0],parseManaCost('{1}{G}'),s,'ai2').improvise).toBe(true);
  s=cast(s);expect(s.stack).toHaveLength(1);expect(s.nextSpellImprovise).toEqual({});
  s=resolve(s);s.ai2Hand=[card('Grizzly Bears','ai2','second')];expect(cast(s).stack).toEqual([]);
  const expired=progressPhase({...setup(),currentPhase:'cleanup',nextSpellImprovise:{ai2:archway}});expect(expired.nextSpellImprovise).toEqual({});
 });
 it('a failed cast retains Archway’s grant',()=>{
  const s={...setup(),ai2ManaPool:{},nextSpellImprovise:{ai2:archway}};expect(cast(s).nextSpellImprovise).toEqual({ai2:archway});
 });
 it('a spell paid entirely by improvise is recorded as having no mana spent',()=>{
  const s={...setup(),ai2Hand:[card('Sol Ring')],ai2ManaPool:{},nextSpellImprovise:{ai2:archway}};
  const next=cast(s);expect(next.stack).toHaveLength(1);expect(next.stack[0].manaSpent).toBe(false);
 });
 it('an ability-less Statuary on an actual battlefield provides no grant',()=>{
  const s=fourSeatState({ai2Battlefield:[card(statuary,'ai2',statuary,{typeLine:'Artifact Creature'}),...artifacts('ai2',1)],aiBattlefield:[card('Darksteel Mutation','ai','aura',{attachedTo:'ai2_'+statuary})]});
  expect(hasImprovise(card('Grizzly Bears'),{battlefield:s.ai2Battlefield,staticsMap:computeStatics(s)})).toBe(false);
  const removed=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_aura',to:'graveyard'}],'ai');expect(hasImprovise(card('Grizzly Bears'),{battlefield:removed.ai2Battlefield,staticsMap:computeStatics(removed)})).toBe(true);
 });
});
