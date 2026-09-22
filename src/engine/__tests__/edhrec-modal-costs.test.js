// EDHREC cluster 115 — the modal costs: escalate as mana (Collective
// Resistance: {G} more for each mode beyond the first) and spree (Return the
// Favor: each chosen mode adds its own cost), with Return the Favor's copy
// mode resolving through the targeted-copy rung and its change-target mode
// through the change-target rung, one mode per cast.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-modal-costs.json';
import {fourSeatState,human} from './deckd.fixture';
import {compileAbilities,soleModalClause,modalChoiceRange,modalTargetSpecs,escalateManaCost,escalateTapCost,spreeModalOf,
 additionalCastManaCost,validateAdditionalCastPayment} from '../abilities';
import {changeTargetForItem} from '../changeTarget';
import {resolveScriptedItem} from '../resolution';
import {validateAiAction} from '../../services/aiValidation';

const ctx={tokensData:[]};
let seq=0;
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${side}_${name.replace(/\W+/g,'_')}_${++seq}`,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const names=cards=>(cards||[]).map(c=>c.name).sort();
const log=s=>s.logHistory.join('\n');
const pips=cost=>Object.fromEntries(Object.entries(cost?.pips||{}).filter(([,n])=>n>0));

describe('Collective Resistance — escalate as mana',()=>{
 it('compiles: the escalate line is an additional mana cost, the modal is choose one or more with three readable modes',()=>{
  const cr=card('Collective Resistance');
  const abilities=compileAbilities(cr);
  const escalate=abilities.find(a=>a.kind==='additionalCost'&&a.keyword==='escalate');
  expect(escalate.costs).toEqual([{kind:'mana',cost:expect.objectContaining({generic:0})}]);
  expect(pips(escalateManaCost(cr))).toEqual({G:1});expect(escalateTapCost(cr)).toBeNull();
  const modal=soleModalClause(cr);
  expect(modal.choose).toBe('any');expect(modal.confidence).toBe('parsed');
  expect(modal.modes.map(m=>m.effects.map(e=>e.kind))).toEqual([['destroy'],['destroy'],['targetGrant']]);
  expect(modalChoiceRange(modal,fourSeatState(),'player')).toEqual({min:1,max:3});
 });
 it('the extra mana is one {G} per mode beyond the first, and the modes are held to the same rules as a tap escalate',()=>{
  const cr=card('Collective Resistance');const s=fourSeatState();
  expect(additionalCastManaCost(cr,s,'player',null,{chosenModes:[0]})).toBeNull();
  expect(pips(additionalCastManaCost(cr,s,'player',null,{chosenModes:[0,2]}))).toEqual({G:1});
  expect(pips(additionalCastManaCost(cr,s,'player',null,{chosenModes:[0,1,2]}))).toEqual({G:2});
  expect(validateAdditionalCastPayment(cr,s,'player',{chosenModes:[0,0]}).ok).toBe(false);
  expect(validateAdditionalCastPayment(cr,s,'player',{chosenModes:[]}).ok).toBe(false);
  expect(validateAdditionalCastPayment(cr,s,'player',{chosenModes:[1,2]}).ok).toBe(true);
 });
 it('an engine seat names two modes with two targets; two modes resolve against two targets',()=>{
  const cr=card('Collective Resistance','ai');
  const ring=card('Sol Ring'),bear=card('Grizzly Bears','ai');
  const table=pool=>fourSeatState({activePlayer:'ai',priorityPlayer:'ai',currentPhase:'main1',aiHand:[cr],aiManaPool:pool,playerBattlefield:[ring],aiBattlefield:[bear]});
  const action={type:'CAST_SPELL',cardId:cr.instanceId,chosenModes:[0,2],targetCardIds:[ring.instanceId,bear.instanceId]};
  expect(validateAiAction(table({G:2,C:1}),action).ok).toBe(true);
  expect(validateAiAction(table({G:2,C:1}),{...action,chosenModes:[0,0]}).ok).toBe(false);
  const s=table({G:2,C:1});
  const item={instanceId:'stack_cr',card:cr,controller:'ai',chosenModes:[0,2],modeTargets:[{mode:0,targetId:ring.instanceId},{mode:2,targetId:bear.instanceId}],
   targetCardIds:[ring.instanceId,bear.instanceId],targetCardId:ring.instanceId,countered:false};
  const a=resolveScriptedItem({...s,stack:[item]},item,ctx).state;
  expect(a.playerBattlefield).toEqual([]);expect(names(a.playerGraveyard)).toEqual(['Sol Ring']);
  const live=a.aiBattlefield.find(c=>c.instanceId===bear.instanceId);
  expect(live.hexproof||live.tempKeywordGrants?.some(g=>/hexproof/i.test(g.keyword||g))).toBeTruthy();
  expect(names(a.aiGraveyard)).toEqual(['Collective Resistance']);
  expect(log(a)).toMatch(/"Collective Resistance" resolves and moves to Graveyard\./);
 });
});

describe('Return the Favor — spree',()=>{
 it('compiles: the keyword is a casting property, the modes carry their costs, the copy mode takes any spell or ability and may retarget',()=>{
  const rtf=card('Return the Favor');
  const abilities=compileAbilities(rtf);
  const property=abilities.find(a=>a.kind==='property'&&a.property==='spree');
  expect(property).toBeTruthy();
  const modal=spreeModalOf(rtf);
  expect(modal.id).toBe(soleModalClause(rtf).id);
  expect(modal).toMatchObject({choose:'any',spree:true,modeCosts:['{1}','{1}'],confidence:'parsed'});
  expect(modal.modes.map(m=>m.text)).toEqual(['Copy target instant spell, sorcery spell, activated ability, or triggered ability. You may choose new targets for the copy.',
   'Change the target of target spell or ability with a single target.']);
  expect(modal.modes[0].effects).toEqual([expect.objectContaining({kind:'targetedStackCopy',types:['instantSorcery','activated','triggered'],mayRetarget:true})]);
  expect(modal.modes[1].effects.map(e=>e.kind)).toEqual(['changeTarget']);
  // Both modes are decisions the rungs serve one at a time: one mode per cast.
  expect(modalChoiceRange(modal,fourSeatState(),'player')).toEqual({min:1,max:1});
 });
 it('each chosen mode adds its cost; the modes target the stack — a spell or an ability for the copy, never a creature spell',()=>{
  const rtf=card('Return the Favor');const s=fourSeatState();
  expect(additionalCastManaCost(rtf,s,'player',null,{chosenModes:[0]})).toMatchObject({generic:1});
  expect(additionalCastManaCost(rtf,s,'player',null,{chosenModes:[1]})).toMatchObject({generic:1});
  expect(validateAdditionalCastPayment(rtf,s,'player',{chosenModes:[0,1]}).ok).toBe(false);
  const specs=modalTargetSpecs(rtf);
  expect(specs.map(x=>x.zone)).toEqual(['stack','stack']);
  const bolt={instanceId:'stack_bolt',card:card('Lightning Bolt','ai'),controller:'ai',targetCardId:'player',countered:false};
  const ability={instanceId:'stack_ring',card:{name:'Sol Ring',typeLine:'Activated Ability',isAbility:true,rulesText:'Add {C}{C}.',instanceId:'ab1'},controller:'ai',countered:false};
  const creature={instanceId:'stack_bear',card:card('Grizzly Bears','ai'),controller:'ai',targetCardId:null,countered:false};
  expect(specs[0].legal(bolt)).toBe(true);expect(specs[0].legal(ability)).toBe(true);expect(specs[0].legal(creature)).toBe(false);
  expect(changeTargetForItem({card:rtf,chosenModes:[1]})).toBeTruthy();
  expect(changeTargetForItem({card:rtf,chosenModes:[0]})).toBeNull();
 });
 it('an engine seat copies the targeted spell through the copy rung; a human is asked where the copy aims',()=>{
  const rtf=card('Return the Favor','ai');
  const playerBear=card('Grizzly Bears'),aiBear=card('Grizzly Bears','ai');
  const bolt={instanceId:'stack_bolt',card:card('Lightning Bolt'),controller:'player',targetCardId:aiBear.instanceId,countered:false};
  const cast={instanceId:'stack_rtf',card:rtf,controller:'ai',chosenModes:[0],modeTargets:[{mode:0,targetId:'stack_bolt'}],targetCardIds:['stack_bolt'],targetCardId:'stack_bolt',countered:false};
  const s=fourSeatState({playerBattlefield:[playerBear],aiBattlefield:[aiBear],stack:[bolt,cast]});
  const r=resolveScriptedItem(s,cast,ctx);
  expect(r.handled).toBe(true);
  const a=r.state;
  expect(a.stack.map(i=>[i.card.name,i.controller,!!i.card.isCopy||!!i.isCopy])).toEqual([['Lightning Bolt','player',false],['Lightning Bolt','ai',true]]);
  expect(names(a.aiGraveyard)).toEqual(['Return the Favor']);
  expect(log(a)).toMatch(/\[Copy\] AI copies "Lightning Bolt" with "Return the Favor"\./);
  const h=human(fourSeatState({playerBattlefield:[playerBear],aiBattlefield:[aiBear],stack:[{...bolt,controller:'ai',card:card('Lightning Bolt','ai'),targetCardId:playerBear.instanceId},{...cast,card:card('Return the Favor'),controller:'player'}]}),'player');
  const asked=resolveScriptedItem(h,h.stack[1],ctx).state;
  expect(asked.pendingResolutionChoice).toMatchObject({resumeKey:'stackCopyChoice',controller:'player'});
 });
});
