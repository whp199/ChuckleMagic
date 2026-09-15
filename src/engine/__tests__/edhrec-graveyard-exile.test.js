// EDHREC cluster 60 — the typed graveyard exile with riders (Deathrite Shaman,
// Scavenging Ooze). "Exile target land card from a graveyard" compiles with
// its type words and the pile's audience, the graveyard target spec offers
// only those cards (zoneTargets.js graveyardExileRiderShape), and the rung
// (resolution.js) re-checks the announced target, exiles it and settles the
// riders on this resolution: a life change, "add one mana of any color" (the
// human's colour question on the chooseOne channel with the exile already
// applied; the practice seat's preferred colour), and the Ooze's conditional
// on the exiled card's type.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-graveyard-exile.json';
import {fourSeatState,SEATS,human,lifeOf} from './deckd.fixture';
import {compileAbilities,decisionServedActivated,stackedEffectRequired,hasTargetedEffect,triggerTargetSpec,graveyardExileRiderShape} from '../abilities';
import {graveyardTargetSpec,zoneTargetCandidates} from '../zoneTargets';
import {aiPolicyTargetsFor} from '../sequencedTargets';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {toScenario,loadScenario} from '../../services/scenario';
const ctx={forceStackTriggers:true};
const SHAMAN='Deathrite Shaman',OOZE='Scavenging Ooze',LANTERN='Soul-Guide Lantern',BOLT='Lightning Bolt',BEARS='Grizzly Bears';
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name.replace(/\W+/g,'_'),owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const others=side=>SEATS.filter(s=>s!==side);
const abilities=c=>compileAbilities(c).filter(a=>a.kind==='activated');
const setup=(side,{source=SHAMAN,pool={B:1,G:2}}={})=>{
 const [victim]=others(side);
 return fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',[side+'Battlefield']:[card(source,side)],
  [side+'Graveyard']:[card('Forest',side,{instanceId:side+'_gy_Forest'})],
  [victim+'Graveyard']:[card(BOLT,victim,{instanceId:victim+'_gy_Bolt'}),card(BEARS,victim,{instanceId:victim+'_gy_Bears'}),card('Swamp',victim,{instanceId:victim+'_gy_Swamp'})],
  [side+'ManaPool']:{W:0,U:0,B:0,R:0,G:0,C:0,...pool},
  ...Object.fromEntries(SEATS.map(s=>[s+'Library',['Forest','Island','Mountain'].map((n,i)=>card(n,s,{instanceId:s+'_lib_'+i}))]))});
};
const act=(state,side,action)=>fromView(applyAiAction(viewFor(state,side),swapAction(action,side,'ai'),ctx).state,side);
const validate=(state,side,action)=>validateAiAction(viewFor(state,side),swapAction(action,side,'ai'));
const activate=(state,side,index,targetCardId,name=SHAMAN)=>{const src=state[side+'Battlefield'].find(c=>c.name===name);
 return act(state,side,{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilities(src)[index].id,targetCardId});};
const resolveTop=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const ask=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toHaveLength(1);return r.requests[0];};
const total=pool=>Object.values(pool||{}).reduce((n,v)=>n+v,0);
const exileNames=(s,side)=>(s[side+'Exile']||[]).map(c=>c.name);

describe('the typed graveyard exile compiles with its riders',()=>{
 it("reads Deathrite Shaman's three abilities and the Ooze; the Lantern's plain trigger is not the shape",()=>{
  const [land,spell,creature]=abilities(card(SHAMAN,'ai'));
  expect(land.effects.map(e=>e.kind)).toEqual(['exileTarget','mana']);expect(land.effects[0]).toMatchObject({zone:'graveyard',cardTypes:['land']});
  expect(spell.effects[0]).toMatchObject({zone:'graveyard',cardTypes:['instant','sorcery']});expect(spell.effects[1]).toMatchObject({kind:'life',amount:-2,who:'opponent',scope:'each'});
  expect(creature.effects[0]).toMatchObject({zone:'graveyard',cardTypes:['creature']});expect(creature.effects[1]).toMatchObject({kind:'life',amount:2});
  for(const a of [land,spell,creature]){
   expect(graveyardExileRiderShape(a)).toBeTruthy();expect(decisionServedActivated(a)).toBe(true);expect(stackedEffectRequired(a)).toBe(true);expect(hasTargetedEffect(a)).toBe(true);
  }
  expect(graveyardTargetSpec(land)).toMatchObject({zone:'graveyard',ownSideOnly:false,opponentOnly:false,hint:'land card in a graveyard'});
  expect(triggerTargetSpec(spell).hint).toBe('instant or sorcery card in a graveyard');
  const [ooze]=abilities(card(OOZE,'ai'));
  expect(ooze.effects[1]).toMatchObject({kind:'conditional',condition:{kind:'exiledCardType',type:'creature'}});
  expect(ooze.effects[1].then.map(e=>e.kind)).toEqual(['counter','life']);
  expect(graveyardExileRiderShape(ooze)).toBeTruthy();expect(decisionServedActivated(ooze)).toBe(true);
  const lantern=compileAbilities(card(LANTERN,'ai')).find(a=>a.kind==='triggered');
  expect(lantern.effects).toEqual([expect.objectContaining({kind:'exileTarget',zone:'graveyard'})]);
  expect(lantern.effects[0].cardTypes).toBeUndefined();expect(graveyardExileRiderShape(lantern)).toBeNull();
 });
 it('offers only cards of the printed type, from every graveyard',()=>{
  const s=setup('ai');const [land,spell,creature]=abilities(s.aiBattlefield[0]);
  expect(zoneTargetCandidates(s,graveyardTargetSpec(land),'ai').map(c=>c.name).sort()).toEqual(['Forest','Swamp']);
  expect(zoneTargetCandidates(s,graveyardTargetSpec(spell),'ai').map(c=>c.name)).toEqual([BOLT]);
  expect(zoneTargetCandidates(s,graveyardTargetSpec(creature),'ai').map(c=>c.name)).toEqual([BEARS]);
 });
});

