import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compileAbilities,castableFromExile,castCostUnderPermission,ghostHandEntries,decisionServedTrigger,toMutations} from '../abilities';
import {enterPlayedLand} from '../landPlay';
import {answerResolutionChoice} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {eliminateSeat,sweepEliminatedSeats} from '../elimination';
import {sharedExileKey} from '../sharedExileShape';
import {turnOrdinal} from '../phases';
import {parseManaCost} from '../../services/rules';
import {captureState,loadStateCapture} from '../../services/stateCapture';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';

const name='Share the Spoils';
const setup=(active='ai2',sourceSide='ai')=>{const s=podState();s.activePlayer=active;s.priorityPlayer=active;
 s[sourceSide+'Battlefield']=[card(name,sourceSide,{enteredAt:'share-visit'})];
 for(const side of seats){s[side+'ManaPool']={C:10};s[side+'Library']=[card('Nihilith',side),card('Island',side,{instanceId:side+'_island_1'}),card('Forest',side)];}
 return s;};
const source=s=>seats.flatMap(side=>s[side+'Battlefield']).find(c=>c.name===name);
const resolve=(s,item=s.stack.at(-1))=>{const result=resolveScriptedItem(s,item);expect(result.handled).toBe(true);return result.state;};
const seed=s=>{const c=source(s),item={instanceId:'entry',controller:c.owner,isTrigger:true,card:{isTrigger:true,originalCard:c,ability:compileAbilities(c)[0]}};
 return resolve({...s,stack:[item]});};
