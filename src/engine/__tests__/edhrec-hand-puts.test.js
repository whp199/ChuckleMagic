// EDHREC cluster 59 — hand-to-battlefield puts (Sneak Attack, Elvish Piper,
// Quicksilver Amulet, Through the Breach). "You may put a creature card from
// your hand onto the battlefield" is the put rung's question (the human's hand
// pick, the practice seat's costliest card); "That creature gains haste.
// Sacrifice the creature at the beginning of the next end step." are riders
// the ENTRY path stamps — haste while this object stays, and a delayed
// departure keyed to this object, the dash shape (engine/handPuts.js).
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-hand-puts.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,decisionServedActivated,decisionServedTrigger,stackedEffectRequired,solePutFromHandShape,parseEffectAtoms} from '../abilities';
import {putCandidates,aiPutPick,putRidersOf} from '../handPuts';
import {hasKeyword} from '../../services/rules';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {emitEvent} from '../events';
import {applyMutations} from '../mutations';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
const ctx={forceStackTriggers:true};
const SNEAK='Sneak Attack',PIPER='Elvish Piper',AMULET='Quicksilver Amulet',BREACH='Through the Breach',MAW='Colossal Dreadmaw',BEARS='Grizzly Bears';
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const abilityOf=(c)=>compileAbilities(c).find(a=>a.kind==='activated');
const setup=(side,{source=SNEAK,hand=[MAW,BEARS],pool={R:1,G:1},over={}}={})=>{
 const s=fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:[card(source,side)],
  [side+'Hand']:hand.map(n=>card(n,side)),[side+'ManaPool']:{W:0,U:0,B:0,R:0,G:0,C:0,...pool},
  ...Object.fromEntries(SEATS.map(s=>[s+'Library',['Forest','Island','Mountain'].map((n,i)=>card(n,s,{instanceId:s+'_lib_'+i}))]))});
 return Object.assign(s,over);
};
const act=(state,side,action)=>fromView(applyAiAction(viewFor(state,side),swapAction(action,side,'ai'),ctx).state,side);
const validate=(state,side,action)=>validateAiAction(viewFor(state,side),swapAction(action,side,'ai'));
const activate=(state,side,name=SNEAK)=>{const src=state[side+'Battlefield'].find(c=>c.name===name);return act(state,side,{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilityOf(src).id});};
const resolveTop=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const ask=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toHaveLength(1);return r.requests[0];};
const mawOf=(s,side)=>s[side+'Battlefield'].find(c=>c.name===MAW);
const endStep=(s,side)=>emitEvent({...s,currentPhase:'end',activePlayer:side},{type:'endStep',controller:side},ctx).state;
const total=pool=>Object.values(pool||{}).reduce((n,v)=>n+v,0);

