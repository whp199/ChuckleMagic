// Official ruling: all choices and simultaneous sacrifices precede the roll.
// https://magic.wizards.com/en/news/feature/adventures-forgotten-realms-release-notes-2021-07-09
import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import * as gameEngine from '../../services/gameEngine';
import {compileAbilities,compiledSpellTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {stackCopy} from '../stackCopies';
import {returnAiCommanders,commanderReturnChoices} from '../commanderReturn';
const name='Danse Macabre';
afterEach(()=>vi.restoreAllMocks());
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={C:3,B:2};
 for(const who of seats)s[who+'Battlefield']=[card('Anger',who)];return s;};
const cast=(s,side='ai2')=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const human=(value=1)=>{vi.spyOn(gameEngine,'rollDice').mockReturnValue([value]);let s=cast(setup('player'),'player');s.seats.player.kind='human';return resolve(s);};
describe('Danse Macabre ordered multiplayer sacrifices and return',()=>{
 it('compiles the entire table as one resolving effect without a target',()=>{
  expect(compileAbilities(card(name))).toHaveLength(1);expect(compileAbilities(card(name))[0].effects).toEqual([{kind:'sacrificeRollReanimate',sides:20,threshold:15,highMax:2}]);expect(compiledSpellTargetSpec(card(name))).toBeNull();
 });
 it.each(seats)('%s pays for the spell before priority and returns one creature for a low result',side=>{
  const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);const paid=cast(setup(side),side);expect(paid.stack).toHaveLength(1);expect(spy).not.toHaveBeenCalled();expect(paid[side+'ManaPool']).toMatchObject({C:0,B:0});
  const done=resolve(paid);expect(spy).toHaveBeenCalledWith(1,20);expect(done[side+'Battlefield']).toHaveLength(1);expect(seats.flatMap(w=>done[w+'Graveyard']).filter(c=>c.name==='Anger')).toHaveLength(3);expect(done[side+'Graveyard'].filter(c=>c.name===name)).toHaveLength(1);
 });
 it('requires each human sacrifice before rolling and shows earlier choices without moving them',()=>{
  const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);let s=cast(setup('ai3'),'ai3');for(const who of seats)s.seats[who].kind='human';s=resolve(s);
  for(const who of ['ai3','player','ai','ai2']){
   expect(s.pendingResolutionChoice.who).toBe(who);expect(s.pendingResolutionChoice).toMatchObject({min:1,max:1});expect(spy).not.toHaveBeenCalled();
   for(const side of seats)expect(s[side+'Battlefield']).toHaveLength(1);
   expect(answer(s,[])).toBe(s);s=answer(JSON.parse(JSON.stringify(s)),[who+'_Anger']);
  }
  expect(spy).toHaveBeenCalledTimes(1);expect(s.pendingResolutionChoice.payload.stage).toBe('return');expect(s.logHistory.filter(l=>l.startsWith('[Choice]'))).toHaveLength(4);
  expect(s.logHistory.findIndex(l=>l.includes('sacrificed and moves'))).toBeGreaterThan(s.logHistory.findLastIndex(l=>l.startsWith('[Choice]')));
 });
 it('requires one return on 1–14 and rejects cards not sacrificed this way or duplicate selections',()=>{
  let s=human();s.playerGraveyard.push(card('Triplicate Titan','player'));s=answer(s,['player_Anger']);
  expect(s.pendingResolutionChoice).toMatchObject({min:1,max:1});expect(answer(s,[])).toBe(s);expect(answer(s,['player_Triplicate Titan'])).toBe(s);expect(answer(s,['ai_Anger','ai_Anger'])).toBe(s);
  s=answer(s,['ai3_Anger']);expect(s.playerBattlefield[0]).toMatchObject({name:'Anger',owner:'ai3'});expect(s.stack).toEqual([]);
 });
 it.each([0,1,2])('allows %s returns for 15+ without rolling a second time after JSON resume',n=>{
  let s=answer(human(13),['player_Anger']);expect(s.pendingResolutionChoice).toMatchObject({min:0,max:2});expect(s.pendingResolutionChoice.payload.result).toBe(15);
  s=answer(JSON.parse(JSON.stringify(s)),['ai_Anger','ai3_Anger'].slice(0,n));expect(s.playerBattlefield).toHaveLength(n);expect(gameEngine.rollDice).toHaveBeenCalledTimes(1);expect(s.stack).toEqual([]);
 });
 it('uses only the caster’s live toughness before sacrifices, including counters and an anthem',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([10]);const s=setup('player');s.playerBattlefield[0].counters={'+1/+1':2};
  s.playerBattlefield.push(card('Sol Ring','player',{rulesText:'Creatures you control get +1/+1.'}));s.aiBattlefield[0].toughness='30';
  let next=cast(s,'player');next.seats.player.kind='human';next=answer(resolve(next),['player_Anger']);expect(next.pendingResolutionChoice.payload.result).toBe(15);
 });
 it('adds no bonus without a nontoken creature and still rolls with no sacrifices at all',()=>{
  const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([14]);let s=setup('player');s.playerBattlefield=[];s=cast(s,'player');s.seats.player.kind='human';s=resolve(s);expect(s.pendingResolutionChoice.payload.result).toBe(14);
  const empty=setup();for(const who of seats)empty[who+'Battlefield']=[];const done=resolve(cast(empty));expect(spy).toHaveBeenCalledTimes(2);expect(done.stack).toEqual([]);
 });
 it('cannot choose tokens, phased creatures, or permanents currently turned into lands',()=>{
  let s=human();s.playerBattlefield.push(card('Triplicate Titan','player',{isToken:true}),card('Sun Titan','player',{phasedOut:true}),card('Bosh, Iron Golem','player'));
  s.playerBattlefield.push({instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'player_Bosh, Iron Golem'});
  // Rebuild the prompt from this battlefield before resolution.
  delete s.pendingResolutionChoice;s=resolve(s);expect(s.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Anger']);
 });
 it('sacrifices through shroud, indestructible and regeneration while preserving ownership',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);const s=setup();s.ai2Battlefield=[card('Anger','ai3',{shroud:true,indestructible:true,regenerationShields:1})];s.ai3Battlefield=[];
  const done=resolve(cast(s));expect(done.ai3Graveyard[0].name).toBe('Anger');expect(done.ai2Graveyard.map(c=>c.name)).toEqual([name]);
 });
 it('all sacrificed death observers see the other creatures in the simultaneous batch',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);const s=setup();for(const who of seats)s[who+'Battlefield']=[card('Assault Intercessor',who)];
  const done=resolve(cast(s));expect(done.stack).toHaveLength(12);expect(done.stack.every(i=>i.card.originalCard?.name==='Assault Intercessor')).toBe(true);
 });
 it('returned creatures see one another enter independent of their former graveyard order',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([20]);const s=setup();s.playerBattlefield=[card('Anger','player',{cmc:20,rulesText:'Whenever another creature enters under your control, put a charge counter on this creature.'})];s.aiBattlefield=[card('Triplicate Titan','ai')];
  const done=resolve(cast(s));expect(done.ai2Battlefield.map(c=>c.name)).toEqual(['Anger','Triplicate Titan']);expect(done.stack.filter(i=>i.card.originalCard?.name==='Anger')).toHaveLength(1);
 });
 it('collects clone entry choices before the simultaneous return and does not offer an arriving creature',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([20]);const s=setup('player');s.playerBattlefield[0].rulesText='You may have this creature enter as a copy of any creature on the battlefield.';
  s.aiBattlefield.push(card('Hellkite Tyrant','ai'));s.ai3Battlefield=[card('Triplicate Titan','ai3')];let next=cast(s,'player');next.seats.player.kind='human';next=answer(resolve(next),['player_Anger']);
  next=answer(next,['player_Anger','ai3_Triplicate Titan']);expect(next.pendingResolutionChoice.payload.stage).toBe('clone');expect(next.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Hellkite Tyrant']);expect(next.playerBattlefield).toEqual([]);expect(next.stack.some(i=>i.card.name===name)).toBe(true);
  next=answer(JSON.parse(JSON.stringify(next)),['ai_Hellkite Tyrant']);expect(next.playerBattlefield.map(c=>c.name)).toEqual(['Hellkite Tyrant','Triplicate Titan']);expect(next.playerGraveyard.filter(c=>c.name===name)).toHaveLength(1);
 });
 it('a sacrificed animated noncreature card contributes toughness but cannot return as a creature card',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([10]);const s=setup('player');s.playerBattlefield=[card('Sol Ring','player')];
  // The shared animation mutation stamps the engine's complete temporary form.
  let next=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['player_Sol Ring'],power:5,toughness:5,subtypes:['Golem']}],'player');
  next=cast(next,'player');next.seats.player.kind='human';next=answer(resolve(next),['player_Sol Ring']);expect(next.pendingResolutionChoice.payload.result).toBe(15);expect(next.pendingResolutionChoice.cards.some(c=>c.name==='Sol Ring')).toBe(false);
 });
 it('uses dice replacements after sacrifices and only surviving dice observers trigger',()=>{
  const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1,20]);const s=setup();s.ai2Battlefield.push(card('Barbarian Class'),card('Vrondiss, Rage of Ancients'));
  const done=resolve(cast(s));expect(spy).toHaveBeenCalledWith(2,20);expect(done.stack.filter(i=>i.card.originalCard?.name==='Vrondiss, Rage of Ancients')).toHaveLength(1);
  const t=setup();t.ai2Battlefield=[card('Vrondiss, Rage of Ancients')];expect(resolve(cast(t)).stack).toEqual([]);
 });
 it('does not sacrifice or roll when countered',()=>{
  const spy=vi.spyOn(gameEngine,'rollDice');let s=cast(setup());s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai3');expect(spy).not.toHaveBeenCalled();for(const who of seats)expect(s[who+'Battlefield']).toHaveLength(1);
 });
 it('each spell copy performs its own sacrifice and roll, then ceases to exist',()=>{
  const spy=vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);let s=cast(setup());s.stack.push(stackCopy(s.stack[0],'ai3','copy'));s=resolve(s);s=resolve(s);expect(spy).toHaveBeenCalledTimes(2);expect(s.ai3Graveyard.filter(c=>c.name===name)).toEqual([]);expect(s.ai2Graveyard.filter(c=>c.name===name)).toHaveLength(1);
 });
 it('mirrors and resumes a pending sacrifice and return using the transposed seats',()=>{
  let s=human(13);s=viewFor(s,'player');s=answer(s,['ai_Anger']);expect(s.pendingResolutionChoice.controller).toBe('ai');s=answer(s,['player_Anger','ai3_Anger']);s=fromView(s,'player');expect(s.playerBattlefield.map(c=>c.owner)).toEqual(['ai','ai3']);
 });
 it('keeps sacrificed commanders available until return choices finish, then recovers unreturned AI commanders',()=>{
  let s=human(13);for(const who of seats){s[who+'Battlefield'][0].isCommander=true;s[who+'CommandZone']={inZone:false,commander:s[who+'Battlefield'][0],taxCount:1};}
  s=answer(s,['player_Anger']);expect(commanderReturnChoices(s)).toEqual([]);expect(returnAiCommanders(s)).toBe(s);s=answer(s,['ai3_Anger']);
  const recovered=returnAiCommanders(s);expect(recovered.playerBattlefield[0]).toMatchObject({owner:'ai3',isCommander:true});expect(recovered.ai3CommandZone.inZone).toBe(false);
  expect(recovered.aiCommandZone.inZone).toBe(true);expect(recovered.ai2CommandZone.inZone).toBe(true);expect(commanderReturnChoices(recovered).map(c=>c.controller)).toEqual(['player']);
 });
 it('clears an earlier commander-zone decline when that card returns and dies again',()=>{
  vi.spyOn(gameEngine,'rollDice').mockReturnValue([1]);const s=setup();s.playerBattlefield[0]={...s.playerBattlefield[0],isCommander:true,zoneChoiceMade:true};const done=resolve(cast(s));const c=done.ai2Battlefield[0];expect(c.zoneChoiceMade).toBeUndefined();
  const dead=applyMutations(done,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}],'ai2');expect(commanderReturnChoices(dead).some(p=>p.card.instanceId===c.instanceId)).toBe(true);
 });
});
