import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities,soleModalClause,modalChoiceRange,modalTargetSpecs} from '../abilities';
import {modalSelectionLegal} from '../modalTargets';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {stackCopy} from '../stackCopies';
import {copyTargetSlots,copyTargetPatch} from '../copyTargets';
import {observeTargetEvents} from '../targetEvents';
const name="Klauth's Will";
const setup=(side='ai2',commander=true)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'ManaPool']={R:2,G:1,C:5};
 if(commander)s[side+'Battlefield']=[card('Klauth, Unrivaled Ancient',side,{isCommander:true,enteredAt:1})];
 return s;
};
const action=(side,modes=[0,1],ids=[],x=3)=>({type:'CAST_SPELL',cardId:side+'_'+name,chosenModes:modes,targetCardIds:ids,xValue:x});
const cast=(s,side='ai2',modes=[0,1],ids=[],x=3)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(side,modes,ids,x),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};

describe("Klauth's Will modes, X, and target announcement",()=>{
 it('rejects malformed explicit target records without throwing or spending',()=>{
  const s=setup('ai');s.ai3Battlefield=[card('Sol Ring','ai3')];
  for(const record of [null,{},'bad']){
   const a={...action('ai',[1],['ai3_Sol Ring'],1),modeTargets:[record]};
   expect(validateAiAction(s,a).ok).toBe(false);expect(applyAiAction(s,a).state.aiManaPool).toEqual(s.aiManaPool);
  }
 });
 it('refuses omitted modes in both validation and execution',()=>{
  const s=setup('ai');const a={type:'CAST_SPELL',cardId:'ai_'+name,xValue:2};
  expect(validateAiAction(s,a).ok).toBe(false);expect(applyAiAction(s,a).state.aiManaPool).toEqual(s.aiManaPool);
 });
 it('announces every artifact target and triggers each ward once',()=>{
  let s=setup();s.ai3Battlefield=[card('Bronze Guardian','ai3'),card('Sol Ring','ai3')];
  s=cast(s,'ai2',[1],['ai3_Bronze Guardian','ai3_Sol Ring'],2);expect(s.stack.filter(i=>i.ward)).toHaveLength(2);
  expect(observeTargetEvents(s).stack.filter(i=>i.ward)).toHaveLength(2);
 });
 it('compiles both printed modes with a variable optional target range',()=>{
  const modal=soleModalClause(card(name));expect(modal.confidence).toBe('parsed');expect(modal.bothIfCommander).toBe(true);
  expect(modalTargetSpecs(card(name))).toMatchObject([null,{zone:'battlefield',min:0,max:'X'}]);
 });
 it.each(seats)('%s announces targets across the pod, pays X once, and resolves both effects',side=>{
  let s=setup(side);const others=seats.filter(x=>x!==side);
  s[others[0]+'Battlefield']=[card('Sol Ring',others[0],{enteredAt:2}),creature('ground',{owner:others[0]}),card('Steel Hellkite',others[0])];
  s[others[1]+'Battlefield']=[card('Black Market',others[1],{enteredAt:3})];
  s[others[2]+'Battlefield']=[creature('phased',{owner:others[2],phasedOut:true})];
  const ids=[others[0]+'_Sol Ring',others[1]+'_Black Market'];
  expect(validateAiAction(viewFor(s,side),swapAction(action(side,[1,0],ids,3),side,'ai')).ok).toBe(true);
  s=cast(s,side,[1,0],ids);expect(s.stack).toHaveLength(1);expect(s[side+'ManaPool']).toMatchObject({R:0,G:0,C:2});
  expect(s.stack[0]).toMatchObject({chosenModes:[1,0],targetCardIds:ids,modeTargets:[{mode:1,targetEnteredAt:2},{mode:1,targetEnteredAt:3}],card:{xValue:3}});
  s=resolve(s);expect(s[others[0]+'Battlefield'].map(c=>c.name)).toEqual(['Steel Hellkite']);expect(s[others[1]+'Battlefield']).toEqual([]);
  expect(s[others[2]+'Battlefield'][0].damageMarked||0).toBe(0);expect(s[side+'Battlefield']).toHaveLength(1);
 });
 it.each([[0],[1],[0,1]].map(modes=>({modes})))('can choose $modes with X=0 and no targets',({modes})=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3'),creature('ground')];s=cast(s,'ai2',modes,[],0);expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s.ai3Battlefield).toHaveLength(2);expect(s.ai2ManaPool.C).toBe(5);
 });
 it('resolves untargeted damage when the removal mode chose zero targets',()=>{
  let s=setup();s.ai3Battlefield=[creature('ground')];s=resolve(cast(s));expect(s.ai3Battlefield).toEqual([]);
 });
 it('can target its own artifacts, including an artifact enchantment only once per mode',()=>{
  let s=setup();s.ai2Battlefield.push(card('Sol Ring','ai2',{typeLine:'Artifact Enchantment'}));
  s=resolve(cast(s,'ai2',[1],['ai2_Sol Ring'],1));expect(s.ai2Graveyard.some(c=>c.name==='Sol Ring')).toBe(true);
 });
 it.each([[],[0,1],[1,1],[2],[-1]].map(modes=>({modes})))('refuses an invalid mode selection $modes without spending',({modes})=>{
  const s=setup('ai2',false),next=cast(s,'ai2',modes);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);expect(next.ai2Hand).toHaveLength(1);
 });
 it.each([-1,1.5,'3',NaN])('refuses malformed X=%s even on the untargeted mode',x=>{
  const s=setup(),next=cast(s,'ai2',[0],[],x);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it.each(['duplicate','too many','wrong type','hexproof','shroud','phased'])('refuses %s targets before paying',why=>{
  const s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{[why]:true,phasedOut:why==='phased'}),creature('ground')];
  const ids=why==='wrong type'?['ground']:why==='duplicate'?['ai3_Sol Ring','ai3_Sol Ring']:['ai3_Sol Ring'];
  const x=why==='too many'?0:2,a=action('ai2',[1],ids,x);
  expect(validateAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).ok).toBe(false);
  const next=cast(s,'ai2',[1],ids,x);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('does not lower X below the announced number of targets or spend mana',()=>{
  const s=setup();s.ai2ManaPool={R:2,G:1};s.ai3Battlefield=[card('Sol Ring','ai3')];
  const next=cast(s,'ai2',[1],['ai3_Sol Ring'],5);expect(next.stack).toEqual([]);expect(next.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('ignores phased commanders but permits a commander controlled by a different owner',()=>{
  const s=setup(),modal=soleModalClause(card(name));s.ai2Battlefield[0].phasedOut=true;
  expect(modalChoiceRange(modal,s,'ai2').max).toBe(1);s.ai2Battlefield[0]={...s.ai2Battlefield[0],phasedOut:false,owner:'ai3'};
  expect(modalChoiceRange(modal,s,'ai2').max).toBe(2);
 });
 it('keeps both announced modes after the commander leaves',()=>{
  let s=setup();s.ai3Battlefield=[creature('ground')];s=cast(s);s.ai2Battlefield=[];s=resolve(s);expect(s.ai3Battlefield).toEqual([]);
 });
 it('does not advertise variable-target modal abilities as served',()=>{
  const c={name:'Synthetic modal artifact',typeLine:'Artifact',rulesText:'{T}: Choose one —\n• Destroy up to X target artifacts and/or enchantments.\n• Draw a card.'};
  expect(compileAbilities(c).some(a=>a.confidence==='unparsed')).toBe(true);
 });
});

describe("Klauth's Will resolution",()=>{
 it('copies both chosen targets and X without recasting or requiring a commander',()=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{enteredAt:2}),card('Black Market','ai3',{enteredAt:3})];
  s=cast(s,'ai2',[1],['ai3_Sol Ring','ai3_Black Market'],2);const original=s.stack[0];
  const copy=stackCopy(original,'player','copy');expect(copyTargetSlots(copy).map(t=>t.id)).toEqual(original.targetCardIds);
  s=resolve({...s,stack:[original,copy]});expect(s.ai3Battlefield).toEqual([]);expect(s.playerGraveyard).toEqual([]);expect(s.stack).toHaveLength(1);
 });
 it('preserves target count and mode assignment when copying with changed targets',()=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{enteredAt:2}),card('Black Market','ai3',{enteredAt:3})];
  s.aiBattlefield=[card('Sol Ring','ai',{enteredAt:4}),card('Black Market','ai',{enteredAt:5})];
  s=cast(s,'ai2',[1],['ai3_Sol Ring','ai3_Black Market'],2);const original=s.stack[0],ids=['ai_Sol Ring','ai_Black Market'];
  const patch=copyTargetPatch(original,ids,s);expect(patch.modeTargets).toEqual([{mode:1,targetId:ids[0],targetEnteredAt:4},{mode:1,targetId:ids[1],targetEnteredAt:5}]);
  s=resolve({...s,stack:[original,stackCopy(original,'player','copy',patch)]});expect(s.aiBattlefield).toEqual([]);expect(s.ai3Battlefield).toHaveLength(2);
 });
 it('retains the identity of unchanged copied targets even if the card has re-entered',()=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{enteredAt:2})];s=cast(s,'ai2',[1],['ai3_Sol Ring'],1);const original=s.stack[0];
  s.ai3Battlefield=s.ai3Battlefield.map(c=>({...c,enteredAt:9}));const patch=copyTargetPatch(original,original.targetCardIds,s);
  expect(patch.modeTargets[0].targetEnteredAt).toBe(2);s=resolve({...s,stack:[stackCopy(original,'player','copy',patch)]});expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('creates no invented target for a copy of a zero-target removal mode',()=>{
  const original=cast(setup(),'ai2',[1],[],3).stack[0];expect(copyTargetSlots(original)).toEqual([]);expect(copyTargetPatch(original,[]).modeTargets).toEqual([]);
 });
 it.each(['left','new object','type','hexproof'])('fizzles the entire spell when its only target is illegal: %s',why=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{enteredAt:2}),creature('ground')];s=cast(s,'ai2',[0,1],['ai3_Sol Ring']);
  s.ai3Battlefield=s.ai3Battlefield.map(c=>c.name==='Sol Ring'?{...c,...(why==='new object'?{enteredAt:9}:why==='type'?{typeLine:'Land'}:why==='hexproof'?{hexproof:true}:{})}:c);
  if(why==='left')s.ai3Battlefield=s.ai3Battlefield.filter(c=>c.name!=='Sol Ring');
  s=resolve(s);expect(s.ai3Battlefield.some(c=>c.name==='ground')).toBe(true);expect(s.ai3Battlefield.find(c=>c.name==='ground').damageMarked||0).toBe(0);
 });
 it('ignores an illegal target while damaging creatures and destroying the other legal target',()=>{
  let s=setup();s.ai3Battlefield=[card('Sol Ring','ai3'),creature('ground')];s.aiBattlefield=[card('Black Market','ai')];
  s=cast(s,'ai2',[0,1],['ai3_Sol Ring','ai_Black Market']);s.ai3Battlefield=s.ai3Battlefield.filter(c=>c.name!=='Sol Ring');
  s=resolve(s);expect(s.aiBattlefield).toEqual([]);expect(s.ai3Battlefield).toEqual([]);
 });
 it.each([[0,1],[1,0]].map(modes=>({modes})))('resolves printed order with no state actions between modes for $modes',({modes})=>{
  let s=setup();s.ai3Battlefield=[card('Steel Hellkite','ai3',{keywords:[],rulesText:'',power:'2',toughness:'2',regenerationShields:1})];
  s=resolve(cast(s,'ai2',modes,['ai3_Steel Hellkite'],3));
  expect(s.ai3Battlefield[0]).toMatchObject({regenerationShields:0,tapped:true,damageMarked:0});
 });
 it('preserves modes, targets, and X in JSON and every seat view',()=>{
  const s=setup();s.ai3Battlefield=[card('Sol Ring','ai3',{enteredAt:4})];const stacked=cast(s,'ai2',[1],['ai3_Sol Ring'],1);
  for(const seat of seats){const restored=JSON.parse(JSON.stringify(fromView(viewFor(stacked,seat),seat)));expect(restored.stack).toEqual(stacked.stack);expect(resolve(restored).ai3Battlefield).toEqual([]);}
 });
 it('does not resolve effects when countered',()=>{
  let s=setup();s.ai3Battlefield=[creature('ground')];s=cast(s);s.stack[0].countered=true;s=resolve(s);expect(s.ai3Battlefield).toHaveLength(1);
 });
 it('validates explicit records across a targeted fixed mode and an X mode',()=>{
  const spell={name:'Synthetic modal removal',typeLine:'Instant',rulesText:'Choose one or more —\n• Destroy target creature.\n• Destroy up to X target artifacts and/or enchantments.'};
  const s=setup();s.ai3Battlefield=[card('Steel Hellkite','ai3')];const id='ai3_Steel Hellkite';
  expect(modalSelectionLegal(s,spell,'ai2',[0,1],[id,id],{xValue:1,modeTargets:[{mode:0,targetId:id},{mode:1,targetId:id}]})).toBe(true);
 });
 it('Practice Mode chooses an affordable removal mode and multiple opposing targets',()=>{
  const s=setup('ai',false);s.ai3Battlefield=[card('Sol Ring','ai3'),card('Black Market','ai3')];
  const a=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(a).toMatchObject({chosenModes:[1],xValue:5});expect(a.targetCardIds).toHaveLength(2);expect(validateAiAction(s,a).ok).toBe(true);
 });
 it('Practice Mode holds a self-harming damage mode with no useful removal targets',()=>{
  const s=setup('ai',false);s.aiBattlefield=[creature('own',{owner:'ai'})];
  expect(generateDummyActions(s).actions.some(a=>a.type==='CAST_SPELL')).toBe(false);
 });
});