describe('the put and its riders compile as one rung-only atom',()=>{
 it('reads Sneak Attack, Elvish Piper, Quicksilver Amulet and Through the Breach',()=>{
  const sneak=abilityOf(card(SNEAK,'ai'));
  expect(sneak.effects).toEqual([expect.objectContaining({kind:'putFromHand',types:['creature'],optional:true,haste:true,departure:'sacrifice'})]);
  expect(solePutFromHandShape(sneak)).toMatchObject({haste:true,departure:'sacrifice'});
  expect(decisionServedActivated(sneak)).toBe(true);expect(stackedEffectRequired(sneak)).toBe(true);expect(decisionServedTrigger(sneak)).toBe(false);
  for(const name of [PIPER,AMULET]){
   const a=abilityOf(card(name,'ai'));
   expect(a.effects).toEqual([expect.objectContaining({kind:'putFromHand',types:['creature'],optional:true})]);
   expect(a.effects[0].haste).toBeUndefined();expect(a.effects[0].departure).toBeUndefined();
   expect(decisionServedActivated(a)).toBe(true);expect(putRidersOf(a.effects[0],name)).toBeNull();
  }
  const breach=compiledSpellEffects(card(BREACH,'ai'));
  expect(breach).toHaveLength(1);expect(solePutFromHandShape(breach[0])).toMatchObject({haste:true,departure:'sacrifice'});
  expect(compileAbilities(card(BREACH,'ai')).find(a=>a.kind==='property')?.property).toBe('splice');
  expect(putRidersOf(sneak.effects[0],SNEAK)).toEqual({haste:true,departure:'sacrifice',sourceName:SNEAK});
 });
 it('refuses a rider with no put before it',()=>{
  expect(parseEffectAtoms('That creature gains haste.')).toEqual([{kind:'unparsed',raw:'That creature gains haste'}]);
  expect(parseEffectAtoms('Sacrifice the creature at the beginning of the next end step.')).toEqual([{kind:'unparsed',raw:'Sacrifice the creature at the beginning of the next end step'}]);
  expect(parseEffectAtoms('Draw a card. That creature gains haste.').map(a=>a.kind)).toEqual(['draw','unparsed']);
 });
 it('the practice pick is the costliest card, then the hardest hitter',()=>{
  const s=setup('ai');
  expect(putCandidates(s,'ai',solePutFromHandShape(abilityOf(card(SNEAK,'ai')))).map(c=>c.name)).toEqual([MAW,BEARS]);
  expect(aiPutPick(putCandidates(s,'ai',{types:['creature']})).name).toBe(MAW);
  expect(putCandidates(setup('ai',{hand:['Forest']}),'ai',{types:['creature']})).toEqual([]);
 });
});