describe('Deathrite Shaman',()=>{
 it.each(SEATS)('%s: {B},{T} exiles the instant and each opponent loses 2 life',side=>{
  const s=setup(side);const [victim]=others(side);
  const src=s[side+'Battlefield'][0];
  expect(validate(s,side,{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilities(src)[1].id,targetCardId:victim+'_gy_Bolt'}).ok).toBe(true);
  expect(validate(s,side,{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilities(src)[1].id,targetCardId:victim+'_gy_Bears'}).ok).toBe(false);
  expect(validate(s,side,{type:'ACTIVATE_ABILITY',cardId:src.instanceId,abilityId:abilities(src)[1].id}).ok).toBe(false);
  const pending=activate(s,side,1,victim+'_gy_Bolt');
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].targetCardId).toBe(victim+'_gy_Bolt');
  expect(pending[side+'Battlefield'][0].tapped).toBe(true);expect(pending[side+'ManaPool'].B).toBe(0);
  const done=resolveTop(pending);
  expect(exileNames(done,victim)).toEqual([BOLT]);expect(done[victim+'Graveyard'].map(c=>c.name)).toEqual([BEARS,'Swamp']);
  expect(lifeOf(done)).toEqual({...lifeOf(s),...Object.fromEntries(others(side).map(o=>[o,38]))});
  expect(done.logHistory.some(l=>new RegExp(`\\[Resolve\\] "Deathrite Shaman": .* exiles "Lightning Bolt" from .*'s graveyard`).test(l))).toBe(true);
 });
 it.each(SEATS)('%s: {G},{T} exiles the creature card and gains 2 life',side=>{
  const s=setup(side);const [victim]=others(side);
  const done=resolveTop(activate(s,side,2,victim+'_gy_Bears'));
  expect(exileNames(done,victim)).toEqual([BEARS]);expect(done[side+'Life']).toBe(42);
  expect(lifeOf(done)).toEqual({...lifeOf(s),[side]:42});
 });
 it.each(SEATS.filter(s=>s!=='player'))('%s: {T} exiles the land and the practice seat adds its preferred colour',side=>{
  const s=setup(side);const [victim]=others(side);
  const done=resolveTop(activate(s,side,0,victim+'_gy_Swamp'));
  expect(exileNames(done,victim)).toEqual(['Swamp']);expect(total(done[side+'ManaPool'])).toBe(total(s[side+'ManaPool'])+1);
  expect(done.logHistory.some(l=>/\[Resolve\] "Deathrite Shaman": .* adds 1×\{[WUBRG]\}/.test(l))).toBe(true);
 });
 it('{T} asks the human the colour with the exile already applied',()=>{
  const s=human(setup('player'),'player');
  const req=ask(activate(s,'player',0,'ai_gy_Swamp'));
  expect(req).toMatchObject({type:'chooseOne',who:'player',sourceCardName:SHAMAN,min:1,max:1});
  expect(req.labels).toEqual(['Add 1×{W} (White)','Add 1×{U} (Blue)','Add 1×{B} (Black)','Add 1×{R} (Red)','Add 1×{G} (Green)']);
  expect(req.preMutations.map(m=>m.type)).toEqual(['LOG_MESSAGE','MOVE_CARD']);
  // Tabletop's chooseOne dispatch: the pre-mutations, then the chosen option.
  const pending=activate(s,'player',0,'ai_gy_Swamp');
  const base=applyMutations({...pending,stack:[]},req.preMutations,'player',ctx);
  expect(exileNames(base,'ai')).toEqual(['Swamp']);
  const black=applyMutations(base,req.optionMutations[2],'player',ctx);
  expect(black.playerManaPool.B).toBe(pending.playerManaPool.B+1);
 });
 it('fizzles when the card has left the graveyard, with nothing else happening',()=>{
  const s=setup('ai');const [victim]=others('ai');
  const pending=activate(s,'ai',1,victim+'_gy_Bolt');
  expect(pending.stack).toHaveLength(1);
  const moved=applyMutations(pending,[{type:'MOVE_CARD',cardId:victim+'_gy_Bolt',to:'hand'}],victim,ctx);
  const done=resolveTop(moved);
  expect(done.stack).toEqual([]);expect(lifeOf(done)).toEqual(lifeOf(s));expect(exileNames(done,victim)).toEqual([]);
  expect(done.logHistory.at(-1)).toMatch(/\[Fizzle\] "Deathrite Shaman" no longer has a legal instant or sorcery card in a graveyard to exile/);
 });
 it('the practice seat aims at an opponent\'s card first, activates the life abilities, and leaves the mana one alone',()=>{
  const s=setup('ai2');const view=viewFor(s,'ai2');
  const src=view.aiBattlefield[0];const [land,spell,creature]=abilities(src);
  expect(aiPolicyTargetsFor(view,'ai',spell,src)).toEqual({targetCardId:expect.stringMatching(/_gy_Bolt$/)});
  expect(aiPolicyTargetsFor(view,'ai',creature,src)).toEqual({targetCardId:expect.stringMatching(/_gy_Bears$/)});
  expect(aiPolicyTargetsFor(view,'ai',land,src).targetCardId).toMatch(/_gy_Swamp$/);
  const actions=generateDummyActions(view).actions.filter(a=>a.type==='ACTIVATE_ABILITY');
  expect(actions).toHaveLength(1);expect(actions[0].abilityId).not.toBe(land.id);expect(actions[0].targetCardId).toMatch(/_gy_(Bolt|Bears)$/);
  const empty=viewFor(fourSeatState({activePlayer:'ai2',priorityPlayer:'ai2',currentPhase:'main1',ai2Battlefield:[card(SHAMAN,'ai2')],ai2ManaPool:{W:0,U:0,B:1,R:0,G:1,C:0}}),'ai2');
  expect(generateDummyActions(empty).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
 it.each(SEATS)('%s: the activation survives a capture with its graveyard target',async side=>{
  const s=setup(side);const [victim]=others(side);
  const pending=activate(s,side,2,victim+'_gy_Bears');
  expect(fromView(viewFor(pending,side),side)).toEqual(pending);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))))).state;
  expect(restored.stack).toHaveLength(1);
  const done=resolveTop(restored);
  expect(exileNames(done,victim)).toEqual([BEARS]);expect(done[side+'Life']).toBe(42);
 });
});

