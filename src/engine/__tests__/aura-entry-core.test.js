import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {auraEntryPlan,auraEntryHostRefs,auraAttachmentFromFields,defaultAuraAttachment} from '../auraEntry';
import {canEnchant,enchantScope,enchantSpec} from '../auras';
import {enterBattlefield,enterBattlefieldBatch,prepareBattlefieldBatch,applyMutations,completeAsEntersChoice} from '../mutations';
import {tokenCopySpec} from '../tokens';
import {computeStatics} from '../statics';
import * as gameEngine from '../../services/gameEngine';
import extras from './fixtures/aura-entry-extras.json';
import {cloneShapeOf} from '../abilities';
import {resolveScriptedItem} from '../resolution';

const names=["Dead Man's Chest",'Shiny Impetus','Maddening Hex','Indomitable Might','Darksteel Mutation','Endless Evil'];
const nextSeat=side=>seats[(seats.indexOf(side)+1)%seats.length];
const table=()=>{
 const state=podState();state.entryOrdinal=8;
 for(const seat of seats)state[seat+'Battlefield']=[creature(seat+'_host',{owner:nextSeat(seat),enteredAt:2,power:'4',toughness:'4'})];
 return state;
};
const ref=(state,id)=>{const host=seats.flatMap(s=>state[s+'Battlefield']).find(c=>c.instanceId===id);return {kind:'permanent',cardId:id,enteredAt:host?.enteredAt??null};};
const json=value=>JSON.parse(JSON.stringify(value));
const copyEnchantment=(extra={})=>({...extras.cards.find(c=>c.name==='Copy Enchantment'),instanceId:'copy-spell',owner:'player',...extra});