describe('Sneak Attack',()=>{
 it.each(SEATS)('%s: puts the costliest creature with haste, and sacrifices it at the next end step',side=>{
  const s=setup(side);
  const pending=activate(s,side);
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].card.isAbility).toBe(true);expect(total(pending[side+'ManaPool'])).toBe(1);
  const done=resolveTop(pending);
  const maw=mawOf(done,side);
  expect(maw).toBeTruthy();expect(maw.putHaste).toBe(true);expect(typeof maw.putId).toBe('string');expect(maw.summoningSickness).toBe(true);
  expect(hasKeyword(maw,'haste')).toBe(true);
  expect(done[side+'Hand'].map(c=>c.name)).toEqual([BEARS]);
  expect(done.delayedDepartures).toEqual([expect.objectContaining({controller:side,cardId:maw.instanceId,putId:maw.putId,action:'sacrifice',sourceName:SNEAK,after:null})]);
  expect(done.logHistory.some(l=>/\[Put\] "Colossal Dreadmaw" was put onto the battlefield by "Sneak Attack" — it has haste and its controller sacrifices it at the beginning of the next end step/.test(l))).toBe(true);
  const stacked=endStep(done,side);
  expect(stacked.stack.map(i=>i.card.name)).toEqual(['Sneak Attack Delayed Sacrifice']);
  expect(stacked.stack[0].card.rulesText).toBe('Sacrifice that permanent.');
  const gone=resolveTop(stacked);
  expect(mawOf(gone,side)).toBeUndefined();expect(gone[side+'Graveyard'].map(c=>c.name)).toEqual([MAW]);expect(gone.delayedDepartures).toEqual([]);
  expect(gone.logHistory.some(l=>/\[Put\] "Colossal Dreadmaw" is sacrificed at the beginning of the end step — "Sneak Attack" put it onto the battlefield/.test(l))).toBe(true);
 });
 it.each(SEATS)('%s: the departure names THIS object — a creature that left and came back stays',side=>{
  const done=resolveTop(activate(setup(side),side));
  const maw=mawOf(done,side);
  const bounced=applyMutations(done,[{type:'MOVE_CARD',cardId:maw.instanceId,to:'hand'}],side,ctx);
  expect(bounced[side+'Hand'].map(c=>c.name).sort()).toEqual([MAW,BEARS].sort());
  const back=applyMutations(bounced,[{type:'MOVE_CARD',cardId:maw.instanceId,to:'battlefield',controller:side}],side,ctx);
  const again=mawOf(back,side);
  expect(again.putHaste).toBeUndefined();expect(again.putId).toBeUndefined();expect(hasKeyword(again,'haste')).toBe(false);
  const stacked=endStep(back,side);
  expect(stacked.stack.map(i=>i.card.name)).toEqual(['Sneak Attack Delayed Sacrifice']);
  const kept=resolveTop(stacked);
  expect(mawOf(kept,side)).toBeTruthy();expect(kept.logHistory.at(-1)).toMatch(/no matching permanent its controller can sacrifice/);
 });
 it('activated in an opponent\'s turn, the creature is sacrificed at THAT turn\'s end step',()=>{
  const s=setup('ai2',{over:{activePlayer:'ai',priorityPlayer:'ai2',currentPhase:'main1'}});
  const done=resolveTop(activate(s,'ai2'));
  expect(mawOf(done,'ai2').putHaste).toBe(true);
  const stacked=endStep(done,'ai');
  expect(stacked.stack.map(i=>i.card.name)).toEqual(['Sneak Attack Delayed Sacrifice']);
  expect(stacked.stack[0].controller).toBe('ai2');
  expect(mawOf(resolveTop(stacked),'ai2')).toBeUndefined();
 });
 it('declines whole with nothing to put, and the validator lets the activation through regardless',()=>{
  const s=setup('ai',{hand:['Forest']});
  const src=s.aiBattlefield[0];
  expect(validate(s,'ai',{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilityOf(src).id}).ok).toBe(true);
  const done=resolveTop(activate(s,'ai'));
  expect(done.stack).toEqual([]);expect(done.aiBattlefield.map(c=>c.name)).toEqual([SNEAK]);
  expect(done.logHistory.at(-1)).toMatch(/no creature card in hand to put onto the battlefield/);
  expect(done.delayedDepartures||[]).toEqual([]);
 });
 it('asks the human through the hand pick, and the pick applies the riders',()=>{
  const s=human(setup('player'),'player');
  const req=ask(activate(s,'player'));
  expect(req).toMatchObject({type:'cardPick',zone:'playerHand',filterTypes:['creature'],count:1,min:0,action:'putToBattlefield',tapped:false,
    riders:{haste:true,departure:'sacrifice',sourceName:SNEAK},sourceCardName:SNEAK});
  expect(req.label).toMatch(/put a creature card from your hand onto the battlefield with haste — sacrifice it at the beginning of the next end step/);
  // Tabletop's pick handler: the chosen card enters with the riders.
  const pending=activate(s,'player');
  const popped={...pending,stack:[]};
  const picked=applyMutations(popped,[{type:'MOVE_CARD',cardId:'player_Grizzly_Bears',to:'battlefield',controller:'player',putRiders:req.riders}],'player',ctx);
  const bears=picked.playerBattlefield.find(c=>c.name===BEARS);
  expect(bears.putHaste).toBe(true);expect(typeof bears.putId).toBe('string');
  expect(picked.delayedDepartures).toEqual([expect.objectContaining({controller:'player',cardId:bears.instanceId,putId:bears.putId,action:'sacrifice',sourceName:SNEAK})]);
  expect(mawOf(picked,'player')).toBeUndefined();expect(picked.playerHand.map(c=>c.name)).toEqual([MAW]);
 });
 it.each(SEATS)('%s: the stamps and the record survive a capture',async side=>{
  const done=resolveTop(activate(setup(side),side));
  expect(fromView(viewFor(done,side),side)).toEqual(done);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(done,{mode:'capture'}))))).state;
  const maw=mawOf(restored,side);
  expect(maw.putHaste).toBe(true);expect(hasKeyword(maw,'haste')).toBe(true);
  expect(restored.delayedDepartures).toEqual([expect.objectContaining({action:'sacrifice',putId:maw.putId,cardId:maw.instanceId})]);
  expect(mawOf(resolveTop(endStep(restored,side)),side)).toBeUndefined();
 });
 it('the practice seat activates it in its own first main phase for a hard hitter, and holds it otherwise',()=>{
  const worth=viewFor(setup('ai2',{hand:[MAW],pool:{R:1}}),'ai2');
  const actions=generateDummyActions(worth).actions;
  const sneak=worth.aiBattlefield.find(c=>c.name===SNEAK);
  expect(actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===sneak.instanceId)).toBe(true);
  const small=viewFor(setup('ai2',{hand:[BEARS]}),'ai2');
  expect(generateDummyActions(small).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
  const later=viewFor(setup('ai2',{hand:[MAW],pool:{R:1},over:{currentPhase:'main2'}}),'ai2');
  expect(generateDummyActions(later).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
});

describe('Elvish Piper and Quicksilver Amulet',()=>{
 it.each(SEATS)('%s: Elvish Piper puts the creature with neither rider and taps',side=>{
  const s=setup(side,{source:PIPER,pool:{G:1}});
  const done=resolveTop(activate(s,side,PIPER));
  const maw=mawOf(done,side);
  expect(maw).toBeTruthy();expect(maw.putHaste).toBeUndefined();expect(maw.putId).toBeUndefined();expect(hasKeyword(maw,'haste')).toBe(false);expect(maw.summoningSickness).toBe(true);
  expect(done[side+'Battlefield'].find(c=>c.name===PIPER).tapped).toBe(true);
  expect(done.delayedDepartures||[]).toEqual([]);
  expect(endStep(done,side).stack).toEqual([]);
 });
 it('Quicksilver Amulet is worth its four mana for a four-drop or better',()=>{
  const view=viewFor(setup('ai',{source:AMULET,pool:{C:4}}),'ai');
  const amulet=view.aiBattlefield.find(c=>c.name===AMULET);
  expect(generateDummyActions(view).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===amulet.instanceId)).toBe(true);
  const done=resolveTop(activate(setup('ai',{source:AMULET,pool:{C:4}}),'ai',AMULET));
  expect(mawOf(done,'ai')).toBeTruthy();expect(mawOf(done,'ai').putHaste).toBeUndefined();
 });
});

