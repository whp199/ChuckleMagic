import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {effectiveCost} from '../statics';
import {parseManaCost} from '../../services/rules';
const setup=(side='ai',name='Hex')=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={C:10,B:4,W:4};
 for(const who of seats)s[who+'Battlefield']=[creature(who+'_a',{owner:who}),creature(who+'_b',{owner:who})];return s;
};
const cast=(s,side,name,ids)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,targetCardIds:ids},side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const targets=side=>seats.filter(x=>x!==side).flatMap(x=>[x+'_a',x+'_b']);
describe('announced multiple spell targets',()=>{
 it.each(seats)('%s casts Hex at exactly six creatures across the other seats',side=>{
  const s=setup(side),paid=cast(s,side,'Hex',targets(side));expect(paid.stack).toHaveLength(1);expect(paid.stack[0].targetCardIds).toEqual(targets(side));
  const done=resolve(paid);expect(done[side+'Battlefield']).toHaveLength(2);for(const who of seats.filter(x=>x!==side))expect(done[who+'Battlefield']).toEqual([]);
 });
 it.each(['few','many','duplicate','missing','shroud','wrong type'])('refuses %s targets before spending mana',reason=>{
  const s=setup(),ids=targets('ai');
  if(reason==='few')ids.pop();if(reason==='many')ids.push('ai_a');if(reason==='duplicate')ids[1]=ids[0];if(reason==='missing')ids[0]='gone';
  if(reason==='shroud')s.playerBattlefield[0].shroud=true;if(reason==='wrong type')s.playerBattlefield[0].typeLine='Artifact';
  const done=cast(s,'ai','Hex',ids);expect(done.stack).toEqual([]);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.aiHand).toEqual(s.aiHand);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:'ai_Hex',targetCardIds:ids}).ok).toBe(false);
 });
 it('resolves the remaining targets after one disappears, and respects indestructible',()=>{
  let s=cast(setup(),'ai','Hex',targets('ai'));
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'player_a',to:'exile'}],'player');s.ai3Battlefield[0]={...s.ai3Battlefield[0],indestructible:true};
  const done=resolve(s);expect(done.ai3Battlefield.map(c=>c.instanceId)).toEqual(['ai3_a']);expect(done.ai2Battlefield).toEqual([]);expect(done.playerBattlefield).toEqual([]);
 });
 it('reduces Curtains’ Call by each live opponent and chooses two targets in practice mode',()=>{
  const s=setup('ai',"Curtains' Call"),source=s.aiHand[0];
  expect(effectiveCost(source,parseManaCost(source.manaCost),s,'ai')).toMatchObject({generic:2,pips:{B:1}});
  s.aiManaPool={C:2,B:1};const action=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(action.targetCardIds).toHaveLength(2);
  const paid=cast(s,'ai',source.name,action.targetCardIds);expect(paid.stack).toHaveLength(1);expect(paid.aiManaPool).toMatchObject({C:0,B:0});
  const departed={...s,seats:{...s.seats,ai3:{...s.seats.ai3,eliminated:{reason:'conceded'}}}};
  expect(effectiveCost(source,parseManaCost(source.manaCost),departed,'ai').generic).toBe(3);
 });
 it('fizzles if all chosen creatures become illegal',()=>{
  let s=cast(setup('ai',"Curtains' Call"),'ai',"Curtains' Call",['player_a','ai3_a']);
  s.playerBattlefield[0]={...s.playerBattlefield[0],shroud:true};s.ai3Battlefield[0]={...s.ai3Battlefield[0],typeLine:'Artifact'};
  const done=resolve(s);expect(done.playerBattlefield).toHaveLength(2);expect(done.ai3Battlefield).toHaveLength(2);expect(done.logHistory.some(x=>x.includes('no legal targets'))).toBe(true);
 });
 it.each(['main1','main2','upkeep','opponent main'])('Return to Dust uses its cast timing during %s',phase=>{
  const s=setup('ai','Return to Dust');s.playerBattlefield=[card('Sol Ring','player')];s.ai3Battlefield=[card('Black Market','ai3')];
  s.currentPhase=phase==='opponent main'?'main1':phase;if(phase==='opponent main')s.activePlayer='ai3';
  const ids=['player_Sol Ring','ai3_Black Market'],ownMain=phase==='main1'||phase==='main2';
  const paid=cast(s,'ai','Return to Dust',ids);expect(paid.stack.length).toBe(ownMain?1:0);
  const legal=ownMain?paid:cast(s,'ai','Return to Dust',ids.slice(0,1));expect(legal.stack).toHaveLength(1);
  // Resolution occurs later; its bonus is fixed by when the spell was cast.
  legal.currentPhase='upkeep';const done=resolve(legal);
  expect(done.playerExile.map(c=>c.name)).toEqual(['Sol Ring']);expect(done.ai3Exile.map(c=>c.name)).toEqual(ownMain?['Black Market']:[]);
 });
 it('allows only the first Return to Dust target in a main phase, and keeps the optional second if the first leaves',()=>{
  const s=setup('ai','Return to Dust');s.playerBattlefield=[card('Sol Ring','player')];s.ai3Battlefield=[card('Black Market','ai3')];
  expect(resolve(cast(s,'ai','Return to Dust',['player_Sol Ring'])).ai3Battlefield).toHaveLength(1);
  const paid=cast(s,'ai','Return to Dust',['player_Sol Ring','ai3_Black Market']);
  const removed=applyMutations(paid,[{type:'MOVE_CARD',cardId:'player_Sol Ring',to:'hand'}],'player');
  expect(resolve(removed).ai3Exile.map(c=>c.name)).toEqual(['Black Market']);
 });
});