describe('non-target attachment plans use the six real included Auras',()=>{
 for(const name of names)it.each(seats)(`${name}: %s gets the printed legal domain`,side=>{
  const state=table(),aura=card(name,side),before=json(state),plan=auraEntryPlan(state,aura,side);
  expect(plan.status).toBe('choice');expect(state).toEqual(before);
  if(name==='Maddening Hex')expect(plan.options).toEqual(seats.map(controller=>({kind:'player',controller})));
  else expect(plan.options.map(option=>option.cardId)).toEqual(seats.filter(s=>
   name==="Dead Man's Chest"?s!==side:name==='Endless Evil'?s===side:true).map(s=>s+'_host'));
  const chosen=defaultAuraAttachment(state,aura,side,plan.options),ready=auraEntryPlan(state,aura,side,{attachment:chosen});
  expect(ready.status).toBe('ready');expect(ready.card.owner).toBe(side);
  if(chosen.kind==='player')expect(ready.card.attachedToPlayer).toBe(chosen.controller);
  else expect(ready.card.attachedTo).toBe(chosen.cardId);
 });

 it.each(names)('%s policy prefers the useful side of the public battlefield',name=>{
  const state=table();state.ai3Battlefield[0].power='9';state.playerBattlefield[0].power='20';
  const aura=card(name,'player'),plan=auraEntryPlan(state,aura,'player');
  // Private cards never participate in entry attachment policy.
  Object.defineProperty(state,'aiHand',{get(){throw new Error('Opponent hand was inspected.');}});
  Object.defineProperty(state,'aiLibrary',{get(){throw new Error('Opponent library was inspected.');}});
  const selected=defaultAuraAttachment(state,aura,'player',plan.options);
  if(name==='Maddening Hex')expect(selected.controller).not.toBe('player');
  else expect(selected.cardId).toBe(['Endless Evil','Indomitable Might'].includes(name)?'player_host':'ai3_host');
 });

 it('shroud, hexproof and ward do not target, charge mana, or trigger anything',()=>{
  const state=table(),aura=card("Dead Man's Chest",'player');
  state.aiBattlefield[0]={...state.aiBattlefield[0],shroud:true,hexproof:true,ward:99,rulesText:'Ward {99}'};
  const before=json(state),plan=auraEntryPlan(state,aura,'player',{attachment:ref(state,'ai_host')});
  expect(plan.status).toBe('ready');expect(state).toEqual(before);
  const entered=enterBattlefield(state,aura,'player',{}, {auraAttachment:plan.attachment});
  expect(entered.playerBattlefield.at(-1).attachedTo).toBe('ai_host');
  expect(entered.stack).toEqual([]);expect(entered.playerManaPool).toEqual(state.playerManaPool);
 });

 it.each(['phased','protection','ownController','self','creatureAura'])('rejects %s even without targeting',why=>{
  const state=table();let aura=card("Dead Man's Chest",'player'),id='ai_host';
  if(why==='phased')state.aiBattlefield[0].phasedOut=true;
  if(why==='protection')state.aiBattlefield[0].rulesText='Protection from black';
  if(why==='ownController')id='player_host';
  if(why==='self'){aura={...aura,instanceId:'ai_host'};}
  if(why==='creatureAura')aura={...aura,typeLine:'Enchantment Creature — Aura'};
  expect(auraEntryPlan(state,aura,'player',{attachment:ref(state,id)}).status).toBe('blocked');
 });

 it('player protection and departure forbid attachment, but player hexproof does not',()=>{
  const state=table(),aura=card('Maddening Hex','player');
  state.playerProtection={ai:{everything:true}};state.seats.ai2.eliminated={reason:'life',turn:4};state.ai3Hexproof=true;
  expect(auraEntryPlan(state,aura,'player').options).toEqual([{kind:'player',controller:'player'},{kind:'player',controller:'ai3'}]);
 });

 it('old attachment residue never supplies the returning Aura’s choice',()=>{
  const state=table(),aura=card('Indomitable Might','player',{attachedTo:'old',attachedToPlayer:'ai2',attachedToName:'Old'});
  expect(auraEntryPlan(state,aura,'player').status).toBe('choice');
  const ready=auraEntryPlan(state,aura,'player',{attachment:ref(state,'player_host')});
  expect(ready.card.attachedToPlayer).toBeUndefined();expect(ready.card.attachedToName).toBe('player_host');
  expect(aura.attachedToPlayer).toBe('ai2');
 });

 it('omitted attachment differs from explicitly illegal or stale identity',()=>{
  const state=table(),aura=card('Indomitable Might','player');
  expect(auraAttachmentFromFields({},state)).toBeUndefined();
  for(const fields of [{attachedTo:null},{attachedTo:'missing'},{attachedTo:'player_host',attachedToPlayer:'player'}]){
   expect(auraEntryPlan(state,aura,'player',{attachment:auraAttachmentFromFields(fields,state)})).toMatchObject({status:'blocked',reason:'illegalSpecifiedHost'});
  }
  const chosen=ref(state,'ai_host');state.aiBattlefield[0].enteredAt=99;
  expect(auraEntryPlan(state,aura,'player',{attachment:chosen}).status).toBe('blocked');
 });
});

