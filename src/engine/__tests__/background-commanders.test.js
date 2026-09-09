import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,seats} from './precon-helpers';
import {initializeGame,initializeGameFromSeats} from '../../services/gameEngine';
import {startPayload,podStartPayload,normalizePodConfig,commandersOf} from '../../services/podSetup';
import {findCommanders} from '../../services/deckImport';
import {backgroundChoices,backgroundPair,canLeadDeck} from '../commanderPermission';
import {commanderEntries,commanderEntry,commanderIdentity} from '../commandZone';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';
import {respondableOptions} from '../priority';
import {viewFor,fromView} from '../mirror';
import {applyMutations} from '../mutations';
import {resolveScriptedItem,resolveWithFallback} from '../resolution';
import {returnAiCommanders,commanderReturnChoices,canRestoreCommanderChoice} from '../commanderReturn';
import {toScenario,loadScenario} from '../../services/scenario';
import {getManaProduction,getCommanderCost} from '../../services/rules';
import {eliminateSeat,lossReasonOf} from '../elimination';
import {compileAbilities} from '../abilities';

vi.mock('../../services/scryfall',async importOriginal=>{
 const corpus=await import('./fixtures/included-precons.json');
 return {...await importOriginal(),fetchCardDetails:async name=>corpus.default.cards.find(c=>c.name===name)};
});

const zellix='Zellix, Sanity Flayer',haunt='Haunted One';
const pair=()=>[card(zellix),card(haunt)];
const deck=()=>[...pair(),...Array.from({length:98},()=>card('Island'))];
const setup=(active='ai')=>{
 const s=initializeGameFromSeats({pod:{seats:seats.map(id=>({id,kind:'ai',deck:deck(),commanders:pair()}))}});
 s.mulliganPhase=false;s.currentPhase='main1';s.activePlayer=active;s.priorityPlayer=active;
 for(const seat of seats){s[seat+'Hand']=[];s[seat+'ManaPool']={U:20,B:20,C:20};}
 return s;
};
const cast=(s,side,name)=>{
 const v=viewFor({...s,activePlayer:side,priorityPlayer:side},side),entry=commanderEntries(v.aiCommandZone).find(e=>e.commander.name===name);
 const action={type:'CAST_SPELL',cardId:entry.commander.instanceId};
 expect(validateAiAction(v,action).ok).toBe(true);
 return fromView(applyAiAction(v,action).state,side);
};
const resolve=s=>{const item=s.stack.at(-1),r=resolveScriptedItem(s,item);return r.handled?r.state:resolveWithFallback(s,item);};
const entry=(s,side,name)=>commanderEntries(s[side+'CommandZone']).find(e=>e.commander.name===name);

