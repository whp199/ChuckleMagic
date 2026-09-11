import {describe,it,expect} from 'vitest';
import {podState,seats,creature,preconCard as card} from './precon-helpers';
import {compileAbilities,decisionServedTrigger} from '../abilities';
import {emitEvent,triggerReachable,pushSpellToStack} from '../events';
import {applyMutations,completeAsEntersChoice} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView} from '../mirror';
import {stackCopy} from '../stackCopies';
import {returnAiCommanders,commanderReturnChoices} from '../commanderReturn';
import {loadScenario,toScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {hasKeyword} from '../../services/rules';
import {applyAiAction} from '../aiExecutor';

const betrayer=(side='ai2',id='betrayer')=>creature(id,{name:'It That Betrays',owner:side,typeLine:'Creature — Eldrazi',cmc:12,power:'11',toughness:'11',enteredAt:1,
 rulesText:'Annihilator 2 (Whenever this creature attacks, defending player sacrifices two permanents.)\nWhenever an opponent sacrifices a nontoken permanent, put that card onto the battlefield under your control.'});
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.entryOrdinal=20;
 s[side+'Battlefield']=[betrayer(side)];const opponent=seats.find(seat=>seat!==side);s[opponent+'Battlefield']=[creature('gift',{owner:opponent,enteredAt:2})];return s;};
const move=(s,id,to,extra={})=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to,...extra}],s.activePlayer);
const sacrifice=(s,id='gift')=>move(s,id,'graveyard',{sacrifice:true});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};
const copies=s=>s.stack.filter(item=>item.card.sacrificedReturn);

