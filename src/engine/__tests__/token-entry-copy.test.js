import {describe,it,expect} from 'vitest';
import extras from './fixtures/token-entry-extras.json';
import auraExtras from './fixtures/aura-entry-extras.json';
import {preconCard,podState,seats} from './precon-helpers';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {tokenCopySpec} from '../tokens';
import {resumeRequest} from '../requests';
import {fromView,viewFor} from '../mirror';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';

const card=(name,side='player',mods={})=>{
 const printed=[...extras.cards,...auraExtras.cards].find(c=>c.name===name);
 return printed?{...printed,instanceId:`${side}_${name}`,owner:side,...mods}:preconCard(name,side,mods);
};
const json=value=>JSON.parse(JSON.stringify(value));
const copy=(state,name)=>{
 const req=state.pendingCardPick;
 const chosen=name?Object.keys(state).filter(k=>k.endsWith('Battlefield')).flatMap(k=>state[k]).find(c=>c.name===name):null;
 return req.resumeKey?resumeRequest(state,req,chosen?.instanceId??null,{}).state:
  applyMutations({...state,pendingCardPick:null},[{type:'ENTER_AS_COPY',...req.rider,copyOfId:chosen?.instanceId??null}],req.rider.controller||'player');
};
const attach=(state,id)=>completeAsEntersChoice(state,state.pendingAsEntersChoice.options.find(r=>r.cardId===id));
const setup=(side='player')=>{
 const state=podState();state.seats[side].kind='human';state.activePlayer=side;
 const host=card('Bosh, Iron Golem',side,{instanceId:'host',enteredAt:1});state[side+'Battlefield']=[host];
 return {state,host,side};
};