describe('Through the Breach',()=>{
 it.each(SEATS)('%s: the spell puts the creature with both riders and reaches the graveyard',side=>{
  const s=setup(side,{source:PIPER,hand:[BREACH,MAW,BEARS],pool:{R:2,C:3}});
  const breach=s[side+'Hand'].find(c=>c.name===BREACH);
  expect(validate(s,side,{type:'CAST_SPELL',cardId:breach.instanceId}).ok).toBe(true);
  const pending=act(s,side,{type:'CAST_SPELL',cardId:breach.instanceId});
  expect(pending.stack.map(i=>i.card.name)).toEqual([BREACH]);
  const done=resolveTop(pending);
  const maw=mawOf(done,side);
  expect(maw.putHaste).toBe(true);expect(typeof maw.putId).toBe('string');
  expect(done[side+'Graveyard'].map(c=>c.name)).toEqual([BREACH]);
  expect(done.delayedDepartures).toEqual([expect.objectContaining({action:'sacrifice',putId:maw.putId,sourceName:BREACH})]);
  expect(mawOf(resolveTop(endStep(done,side)),side)).toBeUndefined();
 });
 it('asks the human which creature, with the spell already in its graveyard',()=>{
  const s=human(setup('player',{source:PIPER,hand:[BREACH,MAW],pool:{R:2,C:3}}),'player');
  const breach=s.playerHand.find(c=>c.name===BREACH);
  const req=ask(act(s,'player',{type:'CAST_SPELL',cardId:breach.instanceId}));
  expect(req).toMatchObject({type:'cardPick',zone:'playerHand',filterTypes:['creature'],min:0,action:'putToBattlefield',riders:{haste:true,departure:'sacrifice',sourceName:BREACH}});
 });
});
