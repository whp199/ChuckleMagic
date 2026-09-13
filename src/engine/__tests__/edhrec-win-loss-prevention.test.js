import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-win-loss-prevention.json';
import {fourSeatState,SEATS,spellItem} from './deckd.fixture';
import {gameResultPrevented} from '../winLossPrevention';
import {winLossRestrictionOf} from '../winLossShape';
import {lossReasonOf,checkGameEnd,eliminateSeat} from '../elimination';
import {staticClauseServed} from '../statics';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
const angel='Platinum Angel',persecutor='Abyssal Persecutor';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const ctx={forceStackTriggers:true};
const setup=(side='ai2',name=angel)=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side)]});
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const game=(s,side,type)=>mutate(s,[{type,loser:side,winner:side,sourceName:'Test effect'}]);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);return r.state;};
const act=(s,side,action)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai'),ctx).state,side);
const upkeep=(s,side)=>emitEvent({...s,activePlayer:side,priorityPlayer:side,currentPhase:'upkeep'},{type:'upkeep',controller:side},ctx).state;
describe('continuous prevention of game wins and losses',()=>{
 it.each(SEATS)('%s’s Platinum Angel prevents its losses and every opponent’s effect wins',side=>{
  const s=setup(side);expect(game(s,side,'LOSE_GAME').seats[side].eliminated).toBeFalsy();
  for(const other of SEATS.filter(x=>x!==side)){expect(gameResultPrevented(s,other,'win')).toBe(true);expect(game(s,other,'WIN_GAME').gameOver).toBeFalsy();expect(gameResultPrevented(s,other,'lose')).toBe(false);}
  expect(game(s,side,'WIN_GAME').gameOver.winner).toBe(side);
 });
 it.each(SEATS)('%s’s Abyssal Persecutor prevents its effect wins and opponents’ losses',side=>{
  const s=setup(side,persecutor);expect(game(s,side,'WIN_GAME').gameOver).toBeFalsy();
  for(const other of SEATS.filter(x=>x!==side)){expect(gameResultPrevented(s,other,'lose')).toBe(true);expect(game(s,other,'LOSE_GAME').seats[other].eliminated).toBeFalsy();}
  expect(game(s,side,'LOSE_GAME').seats[side].eliminated).toBeTruthy();
 });
 it.each(['life','poison','commander'])('prevents a %s state-based loss until its source leaves, retaining the condition',reason=>{
  let s=setup();if(reason==='life')s.ai2Life=-2;if(reason==='poison')s.playerCounters={ai2:{poison:10}};if(reason==='commander')s.commanderDamage.ai2.player_commander=21;
  expect(lossReasonOf(s,'ai2')).toBeNull();expect(checkGameEnd(s).over).toBe(false);s=mutate(s,[]);expect(s.seats.ai2.eliminated).toBeFalsy();
  s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+angel,to:'exile'}]);expect(s.seats.ai2.eliminated.reason).toBe(reason);
 });
 it('a prevented empty-library draw does not become a loss when the Angel later leaves',()=>{
  let s=mutate(setup(),[{type:'DRAW_CARDS',controller:'ai2',amount:1}]);expect(s.seats.ai2.eliminated).toBeFalsy();expect(s.ai2DeckedOut).toBe(false);
  s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+angel,to:'exile'}]);expect(s.seats.ai2.eliminated).toBeFalsy();s=mutate(s,[{type:'DRAW_CARDS',controller:'ai2',amount:1}]);expect(s.seats.ai2.eliminated.reason).toBe('decking');
 });
 it('an actual Laboratory Maniac replacement cannot win through an opponent’s Angel',()=>{
  const s=setup('ai3');s.ai2Battlefield=[card('Laboratory Maniac')];const blocked=mutate(s,[{type:'DRAW_CARDS',controller:'ai2',amount:1}]);expect(blocked.gameOver).toBeFalsy();expect(blocked.seats.ai2.eliminated).toBeFalsy();
  const open=mutate(blocked,[{type:'MOVE_CARD',cardId:'ai3_'+angel,to:'exile'}]);const won=mutate(open,[{type:'DRAW_CARDS',controller:'ai2',amount:1}]);expect(won.gameOver.winner).toBe('ai2');
 });
 it('reads the current controller instead of the owner, and ignores absent, phased and ability-less sources',()=>{
  const stolen=setup('ai3');stolen.ai3Battlefield[0].owner='ai2';expect(gameResultPrevented(stolen,'ai3','lose')).toBe(true);expect(gameResultPrevented(stolen,'ai2','lose')).toBe(false);
  for(const why of ['hand','graveyard','phase','lost']){const s=setup();if(why==='hand'||why==='graveyard'){s['ai2'+(why==='hand'?'Hand':'Graveyard')]=s.ai2Battlefield;s.ai2Battlefield=[];}if(why==='phase')s.ai2Battlefield[0].phasedOut=true;if(why==='lost')s.ai3Battlefield=[card('Darksteel Mutation','ai3',{attachedTo:'ai2_'+angel,attachedAt:3})];expect(gameResultPrevented(s,'ai2','lose')).toBe(false);}
 });
 it('one remaining live source preserves prevention when a second leaves',()=>{
  let s=setup();s.ai2Battlefield.push(card(angel,'ai2',{instanceId:'ai2_second'}));s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+angel,to:'exile'}]);expect(gameResultPrevented(s,'ai2','lose')).toBe(true);
 });
 it('removing a Persecutor releases the already-lethal opponents in one simultaneous sweep',()=>{
  let s=setup('ai2',persecutor);s.playerLife=0;s.ai3Life=-1;s=mutate(s,[]);expect(s.seats.player.eliminated).toBeFalsy();expect(s.seats.ai3.eliminated).toBeFalsy();
  s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+persecutor,to:'exile'}]);expect(s.seats.player.eliminated.sweep).toBe(s.seats.ai3.eliminated.sweep);expect(s.seats.ai.eliminated).toBeFalsy();
 });
 it('concession still works, and the last remaining player wins despite its own win restriction',()=>{
  let s=setup('ai2',persecutor);for(const side of ['player','ai','ai3'])s=eliminateSeat(s,side,'concede');expect(s.gameOver?.winner||checkGameEnd(s).winner).toBe('ai2');
  expect(eliminateSeat(setup(),'ai2','concede').seats.ai2.eliminated.reason).toBe('concede');
 });
 it('resolves an unpaid Pact without a loss under Platinum Angel and never repeats the consumed obligation',()=>{
  let s=setup();s.ai2Hand=[card('Pact of Negation')];s.playerBattlefield=[card('Grizzly Bears','player')];s.stack=[spellItem(card('Giant Growth','player'),'player',{targetCardId:'player_Grizzly Bears'})];s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_Pact of Negation',targetCardId:s.stack[0].instanceId});s=resolve(s);expect(s.upkeepPayments).toHaveLength(1);
  s=resolve(upkeep(s,'ai2'));expect(s.seats.ai2.eliminated).toBeFalsy();expect(s.upkeepPayments).toEqual([]);s=mutate(s,[{type:'MOVE_CARD',cardId:'ai2_'+angel,to:'exile'}]);expect(upkeep(s,'ai2').stack).toEqual([]);
 });
 it('pays seven actual mana for Platinum Angel and immediately gains the restriction when it resolves',()=>{
  let s=fourSeatState({ai2Hand:[card(angel)],ai2ManaPool:{G:7}});s=act(s,'ai2',{type:'CAST_SPELL',cardId:'ai2_'+angel});expect(s.ai2ManaPool.G).toBe(0);expect(gameResultPrevented(s,'ai2','lose')).toBe(false);s=resolve(s);expect(gameResultPrevented(s,'ai2','lose')).toBe(true);
 });
 it('preserves negative life, poison and the live restriction through capture and all four seat views',async()=>{
  const s={...setup(),ai2Life:-4,playerCounters:{ai2:{poison:12}}};const saved=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
  for(const side of SEATS){expect(fromView(viewFor(saved,side),side)).toEqual(saved);expect(gameResultPrevented(viewFor(saved,side),side==='ai2'?'ai':side==='ai'?'ai2':'ai2','lose')).toBe(true);}expect(lossReasonOf(saved,'ai2')).toBeNull();
 });
 it('credits the complete paired or single clause without claiming conditional, temporary or extra instructions',()=>{
  for(const name of [angel,persecutor,"Lich's Mastery"]){const c=card(name),line=c.rulesText.split('\n').find(l=>l.startsWith("You can't"));expect(winLossRestrictionOf(line)).toBeTruthy();expect(staticClauseServed(c,line)).toBe(true);}
  for(const text of ["You can't lose the game this turn.","As long as you control an Angel, you can't lose the game.","You can't lose the game. Draw a card.","You can't lose the game and your opponents can't win the game unless they pay {3}."])expect(winLossRestrictionOf(text)).toBeNull();
 });
});
