// CR 208.2a: an undefined chosen player makes a characteristic definition use 0.
import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {enterBattlefield,enterBattlefieldBatch,applyMutations,completeAsEntersChoice as answer} from '../mutations';
import {compileAbilities,toMutations} from '../abilities';
import {effectiveStats,parseCdaStats} from '../statics';
import {asEntersChoice} from '../asEnters';
import {pushSpellToStack} from '../events';
import {resolveScriptedItem} from '../resolution';
import {runStateBasedActions} from '../sba';
import {stampPlayerProtection} from '../playerProtection';
import {eliminateSeat} from '../elimination';
import {viewFor,fromView} from '../mirror';
import {tokenCopySpec} from '../tokens';
import {toScenario,loadScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Sewer Nemesis';
const setup=(human=false)=>{const s=podState();s.entryOrdinal=10;if(human)s.seats.player.kind='human';
 for(const [i,seat]of seats.entries()){
  s[seat+'Graveyard']=Array.from({length:i+1},(_,n)=>card('Forest',seat,{instanceId:`${seat}_grave${n}`}));
  s[seat+'Library']=['Island','Forest','Swamp'].map(n=>card(n,seat));
 }return s;};
const body=(s,side='player')=>s[side+'Battlefield'].find(c=>c.name===name);
const size=(s,c=body(s))=>effectiveStats(s,c);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const castEvent=(s,side)=>pushSpellToStack(s,{instanceId:'cast_'+side,controller:side,card:card('Sol Ring',side)}).state;
const humanEntry=()=>enterBattlefield(setup(true),card(name,'player'),'player');

describe('Sewer Nemesis',()=>{
 it('recognizes its player choice only when a supported reader exists and compiles its characteristic definition and trigger',()=>{
  expect(asEntersChoice(card(name))).toEqual({kind:'player'});
  expect(asEntersChoice({...card(name),rulesText:'As this creature enters, choose a player.\nThe chosen player wins the game.'})).toBeNull();
  expect(parseCdaStats(card(name))).toMatchObject({readable:true,count:{of:'chosenPlayer',zone:'graveyard'}});
  expect(compileAbilities(card(name)).find(a=>a.chosenPlayerCast).effects[0].kind).toBe('chosenPlayerMill');
 });
 it.each(seats)('%s chooses before entry; the AI favors the largest graveyard',side=>{
  const s=enterBattlefield(setup(),card(name,side),side);expect(body(s,side).chosenPlayer).toBe('ai3');expect(size(s,body(s,side))).toEqual({power:4,toughness:4});
  expect(s.pendingAsEntersChoice).toBeFalsy();expect(s.stack).toHaveLength(0);
 });
 it.each(seats)('the human may choose %s before any creature enters or triggers',chosen=>{
  const s=humanEntry();expect(s.playerBattlefield).toHaveLength(0);expect(s.stack).toHaveLength(0);expect(s.pendingAsEntersChoice.playerOptions).toEqual(seats);
  const done=answer(s,chosen);expect(body(done).chosenPlayer).toBe(chosen);expect(size(done).power).toBe(seats.indexOf(chosen)+1);expect(done.pendingAsEntersChoice).toBeNull();
 });
 it('choosing is not targeting; a protected player is legal and a departed player is not',()=>{
  let s=stampPlayerProtection(setup(true),'ai3',{everything:true});s=eliminateSeat(s,'ai');s=enterBattlefield(s,card(name,'player'),'player');
  expect(s.pendingAsEntersChoice.playerOptions).toEqual(['player','ai2','ai3']);expect(answer(s,'ai')).toBe(s);expect(answer(s,null)).toBe(s);expect(answer(s,'bogus')).toBe(s);
  expect(body(answer(s,'ai3')).chosenPlayer).toBe('ai3');
 });
 it('an empty chosen graveyard is a legal choice, and the resulting 0/0 dies',()=>{
  const s=setup(true);s.ai3Graveyard=[];const done=answer(enterBattlefield(s,card(name,'player'),'player'),'ai3');
  expect(done.playerBattlefield).toHaveLength(0);expect(done.playerGraveyard.at(-1).name).toBe(name);
 });
 it('its size updates as the chosen graveyard changes, but ignores other players’ graveyards',()=>{
  let s=answer(humanEntry(),'ai2');expect(size(s).power).toBe(3);s=applyMutations(s,[{type:'MILL',controller:'ai3',amount:2}],'ai3');expect(size(s).power).toBe(3);
  s=applyMutations(s,[{type:'MILL',controller:'ai2',amount:2}],'ai2');expect(size(s).power).toBe(5);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.ai2Graveyard[0].instanceId,to:'exile'}],'ai2');expect(size(s).power).toBe(4);
 });
 it('counters and pumps add to the defined size',()=>{
  let s=answer(humanEntry(),'ai3');s=applyMutations(s,[{type:'ADD_COUNTER',cardId:body(s).instanceId,counterType:'+1/+1',amount:2},
   {type:'GRANT_TEMP',cardIds:[body(s).instanceId],tempPower:3,tempToughness:1}],'player');expect(size(s)).toEqual({power:9,toughness:7});
 });
 it.each(seats)('only the chosen player’s casts trigger a mill (%s casts)',caster=>{
  const s=answer(humanEntry(),'ai2'),next=castEvent(s,caster);expect(next.stack).toHaveLength(caster==='ai2'?2:1);
  if(caster==='ai2'){
   expect(next.ai2Library).toHaveLength(3);expect(next.stack[1].controller).toBe('player');
   const done=resolve(next);expect(done.ai2Library).toHaveLength(2);expect(done.playerLibrary).toHaveLength(3);expect(size(done).power).toBe(4);
  }
 });
 it('a copied spell is not cast, and a land played is not a cast',()=>{
  const s=answer(humanEntry(),'ai2');const copy=pushSpellToStack(s,{instanceId:'copy',controller:'ai2',card:{...card('Sol Ring','ai2'),isCopy:true}}).state;
  expect(copy.stack).toHaveLength(1);expect(enterBattlefield(s,card('Forest','ai2'),'ai2').stack).toHaveLength(0);
 });
 it('a trigger remembers the casting player after its source leaves or changes controller',()=>{
  let s=castEvent(answer(humanEntry(),'ai2'),'ai2');s=applyMutations(s,[{type:'MOVE_CARD',cardId:body(s).instanceId,to:'hand'}],'player');
  const done=resolve(s);expect(done.ai2Library).toHaveLength(2);expect(done.playerHand[0].chosenPlayer).toBeUndefined();
 });
 it('countering the trigger mills nothing and does not counter the underlying spell',()=>{
  let s=castEvent(answer(humanEntry(),'ai2'),'ai2');s={...s,stack:s.stack.map((i,n)=>n===1?{...i,countered:true}:i)};
  s=resolve(s);expect(s.ai2Library).toHaveLength(3);expect(s.stack).toHaveLength(1);expect(resolve(s).ai2Battlefield[0].name).toBe('Sol Ring');
 });
 it('control changes preserve the choice but change who controls later triggers',()=>{
  let s=answer(humanEntry(),'ai2');s={...s,playerBattlefield:[],ai3Battlefield:[body(s)]};s=castEvent(s,'ai2');expect(s.stack.at(-1).controller).toBe('ai3');expect(resolve(s).ai2Library).toHaveLength(2);
 });
 it('phasing and ability removal stop its cast trigger',()=>{
  const s=answer(humanEntry(),'ai2'),c=body(s);expect(castEvent({...s,playerBattlefield:[{...c,phasedOut:true}]},'ai2').stack).toHaveLength(1);
  const elk=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:c.instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai2');expect(castEvent(elk,'ai2').stack).toHaveLength(1);
 });
 it('a departed chosen player leaves no graveyard to count',()=>{
  const s=eliminateSeat(answer(humanEntry(),'ai2'),'ai2');const done=runStateBasedActions(s);expect(done.playerBattlefield).toHaveLength(0);
 });
 it('outside the battlefield it is 0/0, with no old choice reused on re-entry',()=>{
  let s=answer(humanEntry(),'ai3');const id=body(s).instanceId;s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'hand'}],'player');expect(size(s,s.playerHand[0])).toEqual({power:0,toughness:0});
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'player'}],'player');expect(s.playerBattlefield).toHaveLength(0);
  const done=answer(s,'player');expect(body(done).chosenPlayer).toBe('player');expect(size(done).power).toBe(1);
 });
 it('a human spell resolves into a choice and enters only after the answer',()=>{
  const s=setup(true);s.stack=[{instanceId:'sewer_spell',controller:'player',card:card(name,'player')}];const waiting=resolve(s);
  expect(waiting.stack).toHaveLength(0);expect(waiting.playerGraveyard.some(c=>c.name===name)).toBe(false);expect(waiting.playerBattlefield).toHaveLength(0);
  const done=answer(JSON.parse(JSON.stringify(waiting)),'ai3');expect(body(done).wasCast).toBe(true);expect(size(done).power).toBe(4);
 });
 it('the rest of a resolving effect and its spell’s graveyard placement wait for the choice',()=>{
  const s=setup(true),sewer=card(name,'player');s.playerGraveyard.push(sewer);
  const spell={name:'Return and mill fixture',typeLine:'Sorcery',owner:'player',instanceId:'player_return'};
  const waiting=applyMutations(s,[{type:'MOVE_CARD',cardId:sewer.instanceId,to:'battlefield',controller:'player'},
   {type:'MILL',controller:'ai3',amount:2}],'player',{resolvingCard:spell});
  expect(waiting.ai3Library).toHaveLength(3);expect(waiting.playerGraveyard.some(c=>c.name===spell.name)).toBe(false);
  const done=answer(JSON.parse(JSON.stringify(waiting)),'player');expect(done.ai3Library).toHaveLength(1);expect(done.playerGraveyard.at(-1).name).toBe(spell.name);
  expect(size(done).power).toBe(2);expect(done.playerGraveyard.filter(c=>c.name===spell.name)).toHaveLength(1);
 });
 it('two token copies choose independently before their simultaneous entry, with no inherited choice',()=>{
  const s=answer(humanEntry(),'player');const waiting=applyMutations(s,[tokenCopySpec(body(s),{controller:'player',amount:2})],'player');expect(waiting.playerBattlefield).toHaveLength(1);
  const second=answer(waiting,'ai2');expect(second.playerBattlefield).toHaveLength(1);const done=answer(JSON.parse(JSON.stringify(second)),'ai3');
  expect(done.playerBattlefield.map(c=>c.chosenPlayer)).toEqual(['player','ai2','ai3']);expect(done.playerBattlefield.map(c=>size(done,c).power)).toEqual([1,3,4]);
 });
 it('a simultaneous return batch gathers each choice before any entry or remainder effect',()=>{
  const s=setup(true),a=card(name,'player'),b=card(name,'player',{instanceId:'player_sewer2'});s.playerGraveyard.push(a,b);
  const waiting=applyMutations(s,[{type:'RETURN_ALL_GRAVEYARD',controller:'player',cardType:'creature'},{type:'MILL',controller:'ai',amount:1}],'player');
  expect(waiting.playerBattlefield).toHaveLength(0);expect(waiting.aiLibrary).toHaveLength(3);
  const second=answer(waiting,'ai2');expect(second.playerBattlefield).toHaveLength(0);const done=answer(second,'ai3');
  expect(done.playerBattlefield.map(c=>c.chosenPlayer)).toEqual(['ai2','ai3']);expect(done.aiLibrary).toHaveLength(2);
 });
 it.each([0,3,4])('entry observers see the chosen size %s, rather than the largest available graveyard',amount=>{
  const s=setup(true);s.playerBattlefield=[card("Garruk's Uprising",'player')];s.ai2Graveyard=Array.from({length:amount},(_,i)=>card('Forest','ai2',{instanceId:'ai2_grave_'+i}));
  const waiting=enterBattlefield(s,card(name,'player'),'player');expect(waiting.playerLibrary).toHaveLength(3);expect(waiting.stack).toHaveLength(0);
  const done=answer(waiting,'ai2');expect(done.playerLibrary).toHaveLength(amount>=4?2:3);expect(body(done)?.name||null).toBe(amount?name:null);
 });
 it('the pending choice and its answer survive all seat transpositions and JSON',()=>{
  const s=humanEntry();for(const seat of seats){const v=viewFor(s,seat);expect(fromView(v,seat)).toEqual(s);
   const chosen=seat==='ai3'?'ai':seat==='ai'?'ai3':'ai3';const done=fromView(answer(JSON.parse(JSON.stringify(v)),chosen),seat);
   expect(body(done).chosenPlayer).toBe('ai3');}
 });
 it('scenario reload preserves the chosen player and characteristic size',async()=>{
  const s=answer(humanEntry(),'ai3');const {state:loaded}=await loadScenario(toScenario(s));expect(body(loaded).chosenPlayer).toBe('ai3');expect(size(loaded).power).toBe(4);
 });
 it('Endless Evil copies stay 1/1, still choose a player, and still mill on that player’s casts',()=>{
  const s=answer(humanEntry(),'ai3');const aura=card('Endless Evil','player',{attachedTo:body(s).instanceId});s.playerBattlefield=[...s.playerBattlefield,aura];
  const a=compileAbilities(aura).find(a=>a.kind==='triggered');const muts=toMutations(a,{state:s,controller:'player',sourceCard:aura});
  const waiting=applyMutations(s,muts,'player');expect(waiting.pendingAsEntersChoice).toBeTruthy();const done=answer(waiting,'ai2');
  const token=done.playerBattlefield.find(c=>c.isToken);expect(size(done,token)).toEqual({power:1,toughness:1});expect(castEvent(done,'ai2').stack).toHaveLength(2);
 });
 it('plain copies choose afresh in a simultaneous entry batch',()=>{
  const s=setup(true);const waiting=enterBattlefieldBatch(s,[card(name,'player')],'player');expect(waiting.playerBattlefield).toHaveLength(0);
  expect(body(answer(waiting,'ai3')).chosenPlayer).toBe('ai3');
 });
 it('an answered token choice follows its chosen player when a later choice is mirrored',()=>{
  const s=answer(humanEntry(),'player');const waiting=applyMutations(s,[tokenCopySpec(body(s),{controller:'player',amount:2})],'player');
  const second=answer(waiting,'ai3'),view=viewFor(second,'ai3');
  expect(view.pendingAsEntersChoice.deferredTransaction.payload.asEntersAnswers[0].chosenPlayer).toBe('ai');
  const done=fromView(answer(view,'ai2'),'ai3');expect(done.playerBattlefield.map(c=>c.chosenPlayer)).toEqual(['player','ai3','ai2']);
 });
 it('a token-creation instruction keeps later mutations and source disposal pending until all choices finish',()=>{
  const s=answer(humanEntry(),'ai3'),spell={instanceId:'player_copyspell',name:'Copy then draw fixture',typeLine:'Sorcery',owner:'player'};
  const waiting=applyMutations(s,[tokenCopySpec(body(s),{controller:'player',amount:2}),{type:'DRAW_CARDS',controller:'player',amount:1}],'player',{resolvingCard:spell});
  const second=answer(waiting,'ai2');expect(second.playerLibrary).toHaveLength(3);expect(second.playerGraveyard.some(c=>c.name===spell.name)).toBe(false);
  const done=answer(second,'ai3');expect(done.playerLibrary).toHaveLength(2);expect(done.playerGraveyard.filter(c=>c.name===spell.name)).toHaveLength(1);
 });
 it('a copy entering from another card takes a fresh player choice and restores its original card on departure',()=>{
  const s=answer(humanEntry(),'ai3');const mirror=card('Cursed Mirror','player');
  const waiting=enterBattlefield(s,mirror,'player',{}, {copyResolved:true,copyUntilEndOfTurn:{source:body(s),shape:{untilEndOfTurn:true}}});
  expect(waiting.playerBattlefield).toHaveLength(1);let done=answer(waiting,'ai2');const copy=done.playerBattlefield.at(-1);expect(copy.chosenPlayer).toBe('ai2');expect(size(done,copy).power).toBe(3);
  done=applyMutations(done,[{type:'MOVE_CARD',cardId:copy.instanceId,to:'graveyard'}],'player');expect(done.playerGraveyard.at(-1).name).toBe('Cursed Mirror');expect(done.playerGraveyard.at(-1).chosenPlayer).toBeUndefined();
 });
});
