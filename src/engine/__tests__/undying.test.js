import {describe,it,expect} from 'vitest';
import fixtures from './fixtures/undying.json';
import {preconCard as card,podState,seats} from './precon-helpers';
import {realCard} from './real-cards';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView} from '../mirror';
import {loadScenario,toScenario} from '../../services/scenario';
import {stripUntilEndOfTurn} from '../temporary';
import {returnAiCommanders,commanderReturnChoices} from '../commanderReturn';
import {canRestorePendingRequests} from '../../services/captureEligibility';

const printed=fixtures.cards.find(c=>c.name==='Young Wolf');
const wolf=(side='player',extra={})=>({instanceId:side+'_wolf',owner:side,name:printed.name,typeLine:printed.type_line,
 rulesText:printed.oracle_text,keywords:printed.keywords,manaCost:printed.mana_cost,cmc:printed.cmc,
 power:printed.power,toughness:printed.toughness,enteredAt:1,...extra});
const setup=(side='player',extra={})=>{const s=podState();s.entryOrdinal=1;s[side+'Battlefield']=[wolf(side,extra)];return s;};
const move=(s,side='player',to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:side+'_wolf',to}],side);
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);return result.state;};
const returns=s=>s.stack.filter(i=>i.card.keywordReturn?.kind==='undying');