describe('Background deck construction and command-zone setup',()=>{
 it('offers a legendary Background only for the printed Choose a Background ability',()=>{
  const [commander,background]=pair();
  expect(backgroundPair(commander,background)).toBe(true);
  expect(backgroundChoices([background,background,card('Sol Ring'),card('Aboleth Spawn')],commander)).toEqual([background]);
  expect(backgroundChoices([background],card('Captain N\'ghathrod'))).toEqual([]);
  expect(backgroundPair({...commander,rulesText:'Other creatures have "Choose a Background".'},background)).toBe(false);
  expect(backgroundPair(commander,{...background,typeLine:'Enchantment — Background'})).toBe(false);
  expect(compileAbilities(commander).some(a=>a.property==='chooseBackground')).toBe(true);
 });
 it('does not offer a Background or an ordinary legendary planeswalker as a sole commander',()=>{
  const [commander,background]=pair();
  expect(findCommanders([background,commander,commander,{name:'Walker',isLegendary:true,typeLine:'Legendary Planeswalker — Test',rulesText:''}])).toEqual([commander]);
  expect(canLeadDeck({name:'Walker',typeLine:'Legendary Planeswalker — Test',rulesText:'Walker can be your commander.'})).toBe(true);
 });
 it('accepts the current Commander permission for legendary Vehicles and Spacecraft with power and toughness',()=>{
  for(const subtype of ['Vehicle','Spacecraft'])expect(canLeadDeck({name:'Fixture',typeLine:'Legendary Artifact — '+subtype,power:'3',toughness:'4'})).toBe(true);
  expect(canLeadDeck({name:'Fixture',typeLine:'Legendary Artifact — Spacecraft'})).toBe(false);
 });
 it.each(seats)('%s begins with two designated commanders and a 98-card library before the opening hand',side=>{
  const s=initializeGameFromSeats({pod:{seats:seats.map(id=>({id,deck:deck(),commanders:pair()}))}});
  const entries=commanderEntries(s[side+'CommandZone']);
  expect(entries.map(e=>e.commander.name)).toEqual([zellix,haunt]);
  expect(entries.every(e=>e.inZone&&e.taxCount===0&&e.commander.isCommander&&e.commander.owner===side)).toBe(true);
  expect(s[side+'Library']).toHaveLength(91);expect(s[side+'Hand']).toHaveLength(7);
  const all=[...s[side+'Library'],...s[side+'Hand'],...entries.map(e=>e.commander)];
  expect(new Set(all.map(c=>c.instanceId)).size).toBe(100);
  expect(commanderIdentity(s[side+'CommandZone'])).toEqual(['U','B']);
  expect(entries[0].commander.colorIdentity).toEqual(['U']);expect(entries[1].commander.colorIdentity).toEqual(['B']);
 });
 it('keeps an unselected Background in the library and preserves the old command-zone shape',()=>{
  const s=initializeGame(deck(),deck(),pair()[0],pair()[0]);
  expect(s.playerCommandZone).not.toHaveProperty('additional');
  expect([...s.playerHand,...s.playerLibrary].filter(c=>c.name===haunt)).toHaveLength(1);
 });
 it('passes the human two-seat selection to the initializer without losing the Background',()=>{
  const record={deck:deck(),commanderName:zellix,backgroundName:haunt};
  const payload=startPayload({sides:{player:record,ai:record},life:{player:40,ai:40},opponentId:'jace'});
  const s=initializeGame(payload.playerDeck,payload.aiDeck,payload.playerCommander,payload.aiCommander,{commanders:{player:payload.playerCommanders,ai:payload.aiCommanders}});
  expect(commanderEntries(s.playerCommandZone)).toHaveLength(2);expect(commanderEntries(s.aiCommandZone)).toHaveLength(2);
 });
 it('passes a programmatic pod selection through the same setup contract',()=>{
  const pod=normalizePodConfig({seats:[{id:'player',commanderName:zellix,backgroundName:haunt},{id:'ai'},{id:'ai2',personaId:'liliana'}]});
  expect(pod.seats[0]).toMatchObject({commanderName:zellix,backgroundName:haunt});
  const records=Object.fromEntries(pod.seats.map(s=>[s.id,{deck:deck(),commanderName:zellix,backgroundName:haunt}]));
  const payload=podStartPayload(pod,records);const s=initializeGameFromSeats(payload);
  expect(commanderEntries(s.ai2CommandZone)).toHaveLength(2);
 });
 it('rejects a selected Background absent from the deck, an illegal pairing, and more than two commanders',()=>{
  expect(()=>commandersOf({deck:deck(),commanderName:zellix,backgroundName:'Missing'})).toThrow(/Background/);
  expect(()=>commandersOf({deck:[card('Captain N\'ghathrod'),card(haunt)],commanderName:'Captain N\'ghathrod',backgroundName:haunt})).toThrow(/Background/);
  expect(()=>initializeGameFromSeats({pod:{seats:[{id:'player',commanders:[...pair(),card('Aboleth Spawn')]},{id:'ai'}]}})).toThrow(/Background/);
 });
});

