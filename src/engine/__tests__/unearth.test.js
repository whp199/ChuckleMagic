import {describe,it,expect,vi} from 'vitest';
import {podState,seats,creature,preconCard as card} from './precon-helpers';
import {compileAbilities,manuallyActivatedAbilities,decisionServedActivated} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {emitEvent} from '../events';
import {hasKeyword,activationSummoningSick} from '../../services/rules';
import {computeStatics,hasLostAllAbilities} from '../statics';
import {runStateBasedActions} from '../sba';
import {stackCopy} from '../stackCopies';
import {tokenCopySpec} from '../tokens';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';

vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>({name,typeLine:'Creature — Human Warlock',cmc:2,power:'2',toughness:'2',keywords:[],
 rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B}'})}));
const priest=side=>({instanceId:'priest',owner:side,name:'Priest of Fell Rites',typeLine:'Creature — Human Warlock',manaCost:'{W}{B}',cmc:2,power:'2',toughness:'2',keywords:[],
 rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.\nUnearth {3}{W}{B} ({3}{W}{B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)'});
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=20;s[side+'Graveyard']=[priest(side),card('Anger',side)];
 s[side+'ManaPool']={W:1,B:1,C:3};return s;};
const action=s=>({type:'ACTIVATE_ABILITY',cardId:'priest',abilityId:compileAbilities(s[s.activePlayer+'Graveyard'].find(c=>c.instanceId==='priest')).find(a=>a.keyword==='unearth').id});
const activate=(s,a=action(s),side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai'),{}).state,side);
const valid=(s,a=action(s),side=s.activePlayer)=>validateAiAction(viewFor(s,side),swapAction(a,side,'ai'));
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const returned=(side='ai2')=>resolve(activate(setup(side)));
const end=(s,side=s.activePlayer)=>emitEvent({...s,currentPhase:'end',activePlayer:side},{type:'endStep',controller:side}).state;
const move=(s,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:'priest',to}],s.activePlayer);
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};

describe('Unearth announcement and payment',()=>{
 it.each(seats)('%s pays five mana from the graveyard and receives priority before returning',side=>{
  let s=setup(side);expect(valid(s).ok).toBe(true);const a=compileAbilities(priest(side)).find(a=>a.keyword==='unearth');
  expect(a.timing).toBe('sorcery');expect(decisionServedActivated(a)).toBe(true);expect(manuallyActivatedAbilities(priest(side),'battlefield').some(a=>a.keyword==='unearth')).toBe(false);
  expect(manuallyActivatedAbilities(priest(side),'graveyard').map(a=>a.keyword)).toEqual(['unearth']);
  s=activate(s);expect(Object.values(s[side+'ManaPool']).reduce((a,b)=>a+b,0)).toBe(0);expect(s[side+'Graveyard']).toHaveLength(2);expect(s[side+'Battlefield']).toEqual([]);
  expect(s.stack).toHaveLength(1);expect(s.stack[0].targetCardId).toBeNull();expect(s.stack[0].sourceGraveyardObjectId).toBeTruthy();
  s=resolve(s);const c=s[side+'Battlefield'][0];expect(c.unearthed?.id).toBeTruthy();expect(hasKeyword(c,'haste')).toBe(true);
  expect(activationSummoningSick(c,computeStatics(s))).toBe(false);expect(s.delayedDepartures).toHaveLength(1);expect(s[side+'Life']).toBe(40);
 });
 it.each(['opponentTurn','combat','stack','insufficientMana','hand','battlefield'])('refuses %s without spending mana or moving the card',kind=>{
  const s=setup(),a=action(s);if(kind==='opponentTurn')s.activePlayer='ai3';if(kind==='combat')s.currentPhase='beginCombat';
  if(kind==='stack')s.stack=[{instanceId:'wait',controller:'ai',card:{name:'Waiting',typeLine:'Instant'}}];
  if(kind==='insufficientMana')s.ai2ManaPool={C:3};if(['hand','battlefield'].includes(kind)){s['ai2'+(kind==='hand'?'Hand':'Battlefield')]=[s.ai2Graveyard.shift()];}
  // As with casting, affordability belongs to the executor's actual mana solver.
  if(kind!=='insufficientMana')expect(valid(s,a,'ai2').ok).toBe(false);
  const done=activate(s,a,'ai2');expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Graveyard).toEqual(s.ai2Graveyard);
 });
 it('Practice proposes a paid graveyard activation',()=>{
  const s=setup();expect(generateDummyActions(viewFor(s,'ai2')).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId==='priest')).toBe(true);
 });
 it.each(['countered','exiled','newVisit'])('%s source leaves the payment spent and cannot return a new object',kind=>{
  let s=activate(setup());if(kind==='countered')s.stack[0].countered=true;else{s=move(s,'exile');if(kind==='newVisit')s=move(s,'graveyard');}
  s=resolve(s);expect(s.ai2Battlefield).toEqual([]);expect(s.ai2ManaPool.C||0).toBe(0);expect(s.delayedDepartures||[]).toEqual([]);
 });
 it('capture preserves the paid source identity',async()=>{
  let s=await restore(activate(setup()));s=resolve(s);expect(s.ai2Battlefield[0].unearthed).toBeTruthy();expect(s.ai2ManaPool.C||0).toBe(0);
 });
 it('a copied activation returns the source once without a second payment',()=>{
  let s=activate(setup());s.stack.push(stackCopy(s.stack[0],'ai2','copy'));s=resolve(resolve(s));
  expect(s.ai2Battlefield).toHaveLength(1);expect(s.ai2Battlefield[0].unearthed.id).toBe('copy');expect(s.delayedDepartures).toHaveLength(1);
 });
 it('Priest can tap immediately, pay life and sacrifice itself into exile to return another creature',()=>{
  let s=returned();const a=compileAbilities(s.ai2Battlefield[0]).find(a=>!a.keyword&&a.kind==='activated');
  const act={type:'ACTIVATE_ABILITY',cardId:'priest',abilityId:a.id,targetCardId:'ai2_Anger'};expect(valid(s,act).ok).toBe(true);
  s=activate(s,act);expect(s.ai2Life).toBe(37);expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');s=resolve(s);expect(s.ai2Battlefield[0].name).toBe('Anger');
 });
});