describe('opposing sacrificed-permanent returns',()=>{
 it('credits the exact printed trigger and declines unrelated sacrifice text',()=>{
  const c=betrayer(),ability=compileAbilities(c).find(a=>a.sacrificeReturn);
  expect(ability).toBeDefined();expect(decisionServedTrigger(ability)).toBe(true);expect(triggerReachable(c,ability)).toBe(true);
  expect(compileAbilities({...c,rulesText:'Whenever an opponent sacrifices a creature, draw a card.'}).some(a=>a.sacrificeReturn)).toBe(false);
 });
 it.each(seats)('%s gets a separate nontargeted trigger and preserves the sacrificed card’s owner',async side=>{
  let s=sacrifice(setup(side));const opponent=seats.find(seat=>seat!==side);
  expect(copies(s)).toHaveLength(1);expect(s[side+'Battlefield']).toHaveLength(1);expect(s[opponent+'Graveyard']).toHaveLength(1);
  expect(s.stack[0].targetCardId).toBeUndefined();expect(s.pendingZoneTarget).toBeFalsy();
  for(const viewer of seats)expect(fromView(viewFor(s,viewer),viewer)).toEqual(s);
  s=resolve(await restore(s));expect(s[side+'Battlefield'].find(c=>c.instanceId==='gift')).toMatchObject({owner:opponent,summoningSickness:true});
  expect(s[opponent+'Graveyard']).toEqual([]);expect(s[side+'Battlefield'][1].sacrificeReturn).toBeUndefined();
 });
 it.each(['Land','Artifact','Enchantment','Planeswalker','Creature'])('collects a nontoken %s',typeLine=>{
  let s=setup();s.playerBattlefield[0]={...s.playerBattlefield[0],typeLine,...(typeLine==='Planeswalker'?{loyalty:3}:{})};
  s=resolve(sacrifice(s));expect(s.ai2Battlefield.some(c=>c.instanceId==='gift')).toBe(true);
 });
 it.each(['destroy','discard','mill','token','own'])('%s does not produce a sacrifice return',kind=>{
  let s=setup();if(kind==='token')s.playerBattlefield[0].isToken=true;
  if(kind==='own'){s.ai2Battlefield.push(s.playerBattlefield.pop());}
  if(kind==='discard'){s.playerHand=s.playerBattlefield;s.playerBattlefield=[];}
  if(kind==='mill'){s.playerLibrary=s.playerBattlefield;s.playerBattlefield=[];}
  s=kind==='destroy'?move(s,'gift','graveyard',{destroy:true}):['discard','mill'].includes(kind)?move(s,'gift','graveyard'):sacrifice(s);
  expect(copies(s)).toEqual([]);
 });
 it('uses controller at sacrifice time, even if the collector owns the sacrificed card',()=>{
  let s=setup();s.playerBattlefield[0].owner='ai2';s=resolve(sacrifice(s));expect(s.ai2Battlefield[1].owner).toBe('ai2');
 });
 it('shroud, protection and indestructible do not prevent this nontargeted return',()=>{
  let s=setup();s.playerProtection={player:{everything:true}};s.playerBattlefield[0].keywords=['Shroud','Indestructible','Protection from everything'];
  expect(resolve(sacrifice(s)).ai2Battlefield).toHaveLength(2);
 });
 it.each(['phased','lostAbilities','eliminated'])('%s collectors do not observe',kind=>{
  let s=setup();if(kind==='phased')s.ai2Battlefield[0].phasedOut=true;
  if(kind==='lostAbilities')s.ai2Battlefield.push(card('Darksteel Mutation','ai2',{attachedTo:'betrayer'}));
  if(kind==='eliminated')s.seats.ai2.eliminated=true;
  expect(copies(sacrifice(s))).toEqual([]);
 });
 it('a simultaneous sacrifice still observes from the pre-sacrifice battlefield',()=>{
  let s=applyMutations(setup(),[{type:'SACRIFICE_ALL',filter:{side:'all',types:['creature']}}],'ai2');
  expect(copies(s)).toHaveLength(1);s=resolve(s);expect(s.ai2Battlefield.map(c=>c.instanceId)).toEqual(['gift']);expect(s.ai2Graveyard[0].instanceId).toBe('betrayer');
 });
 it('removing the collector after the trigger does not prevent the return',()=>{
  const s=resolve(move(sacrifice(setup()),'betrayer','exile'));expect(s.ai2Battlefield[0].instanceId).toBe('gift');
 });
 it('countering the trigger leaves the sacrificed card in its graveyard',()=>{
  let s=sacrifice(setup());s.stack[0].countered=true;s=resolve(s);expect(s.playerGraveyard).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('copied triggers compete for the same arrival and only the first returns it',()=>{
  let s=sacrifice(setup());s.stack.push(stackCopy(s.stack[0],'ai3','copied_return'));s=resolve(resolve(s));
  expect(s.ai3Battlefield[0].instanceId).toBe('gift');expect(s.ai2Battlefield).toHaveLength(1);expect(s.logHistory.some(l=>l.startsWith('[Fizzle]'))).toBe(true);
 });
 it('two collectors compete in APNAP order',()=>{
  let s=setup();s.ai3Battlefield=[betrayer('ai3','second')];s=sacrifice(s);expect(copies(s).map(i=>i.controller)).toEqual(['ai2','ai3']);
  s=resolve(resolve(s));expect(s.ai3Battlefield.some(c=>c.instanceId==='gift')).toBe(true);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('Roaming Throne doubles sacrifice triggers, while Teysa and Panharmonicon do not',()=>{
  let s=setup();s.ai2Battlefield.push({instanceId:'panharmonicon',name:'Panharmonicon',owner:'ai2',typeLine:'Artifact',rulesText:'If an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'},
   creature('teysa',{name:'Teysa Karlov',owner:'ai2',rulesText:'If a creature dying causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.'}));
  expect(copies(sacrifice(s))).toHaveLength(1);
  s.ai2Battlefield.push(creature('throne',{name:'Roaming Throne',owner:'ai2',chosenType:'Eldrazi',rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'}));
  expect(copies(sacrifice(s))).toHaveLength(2);
 });
 it('sacrificing an unearthed permanent returns it from exile as a fresh object',()=>{
  let s=setup();s.playerBattlefield[0]={...s.playerBattlefield[0],unearthed:{id:'old',sourceName:'gift'},permanentKeywords:['haste']};
  s=sacrifice(s);expect(s.playerExile).toHaveLength(1);expect(s.stack[0].card.sacrificedReturn.zoneKey).toBe('playerExile');s=resolve(s);
  expect(s.ai2Battlefield[1].unearthed).toBeUndefined();expect(hasKeyword(s.ai2Battlefield[1],'haste')).toBe(false);expect(s.playerExile).toEqual([]);
 });
 it.each(['move','bulk'])('a %s out of the first graveyard invalidates the link permanently',kind=>{
  let s=sacrifice(setup());s=kind==='move'?move(s,'gift','exile'):applyMutations(s,[{type:'EXILE_ZONE',side:'player'}],'ai2');
  expect(s.playerExile[0].sacrificeReturn).toBeUndefined();s=move(s,'gift','graveyard');s=resolve(s);
  expect(s.playerGraveyard).toHaveLength(1);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('a cast from the first exile zone followed by a return to exile cannot revive the link',()=>{
  let s=setup();s.playerBattlefield[0].unearthed={id:'old'};s=sacrifice(s);const spell=s.playerExile[0];s.playerExile=[];
  s=pushSpellToStack(s,{instanceId:'cast',card:spell,controller:'player'}).state;s=move(s,'gift','exile');expect(s.playerExile[0].sacrificeReturn).toBeUndefined();
  s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('commander recovery is a later zone change and prevents collection',()=>{
  let s=setup();s.playerBattlefield[0].isCommander=true;s.playerCommandZone={commander:s.playerBattlefield[0],inZone:false,taxCount:2};
  s=sacrifice(s);expect(commanderReturnChoices(s)).toHaveLength(1);s=returnAiCommanders(s);s=resolve(s);
  expect(s.playerCommandZone).toMatchObject({inZone:true,taxCount:2});expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('a commander whose owner declines recovery can be collected',()=>{
  let s=setup();s.seats.player.kind='human';s.playerBattlefield[0].isCommander=true;s.playerCommandZone={commander:s.playerBattlefield[0],inZone:false,taxCount:2};
  s=sacrifice(s);s.playerGraveyard[0].zoneChoiceMade=true;s=resolve(s);expect(s.ai2Battlefield[1]).toMatchObject({isCommander:true,owner:'player'});
 });
 it('a departed owner cannot have their sacrificed card returned',()=>{
  let s=sacrifice(setup());s.seats.player.eliminated=true;s=resolve(s);expect(s.ai2Battlefield).toHaveLength(1);
 });
 it('entry abilities trigger on collection, while cast abilities do not',()=>{
  let s=setup();s.playerBattlefield[0].rulesText='When this creature enters, you gain 2 life.\nWhen you cast this spell, you gain 4 life.';
  s=resolve(sacrifice(s));expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Life).toBe(42);
 });
 it('sacrificing a creature to pay an activated cost stacks the return above the paid activation',()=>{
  let s=setup();s.activePlayer='ai';s.priorityPlayer='ai';s.playerBattlefield=[];
  s.aiBattlefield=[creature('priest',{name:'Priest of Fell Rites',owner:'ai',summoningSickness:false,
   rulesText:'{T}, Pay 3 life, Sacrifice this creature: Return target creature card from your graveyard to the battlefield. Activate only as a sorcery.'})];
  s.aiGraveyard=[card('Anger','ai')];const ability=compileAbilities(s.aiBattlefield[0]).find(a=>a.kind==='activated');
  s=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:'priest',abilityId:ability.id,targetCardId:'ai_Anger'},{}).state;
  expect(s.aiLife).toBe(37);expect(s.stack).toHaveLength(2);expect(s.stack.at(-1).card.sacrificedReturn.cardId).toBe('priest');
  s=resolve(s);expect(s.ai2Battlefield.some(c=>c.instanceId==='priest')).toBe(true);s=resolve(s);expect(s.aiBattlefield[0].name).toBe('Anger');
 });
 it('real Annihilator creates one return trigger for each sacrificed nontoken permanent',()=>{
  let s=setup();s.seats.player.kind='human';s.playerBattlefield.push(card('Island','player'),creature('token',{owner:'player',isToken:true}));
  s=emitEvent(s,{type:'attack',controller:'ai2',subject:s.ai2Battlefield[0],payload:{defender:'player'}}).state;
  s=resolve(s);s=answerResolutionChoice(s,['player_Island','token']);expect(copies(s)).toHaveLength(1);expect(s.playerGraveyard).toHaveLength(1);
  s=resolve(s);expect(s.ai2Battlefield.some(c=>c.name==='Island')).toBe(true);expect(s.playerBattlefield).toHaveLength(1);
 });
 it('the human can identify and order different sacrificed cards after capture',async()=>{
  let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[card('Island','ai'),card('Sol Ring','ai')];
  s=applyMutations(s,[{type:'SACRIFICE_ALL',filter:{side:'ai'}}],'player');expect(s.pendingResolutionChoice?.resumeKey).toBe('triggerOrder');
  expect(s.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['It That Betrays — Return Island','It That Betrays — Return Sol Ring']);
  s=await restore(s);const first=s.pendingResolutionChoice.cards.find(c=>c.sacrificedReturn.cardName==='Island');
  s=answerResolutionChoice(s,[first.instanceId]);s=resolve(s);expect(s.playerBattlefield.map(c=>c.name)).toEqual(['It That Betrays','Island']);
  s=resolve(s);expect(s.playerBattlefield.map(c=>c.name)).toEqual(['It That Betrays','Island','Sol Ring']);
 });
 it('a captured pre-entry name choice leaves the card in the owner’s graveyard until answered',async()=>{
  let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[card('Phyrexian Revoker','ai')];s=resolve(sacrifice(s,'ai_Phyrexian Revoker'));
  expect(s.pendingAsEntersChoice.kind).toBe('cardName');expect(s.aiGraveyard).toHaveLength(1);s=await restore(s);
  s=completeAsEntersChoice(s,'Sol Ring');expect(s.playerBattlefield[1]).toMatchObject({name:'Phyrexian Revoker',owner:'ai',chosenCardName:'Sol Ring'});
 });
 it('a captured Aura choice attaches without targeting and preserves ownership',async()=>{
  let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[card('Darksteel Mutation','ai',{attachedTo:'betrayer'})];
  // This Aura must enchant a different creature so it does not suppress the collector.
  s.ai3Battlefield=[creature('host',{owner:'ai3',enteredAt:4})];s.aiBattlefield[0].attachedTo='host';
  s=resolve(sacrifice(s,'ai_Darksteel Mutation'));expect(s.pendingAsEntersChoice.kind).toBe('auraAttachment');s=await restore(s);
  s=completeAsEntersChoice(s,{kind:'permanent',cardId:'host',enteredAt:4});expect(s.playerBattlefield[1]).toMatchObject({owner:'ai',attachedTo:'host'});
 });
 it('a captured clone choice can lead to a second captured pre-entry naming choice',async()=>{
  let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[card('Sculpting Steel','ai')];s.ai3Battlefield=[card('Phyrexian Revoker','ai3',{enteredAt:4,chosenCardName:'Island'})];
  s=resolve(sacrifice(s,'ai_Sculpting Steel'));expect(s.pendingCardPick.action).toBe('enterAsCopy');s=await restore(s);
  s=applyMutations({...s,pendingCardPick:null},[{type:'ENTER_AS_COPY',...s.pendingCardPick.rider,copyOfId:'ai3_Phyrexian Revoker'}],'player');
  expect(s.pendingAsEntersChoice.kind).toBe('cardName');expect(s.aiGraveyard).toHaveLength(1);s=await restore(s);s=completeAsEntersChoice(s,'Sol Ring');
  expect(s.playerBattlefield[1]).toMatchObject({name:'Phyrexian Revoker',owner:'ai',chosenCardName:'Sol Ring'});
 });
 it('a moved-away deferred entry is neither restorable nor allowed to return a new visit',()=>{
  let s=setup('player');s.seats.player.kind='human';s.aiBattlefield=[card('Phyrexian Revoker','ai')];s=resolve(sacrifice(s,'ai_Phyrexian Revoker'));
  s=move(move(s,'ai_Phyrexian Revoker','exile'),'ai_Phyrexian Revoker','graveyard');expect(canRestorePendingRequests(s)).toBe(false);
  s=completeAsEntersChoice(s,'Sol Ring');expect(s.playerBattlefield).toHaveLength(1);expect(s.aiGraveyard).toHaveLength(1);
 });
});