describe('independent Background casting, recovery and payment',()=>{
 it.each(seats)('%s pays, resolves, returns and recasts the Background with only its own tax',side=>{
  let s=cast(setup(side),side,haunt);
  expect(entry(s,side,haunt)).toMatchObject({inZone:false,taxCount:1});expect(entry(s,side,zellix)).toMatchObject({inZone:true,taxCount:0});
  expect(s.stack.at(-1).card.isCommander).toBe(true);s=resolve(s);
  const background=s[side+'Battlefield'].find(c=>c.name===haunt);expect(background.isCommander).toBe(true);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:background.instanceId,to:'graveyard'}],side);s=returnAiCommanders(s);
  expect(entry(s,side,haunt)).toMatchObject({inZone:true,taxCount:1});
  const before=s[side+'ManaPool'];s=cast(s,side,haunt);
  expect(Object.values(before).reduce((a,b)=>a+b,0)-Object.values(s[side+'ManaPool']).reduce((a,b)=>a+b,0)).toBe(5);
  expect(entry(s,side,haunt).taxCount).toBe(2);expect(entry(s,side,zellix).taxCount).toBe(0);
  s=resolve(s);s=cast(s,side,zellix);expect(entry(s,side,zellix).taxCount).toBe(1);expect(entry(s,side,haunt).taxCount).toBe(2);
 });
 it('cannot cast the Background a second time while its first spell is on the stack',()=>{
  const s=cast(setup(),'ai',haunt),id=entry(s,'ai',haunt).commander.instanceId;
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:id}).ok).toBe(false);
 });
 it('countering a Background permits its owner’s recovery without moving the primary commander',()=>{
  let s=cast(setup(),'ai',haunt);s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}],'player');s=returnAiCommanders(s);
  expect(entry(s,'ai',haunt)).toMatchObject({inZone:true,taxCount:1});expect(entry(s,'ai',zellix)).toMatchObject({inZone:true,taxCount:0});expect(s.aiGraveyard).toEqual([]);
 });
 it('returns a stolen Background to its owner’s command zone',()=>{
  let s=resolve(cast(setup(),'ai',haunt)),id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:id,controller:'ai2'},{type:'MOVE_CARD',cardId:id,to:'commandZone'}],'ai2');
  expect(entry(s,'ai',haunt).inZone).toBe(true);expect(s.ai2Battlefield).toEqual([]);expect(entry(s,'ai2',haunt).taxCount).toBe(0);
 });
 it('both commanders dying together produce separate human recovery choices',()=>{
  let s=resolve(cast(setup('player'),'player',haunt));s=resolve(cast(s,'player',zellix));s.seats.player.kind='human';
  s=applyMutations(s,s.playerBattlefield.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'})),'player');
  expect(commanderReturnChoices(s).map(c=>c.card.name).sort()).toEqual([haunt,zellix].sort());
  const background=s.playerGraveyard.find(c=>c.name===haunt);s=applyMutations(s,[{type:'MOVE_CARD',cardId:background.instanceId,to:'commandZone'}],'player');
  expect(entry(s,'player',haunt).inZone).toBe(true);expect(entry(s,'player',zellix).inZone).toBe(false);
 });
 it('Practice can choose the Background when it is the only affordable commander',()=>{
  const s=setup();s.aiManaPool={B:1,C:2};s.aiCommandZone.taxCount=2;
  const {actions}=generateDummyActions(s);expect(actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===entry(s,'ai',haunt).commander.instanceId)).toBe(true);
 });
 it('priority sees an affordable second commander when the first is unavailable',()=>{
  const s=setup();s.aiCommandZone.inZone=false;s.aiManaPool={B:1,C:2};
  expect(respondableOptions(s,'ai',{anySpeed:true}).spells.map(x=>x.card.name)).toContain(haunt);
  s.aiCommandZone.additional[0].taxCount=1;expect(respondableOptions(s,'ai',{anySpeed:true}).spells.map(x=>x.card.name)).not.toContain(haunt);
 });
 it('Command Tower produces either commander’s colors and keeps their union after both leave the zone',()=>{
  let s=setup();s=resolve(cast(s,'ai',haunt));s=resolve(cast(s,'ai',zellix));
  const production=getManaProduction(card('Command Tower'),{commanderIdentity:commanderIdentity(s.aiCommandZone)});
  expect(production.options.map(o=>Object.keys(o.bundle).find(c=>o.bundle[c]>0)).sort()).toEqual(['B','U']);
  expect(getManaProduction(card('Command Tower'),{commanderIdentity:[]})).toBeNull();
 });
 it('automatic mana payment uses the Background’s color through Command Tower',()=>{
  const s=setup();s.aiManaPool={C:2};s.aiBattlefield=[card('Command Tower','ai')];
  const next=cast(s,'ai',haunt);expect(next.stack.at(-1).card.name).toBe(haunt);expect(next.aiBattlefield[0].tapped).toBe(true);
 });
 it('casting the Background from hand does not charge or increment command-zone tax',()=>{
  let s=resolve(cast(setup(),'ai',haunt));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'hand'}],'ai');s.priorityPlayer='ai';s.aiManaPool={B:1,C:2};
  s=applyAiAction(s,{type:'CAST_SPELL',cardId:id}).state;
  expect(s.stack.at(-1).card.name).toBe(haunt);expect(s.stack.at(-1).card.isCommander).toBe(true);expect(entry(s,'ai',haunt).taxCount).toBe(1);
 });
 it('the model prompt lists both commanders with their own cast count and availability',()=>{
  const s=setup();s.aiCommandZone.taxCount=2;s.aiCommandZone.inZone=false;s.aiCommandZone.additional[0].taxCount=1;
  const prompt=compileGameStatePrompt(s,'jace');
  expect(prompt).toContain(`Commander "${zellix}" is on the battlefield or elsewhere`);
  expect(prompt).toContain(`"${haunt}" - Printed Cost: {2}{B} + Commander Tax: {2}`);
 });
});

