// EDHREC cluster 109 — the graveyard family: Life from the Loam's up-to-three
// land return (distinct grouped targets) and its dredge, Agadeem's Awakening's
// graveyard X session, and Conduit of Worlds' once-only cast window with its
// no-spell condition and its self lock.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-family.json';
import {fourSeatState,SEATS,human} from './deckd.fixture';
import {compileAbilities,compiledSpellEffects,graveyardVariableSpec,needsVariableTargets,soleGraveyardCastWindow,castableFromExile} from '../abilities';
import {groupedTargetSpecs,groupedTargetSelection,chooseGroupedTargets} from '../groupedTargets';
import {graveyardVariableCandidates,graveyardVariableSelection,graveyardVariablePicks} from '../graveyardVariable';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {drawCards} from '../../services/gameEngine';
import {dredgeOf,dredgeOptions} from '../drawReplacements';
import {answerAiDrawPark} from '../drawResolution';
import {resumeRequest} from '../requests';
import {validateAiAction} from '../../services/aiValidation';
import {pickActionMutations} from '../cardPick';
import {castForbiddenBySource} from '../statics';
import {pushSpellToStack} from '../events';
import {printedCastTimingProblem} from '../castingTiming';

const ctx={forceStackTriggers:true};
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const basic=(name,side,id)=>card(name,side,{instanceId:side+'_'+id});
const names=cards=>cards.map(c=>c.name);
const library=(side,n)=>Array.from({length:n},(_,i)=>basic(i%2?'Island':'Forest',side,'lib'+i));

describe('Life from the Loam — up to three target land cards, each a different card',()=>{
 const loam=card('Life from the Loam');
 it('compiles whole: three distinct land groups and the dredge property; the spell effects stand',()=>{
  const abilities=compileAbilities(loam);
  expect(abilities.map(a=>a.kind)).toEqual(['spell','property']);
  expect(abilities[0].effects[0]).toMatchObject({kind:'groupedGraveyardReturn',types:['land','land','land'],distinct:true});
  expect(abilities[1]).toMatchObject({property:'dredge',amount:3});
  expect(compiledSpellEffects(loam)).toHaveLength(1);
  const specs=groupedTargetSpecs(loam);
  expect(specs).toHaveLength(3);expect(specs.every(s=>s.distinct&&s.zone==='graveyard'&&s.ownSideOnly)).toBe(true);
 });
 it('the selection admits three different lands, refuses a repeated card and a non-land',()=>{
  const s=fourSeatState({playerGraveyard:[basic('Forest','player','g1'),basic('Island','player','g2'),basic('Swamp','player','g3'),card('Grizzly Bears','player')]});
  expect(groupedTargetSelection(s,loam,'player',[{group:0,targetId:'player_g1'},{group:1,targetId:'player_g2'},{group:2,targetId:'player_g3'}])).toBe(true);
  expect(groupedTargetSelection(s,loam,'player',[{group:0,targetId:'player_g1'},{group:1,targetId:'player_g1'}])).toBe(false);
  expect(groupedTargetSelection(s,loam,'player',[{group:0,targetId:'player_Grizzly_Bears'}])).toBe(false);
  expect(groupedTargetSelection(s,loam,'player',[{group:0,targetId:'player_g2'}])).toBe(true);
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s: the engine seat takes three different lands from four, and every land it has from two; the resolution returns them to hand',side=>{
  const mine=card('Life from the Loam',side);
  const four=fourSeatState({[side+'Graveyard']:[basic('Forest',side,'g1'),basic('Island',side,'g2'),basic('Swamp',side,'g3'),basic('Forest',side,'g4'),card('Grizzly Bears',side)]});
  const groups=chooseGroupedTargets(four,mine,side);
  expect(groups).toHaveLength(3);expect(new Set(groups.map(g=>g.targetId)).size).toBe(3);
  const two=fourSeatState({[side+'Graveyard']:[basic('Forest',side,'g1'),basic('Island',side,'g2')]});
  expect(chooseGroupedTargets(two,mine,side)).toHaveLength(2);
  const item={instanceId:'stack_loam',card:mine,controller:side,targetGroups:groups,targetCardIds:groups.map(g=>g.targetId),targetCardId:groups[0].targetId,countered:false};
  const r=resolveScriptedItem({...four,stack:[item]},item,ctx);
  expect(r.handled).toBe(true);
  expect(r.state[side+'Hand'].filter(c=>/\bland\b/i.test(c.typeLine)).length).toBe(3);
  expect(r.state[side+'Graveyard'].map(c=>c.name).sort()).toEqual(['Forest','Grizzly Bears','Life from the Loam']);
 });
});

