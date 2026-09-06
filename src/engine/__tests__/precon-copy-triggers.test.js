import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,compiledSpellEffects} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {emitActivatedAbility,pushSpellToStack,triggerReachable} from '../events';
import {copyTargetSlots,copyTargetCandidates,copyTargetPatch} from '../copyTargets';
import {stackCopy} from '../stackCopies';
import {hasKeywordWithStatics,computeStatics} from '../statics';
const bracers="Battlemage's Bracers",osgir='Osgir, the Reconstructor',technique='Excavation Technique';
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const act=(s,side,source,effect,extra={})=>{
 const c=s[side+'Battlefield'].find(c=>c.name===source),a=compileAbilities(c).find(a=>effect.test(a.raw));
 return fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:a.id,...extra},side,'ai')).state,side);
};
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 s[side+'Battlefield']=[card(osgir,side),card(bracers,side,{attachedTo:side+'_'+osgir})];s[side+'Graveyard']=[card('Sol Ring',side)];s[side+'ManaPool']={C:2};return s;};
const activate=(s=setup(),side='ai2')=>act(s,side,osgir,/copies of the exiled card/,{costChoices:{0:[side+'_Sol Ring']}});
const answer=(s,label)=>{const i=s.pendingResolutionChoice.labels.findIndex(l=>l.includes(label));expect(i).toBeGreaterThanOrEqual(0);return answerResolutionChoice(s,i);};
const cast=(side='ai2',human=false)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;if(human)s.seats[side].kind='human';
 for(const who of seats)s[who+'Battlefield']=[card('Sol Ring',who),card('Arcane Signet',who),card('Forest',who)];
 return pushSpellToStack(s,{instanceId:'original',card:card(technique,side),controller:side,targetCardId:seats.find(x=>x!==side)+'_Sol Ring'}).state;
};