describe('Unearth departure replacement and delayed trigger',()=>{
 it('mass bounce exiles the unearthed creature, returns other creatures and leaves phased-out ones alone',()=>{
  let s=returned();s.ai2Battlefield.push(creature('bear',{owner:'ai2'}),creature('phased',{owner:'ai2',phasedOut:true}));
  s.ai3Battlefield=[creature('stolen',{owner:'ai2'})];
  s=applyMutations(s,[{type:'BOUNCE_ALL',filter:{types:['creature'],side:'all'}}],'ai3');
  expect(s.ai2Battlefield.map(c=>c.instanceId)).toEqual(['phased']);expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');
  expect(s.ai2Hand.map(c=>c.instanceId)).toEqual(['bear','stolen']);expect(s.ai3Hand).toEqual([]);
 });
 it('mass bounce reports leave triggers from the simultaneous pre-bounce battlefield',()=>{
  let s=returned();s.ai2Battlefield.push(creature('observer',{owner:'ai2',rulesText:'Whenever another creature you control leaves the battlefield, you gain 2 life.'}));
  s=applyMutations(s,[{type:'BOUNCE_ALL',filter:{types:['creature'],side:'all'}}],'ai3');
  expect(s.ai2Life).toBe(42);expect(s.ai2Graveyard.map(c=>c.name)).toEqual(['Anger']);
 });
 it('losing abilities does not remove the departure replacement, and indestructible still prevents destruction',()=>{
  let s=returned();s={...s,ai2Battlefield:[...s.ai2Battlefield,card('Darksteel Mutation','ai2',{attachedTo:'priest',enteredAt:22})]};
  expect(hasLostAllAbilities(computeStatics(s),s.ai2Battlefield[0])).toBe(true);
  s=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['creature']}}],'ai3');expect(s.ai2Battlefield.some(c=>c.instanceId==='priest')).toBe(true);
  s=move(s,'hand');expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');
 });
 it.each(['hand','library','graveyard'])('going to %s is replaced by exile',to=>{
  const s=move(returned(),to);expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');expect(s.ai2Graveyard).toHaveLength(1);
 });
 it.each(['damage','wipe','zeroToughness'])('%s exiles instead of dying and does not fire death triggers',kind=>{
  let s=returned();s.ai2Battlefield.push(creature('death',{owner:'ai2',rulesText:'Whenever another creature you control dies, you gain 2 life.'}));
  if(kind==='zeroToughness'){s.ai2Battlefield[0].toughness='0';s=runStateBasedActions(s);}
  else s=applyMutations(s,[kind==='damage'?{type:'DAMAGE_CREATURE',cardId:'priest',amount:2}:{type:'DESTROY_ALL',filter:{cardIds:['priest']}}],'ai3');
  expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');expect(s.ai2Life).toBe(40);expect(s.stack).toEqual([]);
 });
 it.each(seats)('the next end step belongs to %s and the delayed exile is separately counterable',side=>{
  let s=end(returned(),side);expect(s.ai2Battlefield).toHaveLength(1);expect(s.stack).toHaveLength(1);
  expect(s.stack[0].controller).toBe('ai2');expect(s.stack[0].card.delayedDeparture.unearthId).toBeTruthy();
  s=resolve(s);expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Exile[0].name).toBe('Priest of Fell Rites');
 });
 it('countering the delayed exile leaves haste and the departure replacement in place',()=>{
  let s=end(returned());s.stack[0].countered=true;s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);expect(s.delayedDepartures).toEqual([]);
  s=end({...s,turnNumber:s.turnNumber+1});expect(s.stack).toEqual([]);s=move(s,'hand');expect(s.ai2Exile).toHaveLength(1);
 });
 it('a blink into exile can return a fresh permanent that the old delayed trigger cannot exile',()=>{
  let s=move(returned(),'exile');s=move(s,'battlefield');expect(s.ai2Battlefield[0].unearthed).toBeUndefined();expect(hasKeyword(s.ai2Battlefield[0],'haste')).toBe(false);
  s=resolve(end(s));expect(s.ai2Battlefield).toHaveLength(1);s=move(s,'graveyard');expect(s.ai2Exile).toEqual([]);expect(s.ai2Graveyard).toHaveLength(2);
 });
 it('control changes retain the replacement and the original controller’s delayed trigger',()=>{
  let s=applyMutations(returned(),[{type:'GAIN_CONTROL',cardId:'priest',controller:'ai3'}],'ai3');s=end(s,'ai3');expect(s.stack[0].controller).toBe('ai2');
  s=resolve(s);expect(s.ai3Battlefield).toEqual([]);expect(s.ai2Exile[0].owner).toBe('ai2');
 });
 it('phasing out causes the delayed exile to miss, without removing the departure replacement',()=>{
  let s=returned();s.ai2Battlefield[0].phasedOut=true;s=resolve(end(s));expect(s.ai2Battlefield).toHaveLength(1);
  s.ai2Battlefield[0].phasedOut=false;s=move(s,'hand');expect(s.ai2Exile).toHaveLength(1);
 });
 it('captured delayed triggers preserve the same unearthed object',async()=>{
  let s=await restore(end(returned()));s=resolve(s);expect(s.ai2Exile).toHaveLength(1);
 });
 it('mirrored and named scenarios preserve both the exile replacement and the delayed link',async()=>{
  let s=returned();for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  const loaded=await loadScenario(toScenario(s));s=loaded.state;expect(s.ai2Battlefield[0].unearthed.id).toBe(s.delayedDepartures[0].unearthId);
  s=resolve(end(s));expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Exile).toHaveLength(1);
 });
 it('copies of the creature do not copy Unearth’s haste or departure effects',()=>{
  let s=returned();s=applyMutations(s,[tokenCopySpec(s.ai2Battlefield[0],{controller:'ai2'})],'ai2');
  const token=s.ai2Battlefield.find(c=>c.isToken);expect(token.unearthed).toBeUndefined();expect(hasKeyword(token,'haste')).toBe(false);expect(s.delayedDepartures).toHaveLength(1);
 });
 it('entry triggers happen, but casting triggers do not',()=>{
  let s=setup();s.ai2Graveyard[0]={...s.ai2Graveyard[0],rulesText:'When this creature enters, you gain 2 life.\nWhen you cast this spell, you gain 4 life.\nUnearth {3}{W}{B}'};
  s=activate(s);s=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true}).state;
  expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Life).toBe(42);
 });
 it('a restored pre-entry choice retains Unearth’s delayed and departure effects',async()=>{
  let s=setup('player');s.seats.player.kind='human';s.playerGraveyard[0]={...s.playerGraveyard[0],typeLine:'Creature — Shapeshifter',
   rulesText:'As this creature enters, choose a nonland card name.\nActivated abilities of sources with the chosen name can’t be activated.\nUnearth {3}{W}{B}'};
  const a={...action(s),abilityId:compileAbilities(s.playerGraveyard[0]).find(a=>a.keyword==='unearth').id};s=resolve(activate(s,a));
  expect(s.pendingAsEntersChoice?.kind).toBe('cardName');expect(s.playerGraveyard).toHaveLength(2);
  s=await restore(s);
  s=completeAsEntersChoice(s,'Sol Ring');expect(s.playerBattlefield[0].unearthed).toBeTruthy();expect(s.delayedDepartures).toHaveLength(1);
 });
});