describe('shared enchant restrictions have explicit supported boundaries',()=>{
 const synthetic=rulesText=>({instanceId:'boundary-aura',name:'Enchant boundary',typeLine:'Enchantment — Aura',rulesText});
 it('artifact or creature accepts either type, with shared control restrictions',()=>{
  const aura=synthetic('Enchant artifact or creature you control'),state=table();
  for(const typeLine of ['Artifact','Creature — Bear','Artifact Creature — Construct']){
   const host=creature('host',{typeLine});
   expect(canEnchant(aura,host,null,{auraController:'player',hostController:'player'})).toBe(true);
   expect(canEnchant(aura,host,null,{auraController:'player',hostController:'ai'})).toBe(false);
  }
  expect(canEnchant(aura,card('Forest'),computeStatics(state),{auraController:'player',hostController:'player'})).toBe(false);
 });
 it('nonland permanent rejects animated and artifact lands',()=>{
  const aura=synthetic('Enchant nonland permanent');
  for(const typeLine of ['Land','Land Creature — Forest Dryad','Artifact Land'])expect(canEnchant(aura,creature('host',{typeLine}))).toBe(false);
  expect(canEnchant(aura,creature('host',{typeLine:'Artifact'}))).toBe(true);
 });
 it('reads the reanimation Aura\'s graveyard scope as its own zone, never a battlefield host domain',()=>{
  const aura=synthetic('Enchant creature card in a graveyard'),state=table();
  expect(enchantSpec(aura)).toMatchObject({zone:'graveyard',types:['creature']});expect(enchantScope(aura)).toBe('graveyard');
  expect(canEnchant(aura,state.aiBattlefield[0])).toBe(false);
  expect(auraEntryPlan(state,aura,'player')).toMatchObject({status:'blocked'});
 });
 it.each(['Enchant creature with a grudge','Enchant creature you control or creature an opponent controls','Enchant instant spell','Enchant creature\nEnchant artifact',''])('does not guess a host domain for %j',clause=>{
  const aura=synthetic(clause),state=table();
  expect(enchantSpec(aura)).toBeNull();expect(enchantScope(aura)).toBeNull();
  expect(canEnchant(aura,state.aiBattlefield[0])).toBe(false);
  expect(auraEntryPlan(state,aura,'player')).toMatchObject({status:'blocked'});
 });
});

