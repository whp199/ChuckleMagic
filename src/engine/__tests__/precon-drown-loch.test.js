import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem, legalTargetsForSpec } from '../resolution';
import { modalTargetSpecs, soleModalClause } from '../abilities';
import { applyMutations } from '../mutations';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyResponse } from '../../services/dummyAi';

const graves = (side, n) => Array.from({length:n},(_,i)=>card('Forest',side,{instanceId:`${side}_grave_${i}`}));
const setup = (side='ai2') => {
  const s=podState();s.priorityPlayer=side;s[side+'Hand']=[card('Drown in the Loch',side)];s[side+'ManaPool']={U:1,B:1};return s;
};
const action = (side,mode,id) => ({type:'CAST_SPELL',cardId:side+'_Drown in the Loch',chosenModes:[mode],targetCardIds:[id]});
const cast = (s,side,mode,id) => fromView(applyAiAction(viewFor(s,side),swapAction(action(side,mode,id),side,'ai')).state,side);
const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe('Drown in the Loch',()=>{
 it.each(seats)('%s counters a spell at the target controller’s graveyard threshold',side=>{
  const opp=seats.find(x=>x!==side);let s=setup(side);s.activePlayer=opp;s[opp+'Graveyard']=graves(opp,2);
  s.stack=[{instanceId:'target_spell',controller:opp,card:card('Explore',opp)}];
  const check=validateAiAction(viewFor(s,side),swapAction(action(side,0,'target_spell'),side,'ai'));expect(check.ok).toBe(true);
  s=cast(s,side,0,'target_spell');expect(s.stack).toHaveLength(2);expect(s[side+'ManaPool']).toMatchObject({U:0,B:0});
  s=resolve(s);expect(s.stack).toHaveLength(0);expect(s[side+'Graveyard'][0].name).toBe('Drown in the Loch');
  expect(s[opp+'Graveyard'].at(-1).name).toBe('Explore');
 });
 it.each(seats)('%s destroys a creature at its controller’s graveyard threshold',side=>{
  const opp=seats.find(x=>x!==side);let s=setup(side);s[opp+'Graveyard']=graves(opp,4);s[opp+'Battlefield']=[card('Anger',opp)];
  s=cast(s,side,1,opp+'_Anger');expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(s[opp+'Battlefield']).toHaveLength(0);expect(s[opp+'Graveyard'].at(-1).name).toBe('Anger');
 });
 it('compiles exactly two modes with distinct stack and battlefield targets',()=>{
  expect(soleModalClause(card('Drown in the Loch')).modes).toHaveLength(2);
  const specs=modalTargetSpecs(card('Drown in the Loch'));expect(specs[0].zone).toBe('stack');expect(specs[1].zone).toBe('battlefield');
 });
 it.each([0,1])('mode %s refuses insufficient graveyard size before spending mana',mode=>{
  const s=setup();s.ai3Graveyard=graves('ai3',1);s.ai3Battlefield=[card('Anger','ai3')];
  s.stack=[{instanceId:'target_spell',controller:'ai3',card:card('Explore','ai3')}];
  const id=mode===0?'target_spell':'ai3_Anger';
  expect(validateAiAction(viewFor(s,'ai2'),swapAction(action('ai2',mode,id),'ai2','ai')).ok).toBe(false);
  const next=cast(s,'ai2',mode,id);expect(next.ai2ManaPool).toEqual({U:1,B:1});expect(next.ai2Hand).toHaveLength(1);
 });
 it.each([0,1])('mode %s rechecks the size after cards leave the target controller’s graveyard',mode=>{
  let s=setup();s.ai3Graveyard=graves('ai3',4);s.ai3Battlefield=[card('Anger','ai3')];
  s.stack=mode===0?[{instanceId:'target_spell',controller:'ai3',card:card('Explore','ai3')}]:[];
  s=cast(s,'ai2',mode,mode===0?'target_spell':'ai3_Anger');
  s=applyMutations(s,[0,1,2].map(i=>({type:'MOVE_CARD',cardId:`ai3_grave_${i}`,to:'exile'})),'ai3');s=resolve(s);
  if(mode===0)expect(s.stack[0].countered).not.toBe(true);else expect(s.ai3Battlefield).toHaveLength(1);
  expect(s.ai2Graveyard.at(-1).name).toBe('Drown in the Loch');
 });
 it('uses a stolen creature’s controller, and puts the destroyed card in its owner’s graveyard',()=>{
  let s=setup();s.ai3Battlefield=[card('Anger','ai')];s.ai3Graveyard=graves('ai3',4);
  s=resolve(cast(s,'ai2',1,'ai_Anger'));expect(s.aiGraveyard[0].name).toBe('Anger');expect(s.ai3Graveyard).toHaveLength(4);
 });
 it('a control change can invalidate the destruction mode on resolution',()=>{
  let s=setup();s.ai3Battlefield=[card('Anger','ai3')];s.ai3Graveyard=graves('ai3',4);
  s=cast(s,'ai2',1,'ai3_Anger');s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai3_Anger',controller:'ai'}],'ai');
  s=resolve(s);expect(s.aiBattlefield[0].name).toBe('Anger');
 });
 it('counts X for a spell on the stack and zero for a creature token on the battlefield',()=>{
  const s=setup();s.ai3Graveyard=graves('ai3',4);
  s.stack=[{instanceId:'x_spell',controller:'ai3',card:card('Magmaquake','ai3',{xValue:3})}];
  const specs=modalTargetSpecs(card('Drown in the Loch'));
  expect(legalTargetsForSpec(s,specs[0],card('Drown in the Loch'),'ai2')).toHaveLength(0);
  s.ai3Graveyard.push(card('Swamp','ai3'));expect(legalTargetsForSpec(s,specs[0],card('Drown in the Loch'),'ai2')).toHaveLength(1);
  s.ai3Graveyard=[];s.ai3Battlefield=[{instanceId:'ai3_token',name:'Bear',typeLine:'Token Creature — Bear',power:2,toughness:2,isToken:true,cmc:0}];
  expect(legalTargetsForSpec(s,specs[1],card('Drown in the Loch'),'ai2')).toHaveLength(1);
 });
 it('preserves hexproof, indestructible, and regeneration rules on the destroy mode',()=>{
  const s=setup();s.ai3Graveyard=graves('ai3',4);s.ai3Battlefield=[card('Anger','ai3',{hexproof:true})];
  expect(cast(s,'ai2',1,'ai3_Anger').stack).toHaveLength(0);
  s.ai3Battlefield=[card('Anger','ai3',{indestructible:true})];expect(resolve(cast(s,'ai2',1,'ai3_Anger')).ai3Battlefield).toHaveLength(1);
  s.ai3Battlefield=[card('Anger','ai3',{regenerationShields:1})];
  const regenerated=resolve(cast(s,'ai2',1,'ai3_Anger'));expect(regenerated.ai3Battlefield[0].tapped).toBe(true);
 });
 it('practice responses choose the counter mode and obey its threshold',()=>{
  const s=setup('ai');s.activePlayer='ai3';s.ai3Graveyard=graves('ai3',2);
  s.stack=[{instanceId:'target_spell',controller:'ai3',card:card('Explore','ai3')}];
  const proposed=generateDummyResponse(s).actions.find(a=>a.type==='CAST_SPELL');
  expect(proposed).toMatchObject({chosenModes:[0],targetCardIds:['target_spell']});expect(validateAiAction(s,proposed).ok).toBe(true);
  s.ai3Graveyard=[];expect(generateDummyResponse(s).actions.some(a=>a.type==='CAST_SPELL')).toBe(false);
 });
});
