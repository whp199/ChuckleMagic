import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-mill-payment.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {stampPlayerProtection} from '../playerProtection';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {viewFor,fromView} from '../mirror';
const name='Ripples of Undeath';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:[card(name,side),card('Forest',side)],
 [side+'Library']:['Six','Mountain','Grizzly Bears','Forest'].map((n,i)=>card(n,side,{instanceId:side+'_lib'+i})),[side+'Graveyard']:[card('Ox of Agonas',side)]});
const begin=s=>emitEvent(s,{type:'firstMain',controller:s.activePlayer}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const human=s=>({...s,seats:{...s.seats,player:{...s.seats.player,kind:'human'}}});
const restore=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const result=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(result.warnings).toEqual([]);return result.state;};
describe('mill followed by an optional mana-and-life payment',()=>{
 it.each(SEATS)('%s mills, pays one real mana and three life, and recovers one of the milled cards',side=>{
  let s=begin(setup(side));expect(s.stack).toHaveLength(1);expect(s[side+'Library']).toHaveLength(4);s=resolve(s);
  expect(s[side+'Life']).toBe(37);expect(s[side+'Battlefield'].find(c=>c.name==='Forest').tapped).toBe(true);expect(s[side+'Library'].map(c=>c.name)).toEqual(['Forest']);expect(s[side+'Hand']).toHaveLength(1);expect(s[side+'Graveyard']).toHaveLength(3);expect(s[side+'Hand'][0].name).not.toBe('Ox of Agonas');
 });
 it('only triggers at its controller’s first main phase and can be countered before milling',()=>{
  const s=setup();expect(emitEvent(s,{type:'firstMain',controller:'ai3'}).state.stack).toHaveLength(0);expect(emitEvent(s,{type:'endStep',controller:'ai2'}).state.stack).toHaveLength(0);
  const fired=begin(s);fired.stack[0].countered=true;const done=resolve(fired);expect(done.ai2Library).toHaveLength(4);expect(done.ai2Life).toBe(40);
 });
 it('still mills when mana or payable life is unavailable, and the AI declines a lethal payment',()=>{
  for(const kind of ['noMana','noLife','locked','lethal']){
   let s=setup();if(kind==='noMana')s.ai2Battlefield=s.ai2Battlefield.slice(0,1);if(kind==='noLife')s.ai2Life=2;if(kind==='lethal')s.ai2Life=3;
   if(kind==='locked')s=stampPlayerProtection(s,'ai2',{lifeLock:true});const original=s.ai2Life;s=resolve(begin(s));expect(s.ai2Library).toHaveLength(1);expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Life).toBe(original);expect(s.ai2Battlefield.find(c=>c.name==='Forest')?.tapped||false).toBe(false);
  }
 });
 it('saves both human stages, permits a chosen card, and never charges or mills twice',async()=>{
  let s=resolve(begin(human(setup('player'))));expect(s.pendingResolutionChoice.kind).toBe('options');expect(s.playerLife).toBe(40);expect(s.playerLibrary).toHaveLength(1);s=await restore(s);
  for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=answerResolutionChoice(s,0);expect(s.playerLife).toBe(37);expect(s.pendingResolutionChoice.kind).toBe('cards');expect(s.pendingResolutionChoice.min).toBe(1);s=await restore(s);
  const replay=resolve(s);expect(replay.playerLife).toBe(37);expect(replay.playerLibrary).toHaveLength(1);expect(answerResolutionChoice(replay,[])).toBe(replay);
  s=answerResolutionChoice(replay,['player_lib1']);expect(s.playerHand[0].name).toBe('Mountain');expect(s.playerLife).toBe(37);expect(s.stack).toHaveLength(0);
 });
 it('lets the human decline after seeing the milled cards without paying anything',()=>{
  let s=resolve(begin(human(setup('player'))));s=answerResolutionChoice(s,1);expect(s.playerLibrary).toHaveLength(1);expect(s.playerGraveyard).toHaveLength(4);expect(s.playerLife).toBe(40);expect(s.playerBattlefield.find(c=>c.name==='Forest').tapped).toBe(false);expect(s.playerHand).toHaveLength(0);
 });
 it('rechecks payment resources at the answer and does not charge a partial cost',()=>{
  let s=resolve(begin(human(setup('player'))));s={...s,playerLife:2};s=answerResolutionChoice(s,0);expect(s.playerLife).toBe(2);expect(s.playerBattlefield.find(c=>c.name==='Forest').tapped).toBe(false);expect(s.playerHand).toHaveLength(0);
 });
 it('the human may pay the last three life, then completes the ability before losing',()=>{
  let s=resolve(begin(human({...setup('player'),playerLife:3})));s=answerResolutionChoice(s,0);expect(s.playerLife).toBe(0);expect(s.gameOver).toBeFalsy();expect(s.pendingResolutionChoice.kind).toBe('cards');s=answerResolutionChoice(s,['player_lib0']);expect(s.seats.player.eliminated).toBeTruthy();
 });
 it('still resolves after its source leaves and ignores cards outside the milled batch',()=>{
  let s=begin(human(setup('player')));s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_'+name,to:'graveyard'}],'player');s=resolve(s);s=answerResolutionChoice(s,0);expect(s.pendingResolutionChoice.cards).toHaveLength(3);expect(answerResolutionChoice(s,['player_'+name])).toBe(s);
 });
});