describe('Life from the Loam — dredge 3',()=>{
 it('reads the keyword and offers the dredge only while the library can pay it',()=>{
  const loam=card('Life from the Loam','ai');
  expect(dredgeOf(loam)).toBe(3);expect(dredgeOf(card('Grizzly Bears'))).toBeNull();
  expect(dredgeOptions(fourSeatState({aiGraveyard:[loam],aiLibrary:library('ai',3)}),'ai')).toEqual([expect.objectContaining({kind:'dredge',amount:3})]);
  expect(dredgeOptions(fourSeatState({aiGraveyard:[loam],aiLibrary:library('ai',2)}),'ai')).toEqual([]);
 });
 it('the draw parks the offer; an engine seat with no land in hand and a deep library dredges — mills three, Loam to hand; with a land in hand it draws',()=>{
  const loam=card('Life from the Loam','ai');
  const s=fourSeatState({aiGraveyard:[loam],aiLibrary:library('ai',12),aiHand:[card('Grizzly Bears','ai')]});
  const parked=drawCards(s,'ai',1);
  expect(parked.pendingResolutionChoice).toMatchObject({resumeKey:'dredgeDraw',kind:'options',min:1,max:1});
  expect(parked.pendingResolutionChoice.labels).toHaveLength(2);
  expect(parked.aiLibrary).toHaveLength(12);
  const answered=answerAiDrawPark(parked,ctx);
  expect(answered.pendingResolutionChoice).toBeFalsy();
  expect(answered.aiLibrary).toHaveLength(9);
  expect(names(answered.aiHand)).toEqual(['Grizzly Bears','Life from the Loam']);
  expect(answered.aiGraveyard).toHaveLength(3);
  expect(answered.logHistory.some(l=>/\[Dredge\] AI mills 3 cards instead of drawing and returns "Life from the Loam" to their hand\./.test(l))).toBe(true);
  const withLand=answerAiDrawPark(drawCards({...s,aiHand:[basic('Forest','ai','h1')]},'ai',1),ctx);
  expect(withLand.aiLibrary).toHaveLength(11);expect(withLand.aiHand).toHaveLength(2);expect(names(withLand.aiGraveyard)).toEqual(['Life from the Loam']);
 });
 it('through the applier: a two-card draw dredges once (the library then too shallow to spare more) and draws the second',()=>{
  const loam=card('Life from the Loam','ai');
  const s=fourSeatState({aiGraveyard:[loam],aiLibrary:library('ai',12)});
  const next=applyMutations(s,[{type:'DRAW_CARDS',controller:'ai',amount:2}],'ai',ctx);
  expect(next.pendingResolutionChoice).toBeFalsy();
  expect(next.aiLibrary).toHaveLength(8);
  expect(next.aiHand).toHaveLength(2);
  expect(next.aiHand.some(c=>c.name==='Life from the Loam')).toBe(true);
 });
 it('the human is asked: taking the dredge mills and returns; taking the draw draws once without a second offer',()=>{
  const loam=card('Life from the Loam','player');
  const s=human(fourSeatState({playerGraveyard:[loam],playerLibrary:library('player',12)}),'player');
  const parked=drawCards(s,'player',1);
  expect(parked.pendingResolutionChoice.resumeKey).toBe('dredgeDraw');
  const dredged=resumeRequest(parked,parked.pendingResolutionChoice,0,ctx);
  expect(dredged.request).toBeNull();
  expect(dredged.state.playerLibrary).toHaveLength(9);expect(names(dredged.state.playerHand)).toEqual(['Life from the Loam']);
  const drew=resumeRequest(parked,parked.pendingResolutionChoice,1,ctx);
  expect(drew.request).toBeNull();expect(drew.state.pendingResolutionChoice).toBeFalsy();
  expect(drew.state.playerLibrary).toHaveLength(11);expect(drew.state.playerHand).toHaveLength(1);expect(names(drew.state.playerGraveyard)).toEqual(['Life from the Loam']);
 });
});

