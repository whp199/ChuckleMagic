import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-paid-mana.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {manuallyActivatedAbilities,manaAbilityProduction,manaAbilityChoices} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {computeStatics,effectiveStats} from '../statics';
import {allocateMana,requestAllocatedMana} from '../manaAllocation';
import {answerResolutionChoice} from '../resolutionChoices';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {generateDummyActions} from '../../services/dummyAi';
import {validateAiAction} from '../../services/aiValidation';
const name='Selvala, Heart of the Wilds';
const card=(name,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},summoningSickness:false,...over});
const setup=(side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side)],[side+'ManaPool']:{G:1},...Object.fromEntries(SEATS.map(seat=>[seat+'Library',Array.from({length:5},(_,i)=>card('Forest',seat,{instanceId:seat+'_draw_'+i}))])),...over});
const activate=(s,side=s.activePlayer,extra={})=>{const source=s[side+'Battlefield'].find(c=>c.name===name),a=manuallyActivatedAbilities(source,'battlefield',computeStatics(s))[0];expect(a).toBeTruthy();return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:a.id,...extra},side,'ai')).state,side);};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const enter=(s,c)=>applyMutations({...s,[c.owner+'Hand']:[c]},[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:c.owner}],c.owner,{forceStackTriggers:true});
const human=(s,side)=>({...s,seats:{...s.seats,[side]:{kind:'human'}}});
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);for(const side of SEATS)expect(fromView(viewFor(r.state,side),side)).toEqual(r.state);return r.state;};
describe('variable mana allocation',()=>{
 it.each(['Selvala','Castle'])('Practice pays %s’s mana ability before casting an otherwise unaffordable creature',kind=>{
  const s=kind==='Selvala'?setup('ai2',{ai2Battlefield:[card(name),card('Grizzly Bears','ai2',{power:5})],ai2Hand:[card('Wulfgar of Icewind Dale')]}):
    setup('ai2',{ai2Battlefield:[card('Castle Garenbrig'),...Array.from({length:5},(_,i)=>card('Forest','ai2',{instanceId:'forest_'+i}))],ai2ManaPool:{},ai2Hand:[card('Nyxbloom Ancient')]});
  let view=viewFor(s,'ai2');const plan=generateDummyActions(view).actions;expect(plan[0].type).toBe('ACTIVATE_ABILITY');expect(plan[1].type).toBe('CAST_SPELL');
  for(const action of plan.slice(0,2)){const checked=validateAiAction(view,action);expect(checked.ok,checked.reason).toBe(true);view=applyAiAction(view,checked.action).state;}
  expect(view.stack).toHaveLength(1);expect(view.aiHand).toEqual([]);
 });
 it.each(SEATS)('%s pays green and taps Selvala, then produces the selected mixture without the stack',side=>{
  const s=setup(side,{[side+'Battlefield']:[card(name,side),card('Grizzly Bears',side,{counters:{'+1/+1':3}})]}),done=activate(s,side,{manaColors:'WUBRG'});expect(done[side+'ManaPool']).toMatchObject({W:1,U:1,B:1,R:1,G:1});expect(done[side+'Battlefield'][0].tapped).toBe(true);expect(done.stack).toEqual([]);expect(done.pendingManaAllocation).toBeFalsy();
 });
 it.each(['G','WWWWWW','CWWWW','lower'])('an invalid %s allocation spends no mana and taps no source',colors=>{
  const s=setup('ai2',{ai2Battlefield:[card(name),card('Grizzly Bears','ai2',{power:5})]}),done=activate(s,'ai2',{manaColors:colors});expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Battlefield).toEqual(s.ai2Battlefield);
 });
 it('summoning sickness and insufficient green refuse the activation',()=>{
  for(const s of [setup('ai2',{ai2Battlefield:[card(name,'ai2',{summoningSickness:true})]}),setup('ai2',{ai2ManaPool:{C:10}})]){const done=activate(s);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Battlefield[0].tapped).not.toBe(true);}
 });
 it('only current, unphased creatures controlled by the activating seat size the mana',()=>{
  const large=card('Grizzly Bears','ai2',{power:10}),s=setup('ai2',{ai2Battlefield:[card(name),large,card('Grizzly Bears','ai2',{instanceId:'phased',power:20,phasedOut:true})],ai3Battlefield:[card('Song of the Dryads','ai3',{attachedTo:large.instanceId}),card('Grizzly Bears','ai3',{power:30})]});expect(activate(s).ai2ManaPool.G).toBe(2);
 });
 it('mana production is measured after sacrificing a Treasure to pay the green activation cost',()=>{
  const construct=card('Grizzly Bears','ai2',{name:'Construct',power:0,toughness:0,typeLine:'Token Artifact Creature — Construct',isToken:true,rulesText:'This creature gets +1/+1 for each artifact you control.'}),treasure={name:'Treasure',instanceId:'treasure',owner:'ai2',typeLine:'Token Artifact — Treasure',isToken:true,rulesText:'{T}, Sacrifice this artifact: Add one mana of any color.'};
  const s=setup('ai2',{ai2Battlefield:[card(name),construct,treasure,card('Sol Ring'),card('Sol Ring','ai2',{instanceId:'ring2'})],ai2ManaPool:{}});expect(effectiveStats(s,construct).power).toBe(4);
  const done=activate(s);expect(done.ai2Battlefield.some(c=>c.instanceId==='treasure')).toBe(false);expect(done.ai2ManaPool.G).toBe(3);
  const rejected=activate(s,'ai2',{manaColors:'GGGG'});expect(rejected.ai2Battlefield).toEqual(s.ai2Battlefield);expect(rejected.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('Nyxbloom multiplies each selected color, rather than allowing an arbitrary split of the multiplied total',()=>{
  const s=setup('ai2',{ai2Battlefield:[card(name),card('Nyxbloom Ancient')]}),done=activate(s,'ai2',{manaColors:'WUBRG'});expect(done.ai2ManaPool).toMatchObject({W:3,U:3,B:3,R:3,G:3});
 });
 it('large amounts use a single numeric request and never enumerate color combinations',()=>{
  const source=card(name),ability=manuallyActivatedAbilities(source)[0],s=setup('ai2',{ai2Battlefield:[source,card('Grizzly Bears','ai2',{power:10000})]});expect(manaAbilityProduction(ability,{source,state:s,side:'ai2'})).toEqual({allocation:true});expect(manaAbilityChoices(ability,{source,state:s,side:'ai2'})).toEqual([]);expect(activate(s).ai2ManaPool.G).toBe(10000);
 });
 it('zero or negative greatest power adds no mana and still pays and taps',()=>{
  const s=setup('ai2',{ai2Battlefield:[card(name,'ai2',{tempPower:-3})]}),done=activate(s);expect(done.ai2ManaPool.G).toBe(0);expect(done.ai2Battlefield[0].tapped).toBe(true);expect(done.pendingManaAllocation).toBeFalsy();
 });
 it('a paid human allocation and its multiplier survive capture without recharging the cost',async()=>{
  const s=human(setup('player',{playerBattlefield:[card(name,'player',{tapped:true}),card('Nyxbloom Ancient','player')],playerManaPool:{G:0}}),'player'),source=s.playerBattlefield[0],ability=manuallyActivatedAbilities(source)[0],pending=requestAllocatedMana(s,source,ability,'player');expect(pending.pendingManaAllocation.amount).toBe(5);const restored=await capture(pending),done=allocateMana(restored,{R:2,U:3});expect(done.playerManaPool).toMatchObject({R:6,U:9,G:0});expect(done.pendingManaAllocation).toBeNull();expect(done.playerBattlefield[0].tapped).toBe(true);
  expect(canRestorePendingRequests({...pending,pendingManaAllocation:{...pending.pendingManaAllocation,manaMultiplier:-1}})).toBe(false);
 });
 it('triggered mana additions apply after the multiplier and an echo can only use a produced color',()=>{
  const pending=human(setup('player'),'player');pending.pendingManaAllocation={controller:'player',sourceCardName:name,amount:2,manaMultiplier:3,manaBonus:{G:1},manaEchoColors:{R:1},manaEcho:1};const done=allocateMana(pending,{R:1,U:1});expect(done.playerManaPool).toMatchObject({R:4,U:3,G:2});expect(done.pendingManaAllocation.allowedColors).toEqual(['U','R']);expect(allocateMana(done,{G:1})).toBe(done);expect(allocateMana(done,{U:1}).playerManaPool.U).toBe(4);
 });
});
describe('Selvala’s optional entry draw',()=>{
 it.each(SEATS)('%s may draw for the largest entering creature, irrespective of who controls Selvala',side=>{
  const s=enter(setup(),card('Grizzly Bears',side,{power:5}));expect(s.stack).toHaveLength(1);expect(s[side+'Hand']).toEqual([]);const done=resolve(s);expect(done[side+'Hand']).toHaveLength(1);expect(done.ai2Hand).toHaveLength(side==='ai2'?1:0);
 });
 it('ties draw nothing, but the trigger still exists and can see a pump in response',()=>{
  const pending=enter(setup(),card('Grizzly Bears'));expect(pending.stack).toHaveLength(1);expect(resolve(pending).ai2Hand).toHaveLength(0);const pumped=applyMutations(pending,[{type:'ADD_COUNTER',cardId:'ai2_Grizzly Bears',counterType:'+1/+1',amount:1}],'ai2');expect(resolve(pumped).ai2Hand).toHaveLength(1);
 });
 it('compares power against all opponents at resolution and ignores phased creatures',()=>{
  const s=enter(setup('ai2',{ai3Battlefield:[card('Grizzly Bears','ai3',{power:6})]}),card('Grizzly Bears','ai2',{power:5}));expect(resolve(s).ai2Hand).toHaveLength(0);const phased={...s,ai3Battlefield:s.ai3Battlefield.map(c=>({...c,phasedOut:true}))};expect(resolve(phased).ai2Hand).toHaveLength(1);
 });
 it('the current controller of a stolen entering creature gets the choice',()=>{
  const pending=enter(setup(),card('Grizzly Bears','ai',{power:5})),stolen=applyMutations(pending,[{type:'GAIN_CONTROL',cardId:'ai_Grizzly Bears',controller:'ai3'}],'ai3'),done=resolve(stolen);expect(done.ai3Hand).toHaveLength(1);expect(done.aiHand).toEqual([]);
 });
 it('a departed creature uses its last power, including reductions before it left',()=>{
  const pending=enter(setup(),card('Grizzly Bears','ai3',{power:5})),pumped=applyMutations(pending,[{type:'GRANT_TEMP',cardIds:['ai3_Grizzly Bears'],tempPower:-4}],'ai2'),gone=applyMutations(pumped,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'graveyard'}],'ai2');expect(resolve(gone).ai3Hand).toEqual([]);
  const strongGone=applyMutations(pending,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'graveyard'}],'ai2');expect(resolve(strongGone).ai3Hand).toHaveLength(1);
 });
 it('a blink cannot substitute a later object for the original entering creature',()=>{
  const pending=enter(setup(),card('Grizzly Bears','ai3',{power:5}));let gone=applyMutations(pending,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'exile'}],'ai2');gone=applyMutations(gone,[{type:'MOVE_CARD',cardId:'ai3_Grizzly Bears',to:'battlefield',controller:'ai3'}],'ai2',{forceStackTriggers:true});expect(gone.stack).toHaveLength(2);expect(resolve(resolve(gone)).ai3Hand).toHaveLength(1);
 });
 it('Selvala leaving does not stop its pending draw; Selvala’s own entry does not trigger itself',()=>{
  const pending=enter(setup(),card('Grizzly Bears','ai3',{power:5})),gone=applyMutations(pending,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'graveyard'}],'ai2');expect(resolve(gone).ai3Hand).toHaveLength(1);expect(enter(setup('ai2',{ai2Battlefield:[]}),card(name)).stack).toEqual([]);
 });
 it.each([0,1])('a human subject controller can %s the optional draw from an opposing Selvala, including capture',async answer=>{
  const pending=enter(human(setup(),'player'),card('Grizzly Bears','player',{power:5})),choice=resolve(pending);expect(choice.pendingResolutionChoice.controller).toBe('player');expect(choice.stack[0].controller).toBe('ai2');const restored=await capture(choice),done=answerResolutionChoice(restored,answer);expect(done.playerHand).toHaveLength(answer===0?1:0);expect(done.pendingResolutionChoice).toBeNull();expect(done.stack).toEqual([]);
 });
 it('a countered entry trigger offers no draw',()=>{
  const pending=enter(setup(),card('Grizzly Bears','ai3',{power:5}));expect(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}).ai3Hand).toEqual([]);
 });
});