describe('Battlemage’s Bracers activated ability copies',()=>{
 it('compiler and event reachability identify its exact trigger, and it grants haste',()=>{
  const s=setup(),equipment=s.ai2Battlefield[1],ability=compileAbilities(equipment).find(a=>a.kind==='triggered');
  expect(ability.effects[0].kind).toBe('equippedAbilityCopy');expect(triggerReachable(equipment,ability)).toBe(true);
  expect(hasKeywordWithStatics(s.ai2Battlefield[0],'haste',computeStatics(s))).toBe(true);
 });
 it.each(seats)('%s pays Osgir’s cost once and copies the paid X and exiled artifact',side=>{
  let s=activate(setup(side),side);expect(s.stack).toHaveLength(2);expect(s[side+'Exile']).toHaveLength(1);expect(s[side+'ManaPool'].C).toBe(1);
  s=resolve(s);expect(s.stack).toHaveLength(2);expect(s.stack.at(-1)).toMatchObject({isAbility:true,isCopy:true,xValue:1,controller:side});
  expect(s.stack.at(-1).costPaid).toEqual(s.stack[0].costPaid);expect(s[side+'ManaPool'].C).toBe(0);
  s=resolve(resolve(s));expect(s[side+'Battlefield'].filter(c=>c.name==='Sol Ring')).toHaveLength(4);expect(s[side+'Graveyard']).toEqual([]);
 });
 it('declining the copy spends no further mana',()=>{
  let s=activate(setup('player'),'player');s.seats.player.kind='human';s=answer(resolve(s),'Do not copy');expect(s.stack).toHaveLength(1);expect(s.playerManaPool.C).toBe(1);
 });
 it('cannot pay with unavailable mana and does not create a copy',()=>{
  let s=activate();s.ai2ManaPool={};s=resolve(s);expect(s.stack).toHaveLength(1);
 });
 it('can pay using an untapped land during resolution',()=>{
  let s=activate();s.ai2ManaPool={};s.ai2Battlefield=[...s.ai2Battlefield,card('Mountain')];s=resolve(s);expect(s.stack.at(-1).isCopy).toBe(true);expect(s.ai2Battlefield.at(-1).tapped).toBe(true);
 });
 it.each(['equipment removed','source removed','original countered'])('the independent trigger still copies with %s',change=>{
  let s=activate();const original=s.stack[0];
  s=applyMutations(s,change==='original countered'?[{type:'COUNTER_STACK_ITEM',stackItemId:original.instanceId}]:[{type:'MOVE_CARD',cardId:'ai2_'+(change==='equipment removed'?bracers:osgir),to:'exile'}],'ai2');
  s=resolve(s);expect(s.stack.at(-1).isCopy).toBe(true);s=resolve(s);expect(s.ai2Battlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(2);
 });
 it('countering the copy trigger leaves the original ability alone',()=>{
  let s=activate();s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}],'ai3');expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Battlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(2);
 });
 it('equipment controller owns the copy even when the equipped creature belongs to another seat',()=>{
  let s=setup();s.playerBattlefield=[{...s.ai2Battlefield[1],owner:'player'}];s.ai2Battlefield=s.ai2Battlefield.slice(0,1);s.playerManaPool={C:1};
  s=activate(s);expect(s.stack.at(-1).controller).toBe('player');s=resolve(s);expect(s.stack.at(-1).controller).toBe('player');s=resolve(s);expect(s.playerBattlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(2);
 });
 it.each(['mana','phased','abilities lost','unattached','sacrificed source'])('does not trigger for %s',change=>{
  let s=setup();const source=s.ai2Battlefield[0],ability=compileAbilities(source).find(a=>a.kind==='activated');
  const item={instanceId:'ability',controller:'ai2',card:{isAbility:true,originalCard:source,ability:change==='mana'?{kind:'mana'}:ability}};s.stack=[item];
  if(change==='phased')s.ai2Battlefield[1].phasedOut=true;if(change==='abilities lost')s.playerBattlefield=[{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:s.ai2Battlefield[1].instanceId}];
  if(change==='unattached')delete s.ai2Battlefield[1].attachedTo;if(change==='sacrificed source')s.ai2Battlefield=s.ai2Battlefield.slice(1);
  expect(emitActivatedAbility(s,item).stack).toHaveLength(1);
 });
 it('human copy payment and target choices survive JSON and seat mirroring',()=>{
  const s=podState();s.playerBattlefield=[card('Feldon of the Third Path','player'),card(bracers,'player',{attachedTo:'player_Feldon of the Third Path'})];s.playerGraveyard=[card('Anger','player'),card('Duplicant','player')];s.playerManaPool={C:3,R:1};s.priorityPlayer='player';s.activePlayer='player';
  let done=act(s,'player','Feldon of the Third Path',/Create a token/,{targetCardId:'player_Anger'});done.seats.player.kind='human';done=resolve(done);done=answer(JSON.parse(JSON.stringify(done)),'Pay');
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);done=answer(JSON.parse(JSON.stringify(done)),'Target Duplicant');
  expect(done.stack.at(-1).targetCardId).toBe('player_Duplicant');expect(done.stack[0].targetCardId).toBe('player_Anger');
 });
 it('a human changes both distinct player targets of a copied Datasmith ability',()=>{
  const s=podState();s.activePlayer='player';s.priorityPlayer='player';s.playerManaPool={U:1,C:1};
  s.playerBattlefield=[card('Cybernetica Datasmith','player'),card(bracers,'player',{attachedTo:'player_Cybernetica Datasmith'})];
  let done=act(s,'player','Cybernetica Datasmith',/Target player/,{targetCardIds:['player','ai']});done.seats.player.kind='human';
  done=answer(resolve(done),'Pay');done=answer(done,'Target AI2');
  const mirrored=viewFor(done,'ai2');expect(mirrored.pendingResolutionChoice.payload.targetCardIds).toEqual(['ai']);
  expect(done.pendingResolutionChoice.labels.some(l=>l.startsWith('Target AI2'))).toBe(false);
  done=answer(JSON.parse(JSON.stringify(done)),'Target AI3');expect(done.stack.at(-1).targetCardIds).toEqual(['ai2','ai3']);expect(done.stack[0].targetCardIds).toEqual(['player','ai']);
 });
 it('a second pair of Bracers creates an independent payable trigger without an activation loop',()=>{
  const s=setup();s.ai2ManaPool={C:3};s.ai2Battlefield.push({...s.ai2Battlefield[1],instanceId:'second_bracers'});
  let done=activate(s);expect(done.stack).toHaveLength(3);done=resolve(done);expect(done.stack.filter(i=>i.card.copyInstruction)).toHaveLength(1);
  done=resolve(resolve(done));expect(done.stack.filter(i=>i.card.copyInstruction)).toHaveLength(0);done=resolve(resolve(done));expect(done.ai2Battlefield.filter(c=>c.name==='Sol Ring')).toHaveLength(6);
 });
});