describe("Agadeem's Awakening — the graveyard X session",()=>{
 const agadeem=(side,x)=>card("Agadeem's Awakening // Agadeem, the Undercrypt",side,x!==undefined?{xValue:x}:{});
 it('compiles whole: the X session spec; the any-number refusal no longer applies',()=>{
  const a=agadeem('player');
  expect(compiledSpellEffects(a)[0].effects[0]).toMatchObject({kind:'graveyardVariableReturn',types:['creature'],mvMax:'X',distinctManaValues:true});
  expect(graveyardVariableSpec(a)).toMatchObject({zone:'graveyard',ownSideOnly:true,distinctManaValues:true});
  expect(needsVariableTargets(a)).toBe(false);
 });
 it('candidates, the selection rule and the engine seat\'s picks at X=2',()=>{
  const s=fourSeatState({aiGraveyard:[card('Memnite','ai'),card('Llanowar Elves','ai'),card('Grizzly Bears','ai'),card('Grizzly Bears','ai',{instanceId:'ai_bears2',power:'3'}),card('Trained Armodon','ai'),card('Sol Ring','ai')]});
  const a=agadeem('ai');
  expect(names(graveyardVariableCandidates(s,a,'ai',2)).sort()).toEqual(['Grizzly Bears','Grizzly Bears','Llanowar Elves','Memnite']);
  expect(graveyardVariableSelection(s,a,'ai',['ai_Memnite','ai_Llanowar_Elves','ai_Grizzly_Bears'],2)).toBe(true);
  expect(graveyardVariableSelection(s,a,'ai',[],2)).toBe(true);
  expect(graveyardVariableSelection(s,a,'ai',['ai_Grizzly_Bears','ai_bears2'],2)).toBe(false);
  expect(graveyardVariableSelection(s,a,'ai',['ai_Trained_Armodon'],2)).toBe(false);
  expect(graveyardVariableSelection(s,a,'ai',['ai_Trained_Armodon'],3)).toBe(true);
  expect(graveyardVariablePicks(s,a,'ai',2)).toEqual(['ai_bears2','ai_Llanowar_Elves','ai_Memnite']);
 });
 it.each(SEATS)('%s resolves it at X=2: the announced cards enter; a repeated mana value and a card that left are skipped; none is not a fizzle',side=>{
  const s=fourSeatState({[side+'Graveyard']:[card('Memnite',side),card('Llanowar Elves',side),card('Grizzly Bears',side),card('Grizzly Bears',side,{instanceId:side+'_bears2'})]});
  const cast=(ids,extra={})=>{const item={instanceId:'stack_agadeem',card:agadeem(side,2),controller:side,targetCardIds:ids,targetCardId:ids[0]??null,countered:false};
   const r=resolveScriptedItem({...s,...extra,stack:[item]},item,ctx);expect(r.handled).toBe(true);return r.state;};
  const full=cast([side+'_Memnite',side+'_Llanowar_Elves',side+'_Grizzly_Bears',side+'_bears2']);
  expect(names(full[side+'Battlefield']).sort()).toEqual(['Grizzly Bears','Llanowar Elves','Memnite']);
  expect(names(full[side+'Graveyard']).sort()).toEqual(["Agadeem's Awakening // Agadeem, the Undercrypt",'Grizzly Bears']);
  const gone=cast([side+'_Memnite',side+'_Llanowar_Elves'],{[side+'Graveyard']:[card('Memnite',side)]});
  expect(names(gone[side+'Battlefield'])).toEqual(['Memnite']);
  const none=cast([]);
  expect(none[side+'Battlefield']).toEqual([]);
  expect(none.logHistory.some(l=>/nothing to return/.test(l))).toBe(true);
  expect(none.logHistory.some(l=>/\[Fizzle\]/.test(l))).toBe(false);
 });
 it('the validator accepts distinct picks within X and refuses a repeated mana value',()=>{
  const a=agadeem('ai');
  // A sorcery: the seat's own main phase.
  const s=fourSeatState({activePlayer:'ai',priorityPlayer:'ai',aiHand:[a],aiGraveyard:[card('Memnite','ai'),card('Grizzly Bears','ai'),card('Grizzly Bears','ai',{instanceId:'ai_bears2'})],aiManaPool:{W:0,U:0,B:6,R:0,G:0,C:0}});
  const action={type:'CAST_SPELL',cardId:a.instanceId,targetCardIds:['ai_Memnite','ai_Grizzly_Bears'],xValue:2};
  expect(validateAiAction(s,action).ok).toBe(true);
  expect(validateAiAction(s,{...action,targetCardIds:['ai_Grizzly_Bears','ai_bears2']}).ok).toBe(false);
  expect(validateAiAction(s,{...action,targetCardIds:['ai_Grizzly_Bears'],xValue:1}).ok).toBe(false);
 });
});

