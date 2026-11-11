import {describe,it,expect} from 'vitest';
import {fourSeatState,SEATS,human,perm,handCard,abilityItem} from './deckd.fixture';
import {compileAbilities} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {extraVillainousChoices} from '../villainousRepeat';
import {staticClauseServed} from '../statics';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
import {viewFor,fromView} from '../mirror';

const valeyard=(seat,id='valeyard',extra={})=>perm(seat,id,'The Valeyard','Legendary Creature — Time Lord Noble',{
 power:'4',toughness:'5',rulesText:'If an opponent would face a villainous choice, they face that choice an additional time. (They can make the same or different choices.)\nWhile voting, you may vote an additional time.',...extra});
const setup=seat=>{
 const egg=perm(seat,'egg','Dr. Eggman','Legendary Creature — Human Scientist',{power:'4',toughness:'4',rulesText:'Flying\nAt the beginning of your end step, draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.'});
 const item=abilityItem(egg,compileAbilities(egg).find(a=>a.kind==='triggered'),seat);
 item.card.isTrigger=true;item.isTrigger=true;item.triggerContext={eventType:'endStep'};
 const s=fourSeatState({activePlayer:seat,stack:[item],[seat+'Battlefield']:[egg,valeyard(seat)],[seat+'Library']:[handCard(seat,'draw')]});
 for(const side of SEATS)s[side+'Hand']=[0,1,2,3].map(n=>handCard(side,String(n)));
 return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const save=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);for(const side of SEATS){const v=viewFor(r.state,side);expect(fromView(v,side)).toEqual(r.state);expect(canRestorePendingRequests(v),JSON.stringify({side,req:v.pendingResolutionChoice})).toBe(true);}return r.state;};
describe('the local pod’s Valeyard replacement',()=>{
 it.each(SEATS)('%s gives each rival two complete choices and draws only once',seat=>{
  const s=resolve(setup(seat));expect(s[seat+'Hand']).toHaveLength(5);expect(s.stack).toEqual([]);
  for(const side of SEATS.filter(x=>x!==seat)){expect(s[side+'Hand']).toHaveLength(2);expect(s[side+'Graveyard']).toHaveLength(2);}
  const choices=s.logHistory.filter(l=>l.includes('faces the villainous choice'));
  expect(choices).toHaveLength(6);for(let i=0;i<6;i+=2)expect(choices[i]).toBe(choices[i+1]);
 });
 it('counts different controllers and ignores phased sources; the voting line is the vote\'s to serve (EDHREC cluster 539, engine/polls.js)',()=>{
  const s=setup('player');s.aiBattlefield=[valeyard('ai')];s.ai2Battlefield=[valeyard('ai2','phased',{phasedOut:true})];
  expect(extraVillainousChoices(s,'ai3')).toBe(2);expect(extraVillainousChoices(s,'ai')).toBe(1);
  const n=resolve(s);expect(n.ai3Hand).toHaveLength(1);expect(n.aiHand).toHaveLength(2);
  expect(staticClauseServed(valeyard('player'),valeyard('player').rulesText.split('\n')[0])).toBe(true);
  expect(staticClauseServed(valeyard('player'),'While voting, you may vote an additional time.')).toBe(true);
 });
 it('a human can choose different options on the two repetitions, saving between them',async()=>{
  let s=resolve(human(setup('ai3'),'player'));
  expect(s.ai3Hand).toHaveLength(5);expect(s.pendingResolutionChoice.kind).toBe('options');
  s=answerResolutionChoice(await save(s),0);
  expect(s.pendingResolutionChoice.kind).toBe('cards');
  s=answerResolutionChoice(await save(s),['player_0']);
  expect(s.playerGraveyard).toHaveLength(1);expect(s.pendingResolutionChoice.kind).toBe('options');
  s=answerResolutionChoice(await save(s),1);
  expect(s.playerHand).toHaveLength(3);expect(s.aiHand).toHaveLength(2);expect(s.ai2Hand).toHaveLength(2);
  expect(s.ai3Hand).toHaveLength(5);expect(s.stack).toEqual([]);expect(s.pendingResolutionChoice).toBeFalsy();
 });
 it('a controller can choose a card drawn by the prefix to put from hand',async()=>{
  let s=human(human(setup('ai3'),'player'),'ai3');
  s.ai3Library=[perm('ai3','robot','Steel Overseer','Artifact Creature — Construct',{power:'1',toughness:'1'})];
  s=answerResolutionChoice(resolve(s),1);
  expect(s.pendingResolutionChoice.who).toBe('ai3');expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['ai3_robot']);
  s=answerResolutionChoice(await save(s),['ai3_robot']);
  expect(s.ai3Battlefield.some(c=>c.instanceId==='ai3_robot')).toBe(true);
  s=answerResolutionChoice(s,1);expect(s.stack).toEqual([]);
 });
});