describe('Undying uses the departing permanent and its new graveyard object',()=>{
 it.each(seats)('%s receives a death trigger, then returns a new untapped object with one counter',side=>{
  const pending=move(setup(side),side);expect(returns(pending)).toHaveLength(1);expect(pending[side+'Battlefield']).toEqual([]);
  expect(pending[side+'Graveyard'][0].graveyardObjectId).toBe(returns(pending)[0].card.keywordReturn.graveyardObjectId);
  const done=resolve(pending),c=done[side+'Battlefield'][0];expect(c.counters).toEqual({'+1/+1':1});
  expect(c.enteredAt).not.toBe(1);expect(c.tapped).toBe(false);expect(c.summoningSickness).toBe(true);
  expect(done[side+'Graveyard']).toEqual([]);expect(move(done,side).stack).toEqual([]);
 });
 it.each(['exile','hand','library'])('moving to %s does not trigger undying',zone=>{
  expect(move(setup(),'player',zone).stack).toEqual([]);
 });
 it('any +1/+1 counter prevents the trigger, including simultaneous opposing counters',()=>{
  for(const counters of [{'+1/+1':1},{'+1/+1':1,'-1/-1':1}])expect(returns(move(setup('player',{counters})))).toHaveLength(0);
 });
 it('other counters do not prevent it and none survive the zone changes',()=>{
  const next=resolve(move(setup('player',{counters:{'-1/-1':1,charge:3},toughness:3})));
  expect(next.playerBattlefield[0].counters).toEqual({'+1/+1':1});
 });
 it('a stolen creature’s controller owns its trigger, but the owner receives the returned card',()=>{
  const s=podState();s.ai3Battlefield=[wolf('player')];const next=move(s);
  expect(returns(next)[0].controller).toBe('ai3');expect(next.playerGraveyard).toHaveLength(1);
  const done=resolve(next);expect(done.playerBattlefield).toHaveLength(1);expect(done.ai3Battlefield).toEqual([]);
 });
 it('the untargeted return ignores graveyard-card targeting restrictions',()=>{
  const next=resolve(move(setup('player',{shroud:true,hexproof:true})));
  expect(next.playerBattlefield).toHaveLength(1);
 });
 it.each(['countered','exiled','left and returned'])('does not return the original graveyard object when %s',reason=>{
  let next=move(setup());
  if(reason==='countered')next=applyMutations(next,[{type:'COUNTER_STACK_ITEM',stackItemId:next.stack[0].instanceId}],'ai');
  else{
   next=move(next,'player','exile');if(reason==='left and returned')next=move(next);
   next=resolve(next);
  }
  expect(next.stack).toEqual([]);expect(next.playerBattlefield).toEqual([]);
 });
 it('a token triggers and then cannot return',()=>{
  const next=move(setup('player',{isToken:true}));expect(returns(next)).toHaveLength(1);
  const done=resolve(next);expect(done.playerGraveyard).toEqual([]);expect(done.playerBattlefield).toEqual([]);
 });
 it('ability loss prevents printed undying; a later temporary grant still works',()=>{
  const s=setup();s.aiBattlefield=[{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',enteredAt:2,
   rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'player_wolf'}];
  expect(returns(move(s))).toHaveLength(0);
  const granted=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']}],'player');
  expect(returns(move(granted))).toHaveLength(1);
 });
 it('multiple temporary grants create separate triggers, only one of which returns the card',()=>{
  let s=setup('player',{rulesText:'',keywords:[]});
  s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']},{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']}],'player');
  s=move(s);expect(returns(s)).toHaveLength(2);s=resolve(resolve(s));
  expect(s.playerBattlefield).toHaveLength(1);expect(s.playerBattlefield[0].undying).toBeUndefined();
 });
 it('temporary undying expires and cannot be inherited by a later battlefield object',()=>{
  let s=setup('player',{rulesText:'',keywords:[]});s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']}],'player');
  const expired={...s,playerBattlefield:s.playerBattlefield.map(stripUntilEndOfTurn)};expect(returns(move(expired))).toHaveLength(0);
  const returned=resolve(move(s));expect(returns(move(returned))).toHaveLength(0);
 });
 it('a copied undying ability still returns to the owner and cannot return the card twice',()=>{
  let s=move(setup());s.stack.push(stackCopy(s.stack[0],'ai3','undying_copy'));
  s=resolve(resolve(s));expect(s.playerBattlefield).toHaveLength(1);expect(s.ai3Battlefield).toEqual([]);
 });
 it('a simultaneous wipe uses the pre-wipe trigger doubler and creates both return triggers',()=>{
  const s=setup();s.playerBattlefield.push({instanceId:'throne',name:'Roaming Throne',typeLine:'Artifact Creature — Golem',chosenType:'Wolf',
   power:4,toughness:4,rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'});
  const next=applyMutations(s,[{type:'DESTROY_ALL',cardType:'creature'}],'ai');expect(returns(next)).toHaveLength(2);
  expect(resolve(resolve(next)).playerBattlefield).toHaveLength(1);
 });
 it('commander recovery can remove the card before undying resolves',()=>{
  const s=setup('player',{isCommander:true});s.playerCommandZone={commander:s.playerBattlefield[0],inZone:false,taxCount:2};
  let next=move(s);expect(commanderReturnChoices(next)).toHaveLength(1);next=returnAiCommanders(next);
  expect(next.playerCommandZone).toMatchObject({inZone:true,taxCount:2});expect(resolve(next).playerBattlefield).toEqual([]);
 });
 it('declining commander recovery lets undying return it without changing commander tax',()=>{
  const s=setup('player',{isCommander:true});s.playerCommandZone={commander:s.playerBattlefield[0],inZone:false,taxCount:2};s.seats.player.kind='human';
  let next=move(s);next.playerGraveyard=next.playerGraveyard.map(c=>({...c,zoneChoiceMade:true}));next=resolve(next);
  expect(next.playerBattlefield[0].isCommander).toBe(true);expect(next.playerCommandZone).toMatchObject({inZone:false,taxCount:2});
 });
 it.each(seats)('a saved undying trigger preserves the %s view and exact graveyard identity',async viewer=>{
  const next=move(setup());expect(fromView(viewFor(next,viewer),viewer)).toEqual(next);
  const loaded=await loadScenario(JSON.parse(JSON.stringify(toScenario(next,{mode:'capture'}))));expect(loaded.warnings).toEqual([]);
  expect(resolve(loaded.state).playerBattlefield[0].counters).toEqual({'+1/+1':1});
 });
 it('only its own death triggers the printed keyword on Flayer of the Hatebound',()=>{
  const s=setup();s.playerBattlefield.push(realCard('flayer of the hatebound'));
  const next=move(s);expect(returns(next)).toHaveLength(1);expect(returns(next)[0].card.originalCard.name).toBe('Young Wolf');
 });
 it('a granted undying Revoker chooses its new name before returning with a counter',async()=>{
  const s=podState();s.seats.player.kind='human';s.playerBattlefield=[card('Phyrexian Revoker','player',{instanceId:'player_wolf'})];
  let next=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']}],'player');next=resolve(move(next));
  expect(next.pendingAsEntersChoice?.kind).toBe('cardName');expect(next.playerGraveyard).toHaveLength(1);
  expect(canRestorePendingRequests(next)).toBe(true);
  next=(await loadScenario(JSON.parse(JSON.stringify(toScenario(next,{mode:'capture'}))))).state;
  next=completeAsEntersChoice(next,'Sol Ring');expect(next.playerGraveyard).toEqual([]);
  expect(next.playerBattlefield[0]).toMatchObject({chosenCardName:'Sol Ring',counters:{'+1/+1':1}});
 });
 it('an unrelated event cannot trigger undying',()=>{
  const s=setup();expect(returns(emitEvent(s,{type:'upkeep',controller:'player',subject:s.playerBattlefield[0]}).state)).toHaveLength(0);
 });
 it('the return’s entry counter goes through counter replacement effects',()=>{
  const s=setup(),printed=fixtures.cards.find(c=>c.name==='Doubling Season');
  s.playerBattlefield.push({instanceId:'season',name:printed.name,typeLine:printed.type_line,rulesText:printed.oracle_text});
  const next=resolve(move(s));expect(next.playerBattlefield.find(c=>c.name==='Young Wolf').counters['+1/+1']).toBe(2);
 });
 it('printed undying and a temporary instance each trigger once',()=>{
  const s=applyMutations(setup(),[{type:'GRANT_TEMP',cardIds:['player_wolf'],flags:['undying']}],'player');
  expect(returns(move(s))).toHaveLength(2);
 });
 it('removing the returned counter allows a later death to trigger again',()=>{
  let next=resolve(move(setup()));next=applyMutations(next,[{type:'REMOVE_COUNTER',cardId:'player_wolf',counterType:'+1/+1',amount:1}],'player');
  expect(returns(move(next))).toHaveLength(1);
 });
 it('the printed Undying Evil spell grants one temporary instance through ordinary resolution',()=>{
  const s=setup('player',{rulesText:'',keywords:[]}),printed=fixtures.cards.find(c=>c.name==='Undying Evil');
  const spell={instanceId:'undying_evil',owner:'player',name:printed.name,typeLine:printed.type_line,rulesText:printed.oracle_text,
   manaCost:printed.mana_cost,keywords:printed.keywords,cmc:printed.cmc};
  s.stack=[{instanceId:'evil_spell',controller:'player',card:spell,targetCardId:'player_wolf'}];
  const next=resolve(s);expect(next.playerGraveyard[0].name).toBe('Undying Evil');expect(returns(move(next))).toHaveLength(1);
 });
});