const act=(s,action,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const topTriggers=s=>s.stack.filter(i=>i.card.sharedExileTop||i.card.ability?.sharedExileTop);

describe('Share the Spoils linked pool and play allowance',()=>{
 it('compiles both printed clauses without dropping the permission or its reflexive trigger',()=>{
  const abilities=compileAbilities(card(name));expect(abilities).toHaveLength(2);expect(abilities[0].sharedExileTop).toBe(true);
  expect(abilities[1].sharedExilePlay).toBe(true);expect(abilities.every(decisionServedTrigger)).toBe(true);
  for(const ability of abilities)expect(toMutations({...ability,effects:[...ability.effects,{kind:'draw',amount:1}]},{state:setup(),controller:'ai2',sourceCard:card(name)})).toEqual([]);
 });
 it.each(seats)('%s enters through the ordinary permanent path and creates a counterable top-card trigger',side=>{
  let s=setup(side,side);const c=s[side+'Battlefield'][0];s[side+'Battlefield']=[];s[side+'Hand']=[c];
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:side}],side);
  expect(topTriggers(s)).toHaveLength(1);expect(s[side+'Exile']).toEqual([]);s=resolve(s);
  for(const owner of seats){expect(s[owner+'Exile']).toHaveLength(1);expect(s[owner+'Exile'][0].owner).toBe(owner);expect(s[owner+'Library'][0].name).toBe('Island');}
 });
 it.each(seats)('%s can use another owner’s exiled creature and any color of mana, then must wait for a later turn',side=>{
  let s=seed(setup(side));const owner=seats.find(p=>p!==side),target=s[owner+'Exile'][0];
  expect(castableFromExile(target,s,side)).toBe(true);expect(ghostHandEntries(s,side)).toHaveLength(4);
  for(const other of seats.filter(p=>p!==side))expect(castableFromExile(target,s,other)).toBe(false);
  s=act(s,{type:'CAST_SPELL',cardId:target.instanceId});expect(s[side+'ManaPool'].C).toBe(4);
  expect(s.stack[0].card.name).toBe('Nihilith');expect(s.stack.at(-1).card.sharedExileTop.affected).toBe(side);
  expect(s.stack.at(-1).controller).toBe('ai');expect(source(s).sharedExilePlayedTurn).toBe(turnOrdinal(s));
  expect(ghostHandEntries(s,side)).toEqual([]);expect(s.pendingSharedExilePlays).toBeUndefined();
  s=resolve(s);expect(s[side+'Exile'].some(c=>c.name==='Island')).toBe(true);expect(ghostHandEntries(s,side)).toEqual([]);
  s=resolve(s);expect(s[side+'Battlefield'].some(c=>c.name==='Nihilith'&&c.owner===owner)).toBe(true);
  s={...s,turnNumber:s.turnNumber+1};expect(ghostHandEntries(s,side).length).toBeGreaterThan(0);
 });
 it('a land consumes the same allowance as a spell and keeps its original owner',()=>{
  let s=seed(setup());s.ai3Exile=s.ai3Exile.map(c=>({...card('Forest','ai3'),castPermission:c.castPermission}));const land=s.ai3Exile[0];
  s=act(s,{type:'PLAY_LAND',cardId:land.instanceId});expect(s.ai2Battlefield[0].owner).toBe('ai3');expect(s.landsPlayedThisTurn).toBe(1);
  expect(topTriggers(s)).toHaveLength(1);expect(ghostHandEntries(s,'ai2')).toEqual([]);s=resolve(s);expect(s.ai2Exile.some(c=>c.name==='Island')).toBe(true);
 });
 it('preserves explicit colorless costs under the any-color permission',()=>{
  const s=seed(setup()),c=s.ai3Exile[0];const cost=castCostUnderPermission(c,s,'ai2',parseManaCost('{1}{U}{C}'));
  expect(cost.generic).toBe(2);expect(cost.pips.C).toBe(1);expect(cost.pips.U).toBe(0);
 });
 it.each(['phased','silenced','left','new object'])('ends the permission when its source is %s',kind=>{
  let s=seed(setup());const old=source(s),target=s.ai3Exile[0];
  if(kind==='phased')s={...s,aiBattlefield:s.aiBattlefield.map(c=>({...c,phasedOut:true}))};
  if(kind==='silenced')s={...s,aiBattlefield:s.aiBattlefield.map(c=>({...c,controlEffects:[{id:'loss',controller:'ai',lockAbilitiesAndCombat:true}]}))};
  if(kind==='left'||kind==='new object')s=applyMutations(s,[{type:'MOVE_CARD',cardId:old.instanceId,to:'hand'},...(kind==='new object'?[{type:'MOVE_CARD',cardId:old.instanceId,to:'battlefield',controller:'ai'}]:[])],'ai');
  expect(castableFromExile(target,s,'ai2')).toBe(false);
 });
 it('does not reconnect a stale exiled object that left and reentered exile',()=>{
  let s=seed(setup());const target=s.ai3Exile[0];s=applyMutations(s,[{type:'MOVE_CARD',cardId:target.instanceId,to:'hand'},{type:'MOVE_CARD',cardId:target.instanceId,to:'exile'}],'ai3');
  expect(castableFromExile(target,s,'ai2')).toBe(false);expect(castableFromExile(s.ai3Exile[0],s,'ai2')).toBe(false);
 });
 it('source control changes do not reset its used allowance or disconnect the pool',()=>{
  let s=seed(setup());const target=s.ai3Exile[0];s=act(s,{type:'CAST_SPELL',cardId:target.instanceId});
  const c=source(s);s={...s,aiBattlefield:[],playerBattlefield:[c]};expect(ghostHandEntries(s,'ai2')).toEqual([]);
  s={...s,activePlayer:'ai3',priorityPlayer:'ai3'};expect(ghostHandEntries(s,'ai3').length).toBeGreaterThan(0);
 });
 it('an exact capture retains the used allowance and its refill trigger',()=>{
  let s=seed(setup());s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});s=loadStateCapture(captureState(s)).state;
  expect(ghostHandEntries(s,'ai2')).toEqual([]);s=resolve(s);expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
 it('two enchantments have separate pools and separate play allowances',()=>{
  let s=seed(setup());const first=s.ai3Exile[0];
  const second=card(name,'ai',{instanceId:'second-share',enteredAt:'second-visit'});s.aiBattlefield.push(second);
  const item={instanceId:'second-entry',controller:'ai',isTrigger:true,card:{isTrigger:true,originalCard:second,ability:compileAbilities(second)[0]}};
  s=resolve({...s,stack:[item]});const land=s.ai3Exile.find(c=>c.name==='Island');
  s=act(s,{type:'CAST_SPELL',cardId:first.instanceId});expect(castableFromExile(land,s,'ai2')).toBe(true);
  s=resolve(resolve(s));s=act(s,{type:'PLAY_LAND',cardId:land.instanceId});expect(s.ai2Battlefield.some(c=>c.name==='Island'&&c.owner==='ai3')).toBe(true);
  expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
 it('countering the refill trigger keeps the allowance spent and the spell on the stack',()=>{
  let s=seed(setup());s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});s={...s,stack:s.stack.map((i,n)=>n===s.stack.length-1?{...i,countered:true}:i)};
  s=resolve(s);expect(s.ai2Library[0].name).toBe('Island');expect(s.stack[0].card.name).toBe('Nihilith');expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
 it('countering the spell does not refund the play or prevent its refill',()=>{
  let s=seed(setup());s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});s={...s,stack:s.stack.map((i,n)=>n===0?{...i,countered:true}:i)};
  s=resolve(resolve(s));expect(s.ai3Graveyard[0].name).toBe('Nihilith');expect(s.ai2Exile.some(c=>c.name==='Island')).toBe(true);expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
 it('a failed mana payment neither spends the allowance nor creates a refill trigger',()=>{
  let s=seed(setup());s.ai2ManaPool={C:1};s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});
  expect(source(s).sharedExilePlayedTurn).toBeUndefined();expect(s.stack).toEqual([]);expect(s.ai2ManaPool.C).toBe(1);expect(ghostHandEntries(s,'ai2')).toHaveLength(4);
 });
 it('the shared land permission cannot add another land drop',()=>{
  let s=setup();s.ai3Library[0]=card('Forest','ai3');s=seed(s);s.landsPlayedThisTurn=1;
  s=act(s,{type:'PLAY_LAND',cardId:s.ai3Exile[0].instanceId});expect(source(s).sharedExilePlayedTurn).toBeUndefined();expect(s.ai3Exile).toHaveLength(1);
 });
 it('a spell may sacrifice its animated permission source as an additional cost, then refill the expired pool',()=>{
  let s=setup('ai','ai');s.ai3Library[0]=card('Dusk Mangler','ai3');s=seed(s);const c=source(s),key=sharedExileKey(c);
  s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:[c.instanceId],power:3,toughness:3}],'ai');
  s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId,additionalCostChoices:[0],sacrificeIds:[c.instanceId]});
  expect(s.aiGraveyard.some(c=>c.name===name)).toBe(true);expect(s.stack[0].card.name).toBe('Dusk Mangler');expect(topTriggers(s)).toHaveLength(1);
  s=resolve(s);expect(s.aiExile.find(c=>c.name==='Island').castPermission.sharedSource).toBe(key);expect(ghostHandEntries(s,'ai')).toEqual([]);
 });
 it('Practice sees legal shared cards and its prompt explains the single shared allowance',()=>{
  const s=seed(setup()),view=viewFor(s,'ai2');
  expect(generateDummyActions(view).actions.some(a=>a.type==='CAST_SPELL')).toBe(true);
  expect(compileGameStatePrompt(view)).toContain('one land-or-spell allowance');
 });
 it('a human orders Prosper and the refill above the completed spell, with no early Treasure',()=>{
  let s=seed(setup('player','player'));s.seats.player.kind='human';s.playerBattlefield.push(card('Prosper, Tome-Bound','player'));
  s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});
  expect(s.playerBattlefield.some(c=>/Treasure/.test(c.name))).toBe(false);expect(s.stack[0].card.name).toBe('Nihilith');
  expect(s.stack).toHaveLength(3);expect(s.pendingResolutionChoice.resumeKey).toBe('triggerOrder');
  const refill=topTriggers(s)[0];s=answerResolutionChoice(s,[refill.instanceId]);
  expect(s.stack.at(-1).instanceId).toBe(refill.instanceId);s=resolve(s);expect(s.playerBattlefield.some(c=>/Treasure/.test(c.name))).toBe(false);
  s=resolve(s);expect(s.playerBattlefield.filter(c=>/Treasure/.test(c.name))).toHaveLength(1);
 });
 it('APNAP puts a nonactive Share controller’s refill above the active player’s cast observer',()=>{
  let s=seed(setup());s.ai2Battlefield.push(card('Prosper, Tome-Bound','ai2'));
  s=act(s,{type:'CAST_SPELL',cardId:s.ai3Exile[0].instanceId});
  expect(s.stack.map(i=>i.controller)).toEqual(['ai2','ai2','ai']);expect(s.stack.at(-1).card.sharedExileTop).toBeTruthy();
  expect(s.ai2Battlefield.some(c=>/Treasure/.test(c.name))).toBe(false);
 });
 it('a shared land announces landfall, Prosper and refill together for human ordering',()=>{
  let s=setup('player','player');s.ai3Library[0]=card('Forest','ai3');s=seed(s);s.seats.player.kind='human';
  s.playerBattlefield.push(card('Prosper, Tome-Bound','player'),{instanceId:'landfall',name:'Landfall observer',owner:'player',typeLine:'Enchantment',rulesText:'Landfall — Whenever a land enters the battlefield under your control, draw a card.'});
  const land=s.ai3Exile[0];s={...s,ai3Exile:[]};s=enterPlayedLand(s,land,'player',true);
  expect(s.playerHand).toEqual([]);expect(s.playerBattlefield.some(c=>/Treasure/.test(c.name))).toBe(false);
  expect(s.stack).toHaveLength(3);expect(s.pendingResolutionChoice.payload.targetCardIds).toHaveLength(3);
 });
 it('shared-land entry and refill obey APNAP across different controllers',()=>{
  let s=setup();s.ai3Library[0]=card('Forest','ai3');s=seed(s);
  s.ai2Battlefield.push(card('Prosper, Tome-Bound','ai2'));s=act(s,{type:'PLAY_LAND',cardId:s.ai3Exile[0].instanceId});
  expect(s.stack.map(i=>i.controller)).toEqual(['ai2','ai']);expect(s.stack.at(-1).card.sharedExileTop).toBeTruthy();
  expect(s.ai2Battlefield.some(c=>/Treasure/.test(c.name))).toBe(false);
 });
});

