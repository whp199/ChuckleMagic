import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { modalTargetSpecs } from '../abilities';
import { applyMutations } from '../mutations';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyResponse } from '../../services/dummyAi';

const setup = (side='ai2') => {
  const s=podState(); s.activePlayer=side; s.priorityPlayer=side;
  s[side+'Hand']=[card('Return to Nature',side)];s[side+'ManaPool']={G:2};return s;
};
const action = (side,mode,id) => ({type:'CAST_SPELL',cardId:side+'_Return to Nature',chosenModes:[mode],targetCardIds:[id]});
const cast = (s,side,mode,id) => fromView(applyAiAction(viewFor(s,side),swapAction(action(side,mode,id),side,'ai')).state,side);
const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe('Return to Nature modal zones',()=>{
 for(const [mode,name,zone] of [[0,'Sol Ring','Battlefield'],[1,'Black Market','Battlefield'],[2,'Forest','Graveyard']]){
  it.each(seats)(`%s resolves mode ${mode} in its printed zone`,side=>{
   const opp=seats.find(x=>x!==side);let s=setup(side);s[opp+zone]=[card(name,opp)];
   expect(validateAiAction(viewFor(s,side),swapAction(action(side,mode,opp+'_'+name),side,'ai')).ok).toBe(true);
   s=cast(s,side,mode,opp+'_'+name);expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool'].G).toBe(0);
   s=resolve(s);expect(s[opp+zone]).toHaveLength(0);expect(s[opp+(mode===2?'Exile':'Graveyard')][0].name).toBe(name);
   expect(s[side+'Graveyard'].at(-1).name).toBe('Return to Nature');
  });
 }
 it.each(['Battlefield','Hand','Exile'])('refuses a %s card for the graveyard mode before paying',zone=>{
  const s=setup();s['ai3'+zone]=[card('Anger','ai3')];
  expect(validateAiAction(viewFor(s,'ai2'),swapAction(action('ai2',2,'ai3_Anger'),'ai2','ai')).ok).toBe(false);
  const next=cast(s,'ai2',2,'ai3_Anger');expect(next.ai2ManaPool).toEqual({G:2});expect(next.ai2Hand).toHaveLength(1);
 });
 it('can exile its own graveyard card and ignores battlefield-only protection in graveyards',()=>{
  let s=setup();s.ai2Graveyard=[card('Vexilus Praetor','ai2',{shroud:true,hexproof:true})];
  s=resolve(cast(s,'ai2',2,'ai2_Vexilus Praetor'));expect(s.ai2Exile[0].name).toBe('Vexilus Praetor');
 });
 it('does not follow a graveyard target that moved to another zone',()=>{
  let s=setup();s.ai3Graveyard=[card('Anger','ai3')];s=cast(s,'ai2',2,'ai3_Anger');
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Anger',to:'hand'}],'ai3');s=resolve(s);
  expect(s.ai3Hand[0].name).toBe('Anger');expect(s.ai3Exile).toHaveLength(0);
 });
 it('does not substitute the other mode when a targeted artifact stops being an artifact',()=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3')];s=cast(s,'ai2',0,'ai3_Sol Ring');
  s.ai3Battlefield[0]={...s.ai3Battlefield[0],typeLine:'Enchantment'};s=resolve(s);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('practice responses exile an opponent’s announced graveyard target',()=>{
  const s=setup('ai');s.activePlayer='ai3';s.ai3Graveyard=[card('Anger','ai3')];
  s.stack=[{instanceId:'feldon_ability',controller:'ai3',card:{isAbility:true,name:'Feldon ability'},targetCardId:'ai3_Anger'}];
  const a=generateDummyResponse(s).actions[0];expect(a).toMatchObject({chosenModes:[2],targetCardIds:['ai3_Anger']});
  expect(validateAiAction(s,a).ok).toBe(true);
 });
 it('declares a graveyard zone only on the third mode',()=>{
  expect(modalTargetSpecs(card('Return to Nature')).map(s=>s.zone)).toEqual(['battlefield','battlefield','graveyard']);
 });
});

describe('separate occurrences of target on modal spells',()=>{
 const spell=()=>({instanceId:'ai2_modal',owner:'ai2',name:'Casualties of War',typeLine:'Sorcery',manaCost:'{2}{B}{B}{G}{G}',
  rulesText:'Choose one or more —\n• Destroy target artifact.\n• Destroy target creature.\n• Destroy target enchantment.\n• Destroy target land.\n• Destroy target planeswalker.'});
 it.each([0,1,2])('two chosen destruction modes consume %s regeneration shields independently',shields=>{
  let s=podState();s.ai2Hand=[spell()];s.ai2ManaPool={B:2,G:2,C:2};
  s.ai3Battlefield=[card('Triplicate Titan','ai3',{regenerationShields:shields})];
  const a={type:'CAST_SPELL',cardId:'ai2_modal',chosenModes:[0,1],targetCardIds:['ai3_Triplicate Titan','ai3_Triplicate Titan']};
  expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(true);
  s=fromView(applyAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).state,'ai2');expect(s.stack).toHaveLength(1);s=resolve(s);
  expect(s.ai3Battlefield.some(c=>c.name==='Triplicate Titan')).toBe(shields===2);
  if(shields===2)expect(s.ai3Battlefield[0].regenerationShields).toBe(0);
 });
});