describe('Scavenging Ooze',()=>{
 it.each(SEATS)('%s: a creature card grows the Ooze and gains 1 life; a land does neither',side=>{
  const s=setup(side,{source:OOZE,pool:{G:2}});const [victim]=others(side);
  const grown=resolveTop(activate(s,side,0,victim+'_gy_Bears',OOZE));
  const ooze=grown[side+'Battlefield'].find(c=>c.name===OOZE);
  expect(exileNames(grown,victim)).toEqual([BEARS]);expect(ooze.counters['+1/+1']).toBe(1);expect(grown[side+'Life']).toBe(41);
  const flat=resolveTop(activate(grown,side,0,victim+'_gy_Swamp',OOZE));
  expect(exileNames(flat,victim)).toEqual([BEARS,'Swamp']);expect(flat[side+'Battlefield'].find(c=>c.name===OOZE).counters['+1/+1']).toBe(1);expect(flat[side+'Life']).toBe(41);
  expect(flat.logHistory.some(l=>/"Swamp" was not a creature card — nothing more happens/.test(l))).toBe(true);
 });
 it('an Ooze that left is a new object: the life still comes, the counter does not',()=>{
  const s=setup('ai',{source:OOZE,pool:{G:2}});const [victim]=others('ai');
  const pending=activate(s,'ai',0,victim+'_gy_Bears',OOZE);
  expect(pending.stack).toHaveLength(1);
  const replaced={...pending,aiBattlefield:pending.aiBattlefield.map(c=>c.name===OOZE?{...c,enteredAt:99,counters:{}}:c)};
  const done=resolveTop(replaced);
  expect(exileNames(done,victim)).toEqual([BEARS]);expect(done.aiLife).toBe(41);
  expect(done.aiBattlefield.find(c=>c.name===OOZE).counters['+1/+1']).toBeUndefined();
 });
 it('the practice seat aims at a creature card in an opponent\'s graveyard, and holds with none',()=>{
  const s=setup('ai2',{source:OOZE,pool:{G:2}});const view=viewFor(s,'ai2');
  const src=view.aiBattlefield[0];const [ability]=abilities(src);
  expect(aiPolicyTargetsFor(view,'ai',ability,src)).toEqual({targetCardId:expect.stringMatching(/_gy_Bears$/)});
  expect(generateDummyActions(view).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&/_gy_Bears$/.test(a.targetCardId))).toBe(true);
  const noCreature={...view,ai2Graveyard:[],ai3Graveyard:[],playerGraveyard:[]};
  const lands=Object.fromEntries(Object.keys(view).filter(k=>/Graveyard$/.test(k)).map(k=>[k,(view[k]||[]).filter(c=>!/creature/i.test(c.typeLine))]));
  expect(generateDummyActions({...noCreature,...lands}).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
 });
});