describe('Share the Spoils after player losses',()=>{
 it('observes a departing opponent after that player and their cards leave',()=>{
  let s=setup();s=eliminateSeat(s,'ai3','concede');expect(topTriggers(s)).toHaveLength(1);s=resolve(s);
  expect(s.ai3Exile).toEqual([]);for(const side of ['player','ai','ai2'])expect(s[side+'Exile']).toHaveLength(1);
 });
 it('cannot trigger from a stolen enchantment whose owner just left the game',()=>{
  const s=setup();s.aiBattlefield[0].owner='ai3';expect(topTriggers(eliminateSeat(s,'ai3','concede'))).toEqual([]);
 });
 it('creates a separate trigger for each simultaneously losing opponent',()=>{
  const s=setup();s.playerLife=0;s.ai3Life=0;const result=sweepEliminatedSeats(s);expect(result.departed).toHaveLength(2);
  expect(topTriggers(result.state)).toHaveLength(2);
 });
 it('a source removed in response still exiles cards with its old identity, without a play permission',()=>{
  let s=eliminateSeat(setup(),'ai3','concede');const c=source(s),key=sharedExileKey(c);s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard',destroy:true}],'ai');s=resolve(s);
  expect(s.ai2Exile[0].castPermission.sharedSource).toBe(key);expect(ghostHandEntries(s,'ai2')).toEqual([]);
 });
});