describe('Conduit of Worlds — the once-only cast window',()=>{
 it('compiles whole: the pick and the window with its two riders',()=>{
  const conduit=card('Conduit of Worlds');
  const ability=compileAbilities(conduit).find(a=>a.kind==='activated');
  expect(ability.effects.map(e=>e.kind)).toEqual(['chooseGraveyardCard','playExiledWindow']);
  expect(ability.timing).toBe('sorcery');
  expect(soleGraveyardCastWindow(ability)).toMatchObject({filterTypes:['nonland permanent'],verb:'cast',onlyIfNoSpellsCastThisTurn:true,lockCastsAfter:true});
 });
 const abilityItem=(source,controller)=>{const ability=compileAbilities(source).find(a=>a.kind==='activated');
  return {instanceId:'stack_conduit',card:{name:source.name+' Ability',typeLine:'Activated Ability',manaCost:'',cmc:0,rulesText:ability.effectText,instanceId:source.instanceId+'_ability',isAbility:true,originalCard:source,ability},controller,targetCardId:null,countered:false,isAbility:true};};
 it('an engine seat that has cast nothing this turn stamps its best nonland permanent card castable — once only; the window closes once it casts a spell; a seat that already cast gets no window',()=>{
  const conduit=card('Conduit of Worlds','ai');
  const s=fourSeatState({aiBattlefield:[conduit],aiGraveyard:[card('Sol Ring','ai'),card('Serra Angel','ai'),basic('Forest','ai','g1')]});
  const r=resolveScriptedItem({...s,stack:[abilityItem(conduit,'ai')]},abilityItem(conduit,'ai'),ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  const angel=r.state.aiGraveyard.find(c=>c.name==='Serra Angel');
  expect(angel.castPermission).toMatchObject({by:'ai',zone:'graveyard',onlyIfNoSpellsCastThisTurn:true,lockAfter:true});
  expect(castableFromExile(angel,r.state,'ai')).toBe(true);
  expect(castableFromExile(angel,{...r.state,spellsCastThisTurn:{ai:{all:1,noncreature:0}}},'ai')).toBe(false);
  const busy=resolveScriptedItem({...s,spellsCastThisTurn:{ai:{all:1,noncreature:1}},stack:[abilityItem(conduit,'ai')]},abilityItem(conduit,'ai'),ctx);
  expect(busy.state.aiGraveyard.every(c=>!c.castPermission)).toBe(true);
  expect(busy.state.logHistory.some(l=>/has already cast a spell this turn — no cast window opens/.test(l))).toBe(true);
 });
 it('the human is asked for a nonland permanent card, and the once-only pick action stamps both riders',()=>{
  const conduit=card('Conduit of Worlds','player');
  const s=human(fourSeatState({playerBattlefield:[conduit],playerGraveyard:[card('Sol Ring','player'),basic('Forest','player','g1')]}),'player');
  const r=resolveScriptedItem({...s,stack:[abilityItem(conduit,'player')]},abilityItem(conduit,'player'),ctx);
  expect(r.requests[0]).toMatchObject({type:'cardPick',zone:'playerGraveyard',action:'grantCastWindowOnce',filterTypes:['nonland permanent'],count:1,min:1});
  expect(pickActionMutations('grantCastWindowOnce',['player_Sol_Ring'],{controller:'player'})).toEqual([{type:'GRANT_CAST_WINDOW',cardId:'player_Sol_Ring',controller:'player',onlyIfNoSpellsCastThisTurn:true,lockAfter:true}]);
 });
 it('casting through the window locks that seat, and only that seat, out of further casts this turn',()=>{
  const ring=card('Sol Ring','ai');
  const s=fourSeatState({aiGraveyard:[ring]});
  const stacked=pushSpellToStack(s,{instanceId:'stack_ring',card:{...ring},controller:'ai',castFrom:'graveyard',castLockAfter:'Conduit of Worlds',targetCardId:null,countered:false},ctx).state;
  expect(stacked.castLockThisTurn).toEqual([{seat:'ai',scope:'spells',source:'Conduit of Worlds',self:true}]);
  expect(stacked.logHistory.some(l=>/AI can't cast additional spells this turn \("Conduit of Worlds"\)\./.test(l))).toBe(true);
  const bears=card('Grizzly Bears','ai');
  expect(castForbiddenBySource(stacked,'ai',bears,'hand')).toMatchObject({why:'lock',self:true,name:'Conduit of Worlds'});
  expect(castForbiddenBySource(stacked,'player',card('Grizzly Bears','player'),'hand')).toBeNull();
  expect(printedCastTimingProblem(bears,stacked,'ai','hand')).toBe("Conduit of Worlds: you can't cast additional spells this turn.");
 });
});
