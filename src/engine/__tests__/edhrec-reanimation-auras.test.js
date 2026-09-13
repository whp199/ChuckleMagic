import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-reanimation-auras.json';
import {fourSeatState,twoSeatState,SEATS,basic,human} from './deckd.fixture';
import {compileAbilities,decisionServedTrigger,soleGraveyardAuraReturn,soleSacrificeAttachedCreature,stackedEffectRequired,toMutations} from '../abilities';
import {isAura,enchantScope,enchantSpec,canEnchant,awaitingGraveyardCard} from '../auras';
import {graveyardAuraTargetSpec,aiGraveyardAuraTarget} from '../reanimationAura';
import {selfFlashClause,hasInstantTimingPermission} from '../castingTiming';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {runCleanupStep} from '../cleanupStep';
import {computeStatics,effectiveStats} from '../statics';
import {zoneTargetCandidates} from '../zoneTargets';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
const ctx={forceStackTriggers:true};
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/[^A-Za-z]/g,''),owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const animate=(side,extra)=>card('Animate Dead',side,extra);
const necro=(side,extra)=>card('Necromancy',side,extra);
const lands=(side,n,name='Swamp',colour='B')=>Array.from({length:n},(_,i)=>basic(side,`${name.toLowerCase()}${i}`,name,colour));
const board=(side,cards,over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:cards,...over});
const cast=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId,...extra},side,'ai'),ctx).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const find=(s,seat,name)=>s[seat+'Battlefield'].find(c=>c.name===name);
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};
const others=side=>SEATS.filter(s=>s!==side);
/** Animate Dead cast at `victim` (in `owner`'s graveyard), the spell resolved, the entry trigger on the stack. */
const animated=(side,owner,victim)=>{const ad=animate(side);const s=board(side,lands(side,2),{[side+'Hand']:[ad],[owner+'Graveyard']:[victim]});
 const pending=cast(s,side,ad,{targetCardId:victim.instanceId});expect(pending.stack).toHaveLength(1);const entered=resolve(pending);
 expect(entered.stack).toHaveLength(1);expect(entered.stack[0].card.isTrigger).toBe(true);return {s:entered,ad};};