describe('entry and simultaneous preflight',()=>{
 it('human entry waits off the battlefield and resumes once through JSON',()=>{
  const state=table();state.seats.player.kind='human';
  const aura=card('Indomitable Might','player'),pending=enterBattlefield(state,aura,'player',{forceStackTriggers:true,deferTriggerAnnouncement:true});
  expect(pending.playerBattlefield).toEqual(state.playerBattlefield);expect(pending.entryOrdinal).toBe(8);
  expect(pending.pendingAsEntersChoice.deferredEntry.context).toMatchObject({forceStackTriggers:true,deferTriggerAnnouncement:true});
  const done=completeAsEntersChoice(json(pending),ref(state,'player_host'));
  expect(done.playerBattlefield.filter(c=>c.instanceId===aura.instanceId)).toHaveLength(1);
  expect(done.playerBattlefield.at(-1)).toMatchObject({attachedTo:'player_host',enteredAt:9});
 });
 it('simultaneous newcomers never become Aura hosts; sequential earlier entries do',()=>{
  const state=podState(),aura=card('Endless Evil','player'),host=creature('new-host',{owner:'player'});
  const plan=prepareBattlefieldBatch(state,[host,aura],'player');
  expect(plan.blockedIds).toEqual([aura.instanceId]);expect(plan.entries).toHaveLength(1);
  const batch=enterBattlefieldBatch(state,[host,aura],'player');
  expect(batch.playerBattlefield.map(c=>c.instanceId)).toEqual([host.instanceId]);
  const first=enterBattlefield(state,host,'player'),second=enterBattlefield(first,aura,'player');
  expect(second.playerBattlefield.at(-1).attachedTo).toBe(host.instanceId);
 });
 it('a batch freezes host incarnations before the first human answer',()=>{
  const state=table();state.seats.player.kind='human';const domain=auraEntryHostRefs(state);
  const first=card('Endless Evil','player'),second=card('Indomitable Might','player');
  const pending=enterBattlefieldBatch(state,[first,second],'player',{}, {eligibleHosts:domain});
  const halfway=completeAsEntersChoice(pending,ref(state,'player_host'));
  expect(halfway.playerBattlefield).toEqual(state.playerBattlefield);
  expect(halfway.pendingAsEntersChoice.cardName).toBe(second.name);
  const done=completeAsEntersChoice(json(halfway),ref(state,'ai_host'));
  expect(done.playerBattlefield.slice(-2).map(c=>c.attachedTo)).toEqual(['player_host','ai_host']);
  expect(done.entryOrdinal).toBe(10);
 });
 it('a cast non-Aura entering as an Aura copy still chooses a host',()=>{
  const state=table();state.seats.player.kind='human';state.aiBattlefield.push(card('Indomitable Might','ai',{attachedTo:'ai_host'}));
  const clone=copyEnchantment();
  const pending=enterBattlefieldBatch(state,[clone],'player',{castEntry:true},{cloneChoices:{'copy-spell':'ai_Indomitable Might'}});
  expect(pending.pendingAsEntersChoice?.kind).toBe('auraAttachment');
  expect(pending.playerBattlefield).toEqual(state.playerBattlefield);
  const done=completeAsEntersChoice(pending,ref(state,'player_host'));
  expect(done.playerBattlefield.at(-1)).toMatchObject({name:'Indomitable Might',attachedTo:'player_host',wasCast:true});
 });
 it('the real cast clone picker retains cast context through its later Aura attachment choice',()=>{
  const state=table();state.seats.player.kind='human';
  const original=copyEnchantment({owner:'ai3'}),source=card('Shiny Impetus','ai',{attachedTo:'ai_host'});
  state.aiBattlefield.push(source);
  const item={instanceId:'cast-copy-enchantment',controller:'player',card:original};state.stack=[item];
  const first=resolveScriptedItem(state,item).state;
  expect(first.pendingCardPick?.candidateIds).toContain(source.instanceId);
  expect(first.pendingCardPick.rider.context).toMatchObject({castEntry:true,auraSpellEntry:false,entryCastCard:original});
  const second=applyMutations({...first,pendingCardPick:null},[{type:'ENTER_AS_COPY',...first.pendingCardPick.rider,copyOfId:source.instanceId}],'player');
  expect(second.pendingAsEntersChoice?.kind).toBe('auraAttachment');
  expect(second.pendingAsEntersChoice.deferredMutation.context.entryCastCard).toEqual(original);
  const entered=completeAsEntersChoice(json(second),ref(state,'ai_host'));
  expect(entered.playerBattlefield.filter(c=>c.instanceId===original.instanceId)).toHaveLength(1);
  expect(entered.playerBattlefield.at(-1)).toMatchObject({name:'Shiny Impetus',owner:'ai3',attachedTo:'ai_host',wasCast:true});
  expect(entered.ai3Graveyard).toEqual([]);expect(entered.stack).toEqual([]);
  // No creature remains eligible at the suspended choice. The original
  // physical spell goes to its owner's graveyard without ever entering.
  for(const side of seats)second[side+'Battlefield']=second[side+'Battlefield'].filter(c=>c.instanceId===source.instanceId);
  const done=completeAsEntersChoice(json(second),null);
  expect(done.ai3Graveyard.filter(c=>c.instanceId===original.instanceId)).toHaveLength(1);
  expect(done.ai3Graveyard.find(c=>c.instanceId===original.instanceId).name).toBe('Copy Enchantment');
  expect(seats.flatMap(s=>done[s+'Battlefield']).some(c=>c.instanceId===original.instanceId)).toBe(false);
  expect(done.entryOrdinal).toBe(8);expect(done.stack).toEqual([]);
 });
 it('an automatic cast clone with no legal host also goes to its physical owner’s graveyard',()=>{
  const state=podState(),clone=copyEnchantment({owner:'ai3'}),aura=card('Endless Evil','ai2',{attachedTo:'missing'});
  state.ai2Battlefield=[aura];
  const done=enterBattlefield(state,clone,'player',{castEntry:true});
  expect(done.ai3Graveyard.map(c=>c.name)).toEqual(['Copy Enchantment']);
  expect(done.playerBattlefield).toEqual([]);expect(done.entryOrdinal).toBeUndefined();
 });
 it('only supported enchantment-copy predicates are admitted',()=>{
  expect(cloneShapeOf(copyEnchantment())).toMatchObject({filter:'enchantment',scope:'any'});
  for(const rulesText of ['You may have this enchantment enter as a copy of any non-Aura enchantment on the battlefield.',
   'You may have this enchantment enter as a copy of any enchantment on the battlefield, except it has ward {5}.'])
   expect(cloneShapeOf(copyEnchantment({rulesText}))).toBeNull();
 });
});