describe('two commanders survive captures and seat changes',()=>{
 it.each(seats)('%s round-trips both command-zone entries and a paid Background spell exactly',async side=>{
  const s=cast(setup(side),side,haunt);const capture=toScenario(s,{mode:'capture'});
  expect((await loadScenario(capture)).state).toEqual(s);
  expect(fromView(viewFor(s,side),side)).toEqual(s);
 });
 it('authorable scenarios include the selected Background, its presence, and its tax',async()=>{
  const spec={name:'background-fixture',phase:'main1',player:{commander:zellix,background:haunt,backgroundTax:2,backgroundInZone:true},ai:{}};
  const {state}=await loadScenario(spec);
  expect(entry(state,'player',haunt)).toMatchObject({taxCount:2,inZone:true});
  expect(toScenario(state).player).toMatchObject({background:haunt,backgroundTax:2,backgroundInZone:true});
 });
 it('eliminating an owner clears both command-zone entries',()=>{
  const s=eliminateSeat(setup(),'ai2','concede');expect(commanderEntries(s.ai2CommandZone)).toEqual([]);
 });
 it('tracks damage from an animated Background separately from its other commander',()=>{
  const s=setup(),[first,second]=commanderEntries(s.aiCommandZone).map(e=>e.commander.instanceId);
  s.commanderDamage.player={[first]:15,[second]:15};expect(lossReasonOf(s,'player')).toBeNull();
  s.commanderDamage.player[second]=21;expect(lossReasonOf(s,'player')).toMatchObject({reason:'commander',detail:{name:haunt}});
 });
 it('a returning Background keeps its printed cost and independent tax',()=>{
  let s=resolve(cast(setup(),'ai',haunt));const id=s.aiBattlefield[0].instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'commandZone'}],'ai');
  expect(getCommanderCost(commanderEntry(s.aiCommandZone,id).commander,commanderEntry(s.aiCommandZone,id).taxCount).generic).toBe(4);
 });
 it('rejects a capture that places the second commander in two zones',()=>{
  const s=setup(),background=entry(s,'ai',haunt).commander;s.aiHand.push(background);
  expect(()=>toScenario(s,{mode:'capture'})).toThrow();
 });
 it.each([zellix,haunt])('reconstructs %s’s unanswered human recovery choice after an exact restore',async name=>{
  let s=resolve(cast(setup('player'),'player',name));s.seats.player.kind='human';const id=entry(s,'player',name).commander.instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],'player');
  const choice=commanderReturnChoices(s)[0];expect(canRestoreCommanderChoice(s,choice)).toBe(true);
  const restored=(await loadScenario(toScenario(s,{mode:'capture'}))).state;expect(commanderReturnChoices(restored)).toEqual([choice]);
  restored.playerGraveyard[0].zoneChoiceMade=true;expect(canRestoreCommanderChoice(restored,choice)).toBe(false);
 });
 it('does not save a stale commander choice after its card changes zones or another effect requests a decision',()=>{
  let s=resolve(cast(setup('player'),'player',haunt));s.seats.player.kind='human';const id=entry(s,'player',haunt).commander.instanceId;
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'graveyard'}],'player');const choice=commanderReturnChoices(s)[0];
  expect(canRestoreCommanderChoice({...s,pendingZoneTarget:{controller:'player'}},choice)).toBe(false);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'exile'}],'player');expect(canRestoreCommanderChoice(s,choice)).toBe(false);
 });
});