describe('Demonstrate and Excavation Technique',()=>{
 it.each(seats)('%s stacks a distinct cast trigger, then gives the chosen opponent the top copy',side=>{
  let s=cast(side);expect(s.stack).toHaveLength(2);expect(compiledSpellEffects(s.stack[0].card)).toHaveLength(1);
  s=resolve(s);expect(s.stack).toHaveLength(3);expect(s.stack[1]).toMatchObject({controller:side,isCopy:true});expect(s.stack[2].controller).not.toBe(side);
  expect(s.spellsCastThisTurn[side].all).toBe(1);expect(s.stack.filter(i=>i.card.copyInstruction)).toEqual([]);
 });
 it('declining makes neither copy',()=>{let s=answer(resolve(cast('player',true)),'Do not copy');expect(s.stack).toHaveLength(1);});
 it('human chooses new targets and an opponent, who makes its own copy',()=>{
  let s=answer(resolve(cast('player',true)),'Copy this spell');s=answer(s,'Target Arcane Signet (AI2)');
  expect(s.stack.at(-1).targetCardId).toBe('ai2_Arcane Signet');s=answer(JSON.parse(JSON.stringify(s)),'AI3');
  expect(s.stack).toHaveLength(3);expect(s.stack.at(-1).controller).toBe('ai3');expect(s.stack[1].targetCardId).toBe('ai2_Arcane Signet');
 });
 it('a human chosen by an AI controls the opponent copy’s target choice',()=>{
  let s=cast('ai3');s.seats.player.kind='human';s=resolve(s);expect(s.pendingResolutionChoice.audience).toBe('player');
  s=answer(s,'Target Arcane Signet (AI3)');expect(s.stack.at(-1)).toMatchObject({controller:'player',targetCardId:'ai3_Arcane Signet'});
 });
 it('countering the original still allows copies using its last targets',()=>{
  let s=cast();s.stack[0]={...s.stack[0],targetCardId:'ai3_Arcane Signet'};s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:'original'}],'player');
  s.seats.ai2.kind='human';s=answer(resolve(s),'Copy this spell');s=answer(s,'Keep all original');s=answer(s,'PLAYER');
  expect(s.stack[0].targetCardId).toBe('ai3_Arcane Signet');expect(s.stack).toHaveLength(2);
 });
 it('copied removal creates two Treasures for the current target controller and leaves no phantom card',()=>{
  let s=cast();s=resolve(s);const target=s.stack.at(-1).targetCardId,owner=findOwner(s,target),copier=s.stack.at(-1).controller;
  s=resolve(s);expect(s[owner+'Battlefield'].some(c=>c.instanceId===target)).toBe(false);expect(s[owner+'Battlefield'].filter(c=>/Treasure/.test(c.name))).toHaveLength(2);
  expect(s[copier+'Graveyard'].filter(c=>c.name===technique)).toHaveLength(0);
 });
 it('an indestructible target still receives Treasures, and an illegal target receives none',()=>{
  let s=cast('player',true);s=answer(resolve(s),'Do not copy');s.aiBattlefield[0].indestructible=true;s=resolve(s);expect(s.aiBattlefield.some(c=>c.name==='Sol Ring')).toBe(true);expect(s.aiBattlefield.filter(c=>/Treasure/.test(c.name))).toHaveLength(2);
  let lost=answer(resolve(cast('player',true)),'Do not copy');lost.aiBattlefield[0].shroud=true;lost=resolve(lost);expect(lost.aiBattlefield.filter(c=>/Treasure/.test(c.name))).toHaveLength(0);
 });
 it('ward observes the final targets of each copy separately',()=>{
  let s=cast('player',true);s.ai3Battlefield[0]={...s.ai3Battlefield[0],rulesText:'Ward {2}',keywords:['Ward']};
  s=answer(resolve(s),'Copy this spell');s=answer(s,'Target Sol Ring (AI3)');s=answer(s,'AI2');expect(s.stack.filter(i=>i.ward?.who==='player')).toHaveLength(1);
 });
 it('keeps an illegal original target when the human declines retargeting',()=>{
  let s=cast('player',true);s.aiBattlefield[0].shroud=true;s=answer(resolve(s),'Copy this spell');
  expect(s.pendingResolutionChoice.labels.some(l=>l==='Target Sol Ring (AI)')).toBe(false);
  s=answer(s,'Keep all original');s=answer(s,'AI2');expect(s.stack[1].targetCardId).toBe('ai_Sol Ring');
 });
});
function findOwner(state,id){return seats.find(side=>state[side+'Battlefield'].some(c=>c.instanceId===id));}

describe('shared copy target slots and characteristics',()=>{
 it('keeps modes and X while allowing new targets for each selected mode',()=>{
  const original={instanceId:'spell',controller:'ai',card:{name:'Modal test',rulesText:'Choose two —\n• Destroy target artifact.\n• Destroy target enchantment.',typeLine:'Sorcery'},chosenModes:[0,1],modeTargets:[{mode:0,targetId:'a'},{mode:1,targetId:'b'}],targetCardIds:['a','b'],xValue:7};
  const copy=stackCopy(original,'player','copy',copyTargetPatch(original,['c','d']));expect(copy.modeTargets).toEqual([{mode:0,targetId:'c'},{mode:1,targetId:'d'}]);expect(copy.chosenModes).toEqual([0,1]);expect(copy.xValue).toBe(7);
 });
 it('offers current, unphased, targetable permanents only, including own-side restrictions',()=>{
  const s=setup(),a=compileAbilities(s.ai2Battlefield[0]).find(a=>/gets \+2/.test(a.raw));s.ai2Battlefield.push(creature('own'),creature('phase',{phasedOut:true}),creature('hidden',{shroud:true}));s.playerBattlefield=[creature('opponent')];
  const item={card:{originalCard:s.ai2Battlefield[0],ability:a},targetCardId:'own'};
  expect(copyTargetCandidates(s,item,'ai2',copyTargetSlots(item)[0]).map(c=>c.instanceId)).toEqual(['ai2_'+osgir,'own']);
 });
 it('retains the number of targets, including zero, and the source of copied abilities',()=>{
  const item={instanceId:'original',controller:'ai2',card:{isAbility:true,originalCard:card(osgir)},isAbility:true,targetCardIds:[],costPaid:{exiled:[card('Sol Ring')]}};
  const copy=stackCopy(item,'player','new');expect(copyTargetSlots(copy)).toEqual([]);expect(copy.card.originalCard).toBe(item.card.originalCard);expect(copy.costPaid).toEqual(item.costPaid);
 });
});
