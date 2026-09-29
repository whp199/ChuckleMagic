import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-braids-204.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger } from '../abilities';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_braids_${++seq}`, owner, ...extra });
const setup = who => { const s = fourSeatState({ activePlayer: who, currentPhase: 'end' }); s[who+'Battlefield'] = [card('Braids, Arisen Nightmare',who),card('Ornithopter',who)]; s[who+'Library'] = Array.from({length:8},()=>card('Forest',who)); return s; };
const resolve = s => { const fired = emitEvent(s,{type:'endStep',controller:s.activePlayer},{forceStackTriggers:true}).state; const item=fired.stack.find(i=>i.card.originalCard?.name==='Braids, Arisen Nightmare'); expect(item).toBeTruthy(); const r=resolveScriptedItem(fired,item); expect(r.handled).toBe(true); return r.state; };
describe('Braids shared-type sacrifices',()=>{
 it.each(SEATS)('%s sacrifices once and gets one draw per opponent who declines',who=>{
  const s=resolve(setup(who)); expect(s[who+'Hand']).toHaveLength(3);expect(s[who+'Graveyard'][0].name).toBe('Ornithopter');
  for(const other of SEATS.filter(x=>x!==who))expect(s[other+'Life']).toBe(38);
  expect(decisionServedTrigger(compileAbilities(card('Braids, Arisen Nightmare',who))[0])).toBe(true);
 });
 it('lets different opponents match either of an artifact creature’s types',()=>{
  const s=setup('ai2'); s.playerBattlefield=[card('Sol Ring','player')];s.aiBattlefield=[card('Grizzly Bears','ai')];s.ai3Battlefield=[card('Forest','ai3')];
  const done=resolve(s); expect(done.playerGraveyard).toHaveLength(1);expect(done.aiGraveyard).toHaveLength(1);expect(done.ai3Battlefield).toHaveLength(1);
  expect(done.ai2Hand).toHaveLength(1);expect(done.ai3Life).toBe(38);expect(done.playerLife).toBe(40);
 });
 it('a human may decline the initial sacrifice without any reward',()=>{
  const s=resolve(human(setup('player'),'player'));expect(s.pendingResolutionChoice.min).toBe(0);
  const done=answerResolutionChoice(s,[]);expect(done.playerHand).toHaveLength(0);expect(done.playerBattlefield).toHaveLength(2);expect(done.stack).toHaveLength(0);
 });
 it('defers opponents’ sacrifices until all choices and preserves the human request and its type snapshot',async()=>{
  let s=setup('ai2');s.playerBattlefield=[card('Sol Ring','player')];s.ai3Battlefield=[card('Grizzly Bears','ai3')];s=resolve(human(s,'player'));
  expect(s.ai3Graveyard).toHaveLength(0);expect(s.pendingResolutionChoice.payload.types).toEqual(['artifact','creature']);
  expect(canRestorePendingRequests(s)).toBe(true);for(const who of SEATS){const view=viewFor(s,who);expect(canRestorePendingRequests(view)).toBe(true);expect(fromView(view,who)).toEqual(s);}
  const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);
  s=answerResolutionChoice(restored.state,[s.playerBattlefield[0].instanceId]);expect(s.playerGraveyard).toHaveLength(1);expect(s.ai3Graveyard).toHaveLength(1);expect(s.ai2Hand).toHaveLength(1);
 });
 it('counts a sacrifice replaced by exile as paid and ignores phased permanents',()=>{
  const s=setup('ai2');s.aiBattlefield=[card('Rest in Peace','ai')];s.playerBattlefield=[card('Sol Ring','player',{phasedOut:true})];
  const done=resolve(s);expect(done.ai2Exile[0].name).toBe('Ornithopter');expect(done.ai2Hand).toHaveLength(3);
 });
});
