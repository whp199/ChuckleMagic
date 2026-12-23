import {describe,it,expect,vi,afterEach} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compileAbilities,canLevelUp} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {viewFor,fromView,swapAction} from '../mirror';
import {classLevelOf,migrateClassLevels} from '../classLevels';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {progressPhase} from '../../services/gameEngine';
import {loadScenario,toScenario} from '../../services/scenario';
import {tokenCopySpec} from '../tokens';
import {loadMatch} from '../../services/matchPersistence';
import {validateAiAction} from '../../services/aiValidation';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
afterEach(()=>vi.unstubAllGlobals());
const name='Warlock Class';
const setup=(side='ai2',level=1)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;
 s[side+'Battlefield']=[card(name,side,{classLevel:level})];s[side+'ManaPool']={B:1,C:7};
 s[side+'Library']=['Forest','Anger','Swamp','Island'].map(n=>card(n,side));return s;
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const activate=(s,to=2,side='ai2')=>{
 const source=s[side+'Battlefield'].find(c=>c.name===name),ability=compileAbilities(source).find(a=>a.effects?.some(e=>e.kind==='levelUp'&&e.to===to));
 const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id};
 const local=viewFor(s,side),checked=validateAiAction(local,swapAction(action,side,'ai'));
 return checked.ok?fromView(applyAiAction(local,checked.action).state,side):s;
};
const end=(s,side=s.activePlayer)=>emitEvent({...s,currentPhase:'end',activePlayer:side},{type:'endStep',controller:side}).state;
const move=(s,id,to='graveyard')=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],s.activePlayer);