describe('Aura tokens choose before minting identities or observers',()=>{
 it.each(names)('%s tokens enter attached using public policy',name=>{
  const state=table(),done=applyMutations(state,[tokenCopySpec(card(name,'ai'),{controller:'ai'})],'ai');
  const token=done.aiBattlefield.find(c=>c.isToken);
  expect(token?.name).toBe(name);expect(token.attachedTo||token.attachedToPlayer).toBeTruthy();expect(done.pendingAsEntersChoice).toBeFalsy();
 });
 it('two human tokens defer the entire mint and later effect until both attachments are chosen',()=>{
  const state=table();state.seats.player.kind='human';state.playerBattlefield.push(card('Marneus Calgar','player'));
  const pending=applyMutations(state,[tokenCopySpec(card('Indomitable Might','player'),{controller:'player',amount:2}),
   {type:'CHANGE_LIFE',target:'player',amount:3}],'player',{forceStackTriggers:true});
  expect(pending.playerBattlefield.some(c=>c.isToken)).toBe(false);expect(pending.entryOrdinal).toBe(8);expect(pending.playerLife).toBe(40);
  const halfway=completeAsEntersChoice(json(pending),ref(state,'player_host'));
  expect(halfway.playerBattlefield.some(c=>c.isToken)).toBe(false);expect(halfway.stack).toEqual([]);
  const done=completeAsEntersChoice(json(halfway),ref(state,'ai_host'));
  expect(done.playerBattlefield.filter(c=>c.isToken).map(c=>c.attachedTo)).toEqual(['player_host','ai_host']);
  expect(done.entryOrdinal).toBe(10);expect(done.playerLife).toBe(43);
  expect(done.stack.filter(item=>item.card.originalCard?.name==='Marneus Calgar')).toHaveLength(1);
 });
 it('hostless tokens mint no IDs, delayed departures, or entry events',()=>{
  const state=podState(),spy=vi.spyOn(gameEngine,'generateInstanceId');
  try{
   const done=applyMutations(state,[{...tokenCopySpec(card('Endless Evil'),{controller:'player',amount:2}),
    delayedDeparture:{action:'sacrifice'}},{type:'CHANGE_LIFE',target:'player',amount:1}],'player');
   expect(spy.mock.calls).toEqual([]);expect(done.playerBattlefield).toEqual([]);expect(done.stack).toEqual([]);
   expect(done.entryOrdinal).toBeUndefined();expect(done.delayedDepartures).toBeUndefined();expect(done.playerLife).toBe(41);
  }finally{spy.mockRestore();}
 });
 it('an invalid explicit host does not reopen a choice for an ordinary token or Aura spell copy',()=>{
  for(const notCreated of [false,true]){
   const state=table();state.seats.player.kind='human';
   const done=applyMutations(state,[{...tokenCopySpec(card("Dead Man's Chest"),{controller:'player'}),attachedTo:'player_host',notCreated}],'player');
   expect(done.pendingAsEntersChoice).toBeFalsy();expect(done.playerBattlefield.some(c=>c.isToken)).toBe(false);
  }
 });
 it('an Aura spell copy keeps its announced host without another choice',()=>{
  const state=table();state.seats.player.kind='human';
  const done=applyMutations(state,[{...tokenCopySpec(card("Dead Man's Chest"),{controller:'player'}),attachedTo:'ai_host',notCreated:true}],'player');
  expect(done.pendingAsEntersChoice).toBeFalsy();expect(done.playerBattlefield.at(-1)).toMatchObject({isToken:true,attachedTo:'ai_host'});
 });
});
