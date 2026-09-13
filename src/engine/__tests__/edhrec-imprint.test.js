import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-imprint.json';
import {fourSeatState,twoSeatState,SEATS,basic,human,lifeOf} from './deckd.fixture';
import {compileAbilities,activatableAbilities,manaAbilityChoices,decisionServedTrigger,decisionServedActivated,soleImprintFromHand,soleImprintCopyCast,toMutations,stackedEffectRequired} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {answerResolutionChoice} from '../resolutionChoices';
import {finishResolutionCast} from '../resolutionCast';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {computeStatics} from '../statics';
import {getManaProduction} from '../../services/rules';
import {imprintHandKey,imprintedCards,colorsOf,aiImprintPick,imprintCandidates} from '../imprintHand';
const ctx={forceStackTriggers:true};
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/[^A-Za-z]/g,''),owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const mox=(side,extra)=>card('Chrome Mox',side,extra);
const scepter=(side,extra)=>card('Isochron Scepter',side,extra);
const lands=(side,n,name='Mountain',colour='R')=>Array.from({length:n},(_,i)=>basic(side,`${name.toLowerCase()}${i}`,name,colour));
const board=(side,cards,over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:cards,...over});
const abilities=(s,c)=>activatableAbilities(c,computeStatics(s));
const act=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:abilities(s,c)[0]?.id,...extra},side,'ai'),ctx).state,side);
const cast=(s,side,c,extra={})=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:c.instanceId,...extra},side,'ai'),ctx).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const find=(s,seat,id)=>s[seat+'Battlefield'].find(c=>c.instanceId===id);
const mutate=(s,ms)=>applyMutations(s,ms,s.activePlayer,ctx);
const capture=async s=>{expect(canRestorePendingRequests(s)).toBe(true);return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;};
const others=side=>SEATS.filter(s=>s!==side);
const exiled=(s,side,name)=>s[side+'Exile'].find(c=>c.name===name);
/** Cast the artifact from hand, resolve it, and resolve its imprint trigger. */
const enter=(s,side,artifact)=>{const pending=cast(s,side,artifact);expect(pending.stack).toHaveLength(1);const entered=resolve(pending);expect(entered.stack).toHaveLength(1);expect(entered.stack[0].card.isTrigger).toBe(true);return resolve(entered);};
/** A Scepter already on the battlefield with `name` imprinted, plus lands. */
const scepterBoard=(side,name,extra={})=>{const sc=scepter(side);const s=board(side,[sc,...lands(side,2,'Island','U'),...lands(side,2)],extra);
 s[side+'Exile']=[card(name,side,{imprintedBy:imprintHandKey(sc),imprintOrdinal:1})];return {s,sc};};