describe('reanimation Auras: Animate Dead, Necromancy and the shared leave-sacrifice',()=>{
 it('compiles the entry return, the split leave-sacrifice, the graveyard enchant scope and the self-flash clause',()=>{
  const ad=animate('ai'),nec=necro('ai'),adAll=compileAbilities(ad),necAll=compileAbilities(nec);
  expect(soleGraveyardAuraReturn(adAll.find(a=>a.kind==='triggered'&&/enters/.test(a.trigger)))).toBeTruthy();
  expect(soleSacrificeAttachedCreature(adAll.find(a=>/leaves the battlefield/.test(a.trigger||'')))).toBeTruthy();
  expect(soleSacrificeAttachedCreature(necAll.find(a=>/leaves the battlefield/.test(a.trigger||'')))).toBeTruthy();
  expect(adAll.filter(a=>a.kind==='triggered')).toHaveLength(2);expect(necAll.filter(a=>a.kind==='triggered')).toHaveLength(2);
  for(const a of [...adAll,...necAll].filter(a=>a.kind==='triggered'&&/leaves|enters/.test(a.trigger)&&(soleGraveyardAuraReturn(a)||soleSacrificeAttachedCreature(a)))){expect(decisionServedTrigger(a)).toBe(true);expect(stackedEffectRequired(a)).toBe(true);}
  expect(toMutations(adAll.find(a=>soleGraveyardAuraReturn(a)),{controller:'ai',sourceCard:ad,state:fourSeatState()})).toEqual([]);
  expect(enchantSpec(ad)).toMatchObject({zone:'graveyard',types:['creature']});expect(enchantScope(ad)).toBe('graveyard');expect(graveyardAuraTargetSpec(ad).zone).toBe('graveyard');
  expect(isAura(nec)).toBe(false);expect(isAura({...nec,attachedTo:'x'})).toBe(true);expect(enchantSpec({...nec,attachedTo:'x'})).toMatchObject({zone:'graveyard',granted:true});
  expect(selfFlashClause(nec)).toEqual({cleanupSacrifice:true});expect(selfFlashClause(ad)).toBeNull();
  expect(hasInstantTimingPermission(nec,fourSeatState(),'ai')).toBe(true);expect(hasInstantTimingPermission(ad,fourSeatState(),'ai')).toBe(false);
 });
 it.each(SEATS)('%s casts Animate Dead at a creature card in an opponent’s graveyard, returns it attached, and it gets -1/-0',side=>{
  const owner=others(side)[1],maw=card('Colossal Dreadmaw',owner);
  const {s,ad}=animated(side,owner,maw);
  const aura=find(s,side,'Animate Dead');expect(aura.attachedToGraveyardCardId).toBe(maw.instanceId);expect(aura.attachedTo).toBeUndefined();expect(awaitingGraveyardCard(s,aura)).toBe(true);
  expect(s[side+'Battlefield'].filter(c=>/Swamp/.test(c.name)&&c.tapped)).toHaveLength(2);
  const done=resolve(s);const returned=find(done,side,'Colossal Dreadmaw'),attached=find(done,side,'Animate Dead');
  expect(returned).toBeTruthy();expect(attached.attachedTo).toBe(returned.instanceId);expect(attached.attachedToGraveyardCardId).toBeUndefined();expect(done[owner+'Graveyard']).toEqual([]);
  expect(effectiveStats(done,returned)).toMatchObject({power:5,toughness:6});expect(canEnchant(attached,returned,computeStatics(done))).toBe(true);
  expect(done.stack).toEqual([]);expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
  expect(ad.instanceId).toBe(attached.instanceId);
 });
 it('destroying Animate Dead makes the creature’s controller sacrifice it, into its owner’s graveyard',()=>{
  const maw=card('Colossal Dreadmaw','ai2');const done=resolve(animated('ai','ai2',maw).s);
  const gone=mutate(done,[{type:'MOVE_CARD',cardId:find(done,'ai','Animate Dead').instanceId,to:'graveyard',destroy:true}]);
  expect(gone.stack.map(i=>i.card.name)).toEqual(['Animate Dead Leaves Trigger']);expect(find(gone,'ai','Colossal Dreadmaw')).toBeTruthy();
  const after=resolve(gone);expect(find(after,'ai','Colossal Dreadmaw')).toBeUndefined();expect(after.ai2Graveyard.map(c=>c.name)).toEqual(['Colossal Dreadmaw']);expect(after.aiGraveyard.map(c=>c.name)).toEqual(['Animate Dead']);
 });
 it('fizzles when the card left the graveyard before the spell resolves, and returns nothing when it leaves before the trigger resolves',()=>{
  const bear=card('Grizzly Bears','ai3'),ad=animate('ai2');
  const s=board('ai2',lands('ai2',2),{ai2Hand:[ad],ai3Graveyard:[bear]});const pending=cast(s,'ai2',ad,{targetCardId:bear.instanceId});
  const fizzled=resolve(mutate(pending,[{type:'MOVE_CARD',cardId:bear.instanceId,to:'hand'}]));
  expect(fizzled.stack).toEqual([]);expect(find(fizzled,'ai2','Animate Dead')).toBeUndefined();expect(fizzled.ai2Graveyard.map(c=>c.name)).toEqual(['Animate Dead']);expect(fizzled.logHistory.some(l=>/\[Fizzle\] "Animate Dead"/.test(l))).toBe(true);
  const {s:entered}=animated('ai2','ai3',bear);
  const left=mutate(entered,[{type:'MOVE_CARD',cardId:bear.instanceId,to:'hand'}]);
  expect(find(left,'ai2','Animate Dead')).toBeUndefined();expect(left.ai2Graveyard.some(c=>c.name==='Animate Dead')).toBe(true);
  let after=left;while(after.stack.length)after=resolve(after);expect(find(after,'ai2','Grizzly Bears')).toBeUndefined();expect(after.ai3Hand.map(c=>c.name)).toEqual(['Grizzly Bears']);expect(after.logHistory.some(l=>/no longer on the battlefield — nothing returns/.test(l))).toBe(true);
 });
 it('an Aura destroyed in response to its own trigger returns nothing and sacrifices nothing',()=>{
  const maw=card('Colossal Dreadmaw','ai');const {s}=animated('ai3','ai',maw);
  const destroyed=mutate(s,[{type:'MOVE_CARD',cardId:find(s,'ai3','Animate Dead').instanceId,to:'graveyard',destroy:true}]);
  let next=destroyed;while(next.stack.length)next=resolve(next);
  expect(next.aiGraveyard.map(c=>c.name)).toEqual(['Colossal Dreadmaw']);expect(find(next,'ai3','Colossal Dreadmaw')).toBeUndefined();expect(next.ai3Graveyard.map(c=>c.name)).toEqual(['Animate Dead']);
 });
 it('validates the graveyard target and holds or aims the practice seat by the best creature card in any graveyard',()=>{
  const ad=animate('ai'),maw=card('Colossal Dreadmaw','ai2'),elf=card('Llanowar Elves','ai'),bolt=card('Lightning Bolt','ai3');
  const s=board('ai',lands('ai',2),{aiHand:[ad],ai2Graveyard:[maw],aiGraveyard:[elf],ai3Graveyard:[bolt]});
  expect(zoneTargetCandidates(s,graveyardAuraTargetSpec(ad),'ai').map(c=>c.name).sort()).toEqual(['Colossal Dreadmaw','Llanowar Elves']);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:ad.instanceId,targetCardId:maw.instanceId}).ok).toBe(true);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:ad.instanceId,targetCardId:bolt.instanceId}).ok).toBe(false);
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:ad.instanceId}).ok).toBe(false);
  expect(aiGraveyardAuraTarget(s).name).toBe('Colossal Dreadmaw');
  expect(generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL'&&a.cardId===ad.instanceId)).toMatchObject({targetCardId:maw.instanceId});
  const empty={...s,ai2Graveyard:[],aiGraveyard:[]};expect(aiGraveyardAuraTarget(empty)).toBeNull();expect(generateDummyActions(empty).actions.some(a=>a.type==='CAST_SPELL'&&a.cardId===ad.instanceId)).toBe(false);
 });
 it('survives capture and Resume with the Aura attached to the graveyard card and its trigger pending',async()=>{
  const maw=card('Colossal Dreadmaw','player');const {s}=animated('ai2','player',maw);
  const restored=await capture(s);const aura=find(restored,'ai2','Animate Dead');
  expect(aura.attachedToGraveyardCardId).toBe(restored.playerGraveyard[0].instanceId);expect(restored.stack).toHaveLength(1);
  const done=resolve(restored);expect(find(done,'ai2','Colossal Dreadmaw')).toBeTruthy();expect(find(done,'ai2','Animate Dead').attachedTo).toBe(find(done,'ai2','Colossal Dreadmaw').instanceId);
  const again=await capture(done);expect(find(again,'ai2','Animate Dead').attachedTo).toBe(find(again,'ai2','Colossal Dreadmaw').instanceId);
 });
 it.each(['ai','player'])('%s’s Necromancy reanimates by registry, attaches itself, and its destruction sacrifices the creature',side=>{
  const owner=others(side)[0],bear=card('Grizzly Bears',owner),nec=necro(side);
  const s=board(side,lands(side,3),{[side+'Hand']:[nec],[owner+'Graveyard']:[bear]});
  const pending=cast(s,side,nec);expect(pending.stack[0].card.instantTimingCast).toBe(false);
  let done=resolve(resolve(pending));
  const returned=find(done,side,'Grizzly Bears'),aura=find(done,side,'Necromancy');expect(returned).toBeTruthy();expect(aura.attachedTo).toBe(returned.instanceId);expect(isAura(aura)).toBe(true);
  expect(done.delayedDepartures||[]).toEqual([]);
  done=mutate(done,[{type:'MOVE_CARD',cardId:aura.instanceId,to:'graveyard',destroy:true}]);expect(done.stack.map(i=>i.card.name)).toEqual(['Necromancy Leaves Trigger']);
  done=resolve(done);expect(find(done,side,'Grizzly Bears')).toBeUndefined();expect(done[owner+'Graveyard'].map(c=>c.name)).toEqual(['Grizzly Bears']);
 });
 it('Necromancy’s creature leaving orphans the Aura, and a Necromancy cast at instant timing is sacrificed at the next cleanup with its creature',()=>{
  const bear=card('Grizzly Bears','ai3'),nec=necro('ai');
  const sorcery=resolve(resolve(cast(board('ai',lands('ai',3),{aiHand:[nec],ai3Graveyard:[bear]}),'ai',nec)));
  const orphaned=mutate(sorcery,[{type:'MOVE_CARD',cardId:bear.instanceId,to:'hand'}]);expect(find(orphaned,'ai','Necromancy')).toBeUndefined();expect(orphaned.aiGraveyard.map(c=>c.name)).toEqual(['Necromancy']);
  const s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai',currentPhase:'main1',aiBattlefield:lands('ai',3),aiHand:[nec],ai3Graveyard:[bear]});
  expect(validateAiAction(s,{type:'CAST_SPELL',cardId:nec.instanceId}).ok).toBe(true);
  const pending=cast(s,'ai',nec);expect(pending.stack[0].card.instantTimingCast).toBe(true);
  const entered=resolve(resolve(pending));expect(find(entered,'ai','Grizzly Bears')).toBeTruthy();
  expect(entered.delayedDepartures).toEqual([expect.objectContaining({action:'sacrifice',at:'cleanup',sourceName:'Necromancy',controller:'ai',cardId:nec.instanceId})]);
  const cleanup=runCleanupStep({...entered,activePlayer:'ai2',priorityPlayer:null,currentPhase:'end'},ctx);
  expect(cleanup.currentPhase).toBe('cleanup');expect(cleanup.stack.map(i=>i.card.name)).toEqual(['Necromancy Cleanup Sacrifice']);expect(cleanup.delayedDepartures).toEqual([]);
  let done=resolve(cleanup);expect(find(done,'ai','Necromancy')).toBeUndefined();expect(done.aiGraveyard.map(c=>c.name)).toEqual(['Necromancy']);
  expect(done.stack.map(i=>i.card.name)).toEqual(['Necromancy Leaves Trigger']);done=resolve(done);expect(find(done,'ai','Grizzly Bears')).toBeUndefined();expect(done.ai3Graveyard.map(c=>c.name)).toEqual(['Grizzly Bears']);
  const later=runCleanupStep({...done,activePlayer:'ai3',priorityPlayer:null,currentPhase:'end',stack:[]},ctx);expect(later.stack).toEqual([]);
 });
 it('an instant-timing record follows the object: a Necromancy that left and returned before cleanup is not sacrificed',()=>{
  const bear=card('Grizzly Bears','ai3'),nec=necro('ai');
  const s=fourSeatState({activePlayer:'ai2',priorityPlayer:'ai',currentPhase:'main1',aiBattlefield:lands('ai',3),aiHand:[nec],ai3Graveyard:[bear]});
  const entered=resolve(resolve(cast(s,'ai',nec)));
  const bounced=mutate(entered,[{type:'MOVE_CARD',cardId:nec.instanceId,to:'hand'}]);let next=bounced;while(next.stack.length)next=resolve(next);
  const replayed={...next,aiBattlefield:[...next.aiBattlefield,{...next.aiHand.find(c=>c.name==='Necromancy'),enteredAt:9}],aiHand:next.aiHand.filter(c=>c.name!=='Necromancy')};
  const cleanup=runCleanupStep({...replayed,activePlayer:'ai2',priorityPlayer:null,currentPhase:'end'},ctx);
  expect(cleanup.stack.map(i=>i.card.name)).toEqual(['Necromancy Cleanup Sacrifice']);const done=resolve(cleanup);
  expect(find(done,'ai','Necromancy')).toBeTruthy();expect(done.logHistory.some(l=>/no matching permanent/.test(l))).toBe(true);
 });
 it('a human casts Animate Dead through the same validation and the two-seat table drains the same way',()=>{
  const maw=card('Colossal Dreadmaw','ai'),ad=animate('player');
  const s=human(board('player',lands('player',2),{playerHand:[ad],aiGraveyard:[maw]}),'player');
  const done=resolve(resolve(cast(s,'player',ad,{targetCardId:maw.instanceId})));
  expect(find(done,'player','Colossal Dreadmaw')).toBeTruthy();expect(find(done,'player','Animate Dead').attachedTo).toBe(find(done,'player','Colossal Dreadmaw').instanceId);
  const two=twoSeatState({aiBattlefield:lands('ai',2),aiHand:[animate('ai')],playerGraveyard:[card('Grizzly Bears','player')],currentPhase:'main1'});
  const twoDone=resolve(resolve(cast(two,'ai',two.aiHand[0],{targetCardId:'player_GrizzlyBears'})));
  expect(find(twoDone,'ai','Grizzly Bears')).toBeTruthy();expect(find(twoDone,'ai','Animate Dead').attachedTo).toBe('player_GrizzlyBears');
 });
});