describe('Warlock Class paid levels and choices',()=>{
 it.each(seats)('%s pays for level 2, then separately resolves its triggered card choice',side=>{
  const paid=activate(setup(side),2,side);expect(paid.stack).toHaveLength(1);expect(paid[side+'ManaPool']).toMatchObject({B:0,C:6});
  expect(classLevelOf(paid[side+'Battlefield'][0])).toBe(1);
  const leveled=resolve(paid);expect(classLevelOf(leveled[side+'Battlefield'][0])).toBe(2);expect(leveled[side+'Battlefield'][0].counters?.level).toBeUndefined();
  expect(leveled.stack).toHaveLength(1);expect(leveled.stack[0].card.ability.effects[0].kind).toBe('lookChooseGraveyard');expect(leveled[side+'Library']).toHaveLength(4);
  const done=resolve(leveled);expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Anger']);expect(done[side+'Graveyard'].map(c=>c.name)).toEqual(['Forest','Swamp']);expect(done[side+'Library'].map(c=>c.name)).toEqual(['Island']);expect(done.stack).toEqual([]);
 });
 it.each(seats)('no line names the card %s privately took',side=>{
  const done=resolve(resolve(activate(setup(side),2,side))),log=done.logHistory.join('\n');
  expect(done[side+'Hand'].map(c=>c.name)).toEqual(['Anger']);expect(log).toContain('Swamp');expect(log).not.toContain('Anger');
 });
 it('a human must select exactly one looked-at card, and the JSON continuation moves each card once',()=>{
  let s=resolve(activate(setup('player'),2,'player'));s.seats.player.kind='human';s=resolve(s);
  expect(s.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Forest','Anger','Swamp']);expect(s.playerLibrary).toHaveLength(4);
  expect(answerResolutionChoice(s,[])).toBe(s);expect(answerResolutionChoice(s,['player_Island'])).toBe(s);
  s=answerResolutionChoice(JSON.parse(JSON.stringify(s)),['player_Forest']);expect(s.playerHand.map(c=>c.name)).toEqual(['Forest']);expect(s.playerGraveyard.map(c=>c.name)).toEqual(['Anger','Swamp']);expect(s.playerLibrary.map(c=>c.name)).toEqual(['Island']);expect(s.stack).toEqual([]);
 });
 it('the pending choice transposes with the controller and the looked-at identities',()=>{
  let s=resolve(activate(setup('player'),2,'player'));s.seats.player.kind='human';s=resolve(s);
  const local=viewFor(s,'player');expect(local.pendingResolutionChoice.controller).toBe('ai');
  s=fromView(answerResolutionChoice(local,['ai_Swamp']),'player');expect(s.playerHand.map(c=>c.name)).toEqual(['Swamp']);expect(s.playerLibrary.map(c=>c.name)).toEqual(['Island']);
 });
 it.each([0,1,2])('looking into a %s-card library does not draw from an empty library',n=>{
  const s=setup();s.ai2Library=s.ai2Library.slice(0,n);const done=resolve(resolve(activate(s)));
  expect(done.ai2Hand).toHaveLength(n?1:0);expect(done.ai2Graveyard).toHaveLength(Math.max(n-1,0));expect(done.ai2Library).toEqual([]);expect(done.ai2DeckedOut).not.toBe(true);expect(done.gameOver).toBeFalsy();
 });
 it('putting cards into hand/graveyard does not trigger draw or mill observers',()=>{
  const s=setup();s.ai3Battlefield=[card('Zellix, Sanity Flayer','ai3'),{instanceId:'ai3_draw',name:'Draw observer',typeLine:'Enchantment',rulesText:'Whenever an opponent draws a card, you draw a card.'}];
  s.ai2Library=[card('Anger'),card('Forest'),card('Swamp')];const paid=activate(s),leveled=resolve(paid);
  leveled.seats.ai2.kind='human';const choice=resolve(leveled),done=answerResolutionChoice(choice,['ai2_Forest']);
  expect(done.ai2Graveyard.map(c=>c.name)).toEqual(['Anger','Swamp']);expect(done.stack).toEqual([]);expect(done.ai3Hand).toEqual([]);
 });
 it('countering the activation keeps its payment but grants no level or trigger',()=>{
  const s=activate(setup());s.stack[0].countered=true;const done=resolve(s);expect(classLevelOf(done.ai2Battlefield[0])).toBe(1);expect(done.ai2ManaPool).toMatchObject({B:0,C:6});expect(done.stack).toEqual([]);
 });
 it('countering the level-2 trigger keeps the level but moves no library cards',()=>{
  const s=resolve(activate(setup()));s.stack[0].countered=true;const done=resolve(s);expect(classLevelOf(done.ai2Battlefield[0])).toBe(2);expect(done.ai2Library).toHaveLength(4);expect(done.ai2Hand).toEqual([]);
 });
 it('a level-up ability cannot level a Class that has left the battlefield',()=>{
  const s=move(activate(setup()),'ai2_'+name,'exile');const done=resolve(s);expect(done.stack).toEqual([]);expect(done.ai2Library).toHaveLength(4);
 });
 it('a Class that blinks in response is a new object and cannot receive the old activation’s level',()=>{
  const s=move(move(activate(setup()),'ai2_'+name,'exile'),'ai2_'+name,'battlefield');
  const done=resolve(s);expect(done.ai2Battlefield[0].classLevel).toBe(1);expect(done.stack).toEqual([]);
 });
 it('a Class that loses its abilities before the level-up resolves still levels but does not trigger',()=>{
  const s=activate(setup());s.ai2Battlefield.push({instanceId:'song',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_'+name});
  const done=resolve(s);expect(done.ai2Battlefield[0].classLevel).toBe(2);expect(done.stack).toEqual([]);
 });
 it('the level-2 trigger still resolves after its Class leaves',()=>{
  const s=move(resolve(activate(setup())),'ai2_'+name,'exile');const done=resolve(s);expect(done.ai2Hand[0].name).toBe('Anger');
 });
 it('pays for level 3 only after reaching level 2 and does not repeat the card choice',()=>{
  const s=activate(setup(),3);expect(s.stack).toEqual([]);
  const paid=activate(setup('ai2',2),3);expect(paid.ai2ManaPool).toMatchObject({B:0,C:1});const done=resolve(paid);expect(classLevelOf(done.ai2Battlefield[0])).toBe(3);expect(done.stack).toEqual([]);expect(done.ai2Library).toHaveLength(4);
  expect(canLevelUp(done.ai2Battlefield[0],compileAbilities(done.ai2Battlefield[0]).find(a=>a.effects?.[0]?.to===3))).toBe(false);
 });
 it('cannot gain a Class level during an opponent turn or while another object is on the stack',()=>{
  const other=setup();other.activePlayer='ai3';expect(activate(other).stack).toEqual([]);
  const busy=setup();busy.stack=[{instanceId:'other',controller:'ai3',card:card('Forest','ai3')}];expect(activate(busy).stack).toHaveLength(1);
 });
});

describe('Warlock Class death history and end-step life loss',()=>{
 it.each(seats)('a creature death on %s is remembered even before the Class enters',side=>{
  const s=podState();s[side+'Battlefield']=[card('Anger',side)];let next=move(s,side+'_Anger');expect(next.creatureDiedThisTurn).toBe(true);
  next=enterBattlefield(next,card(name),'ai2');next=end(next);expect(next.stack).toHaveLength(1);next=resolve(next);
  for(const who of seats)expect(next[who+'Life']).toBe(who==='ai2'?40:39);
 });
 it('a dying creature token satisfies the condition even though the token ceases to exist',()=>{
  const s=setup();s.ai3Battlefield=[card('Anger','ai3',{isToken:true})];const next=end(move(s,'ai3_Anger'));expect(next.stack).toHaveLength(1);expect(next.ai3Graveyard).toEqual([]);
 });
 it.each(['exile','hand'])('a creature moved to %s did not die',to=>{
  const s=setup();s.ai3Battlefield=[card('Anger','ai3')];const next=end(move(s,'ai3_Anger',to));expect(next.creatureDiedThisTurn).toBeFalsy();expect(next.stack).toEqual([]);
 });
 it('a noncreature artifact going to the graveyard does not satisfy the condition',()=>{
  const s=setup();s.ai3Battlefield=[card('Sol Ring','ai3')];expect(end(move(s,'ai3_Sol Ring')).stack).toEqual([]);
 });
 it('an animated artifact uses its creature type immediately before death',()=>{
  const s=setup();s.ai3Battlefield=[card('Sol Ring','ai3')];const animated=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['ai3_Sol Ring'],power:2,toughness:2}], 'ai2');
  expect(end(move(animated,'ai3_Sol Ring')).stack).toHaveLength(1);
 });
 it('does not fire on another player’s end step or again for each dead creature',()=>{
  const s={...setup(),creatureDiedThisTurn:true};expect(end(s,'ai3').stack).toEqual([]);expect(end(s).stack).toHaveLength(1);
 });
 it('life gain does not erase each opponent’s recorded loss',()=>{
  let s=setup('ai2',3);s=applyMutations(s,[{type:'CHANGE_LIFE',target:'player',amount:-5},{type:'CHANGE_LIFE',target:'player',amount:3},{type:'CHANGE_LIFE',target:'ai',amount:-2}],'ai2');
  const done=resolve(end(s));expect(done.playerLife).toBe(33);expect(done.aiLife).toBe(36);expect(done.ai3Life).toBe(40);expect(done.ai2Life).toBe(40);
 });
 it.each([true,false])('a human can choose which end-step trigger resolves first (one-life first=%s)',oneFirst=>{
  const s={...setup('player',3),creatureDiedThisTurn:true};s.seats.player.kind='human';let next=end(s);
  expect(next.pendingResolutionChoice.payload.stage).toBe('triggerOrder');expect(next.ai3Life).toBe(40);
  const selected=next.stack.find(i=>!!i.card.ability.interveningIf===oneFirst).instanceId;
  next=answerResolutionChoice(JSON.parse(JSON.stringify(next)),[selected]);expect(next.pendingResolutionChoice).toBeFalsy();
  next=resolve(resolve(next));for(const who of ['ai','ai2','ai3'])expect(next[who+'Life']).toBe(oneFirst?38:39);expect(next.playerLife).toBe(40);
 });
 it('practice AI resolves the one-life loss before doubling the loss',()=>{
  const next=resolve(resolve(end({...setup('ai2',3),creatureDiedThisTurn:true})));expect(next.ai3Life).toBe(38);
 });
 it('trigger ordering survives transposition and does not reorder pre-existing opposing spells',()=>{
  const s={...setup('player',3),creatureDiedThisTurn:true};s.seats.player.kind='human';s.stack=[{instanceId:'existing',controller:'ai3',card:card('Forest','ai3')}];
  let local=viewFor(end(s),'player');const selected=local.stack.find(i=>i.card.ability?.interveningIf).instanceId;
  const next=fromView(answerResolutionChoice(local,[selected]),'player');expect(next.stack[0].instanceId).toBe('existing');
  expect(next.stack.at(-1).card.ability.interveningIf.kind).toBe('creatureDiedThisTurn');
 });
 it('a countered end-step trigger does not consume the other trigger or apply its life loss',()=>{
  let s=end({...setup('ai2',3),creatureDiedThisTurn:true});s.stack.at(-1).countered=true;s=resolve(s);
  expect(s.stack).toHaveLength(1);expect(s.ai3Life).toBe(40);expect(resolve(s).ai3Life).toBe(40);
 });
 it('turn wrap clears the death condition and life-loss history',()=>{
  const s={...setup(),currentPhase:'end',creatureDiedThisTurn:true,lifeLostThisTurn:{ai3:8}};
  const next=progressPhase(s);expect(next.creatureDiedThisTurn).toBeUndefined();expect(next.lifeLostThisTurn.ai3).toBe(0);
 });
});

