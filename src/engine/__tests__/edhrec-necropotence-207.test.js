import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-necropotence-207.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, castableFromExile } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { progressPhase } from '../../services/gameEngine';
import { toScenario, loadScenario } from '../../services/scenario';
import { publicExileCard } from '../concealedCard';
import { compileGameStatePrompt, compileEnactResolutionPrompt } from '../../services/gemini';
import { commanderReturnChoices } from '../commanderReturn';
let seq=0;
const card=(name,owner,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${owner}_necro_${++seq}`,owner,...extra});
const setup=who=>fourSeatState({activePlayer:who,[who+'Battlefield']:[card('Necropotence',who)], [who+'Library']:[card('Sol Ring',who),card('Forest',who)]});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const act=(s,who)=>{const c=s[who+'Battlefield'][0],a=compileAbilities(c).find(a=>a.kind==='activated');return fromView(applyAiAction(viewFor(s,who),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id},who,'ai')).state,who);};
const end=(s,who)=>emitEvent({...s,currentPhase:'end',activePlayer:who},{type:'endStep',controller:who},{forceStackTriggers:true}).state;
describe('Necropotence',()=>{
 it.each(SEATS)('%s pays life and receives the hidden card only at their next end step',who=>{
  let s=act(setup(who),who);expect(s[who+'Life']).toBe(39);expect(s[who+'Exile']).toHaveLength(0);s=resolve(s);
  expect(s[who+'Exile'][0]).toMatchObject({name:'Sol Ring',faceDown:true});expect(s[who+'Hand']).toHaveLength(0);
  const other=SEATS.find(x=>x!==who);expect(end(s,other).stack).toHaveLength(0);
  s=resolve(end(s,who));expect(s[who+'Hand'][0].name).toBe('Sol Ring');expect(s[who+'Hand'][0].faceDown).toBeUndefined();expect(s[who+'Hand'][0].drawnAtTurn).toBeUndefined();
  expect(s.logHistory.join('\n')).not.toContain('Sol Ring');
 });
 it('survives source departure and capture, and a countered delayed trigger is spent',async()=>{
  let s=resolve(act(setup('ai2'),'ai2'));s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.ai2Battlefield[0].instanceId,to:'graveyard'}],'ai2');
  const saved=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(saved.warnings).toEqual([]);s=saved.state;
  for(const who of SEATS)expect(fromView(viewFor(s,who),who)).toEqual(s);
  s=end(s,'ai2');expect(s.stack).toHaveLength(1);expect(s.delayedDepartures).toEqual([]);s.stack=[];
  expect(end({...s,turnNumber:6},'ai2').stack).toHaveLength(0);expect(s.ai2Exile).toHaveLength(1);
 });
 it('an activation during the end step waits, and a card that leaves exile is a new object',()=>{
  let s=resolve(act({...setup('ai2'),currentPhase:'end'},'ai2'));expect(end(s,'ai2').stack).toHaveLength(0);
  const id=s.ai2Exile[0].instanceId;s=applyMutations(s,[{type:'MOVE_CARD',cardId:id,to:'hand',unrevealed:true},{type:'MOVE_CARD',cardId:id,to:'exile'}],'ai2');
  s=resolve(end({...s,turnNumber:6},'ai2'));expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Exile).toHaveLength(1);
 });
 it('skips the entire draw step, including Sylvan Library’s trigger; extra draws remain possible',()=>{
  let s=setup('ai2');s.ai2Battlefield.push(card('Sylvan Library','ai2'));s.currentPhase='upkeep';s=progressPhase(s);expect(s.currentPhase).toBe('main1');expect(s.ai2Hand).toHaveLength(0);expect(s.stack).toHaveLength(0);
  s=applyMutations(s,[{type:'DRAW_CARDS',controller:'ai2',amount:1}],'ai2');expect(s.ai2Hand).toHaveLength(1);
  const off=setup('ai2');off.currentPhase='upkeep';off.ai2Battlefield[0].phasedOut=true;expect(progressPhase(off).currentPhase).toBe('draw');
 });
 it('never exposes the card’s characteristics through the exile display, prompts, cast permission or commander choice',()=>{
  let s=resolve(act(setup('ai'),'ai'));const c=s.aiExile[0];c.isCommander=true;c.castPermission={by:'ai',free:true};
  expect(publicExileCard(c)).toEqual({instanceId:c.instanceId,owner:'ai',faceDown:true,name:'Face-down card',typeLine:'',rulesText:'',manaCost:'',keywords:[]});
  expect(castableFromExile(c,s,'ai')).toBe(false);expect(commanderReturnChoices(s)).toEqual([]);
  expect(compileGameStatePrompt(s,'jace')).not.toContain('Sol Ring');
  expect(compileEnactResolutionPrompt(s,{card:card('Stifle','player'),controller:'player',targetCardId:c.instanceId})).not.toContain('Sol Ring');
 });
 it('does not lose to an empty library, and a countered activation only costs life',()=>{
  const s=setup('ai2');s.ai2Library=[];const done=resolve(act(s,'ai2'));expect(done.ai2Exile).toEqual([]);expect(done.delayedDepartures||[]).toEqual([]);expect(done.seats.ai2.eliminated).toBeFalsy();
  const countered=act(setup('ai2'),'ai2');countered.stack=[];expect(countered.ai2Life).toBe(39);expect(countered.ai2Library).toHaveLength(2);
 });
});
