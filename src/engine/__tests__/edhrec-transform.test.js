import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-transform.json';
import {fourSeatState,SEATS,bear} from './deckd.fixture';
import {emitEvent} from '../events';
import {applyMutations,applyCloneOnto} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {generateDummyActions} from '../../services/dummyAi';
import {compileAbilities,manuallyActivatedAbilities} from '../abilities';
import {transformFace,transformPermanent,canTransform,withTransformCopyExceptions} from '../transform';
import {restoreModalFront} from '../modalFaces';
import {tokenCopySpec} from '../tokens';
import {stripUntilEndOfTurn} from '../temporary';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {hasKeyword,parseManaCost,solveManaPayment} from '../../services/rules';
import {toScenario,loadScenario} from '../../services/scenario';
const rites=fixture.cards[0].name,etali=fixture.cards[1].name;
const card=(name=rites,side='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_source',owner:side,enteredAt:1,tapped:false,counters:{},...over});
const army=(side,n=4)=>Array.from({length:n},(_,i)=>bear(side,'body'+i));
const setup=(side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(rites,side),...army(side)],...over});
const end=(s,side=s.activePlayer)=>emitEvent({...s,activePlayer:side,currentPhase:'end'},{type:'endStep',controller:side},{forceStackTriggers:true}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer,{forceStackTriggers:true});
const capture=async s=>(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;
const act=(s,action,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);

describe('transformation keeps a permanent in place',()=>{
 it.each(SEATS)('%s transforms Rites at end step and uses Itlimoc’s current creature count for mana',side=>{
  const s=setup(side),pending=end(s);expect(pending.stack).toHaveLength(1);expect(pending[side+'Battlefield'][0].name).toBe(rites);
  const done=resolve(pending),land=done[side+'Battlefield'][0];expect(land.name).toBe('Itlimoc, Cradle of the Sun');expect(land.typeLine).toBe('Legendary Land');expect(land.cmc).toBe(3);expect(land.manaCost).toBe('');expect(land.enteredAt).toBe(1);expect(done.stack).toEqual([]);
  const paid=solveManaPayment(parseManaCost('{G}{G}{G}{G}'),{},[land],0,{battlefield:done[side+'Battlefield']});expect(paid.ok).toBe(true);
  const tapped=act({...done,currentPhase:'main2',priorityPlayer:side},{type:'TAP_CARD',cardId:land.instanceId,addMana:'G'},side);expect(tapped[side+'ManaPool'].G).toBe(4);
 });
 it('checks four current creatures both when triggering and when resolving, excluding phased creatures',()=>{
  const s=setup(),short={...s,ai2Battlefield:s.ai2Battlefield.slice(0,4)};expect(end(short).stack).toEqual([]);expect(end(s,'ai3').stack).toEqual([]);
  expect(end({...s,ai2Battlefield:s.ai2Battlefield.map((c,i)=>i===1?{...c,phasedOut:true}:c)}).stack).toEqual([]);
  const pending=end(s),gone=move(pending,s.ai2Battlefield[1].instanceId,'graveyard');expect(resolve(gone).ai2Battlefield[0].name).toBe(rites);
 });
 it('keeps tap status, counters, damage, attachments and entry identity without entering again',()=>{
  const s=setup();s.ai2Battlefield[0]={...s.ai2Battlefield[0],tapped:true,counters:{charge:3},damageMarked:1,summoningSickness:true};
  const before=s.ai2Battlefield[0],done=resolve(end(s)),after=done.ai2Battlefield[0];for(const key of ['instanceId','enteredAt','tapped','counters','damageMarked','summoningSickness'])expect(after[key]).toEqual(before[key]);
  expect(done.logHistory.some(l=>/enters the battlefield/i.test(l))).toBe(false);expect(done.stack).toEqual([]);
 });
 it('does not transform a returned or phased-out source, or a source removed in response',()=>{
  const s=setup(),pending=end(s),id=s.ai2Battlefield[0].instanceId;
  expect(resolve(move(pending,id,'exile')).ai2Battlefield.some(c=>c.transformFaceIndex===1)).toBe(false);
  const blink=applyMutations(pending,[{type:'MOVE_CARD',cardId:id,to:'exile'},{type:'MOVE_CARD',cardId:id,to:'battlefield',controller:'ai2'}],'ai2',{forceStackTriggers:true});
  const old={...blink,stack:pending.stack};expect(resolve(old).ai2Battlefield.find(c=>c.instanceId===id).name).toBe(rites);
  expect(resolve({...pending,ai2Battlefield:pending.ai2Battlefield.map(c=>c.instanceId===id?{...c,phasedOut:true}:c)}).ai2Battlefield[0].name).toBe(rites);
 });
 it('a copied transform trigger transforms only once, even though both resolve',()=>{
  const pending=end(setup()),copy={...pending.stack[0],instanceId:'copied_transform',isCopy:true},done=resolve(resolve({...pending,stack:[...pending.stack,copy]}));expect(done.ai2Battlefield[0].name).toBe('Itlimoc, Cradle of the Sun');expect(done.ai2Battlefield[0].transformCount).toBe(1);
 });
 it('countering a transform trigger leaves the front face unchanged',()=>{
  const pending=end(setup());expect(resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))}).ai2Battlefield[0].name).toBe(rites);
 });
 it('transforms the same source after control changes but checks the original trigger controller’s creatures',()=>{
  const pending=end(setup()),taken=applyMutations(pending,[{type:'GAIN_CONTROL',cardId:'ai2_source',controller:'ai3'}],'ai3',{forceStackTriggers:true}),done=resolve(taken);expect(done.ai3Battlefield[0].name).toBe('Itlimoc, Cradle of the Sun');
 });
 it.each(['hand','graveyard','exile','library'])('restores only the front face when Itlimoc moves to %s',zone=>{
  const done=move(resolve(end(setup())),'ai2_source',zone),c=done['ai2'+zone[0].toUpperCase()+zone.slice(1)].find(c=>c.instanceId==='ai2_source');expect(c.name).toBe(rites);expect(c.typeLine).toBe('Legendary Enchantment');expect(c.manaCost).toBe('{2}{G}');expect(c.transformFront).toBeUndefined();
 });
 it('captures a pending transform and a transformed permanent without changing its incarnation',async()=>{
  const pending=await capture(end(setup())),done=resolve(pending),restored=await capture(done);expect(restored.ai2Battlefield).toEqual(done.ai2Battlefield);for(const side of SEATS)expect(fromView(viewFor(restored,side),side)).toEqual(restored);
 });
 it('updates the underlying printed face while an animation continues until cleanup',()=>{
  const c=card(rites,'ai2',{typeLine:'Creature — Frog',power:3,toughness:3,originalTypeLine:'Legendary Enchantment',originalPower:null,originalToughness:null,animatedUntilEot:true}),done=transformPermanent(c);expect(done.typeLine).toBe('Creature — Frog');expect(done.power).toBe(3);const clean=stripUntilEndOfTurn(done);expect(clean.typeLine).toBe('Legendary Land');expect(clean.power).toBeUndefined();
 });
 it('a single-faced clone cannot transform, while a new token copy has both faces',()=>{
  const c=card(etali),clone=applyCloneOnto({instanceId:'clone',owner:'ai3',name:'Clone',typeLine:'Creature — Shapeshifter',layout:'normal'},c,{});expect(canTransform(clone)).toBe(false);expect(transformPermanent(clone)).toBe(clone);
  const spec=tokenCopySpec(card(),{controller:'ai3'}),s=applyMutations(setup(),[spec],'ai3',{forceStackTriggers:true}),token=s.ai3Battlefield[0];expect(token.isToken).toBe(true);expect(canTransform(token)).toBe(true);expect(transformPermanent(token).name).toBe('Itlimoc, Cradle of the Sun');
 });
 it('copies of an already transformed permanent preserve both faces and its front mana value',()=>{
  const land=transformPermanent(card()),spec=tokenCopySpec(land,{controller:'ai3'}),s=applyMutations(setup(),[spec],'ai3',{forceStackTriggers:true}),token=s.ai3Battlefield[0];expect(token.name).toBe('Itlimoc, Cradle of the Sun');expect(token.cmc).toBe(3);expect(token.transformFaceIndex).toBe(1);expect(transformPermanent(token).typeLine).toBe('Legendary Enchantment');
  const clone=applyCloneOnto({instanceId:'clone',name:'Copy Enchantment',typeLine:'Enchantment'},land,{});expect(clone.cmc).toBe(0);expect(canTransform(clone)).toBe(false);
 });
 it('a nonlegendary token copy keeps that exception through transformation and further copies',()=>{
  const spec=withTransformCopyExceptions(tokenCopySpec(card(),{controller:'ai3'}),{nonLegendary:true,exceptKeywords:['haste']});spec.typeLine=spec.typeLine.replace('Legendary ','');
  const s=applyMutations(setup(),[spec],'ai3',{forceStackTriggers:true}),token=s.ai3Battlefield[0],back=transformPermanent(token);expect(back.typeLine).toBe('Land');expect(hasKeyword(back,'haste')).toBe(true);const again=tokenCopySpec(back,{controller:'player'});expect(again.cardFaces.every(f=>!f.typeLine.includes('Legendary'))).toBe(true);
 });
 it('uses each face’s own colors and keywords, with no back-face indestructible on front Etali',()=>{
  const front=card(etali),back=transformFace(front,1);expect(hasKeyword(front,'indestructible')).toBe(false);expect(hasKeyword(back,'indestructible')).toBe(true);expect(back.colors).toEqual(['G','R']);expect(back.power).toBe('11');expect(back.cmc).toBe(7);expect(restoreModalFront(back)).toEqual(front);
 });
 it('accepts a self reference but refuses an unrelated named transform instruction',()=>{
  const c=card();expect(compileAbilities(c)[1].effects[0].kind).toBe('transformSelf');expect(compileAbilities({...c,rulesText:'{1}: Transform another object.'})[0].effects[0].kind).toBe('unparsed');expect(manuallyActivatedAbilities(card(etali))).toHaveLength(1);
 });
 it('Etali may pay two life for its Phyrexian pip, and countering retains the paid cost',()=>{
  const c=card(etali),s=setup('ai2',{ai2Battlefield:[c],ai2ManaPool:{C:9}}),a=manuallyActivatedAbilities(c)[0],pending=act(s,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id});expect(pending.stack).toHaveLength(1);expect(pending.ai2Life).toBe(38);expect(pending.ai2ManaPool.C).toBe(0);const done=resolve({...pending,stack:pending.stack.map(i=>({...i,countered:true}))});expect(done.ai2Battlefield[0].name).toBe(etali);expect(done.ai2Life).toBe(38);
 });
 it('Etali cannot activate outside its controller’s main phase or with another object on the stack',()=>{
  const c=card(etali),s=setup('ai2',{ai2Battlefield:[c],ai2ManaPool:{C:9,G:1}}),a=manuallyActivatedAbilities(c)[0],action={type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id};
  for(const extra of [{currentPhase:'upkeep'},{activePlayer:'ai3'},{stack:[{instanceId:'other',controller:'ai3',card:{name:'Other spell',typeLine:'Instant'}}]}]){const done=act({...s,...extra},action,'ai2');expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Battlefield[0].name).toBe(etali);expect(done.stack).toEqual(extra.stack||[]);}
 });
 it('Practice chooses an affordable Etali transformation and avoids an untransformable clone',()=>{
  const c=card(etali),s=setup('ai2',{ai2Battlefield:[c],ai2ManaPool:{C:9,G:1}}),action=generateDummyActions(viewFor(s,'ai2')).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(action).toBeTruthy();const paid=applyAiAction(viewFor(s,'ai2'),action).state;expect(paid.stack).toHaveLength(1);expect(resolve(paid).aiBattlefield[0].name).toBe('Etali, Primal Sickness');
  const clone=applyCloneOnto({instanceId:'clone',owner:'ai2',name:'Clone',typeLine:'Creature — Shapeshifter'},c,{});expect(generateDummyActions(viewFor({...s,ai2Battlefield:[clone]},'ai2')).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
 it.each(SEATS)('%s pays Etali’s sorcery-speed activation and transforms without a new entry trigger',side=>{
  const c=card(etali,side),s=setup(side,{[side+'Battlefield']:[c],[side+'ManaPool']:{C:9,G:1}}),ability=manuallyActivatedAbilities(c)[0],pending=act(s,{type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id},side);expect(pending.stack).toHaveLength(1);expect(pending[side+'ManaPool'].G).toBe(0);const done=resolve(pending);expect(done[side+'Battlefield'][0].name).toBe('Etali, Primal Sickness');expect(done.stack).toEqual([]);
 });
});