describe('imprint from hand: Chrome Mox and Isochron Scepter',()=>{
 it('compiles both artifacts as an imprint trigger plus a mana ability or a copy window, all rung-only',()=>{
  const m=mox('ai'),sc=scepter('ai'),mAll=compileAbilities(m),sAll=compileAbilities(sc);
  expect(soleImprintFromHand(mAll[0])).toMatchObject({filter:{excludeTypes:['artifact','land']},optional:true});
  expect(soleImprintFromHand(sAll[0])).toMatchObject({filter:{types:['instant'],mvMax:2}});
  expect(mAll[1].kind).toBe('mana');expect(mAll[1].effects[0]).toMatchObject({kind:'mana',imprintedColors:true});
  expect(sAll[1].kind).toBe('activated');expect(soleImprintCopyCast(sAll[1])).toBeTruthy();expect(sAll[1].costs.map(c=>c.kind)).toEqual(['mana','tap']);
  expect(decisionServedTrigger(mAll[0])).toBe(true);expect(decisionServedTrigger(sAll[0])).toBe(true);expect(decisionServedActivated(sAll[1])).toBe(true);
  expect(stackedEffectRequired(mAll[0])).toBe(true);expect(toMutations(mAll[0],{controller:'ai',sourceCard:m,state:fourSeatState()})).toEqual([]);
  expect(toMutations(sAll[1],{controller:'ai',sourceCard:sc,state:fourSeatState()})).toEqual([]);
  expect(colorsOf(card('Counterspell','ai'))).toEqual(['U']);expect(colorsOf(card('Naturalize','ai'))).toEqual(['G']);expect(colorsOf(card('Arcane Signet','ai'))).toEqual([]);
 });
 it.each(SEATS)('%s casts Chrome Mox for free, imprints by policy, and taps it for the imprinted colour',side=>{
  const m=mox(side),bolt=card('Lightning Bolt',side),second=card('Lightning Bolt',side,{instanceId:side+'_bolt2'}),naturalize=card('Naturalize',side),signet=card('Arcane Signet',side);
  const s=board(side,[],{[side+'Hand']:[m,bolt,second,naturalize,signet]});
  const done=enter(s,side,m);
  const live=find(done,side,m.instanceId);expect(live).toBeTruthy();
  // Red is the seat's most-wanted colour (two Bolts against one Naturalize), and a Bolt is the cheapest red card.
  const imprinted=imprintedCards(done,live);expect(imprinted).toHaveLength(1);expect(imprinted[0].name).toBe('Lightning Bolt');
  expect(imprinted[0].imprintedBy).toBe(imprintHandKey(live));expect(live.imprintedColors).toEqual(['R']);expect(live.imprintedName).toBe('Lightning Bolt');
  expect(done[side+'Hand'].map(c=>c.name).sort()).toEqual(['Arcane Signet','Lightning Bolt','Naturalize']);expect(done.stack).toEqual([]);
  const choices=manaAbilityChoices(compileAbilities(live).find(a=>a.kind==='mana'),{source:live,state:done,side});
  expect(choices.map(c=>c.key)).toEqual(['R']);
  // A plain tap-for-mana ability is the solver's: the second Bolt is paid by tapping the Mox for its imprinted red.
  const remaining=done[side+'Hand'].find(c=>c.instanceId===second.instanceId);
  const paid=cast({...done,priorityPlayer:side},side,remaining,{targetCardId:others(side)[0]});
  expect(paid.stack.map(i=>i.card.name)).toEqual(['Lightning Bolt']);expect(find(paid,side,m.instanceId).tapped).toBe(true);
  const green=cast({...done,priorityPlayer:side},side,done[side+'Hand'].find(c=>c.name==='Naturalize'),{targetCardId:signet.instanceId});expect(green.stack).toEqual([]);
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it('asks a human which eligible card to imprint, keeps the choice through capture, and honours a decline',async()=>{
  const m=mox('player'),bolt=card('Lightning Bolt','player'),signet=card('Arcane Signet','player'),forest=card('Forest','player');
  const s=human(board('player',[],{playerHand:[m,bolt,signet,forest]}),'player');
  const pending=cast(s,'player',m);const entered=resolve(pending);
  const r=resolveScriptedItem(entered,entered.stack.at(-1),ctx);expect(r.handled).toBe(true);
  const asked=r.state;expect(asked.pendingResolutionChoice).toMatchObject({kind:'cards',resumeKey:'imprintHand',min:0,max:1,who:'player',sourceCardName:'Chrome Mox'});
  expect(asked.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Lightning Bolt']);
  const restored=await capture(asked);expect(restored.pendingResolutionChoice).toMatchObject({resumeKey:'imprintHand'});
  const chosen=answerResolutionChoice(restored,[restored.pendingResolutionChoice.cards[0].instanceId],{});
  expect(chosen.pendingResolutionChoice).toBeFalsy();expect(chosen.stack).toEqual([]);
  const live=find(chosen,'player',m.instanceId);expect(live.imprintedColors).toEqual(['R']);expect(imprintedCards(chosen,live)).toHaveLength(1);
  expect(chosen.playerHand.map(c=>c.name).sort()).toEqual(['Arcane Signet','Forest']);
  const declined=answerResolutionChoice(asked,[],{});expect(declined.stack).toEqual([]);expect(find(declined,'player',m.instanceId).imprintedColors).toBeUndefined();
  expect(declined.playerHand).toHaveLength(3);expect(declined.logHistory.some(l=>/exiles nothing/.test(l))).toBe(true);
  expect(answerResolutionChoice(asked,[signet.instanceId],{})).toBe(asked);
 });
 it('an empty or ineligible hand resolves the trigger with no imprint, and the Mox then taps for nothing',()=>{
  const m=mox('ai2');const s=board('ai2',[],{ai2Hand:[m,card('Arcane Signet','ai2'),card('Forest','ai2')]});
  const done=enter(s,'ai2',m);const live=find(done,'ai2',m.instanceId);expect(live.imprintedColors).toBeUndefined();expect(imprintedCards(done,live)).toEqual([]);
  expect(manaAbilityChoices(compileAbilities(live).find(a=>a.kind==='mana'),{source:live,state:done,side:'ai2'})).toEqual([]);
  expect(getManaProduction(live,{battlefield:[live]})?.options||[]).toEqual([]);
  const bolt=card('Lightning Bolt','ai2');const refused=cast({...done,ai2Hand:[bolt]},'ai2',bolt,{targetCardId:'ai'});expect(refused.stack).toEqual([]);
 });
 it('the imprinted colours pay for a real spell through the mana solver',()=>{
  const m=mox('ai',{imprintedColors:['R'],imprintedName:'Naturalize'}),bolt=card('Lightning Bolt','ai');
  const s=board('ai',[m],{aiHand:[bolt]});s.aiExile=[card('Naturalize','ai',{imprintedBy:imprintHandKey(m),imprintOrdinal:1})];
  const pending=cast(s,'ai',bolt,{targetCardId:'ai2'});expect(pending.stack.map(i=>i.card.name)).toEqual(['Lightning Bolt']);expect(find(pending,'ai',m.instanceId).tapped).toBe(true);
  const done=resolve(pending);expect(done.ai2Life).toBe(37);
 });
 it('the imprint leaving exile un-imprints the artifact, and a returned artifact is a new object with nothing imprinted',()=>{
  const m=mox('ai'),bolt=card('Lightning Bolt','ai');
  const s=board('ai',[],{aiHand:[m,bolt]});const done=enter(s,'ai',m);const live=find(done,'ai',m.instanceId);expect(live.imprintedColors).toEqual(['R']);
  const back=mutate(done,[{type:'MOVE_CARD',cardId:bolt.instanceId,to:'hand'}]);
  expect(find(back,'ai',m.instanceId).imprintedColors).toBeUndefined();expect(imprintedCards(back,find(back,'ai',m.instanceId))).toEqual([]);expect(back.aiHand.find(c=>c.name==='Lightning Bolt').imprintedBy).toBeUndefined();
  const bounced=mutate(done,[{type:'MOVE_CARD',cardId:m.instanceId,to:'hand'}]);expect(exiled(bounced,'ai','Lightning Bolt').imprintedBy).toBe(imprintHandKey(live));
  const recast=enter({...bounced,aiHand:bounced.aiHand.filter(c=>c.name==='Chrome Mox')},'ai',bounced.aiHand.find(c=>c.name==='Chrome Mox'));
  const fresh=find(recast,'ai',m.instanceId);expect(imprintedCards(recast,fresh)).toEqual([]);expect(fresh.imprintedColors).toBeUndefined();expect(exiled(recast,'ai','Lightning Bolt').imprintedBy).toBe(imprintHandKey(live));
 });
 it('capture keeps the hand imprint link and the colour stamp',async()=>{
  const m=mox('ai3'),bolt=card('Lightning Bolt','ai3');const done=enter(board('ai3',[],{ai3Hand:[m,bolt]}),'ai3',m);
  const restored=await capture(done);const live=find(restored,'ai3',m.instanceId);
  expect(live.imprintedColors).toEqual(['R']);expect(live.imprintedName).toBe('Lightning Bolt');expect(imprintedCards(restored,live).map(c=>c.name)).toEqual(['Lightning Bolt']);
 });
 it.each(SEATS)('%s pays a real Scepter activation and casts the imprinted copy for free at an opponent',side=>{
  const {s,sc}=scepterBoard(side,'Lightning Bolt');
  const pending=act(s,side,sc);expect(pending.stack).toHaveLength(1);expect(find(pending,side,sc.instanceId).tapped).toBe(true);expect(pending[side+'Battlefield'].filter(c=>/Mountain|Island/.test(c.name)&&c.tapped)).toHaveLength(2);
  const opened=resolve(pending);
  expect(opened.pendingResolutionCast).toBeNull();expect(opened.stack).toHaveLength(1);expect(opened.stack[0].card).toMatchObject({name:'Lightning Bolt',isCopy:true});
  const done=resolve(opened);
  const hit=others(side).filter(o=>done[o+'Life']===37);expect(hit).toHaveLength(1);expect(done[side+'Life']).toBe(40);
  expect(done[side+'Exile'].filter(c=>c.name==='Lightning Bolt')).toHaveLength(1);expect(exiled(done,side,'Lightning Bolt').imprintedBy).toBe(imprintHandKey(sc));
  expect(SEATS.flatMap(x=>[...done[x+'Graveyard'],...done[x+'Exile']]).some(c=>c.isCopy)).toBe(false);expect(done.stack).toEqual([]);
 });
 it('offers a human the copy through the resolution-cast window, survives capture there, and removes the copy when declined',async()=>{
  const {s,sc}=scepterBoard('player','Lightning Bolt');const hs=human(s,'player');
  const opened=resolve(act(hs,'player',sc));
  const w=opened.pendingResolutionCast;expect(w).toMatchObject({controller:'player',cleanup:'removeCopies',multiple:false});expect(w.cardIds).toHaveLength(1);
  const copy=opened.playerExile.find(c=>c.instanceId===w.cardIds[0]);expect(copy).toMatchObject({name:'Lightning Bolt',isCopy:true});expect(copy.castPermission).toMatchObject({free:true,by:'player'});
  const restored=await capture(opened);expect(restored.pendingResolutionCast.cardIds).toHaveLength(1);
  const declined=finishResolutionCast(restored);expect(declined.pendingResolutionCast).toBeNull();expect(declined.stack).toEqual([]);
  expect(declined.playerExile.filter(c=>c.name==='Lightning Bolt')).toHaveLength(1);expect(declined.playerExile[0].isCopy).toBeUndefined();expect(declined.playerExile[0].imprintedBy).toBe(imprintHandKey(sc));
  const castCopy=fromView(applyAiAction(viewFor(restored,'player'),swapAction({type:'CAST_SPELL',cardId:copy.instanceId,targetCardId:'ai2'},'player','ai'),ctx).state,'player');
  expect(castCopy.stack.at(-1).card).toMatchObject({name:'Lightning Bolt',isCopy:true});expect(castCopy.pendingResolutionCast).toBeNull();
  const done=resolve(castCopy);expect(done.ai2Life).toBe(37);expect(done.playerExile.filter(c=>c.name==='Lightning Bolt')).toHaveLength(1);
 });
 it('a Scepter with nothing imprinted resolves its paid activation doing nothing, and the copy of a countered imprint is still offered',()=>{
  const sc=scepter('ai2');const s=board('ai2',[sc,...lands('ai2',2)]);
  const done=resolve(act(s,'ai2',sc));expect(done.stack).toEqual([]);expect(done.pendingResolutionCast).toBeFalsy();expect(find(done,'ai2',sc.instanceId).tapped).toBe(true);
  expect(done.logHistory.some(l=>/nothing to copy/.test(l))).toBe(true);
  expect(generateDummyActions(board('ai',[scepter('ai'),...lands('ai',2)])).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
  const {s:ready}=scepterBoard('ai','Counterspell');
  expect(generateDummyActions({...ready,currentPhase:'main1'}).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId==='ai_IsochronScepter')).toBe(true);
 });
 it('Isochron Scepter imprints only an instant with mana value 2 or less, taking the most expensive one',()=>{
  const sc=scepter('ai'),bolt=card('Lightning Bolt','ai'),counter=card('Counterspell','ai'),bears=card('Grizzly Bears','ai');
  const s=board('ai',[...lands('ai',2)],{aiHand:[sc,bolt,counter,bears]});
  const trigger=compileAbilities(sc)[0];
  expect(imprintCandidates(s,'ai',soleImprintFromHand(trigger).filter).map(c=>c.name).sort()).toEqual(['Counterspell','Lightning Bolt']);
  expect(aiImprintPick(s,'ai',imprintCandidates(s,'ai',soleImprintFromHand(trigger).filter),soleImprintFromHand(trigger).filter).name).toBe('Counterspell');
  const done=enter(s,'ai',sc);expect(imprintedCards(done,find(done,'ai',sc.instanceId)).map(c=>c.name)).toEqual(['Counterspell']);expect(done.aiHand.map(c=>c.name).sort()).toEqual(['Grizzly Bears','Lightning Bolt']);
 });
 it('the Mox policy prefers the cheapest card in its most-wanted colour and declines a colourless-only hand',()=>{
  const filter={excludeTypes:['artifact','land']};
  const s=board('ai',[],{aiHand:[card('Counterspell','ai'),card('Lightning Bolt','ai'),card('Colossal Dreadmaw','ai')],aiLibrary:[card('Counterspell','ai',{instanceId:'ai_c2'}),card('Counterspell','ai',{instanceId:'ai_c3'})]});
  expect(aiImprintPick(s,'ai',imprintCandidates(s,'ai',filter),filter).name).toBe('Counterspell');
  expect(aiImprintPick(s,'ai',[card('Arcane Signet','ai')],filter)).toBeNull();
 });
 it('drains through the same rungs at two seats',()=>{
  const sc=scepter('ai');const s=twoSeatState({aiBattlefield:[sc,...lands('ai',2)],aiExile:[card('Lightning Bolt','ai',{imprintedBy:imprintHandKey(sc),imprintOrdinal:1})],currentPhase:'main1'});
  const done=resolve(resolve(act(s,'ai',sc)));expect(lifeOf(done)).toEqual({player:37,ai:40});expect(done.aiExile.filter(c=>c.name==='Lightning Bolt')).toHaveLength(1);
 });
});