describe('token copy entry choices',()=>{
 it.each(seats)('%s chooses a copy form then an Aura host before any new token exists',side=>{
  const {state,host}=setup(side);
  state[side+'Battlefield'].push(card('Indomitable Might',side,{attachedTo:host.instanceId,enteredAt:2}));
  const pending=applyMutations(state,[tokenCopySpec(card('Copy Enchantment',side),{controller:side}),{type:'CHANGE_LIFE',target:side,amount:3}],side);
  expect(pending.pendingCardPick?.action).toBe('enterAsCopy');expect(pending[side+'Battlefield'].some(c=>c.isToken)).toBe(false);
  expect(canRestorePendingRequests(pending)).toBe(true);
  const attachment=copy(json(pending),'Indomitable Might');
  expect(attachment.pendingAsEntersChoice?.kind).toBe('auraAttachment');expect(attachment[side+'Life']).toBe(40);
  expect(canRestorePendingRequests(attachment)).toBe(true);
  const done=attach(json(attachment),host.instanceId);
  expect(done[side+'Battlefield'].filter(c=>c.isToken)).toMatchObject([{name:'Indomitable Might',attachedTo:host.instanceId,owner:side}]);
  expect(done[side+'Life']).toBe(43);
 });
 it('a multiplied creation collects distinct copy choices before minting or observing either token',()=>{
  const {state}=setup();state.playerBattlefield.push(card('Parallel Lives'),card('Warlock Class'));
  const pending=applyMutations(state,[tokenCopySpec(card('Copy Enchantment'),{controller:'player'})],'player');
  expect(pending.pendingCardPick?.action).toBe('enterAsCopy');
  const halfway=copy(json(pending),'Warlock Class');expect(halfway.playerBattlefield.some(c=>c.isToken)).toBe(false);
  const done=copy(json(halfway),null);
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name)).toEqual(['Warlock Class','Copy Enchantment']);
 });
 it('a copied non-Aura spell that becomes an Aura chooses its host without creation multiplication',()=>{
  const {state,host}=setup();state.playerBattlefield.push(card('Doubling Season'),card('Indomitable Might','player',{attachedTo:host.instanceId}));
  const spell=card('Copy Enchantment','player',{isCopy:true});
  const pending=applyMutations(state,[],'player',{resolvingCard:spell});
  expect(pending.pendingCardPick?.action).toBe('enterAsCopy');
  const chosen=copy(json(pending),'Indomitable Might');expect(chosen.pendingAsEntersChoice?.kind).toBe('auraAttachment');
  const done=attach(json(chosen),host.instanceId);
  expect(done.playerBattlefield.filter(c=>c.isToken)).toHaveLength(1);expect(done.playerGraveyard).toEqual([]);
 });
 it('a token that copies an unattachable Aura is never created and later instructions still finish',()=>{
  const {state}=setup();state.playerBattlefield=[];
  state.aiBattlefield=[card('Bosh, Iron Golem','ai',{instanceId:'opponent_host'}),card('Endless Evil','ai',{attachedTo:'opponent_host'})];
  const pending=applyMutations(state,[tokenCopySpec(card('Copy Enchantment'),{controller:'player'}),{type:'CHANGE_LIFE',target:'player',amount:2}],'player');
  expect(pending.pendingCardPick?.action).toBe('enterAsCopy');
  const done=copy(json(pending),'Endless Evil');
  expect(done.playerBattlefield).toEqual([]);expect(done.playerGraveyard).toEqual([]);expect(done.playerLife).toBe(42);
 });
 it('Second Harvest creates its mixed copies together and emits one Marneus token-entry trigger',()=>{
  const state=podState();state.activePlayer='ai2';
  state.ai2Battlefield=[card('Marneus Calgar','ai2'),card('Sol Ring','ai2',{isToken:true}),card('Warlock Class','ai2',{isToken:true})];
  const spell=card('Second Harvest','ai2'),item={instanceId:'harvest_stack',controller:'ai2',card:spell};state.stack=[item];
  const result=resolveScriptedItem(state,item,{forceStackTriggers:true});expect(result.handled).toBe(true);
  expect(result.state.ai2Battlefield.filter(c=>c.isToken)).toHaveLength(4);
  expect(result.state.stack.filter(i=>i.card.originalCard?.name==='Marneus Calgar')).toHaveLength(1);
  expect(result.state.ai2Graveyard.filter(c=>c.instanceId===spell.instanceId)).toHaveLength(1);
 });
 it.each(seats)('%s makes one Esix choice for the entire creation, then continues once after JSON and seat views',side=>{
  const {state}=setup(side);state[side+'Battlefield'].push(card('Esix, Fractal Bloom',side),card('Burnished Hart',side));
  const source=card('Second Harvest',side);
  const pending=applyMutations(state,[{type:'CREATE_TOKEN_BATCH',tokens:[
   {type:'CREATE_TOKEN',controller:side,name:'Treasure',amount:1},
   {type:'CREATE_TOKEN',controller:side,name:'Food',amount:1}]},{type:'CHANGE_LIFE',target:side,amount:3}],side,{resolvingCard:source});
  expect(pending.pendingCardPick?.action).toBe('esixCopy');expect(pending[side+'Battlefield'].some(c=>c.isToken)).toBe(false);
  expect(canRestorePendingRequests(pending)).toBe(true);
  expect(pending[side+'Life']).toBe(40);expect(pending[side+'Graveyard']).toEqual([]);
  for(const viewSide of seats)expect(fromView(viewFor(json(pending),viewSide),viewSide)).toEqual(json(pending));
  const done=copy(json(pending),'Burnished Hart');
  expect(done[side+'Battlefield'].filter(c=>c.isToken).map(c=>c.name)).toEqual(['Burnished Hart','Burnished Hart']);
  expect(done[side+'Life']).toBe(43);expect(done[side+'Graveyard'].filter(c=>c.instanceId===source.instanceId)).toHaveLength(1);
  expect(done.pendingCardPick).toBeNull();
 });
 it('declining Esix keeps both original token definitions and uses its replacement for this turn',()=>{
  const {state}=setup();state.playerBattlefield.push(card('Esix, Fractal Bloom'));
  const pending=applyMutations(state,[{type:'CREATE_TOKEN_BATCH',tokens:[{type:'CREATE_TOKEN',controller:'player',name:'Treasure'},
   {type:'CREATE_TOKEN',controller:'player',name:'Food'}]}],'player');
  const done=copy(json(pending),null);
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name)).toEqual(['Treasure','Food']);
  const again=applyMutations(done,[{type:'CREATE_TOKEN',controller:'player',name:'Treasure'}],'player');
  expect(again.pendingCardPick).toBeNull();expect(again.playerBattlefield.filter(c=>c.isToken)).toHaveLength(3);
 });
 it('creation multiplication is fixed once before the entry choices',()=>{
  const {state}=setup();state.playerBattlefield.push(card('Parallel Lives'),card('Warlock Class'));
  const pending=applyMutations(state,[tokenCopySpec(card('Copy Enchantment'),{controller:'player'})],'player');
  const first=copy(json(pending),'Warlock Class');
  const changed={...first,playerBattlefield:first.playerBattlefield.filter(c=>c.name!=='Parallel Lives')};
  const done=copy(json(changed),null);
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.name)).toEqual(['Warlock Class','Copy Enchantment']);
 });
 it('all chosen types are final before the one-or-more token event is observed',()=>{
  const {state}=setup();state.playerBattlefield.push(card('Marneus Calgar'));
  const pending=applyMutations(state,[tokenCopySpec(card('Roaming Throne'),{controller:'player',amount:2})],'player',{forceStackTriggers:true});
  expect(pending.pendingAsEntersChoice.kind).toBe('creatureType');expect(pending.stack).toEqual([]);
  expect(canRestorePendingRequests(pending)).toBe(true);
  const second=completeAsEntersChoice(json(pending),'Astartes');
  expect(second.playerBattlefield.some(c=>c.isToken)).toBe(false);expect(second.stack).toEqual([]);
  const done=completeAsEntersChoice(json(second),'Astartes');
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.chosenType)).toEqual(['Astartes','Astartes']);
  expect(done.stack.filter(i=>i.card.originalCard?.name==='Marneus Calgar')).toHaveLength(3);
 });
 it('an attachment to a departed incarnation refuses only that token in a mixed batch',()=>{
  const {state,host}=setup();state.aiBattlefield=[card('Burnished Hart','ai',{instanceId:'second_host',enteredAt:2})];
  const pending=applyMutations(state,[tokenCopySpec(card('Indomitable Might'),{controller:'player',amount:2})],'player');
  const second=attach(json(pending),host.instanceId);
  const changed={...second,playerBattlefield:second.playerBattlefield.map(c=>c.instanceId===host.instanceId?{...c,enteredAt:3}:c)};
  const done=attach(json(changed),'second_host');
  expect(done.playerBattlefield.filter(c=>c.isToken)).toMatchObject([{name:'Indomitable Might',attachedTo:'second_host'}]);
  expect(done.logHistory.join('\n')).toMatch(/1 "Indomitable Might" token\(s\) are not created/);
 });
 it('Second Harvest ignores phased-out tokens and its new copies never enter the copy-candidate domain',()=>{
  const {state}=setup();state.playerBattlefield.push(card('Copy Enchantment','player',{isToken:true}),
   card('Warlock Class','player',{isToken:true,phasedOut:true}));
  const spell=card('Second Harvest'),item={instanceId:'harvest',controller:'player',card:spell};state.stack=[item];
  const result=resolveScriptedItem(state,item);expect(result.handled).toBe(true);
  const pending=result.state;expect(pending.pendingCardPick.candidateIds).toEqual(['player_Copy Enchantment']);
  const done=copy(json(pending),null);
  expect(done.playerBattlefield.filter(c=>c.isToken&&!c.phasedOut)).toHaveLength(2);
  expect(done.playerBattlefield.filter(c=>c.name==='Warlock Class')).toHaveLength(1);
 });
 it('a draft answer key cannot collide with a live host ID supplied by a capture',()=>{
  const {state}=setup();state.playerBattlefield[0].instanceId='token_entry_0_0';
  const pending=applyMutations(state,[tokenCopySpec(card('Indomitable Might'),{controller:'player'})],'player');
  expect(pending.pendingAsEntersChoice.options.some(r=>r.cardId==='token_entry_0_0')).toBe(true);
  const done=attach(pending,'token_entry_0_0');
  expect(done.playerBattlefield.find(c=>c.isToken)?.attachedTo).toBe('token_entry_0_0');
 });
 it('an exact capture resumes an Esix replacement followed by two mandatory creature type choices',async()=>{
  const {state}=setup();state.playerBattlefield.push(card('Esix, Fractal Bloom'),card('Roaming Throne'));
  const pending=applyMutations(state,[{type:'CREATE_TOKEN',controller:'player',name:'Treasure',amount:2},{type:'CHANGE_LIFE',target:'player',amount:1}],'player');
  const restored=await loadScenario(json(toScenario(pending,{mode:'capture'})));
  expect(restored.exactCapture).toBe(true);expect(restored.state).toEqual(json(pending));
  const first=copy(restored.state,'Roaming Throne');expect(first.pendingAsEntersChoice.kind).toBe('creatureType');
  const second=completeAsEntersChoice(first,'Elf'),again=await loadScenario(json(toScenario(second,{mode:'capture'})));
  expect(canRestorePendingRequests(again.state)).toBe(true);
  const done=completeAsEntersChoice(again.state,'Astartes');
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.chosenType)).toEqual(['Elf','Astartes']);expect(done.playerLife).toBe(41);
 });
 it.each([['Coldsteel Heart','color','Blue','chosenColor'],['Outpost Siege','mode','Dragons','chosenMode']])('a token copy of %s chooses its own %s before entry',async(name,kind,value,field)=>{
  const {state}=setup();const pending=applyMutations(state,[tokenCopySpec(card(name),{controller:'player'})],'player');
  expect(pending.pendingAsEntersChoice.kind).toBe(kind);expect(state.playerBattlefield.some(c=>c.isToken)).toBe(false);
  expect(canRestorePendingRequests(pending)).toBe(true);
  const restored=await loadScenario(json(toScenario(pending,{mode:'capture'})));
  const done=completeAsEntersChoice(restored.state,value),token=done.playerBattlefield.find(c=>c.isToken);
  expect(token[field]).toBe(value);if(name==='Coldsteel Heart')expect(token.tapped).toBe(true);
 });
 it.each([
  ['unknown handler',request=>{request.rider.entryTransaction.resumeKey='unknown';}],
  ['missing group',request=>{request.rider.entryTransaction.payload.groups=[];}],
  ['wrong count',request=>{request.rider.entryTransaction.payload.groups[0].recipe.amount=2;}],
  ['wrong answer key',request=>{request.rider.entryTransaction.answerKey='missing';}],
  ['non-card draft',request=>{delete request.rider.entryTransaction.payload.groups[0].tokens[0].name;}],
  ['unverified action',request=>{request.action='anything';}],
  ['callback',request=>{request.rider.entryTransaction.payload.callback=()=>{};}],
  ['duplicate candidate',request=>{request.candidateIds.push(request.candidateIds[0]);}]
 ])('does not offer to restore a malformed token request: %s',(_,change)=>{
  const {state}=setup();state.playerBattlefield.push(card('Warlock Class'));
  const pending=applyMutations(state,[tokenCopySpec(card('Copy Enchantment'),{controller:'player'})],'player');
  const broken=json(pending);change(broken.pendingCardPick);expect(canRestorePendingRequests(broken)).toBe(false);
 });
});