describe('shared Class designations',()=>{
 it('migrates legacy Class counters without consuming another kind of counter or a leveler’s counters',()=>{
  const s=setup();delete s.ai2Battlefield[0].classLevel;s.ai2Battlefield[0].counters={level:3,charge:2};s.ai2Battlefield.push({instanceId:'leveler',typeLine:'Creature',counters:{level:3}});
  const next=migrateClassLevels(s);expect(next.ai2Battlefield[0]).toMatchObject({classLevel:3,counters:{charge:2}});expect(next.ai2Battlefield[0].counters.level).toBeUndefined();expect(next.ai2Battlefield[1].counters.level).toBe(3);expect(s.ai2Battlefield[0].counters.level).toBe(3);
 });
 it('loading a saved match migrates Class levels before any player acts',async()=>{
  const s=setup();delete s.ai2Battlefield[0].classLevel;s.ai2Battlefield[0].counters={level:2};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({gameState:s})});const loaded=await loadMatch();
  expect(loaded.ai2Battlefield[0].classLevel).toBe(2);expect(loaded.ai2Battlefield[0].counters.level).toBeUndefined();
 });
 it('proliferate does not increase the Class level',()=>{
  const s=setup('ai2',2);s.ai2Battlefield[0].counters={charge:1};const next=applyMutations(s,[{type:'PROLIFERATE_PICKED',cardIds:['ai2_'+name]}],'ai2');
  expect(next.ai2Battlefield[0]).toMatchObject({classLevel:2,counters:{charge:2}});
 });
 it('returning a Class to the battlefield resets it to level 1, without triggering level 2',()=>{
  const next=move(move(setup('ai2',3),'ai2_'+name,'exile'),'ai2_'+name,'battlefield');expect(next.ai2Battlefield[0].classLevel).toBe(1);expect(next.stack).toEqual([]);
 });
 it('a token copy does not inherit the original’s purchased Class level',()=>{
  expect(tokenCopySpec(card(name,'ai2',{classLevel:3})).classLevel).toBeUndefined();
 });
 it('Barbarian Class grants haste only after level 3, and only to its controller’s creatures',()=>{
  const s=podState();s.ai2Battlefield=[card('Barbarian Class','ai2',{classLevel:2}),card('Vrondiss, Rage of Ancients')];s.ai3Battlefield=[card('Vrondiss, Rage of Ancients','ai3')];
  expect(hasKeywordWithStatics(s.ai2Battlefield[1],'haste',computeStatics(s))).toBe(false);
  const next=applyMutations(s,[{type:'LEVEL_UP',cardId:'ai2_Barbarian Class',to:3}],'ai2');
  expect(hasKeywordWithStatics(next.ai2Battlefield[1],'haste',computeStatics(next))).toBe(true);expect(hasKeywordWithStatics(next.ai3Battlefield[0],'haste',computeStatics(next))).toBe(false);
  expect(hasKeywordWithStatics(move(next,'ai2_Barbarian Class','exile').ai2Battlefield[0],'haste',computeStatics(move(next,'ai2_Barbarian Class','exile')))).toBe(false);
 });
 it('a scenario round trip retains the paid Class level and turn histories',async()=>{
  const s={...setup('ai2',3),creatureDiedThisTurn:true,lifeLostThisTurn:{ai3:5}};const spec=toScenario(s);
  const loaded=await loadScenario(spec);expect(loaded.state.ai2Battlefield[0].classLevel).toBe(3);expect(loaded.state.creatureDiedThisTurn).toBe(true);expect(loaded.state.lifeLostThisTurn.ai3).toBe(5);
 });
});
