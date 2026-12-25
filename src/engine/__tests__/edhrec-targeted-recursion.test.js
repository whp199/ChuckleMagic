import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-targeted-recursion.json';
import {compiledSpellEffects,compiledSpellTargetSpec,handActivatableAbilities} from '../abilities';
import {pushSpellToStack} from '../events';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {zoneTargetCandidates,rememberGraveyardTarget} from '../zoneTargets';
import {copyTargetPatch} from '../copyTargets';
import {stackCopy} from '../stackCopies';
import {viewFor,fromView,swapAction} from '../mirror';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {fourSeatState,bear,basic,spellItem} from './deckd.fixture';
const card=(name,owner='ai2')=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name});
const cast=(s,spell,target,extra={})=>pushSpellToStack(s,{...spellItem(spell,spell.owner),targetCardId:target.instanceId,...extra}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],'ai2');

describe('announced graveyard spell returns',()=>{
 for(const seat of ['player','ai','ai2','ai3'])for(const name of ['Noxious Revival','Unearth'])it(seat+' pays and casts '+name+' with an announced target',()=>{
  const spell=card(name,seat),target=bear(seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Hand']:[spell],[seat+'Graveyard']:[target],
   [seat+'ManaPool']:name==='Unearth'?{B:1}:{}});
  const action=swapAction({type:'CAST_SPELL',cardId:spell.instanceId,targetCardId:target.instanceId},seat,'ai'),view=viewFor(s,seat);
  expect(validateAiAction(view,action).ok).toBe(true);
  const paid=fromView(applyAiAction(view,action,{}).state,seat);expect(paid.stack).toHaveLength(1);expect(paid[seat+'Hand']).toEqual([]);
  expect(paid[seat+'Life']).toBe(name==='Noxious Revival'?38:40);expect(resolve(paid)[seat+(name==='Unearth'?'Battlefield':'Library')][0].instanceId).toBe(target.instanceId);
 });
 for(const seat of ['player','ai','ai2','ai3'])it('Noxious Revival returns a card from '+seat+' to its owner’s library top',()=>{
  const target=bear(seat),spell=card('Noxious Revival');const state=fourSeatState({[seat+'Graveyard']:[target],[seat+'Library']:[basic(seat,'land','Forest','G')]});
  const pending=cast(state,spell,target);expect(pending.stack[0].targetGraveyardObjectId).toBeTruthy();
  for(const view of state.turnOrder)expect(fromView(viewFor(pending,view),view)).toEqual(pending);
  const s=resolve(pending);expect(s[seat+'Library'].map(c=>c.instanceId)).toEqual([target.instanceId,seat+'_land']);
  expect(s.ai2Graveyard.some(c=>c.name===spell.name)).toBe(true);expect(s[seat+'Battlefield']).toEqual([]);
 });
 it('Noxious Revival can target every card type in all live graveyards',()=>{
  const spell=card('Noxious Revival'),s=fourSeatState({playerGraveyard:[card('Unearth'),basic('player','land','Forest','G')],ai3Graveyard:[bear('ai3')]});
  expect(zoneTargetCandidates(s,compiledSpellTargetSpec(spell),'ai2')).toHaveLength(3);
 });
 it('Unearth offers only its controller’s creature cards of mana value at most three, treating X as zero',()=>{
  const spell=card('Unearth'),small=bear('ai2','small'),large=bear('ai2','large',{manaCost:'{4}{G}',cmc:5}),variable=bear('ai2','variable',{manaCost:'{X}{G}',cmc:1,xValue:10});
  const s=fourSeatState({ai2Graveyard:[small,large,variable,basic('ai2','land','Forest','G')],aiGraveyard:[bear('ai')]});
  expect(zoneTargetCandidates(s,compiledSpellTargetSpec(spell),'ai2').map(c=>c.instanceId)).toEqual([small.instanceId,variable.instanceId]);
  expect(resolve(cast(s,spell,variable)).ai2Battlefield[0].instanceId).toBe(variable.instanceId);
  expect(handActivatableAbilities(spell).some(a=>a.keyword==='cycling')).toBe(true);
 });
 for(const name of ['Noxious Revival','Unearth'])for(const response of ['exile','left and returned','counter'])it(name+' does not repick after '+response,()=>{
  const target=bear('ai2'),spell=card(name);let s=cast(fourSeatState({ai2Graveyard:[target]}),spell,target);
  if(response==='counter')s.stack[0].countered=true;
  else{s=move(s,target.instanceId,'exile');if(response==='left and returned')s=move(s,target.instanceId,'graveyard');}
  s=resolve(s);expect(s.ai2Battlefield).toEqual([]);expect(s.ai2Library).toEqual([]);expect(s.stack).toEqual([]);expect(s.ai2Graveyard.some(c=>c.name===name)).toBe(true);
 });
 it('a retargeted spell copy uses the new graveyard identity and disappears after resolving',()=>{
  const spell=card('Noxious Revival'),one=bear('ai2','one'),two=bear('ai3','two');
  let s=cast(fourSeatState({ai2Graveyard:[one],ai3Graveyard:[two]}),spell,one),original=s.stack[0];
  s=rememberGraveyardTarget(s,two.instanceId,'copy').state;s.stack.push(stackCopy(original,'ai','copy',copyTargetPatch(original,[two.instanceId],s)));
  s=resolve(resolve(s));expect(s.ai3Library[0].instanceId).toBe(two.instanceId);expect(s.ai2Library[0].instanceId).toBe(one.instanceId);expect(s.aiGraveyard).toEqual([]);
 });
 it('flashback disposal is preserved when the targeted return resolves',()=>{
  const spell=card('Noxious Revival'),target=bear('ai2');const s=resolve(cast(fourSeatState({ai2Graveyard:[target]}),spell,target,{exileOnResolve:true}));
  expect(s.ai2Exile.map(c=>c.name)).toEqual(['Noxious Revival']);expect(s.ai2Graveyard).toEqual([]);
 });
 it('an unknown additional instruction refuses the whole spell',()=>{
  expect(compiledSpellEffects({...card('Noxious Revival'),rulesText:card('Noxious Revival').rulesText+'\nChoose a dimension.'})).toEqual([]);
 });
});
