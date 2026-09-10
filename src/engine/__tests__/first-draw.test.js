import {describe, it, expect} from 'vitest';
import {preconCard as card, podState, seats, creature} from './precon-helpers';
import {drawCards, progressPhase} from '../../services/gameEngine';
import {applyMutations} from '../mutations';
import {consumeDrawEvents, emitEvent} from '../events';
import {answerResolutionChoice} from '../resolutionChoices';
import {resolveScriptedItem} from '../resolution';
import {finishResolutionCast} from '../resolutionCast';
import {canCastFree, compileAbilities} from '../abilities';
import {canCastNow} from '../../services/rules';
import {viewFor, fromView} from '../mirror';
import {sameDrawnCard, isDrawRevealed} from '../drawReveals';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {captureState, loadStateCapture} from '../../services/stateCapture';
import {passPriority, PASS_RESULT} from '../priority';
import {compileGameStatePrompt} from '../../services/gemini';

const setup = (side='ai2', name='Sister Repentia', human=false) => {
  const s = podState(); s.activePlayer='ai3'; s.currentPhase='end';
  s[side+'Library']=[card(name, side), ...Array.from({length:12}, (_,i) => card('Island', side, {instanceId:side+'_library_'+i}))];
  s[side+'ManaPool']={W:1, B:1};
  if (human) s.seats[side].kind='human';
  return s;
};
const draw = (s, side='ai2', n=1, tail=[], ctx={}) => applyMutations(s,[{type:'DRAW_CARDS', controller:side, amount:n}, ...tail],side,ctx);
const resolve = s => {const r=resolveScriptedItem(s,s.stack.at(-1)); expect(r.handled).toBe(true); return r.state;};
const answer = (s,n=0) => answerResolutionChoice(s,n);

describe('Actual draws and first-draw reveal choices', () => {
  it.each(seats)('%s counts actual draws and emits exactly one observer per available card', side => {
    const s=setup(side,'Island'); s[side+'Library']=s[side+'Library'].slice(0,2);
    s[side+'Battlefield']=[creature('observer',{rulesText:'Whenever you draw a card, you gain 1 life.'})];
    const next=draw(s,side,4,[],{deferStateBasedActions:true,forceStackTriggers:true});
    expect(next.drawsThisTurn[side]).toBe(2);
    expect(next.stack.filter(i=>i.card.originalCard?.instanceId==='observer')).toHaveLength(2);
    expect(next[side+'Hand']).toHaveLength(2);expect(next[side+'DeckedOut']).toBe(true);
  });
  it('zero and failed draws do not consume first-draw eligibility', () => {
    let s=setup(); s=draw(s,'ai2',0); expect(s.drawsThisTurn?.ai2 || 0).toBe(0);
    s=draw(s); expect(s.stack.at(-1).card.drawReveal.kind).toBe('miracle');
    const empty=setup(); empty.ai2Library=[]; const failed=drawCards(empty,'ai2',1);
    expect(failed.drawsThisTurn?.ai2 || 0).toBe(0); expect(failed.pendingDrawEvents || []).toEqual([]);
  });
  it('putting a card into hand is not a draw, and a later first draw still offers Miracle', () => {
    let s=setup(); s.ai2Graveyard=[card('Island','ai2',{instanceId:'returned'})];
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'returned',to:'hand'}],'ai2');
    expect(s.drawsThisTurn?.ai2 || 0).toBe(0); expect(draw(s).stack.at(-1).card.drawReveal.kind).toBe('miracle');
  });
  it.each(seats)('%s answers a private first-draw choice before the second draw and remaining spell instructions', side => {
    const spell=card('Explore',side);
    let s=draw(setup(side,'Sister Repentia',true),side,3,[{type:'CHANGE_LIFE',target:side,amount:4}],{resolvingCard:spell});
    expect(s.pendingResolutionChoice.resumeKey).toBe('firstDrawReveal');
    expect(s[side+'Hand']).toHaveLength(1); expect(s[side+'Library']).toHaveLength(12);
    expect(s[side+'Life']).toBe(40); expect(s[side+'Graveyard']).toEqual([]);
    const same=answer(s,9); expect(same).toBe(s);
    s=answer(s); expect(s[side+'Hand']).toHaveLength(3); expect(s.drawsThisTurn[side]).toBe(3);
    expect(s[side+'Life']).toBe(44); expect(s[side+'Graveyard'].map(c=>c.name)).toEqual(['Explore']);
    expect(s.stack.filter(i=>i.card.drawReveal)).toHaveLength(1);
    expect(answer(s)).toBe(s);
  });
  it('declining reveal still draws the remaining cards and does not reveal the card in public logs', () => {
    let s=draw(setup('player','Sister Repentia',true),'player',2); s=answer(s,1);
    expect(s.playerHand).toHaveLength(2); expect(s.stack).toEqual([]);
    expect(s.logHistory.join('\n')).not.toContain('Sister Repentia');
  });
  it('a turn draw uses the same choice, event delivery and per-turn counter', () => {
    let s=setup('player','Sister Repentia',true);s.activePlayer='player';s.currentPhase='upkeep';
    s=progressPhase(s); expect(s.pendingTurnDrawEvent).toBe('player');expect(s.pendingResolutionChoice).toBeTruthy();
    s=answer(s);expect(s.pendingTurnDrawEvent).toBeUndefined();expect(s.drawsThisTurn.player).toBe(1);
    s=consumeDrawEvents(s);expect(s.stack).toHaveLength(1);
    s=draw(s,'player',1);expect(s.stack).toHaveLength(1);
  });
  it('counts are reset for every seat at the next turn', () => {
    let s=setup();s.drawsThisTurn={player:2,ai:3,ai2:1,ai3:4};s.currentPhase='end';s.stack=[];
    s=progressPhase(s);expect(Object.values(s.drawsThisTurn)).toEqual([0,0,0,0]);
  });
  it('draw triggers begin a fresh priority round for the active player after the reveal',()=>{
    const s=setup('player','Sister Repentia',true);s.passedInSuccession=3;
    const next=answer(draw(s,'player'));expect(next.priorityPlayer).toBe('ai3');expect(next.passedInSuccession).toBe(0);
    expect(passPriority(next).action).toBe(PASS_RESULT.HAND_OVER);
  });
  it('several human draw instructions resume in order without repeating their spell’s later instructions',()=>{
    const s=setup('player','Sister Repentia',true);s.seats.ai2.kind='human';s.ai2Library=[card('Zephyrim')];
    let next=draw(s,'player',2,[{type:'DRAW_CARDS',controller:'ai2',amount:1},{type:'CHANGE_LIFE',target:'ai3',amount:3}],{resolvingCard:card('Explore','player')});
    next=answer(next);expect(next.pendingResolutionChoice.controller).toBe('ai2');expect(next.ai3Life).toBe(40);
    expect(next.playerHand).toHaveLength(2);expect(next.playerGraveyard).toEqual([]);
    next=answer(next,1);expect(next.playerHand).toHaveLength(2);expect(next.ai2Hand).toHaveLength(1);expect(next.ai3Life).toBe(43);
    expect(next.playerGraveyard.map(c=>c.name)).toEqual(['Explore']);
  });
  it('orders the revealed-card trigger with the draw observer only after all draws finish',()=>{
    const s=setup('player','Sister Repentia',true);s.playerBattlefield=[creature('observer',{rulesText:'Whenever you draw a card, you gain 1 life.'})];
    let next=answer(draw(s,'player',2));expect(next.playerHand).toHaveLength(2);expect(next.playerLife).toBe(40);
    expect(next.stack).toHaveLength(3);expect(next.pendingResolutionChoice.resumeKey).toBe('triggerOrder');
    const miracle=next.stack.find(i=>i.card.drawReveal);next=answerResolutionChoice(next,[miracle.instanceId]);
    next=answerResolutionChoice(next,[next.pendingResolutionChoice.cards[0].instanceId]);expect(next.stack.at(-1).instanceId).toBe(miracle.instanceId);
  });
  it('the AI can see only the individually revealed opposing card',()=>{
    const s=setup('player','Sister Repentia',true);s.playerHand=[card('Launch the Fleet','player')];
    const paused=draw(s,'player');expect(compileGameStatePrompt(paused,'jace')).not.toContain('Sister Repentia');
    const next=answer(paused),prompt=compileGameStatePrompt(next,'jace');expect(prompt).toContain('Sister Repentia');expect(prompt).not.toContain('Launch the Fleet');
  });
  it.each(['DRAW_PER_COUNTER','DRAW_PER_DISCARDED_TYPES'])('%s uses actual-draw observers', type => {
    let s=setup('ai2','Island');s.ai2Battlefield=[creature('source',{counters:{burden:2},rulesText:'Whenever you draw a card, you gain 1 life.'})];
    s=applyMutations(s,[{type,controller:'ai2',cardId:'source',counterType:'burden',priorDiscards:['Artifact Creature','Land']}],'ai2',{forceStackTriggers:true});
    const n=type==='DRAW_PER_COUNTER'?2:3;expect(s.drawsThisTurn.ai2).toBe(n);expect(s.stack).toHaveLength(n);
  });
});

describe('Miracle casting window and payment', () => {
  it.each(['reveal','cast'])('captures and resumes the human %s choice once', kind => {
    let s=draw(setup('player','Sister Repentia',true),'player',2,[{type:'CHANGE_LIFE',target:'player',amount:3}]);
    if(kind==='cast')s=resolve(answer(s));
    expect(canRestorePendingRequests(s)).toBe(true);s=loadStateCapture(captureState(s)).state;
    if(kind==='reveal')s=answer(s);else s=finishResolutionCast(s);
    expect(s.playerHand).toHaveLength(2);expect(s.playerLife).toBe(43);expect(s.drawsThisTurn.player).toBe(2);
  });
  it.each(seats)('%s casts for the alternative cost on another turn and retains the printed mana value', side => {
    let s=draw(setup(side),side); expect(s[side+'Hand']).toHaveLength(1);expect(s.stack.at(-1).card.drawReveal.cost).toBe('{W}{B}');
    s=resolve(s);expect(s.pendingResolutionCast).toBeNull();expect(s.stack.at(-1).card.name).toBe('Sister Repentia');
    expect(s.stack.at(-1).card.cmc).toBe(5);expect(s[side+'ManaPool'].W||0).toBe(0);expect(s[side+'ManaPool'].B||0).toBe(0);
    s=resolve(s);expect(s[side+'Battlefield'].map(c=>c.name)).toContain('Sister Repentia');
  });
  it('human may decline casting after revealing, and the cost/timing permission expires', () => {
    let s=answer(draw(setup('player','Sister Repentia',true),'player'));s=resolve(s);
    expect(s.pendingResolutionCast.alternativeCost).toBe('{W}{B}');expect(canCastFree(s.playerHand[0],s,'player')).toBe(false);
    expect(canCastNow(s.playerHand[0],s,'player').ok).toBe(true);expect(isDrawRevealed(s,s.playerHand[0])).toBe(true);
    s=finishResolutionCast(s);expect(s.playerHand).toHaveLength(1);expect(s.stack).toEqual([]);
    expect(canCastNow(s.playerHand[0],s,'player').ok).toBe(false);expect(isDrawRevealed(s,s.playerHand[0])).toBe(false);
  });
  it('countering the Miracle trigger prevents casting but leaves the drawn card in hand', () => {
    let s=draw(setup());s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack.at(-1).instanceId}],'ai');
    expect(s.stack).toEqual([]);expect(s.ai2Hand[0].name).toBe('Sister Repentia');expect(isDrawRevealed(s,s.ai2Hand[0])).toBe(false);
  });
  it.each(['move','discard'])('leaving and returning to hand via %s invalidates the original draw identity', how => {
    let s=draw(setup());const c=s.ai2Hand[0],record=s.stack.at(-1).card.drawReveal;
    s=applyMutations(s,[how==='move'?{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}:
      {type:'DISCARD',controller:'ai2',amount:1,cardIds:[c.instanceId]}, {type:'MOVE_CARD',cardId:c.instanceId,to:'hand'}],'ai2');
    expect(sameDrawnCard(s,'ai2',record)).toBeUndefined();s=resolve(s);expect(s.stack).toEqual([]);expect(s.ai2Hand).toHaveLength(1);
  });
  it('an unaffordable Miracle is declined without spending mana or giving a later discount', () => {
    let s=setup();s.ai2ManaPool={W:1};s=resolve(draw(s));expect(s.stack).toEqual([]);expect(s.ai2Hand).toHaveLength(1);expect(s.ai2ManaPool.W).toBe(1);
  });
  it('Miracle adds Squad payments and leaves them on the spell', () => {
    let s=setup('ai2','Zephyrim');s.ai2ManaPool={W:1,C:5};s=resolve(draw(s));
    expect(s.stack.at(-1).card.squadCount).toBe(2);expect(s.ai2ManaPool.C||0).toBe(0);
    s=resolve(s);while(s.stack.length)s=resolve(s);
    expect(s.ai2Battlefield.filter(c=>c.name==='Zephyrim')).toHaveLength(3);
  });
  it('Miracle pays additional generic tax rather than bypassing cost increases', () => {
    let s=setup();s.aiBattlefield=[creature('tax',{rulesText:'Creature spells cost {1} more to cast.'})];
    s=resolve(draw(s));expect(s.ai2Hand).toHaveLength(1);
  });
  it('mirrors a parked human choice without changing card identities', () => {
    const s=draw(setup('ai2','Sister Repentia',true));const v=viewFor(s,'ai2');
    expect(v.drawsThisTurn.ai).toBe(1);expect(v.pendingResolutionChoice.controller).toBe('ai');
    const done=fromView(answer(v),'ai2');expect(done.stack.at(-1).controller).toBe('ai2');
  });
});

describe('Inquisitor Eisenhorn', () => {
  it.each(['phased out','silenced'])('a %s Eisenhorn cannot offer the reveal',kind=>{
    const s=setup('player','Explore',true);const source=card('Inquisitor Eisenhorn','player',{phasedOut:kind==='phased out'});s.playerBattlefield=[source];
    if(kind==='silenced')s.playerBattlefield.push(creature('loss',{typeLine:'Enchantment — Aura',attachedTo:source.instanceId,rulesText:'Enchant creature\nEnchanted creature loses all abilities.'}));
    const next=draw(s,'player');expect(next.pendingResolutionChoice).toBeUndefined();expect(next.stack).toEqual([]);
  });
  it.each(['active','phased out','silenced'])('a %s Roaming Throne supplies only its live additional trigger',kind=>{
    const s=setup('ai2','Explore');const source=card('Inquisitor Eisenhorn'),throne=creature('throne',{chosenType:'Human',phasedOut:kind==='phased out',
      rulesText:'If a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time.'});s.ai2Battlefield=[source,throne];
    if(kind==='silenced')s.ai2Battlefield.push(creature('loss',{typeLine:'Enchantment — Aura',attachedTo:'throne',rulesText:'Enchant creature\nEnchanted creature loses all abilities.'}));
    expect(draw(s).stack).toHaveLength(kind==='active'?2:1);
  });
  it.each(seats)('%s reveals its first instant and creates a legendary flying Cherubael only when the trigger resolves', side => {
    let s=setup(side,'Explore');s[side+'Battlefield']=[card('Inquisitor Eisenhorn',side)];s=draw(s,side);
    expect(s[side+'Battlefield']).toHaveLength(1);expect(s.stack.at(-1).card.drawReveal.kind).toBe('eisenhorn');
    s=resolve(s);const token=s[side+'Battlefield'].find(c=>c.name==='Cherubael');
    expect(token.typeLine).toMatch(/Legendary/);expect(token.rulesText).toMatch(/Flying/);expect(Number(token.power)).toBe(4);
    expect(token.colors).toEqual(['B']);expect(token.isToken).toBe(true);
  });
  it('still makes Cherubael when the revealed card is discarded in response', () => {
    let s=setup('ai2','Explore');s.ai2Battlefield=[card('Inquisitor Eisenhorn')];s=draw(s);
    s=applyMutations(s,[{type:'DISCARD',controller:'ai2',amount:1}],'ai2');s=resolve(s);
    expect(s.ai2Battlefield.some(c=>c.name==='Cherubael')).toBe(true);
  });
  it('offers revealing a nonspell to a human but creates no token', () => {
    let s=setup('player','Island',true);s.playerBattlefield=[card('Inquisitor Eisenhorn','player')];s=answer(draw(s,'player'));
    expect(s.stack).toEqual([]);expect(s.logHistory.join('\n')).toContain('reveals "Island"');
  });
  it('a second draw is ineligible even if Eisenhorn only entered after the first', () => {
    let s=setup('ai2','Island');s=draw(s);s.ai2Battlefield=[card('Inquisitor Eisenhorn')];s.ai2Library=[card('Explore')];
    s=draw(s);expect(s.stack).toEqual([]);
  });
  it('Miracle and Eisenhorn are separate reveal decisions on the same drawn card', () => {
    let s=setup('player','Sister Repentia',true);s.playerBattlefield=[card('Inquisitor Eisenhorn','player')];
    s=answer(draw(s,'player'));expect(s.pendingResolutionChoice.payload.index).toBe(1);expect(s.stack).toHaveLength(1);
    s=answer(s,1);expect(s.pendingResolutionChoice).toBeNull();expect(s.stack).toHaveLength(1);
  });
  it('combat damage creates one Clue per damage, and noncombat damage creates none', () => {
    for (const combat of [false,true]) {
      let s=setup('ai2','Island');const c=card('Inquisitor Eisenhorn');s.ai2Battlefield=[c];
      s=emitEvent(s,{type:combat?'combatDamageToPlayer':'damageDealt',controller:'ai2',subject:c,payload:{damage:3,isCombat:combat,targetKind:'player',defender:'ai3'}}).state;
      if(!combat){expect(s.stack).toEqual([]);continue;}
      s=resolve(s);const clues=s.ai2Battlefield.filter(c=>/Clue/.test(c.typeLine));expect(clues).toHaveLength(3);
      expect(clues[0].rulesText).toMatch(/Sacrifice.*Draw a card/);
    }
  });
  it('compiles the supported reveal and investigate clauses', () => {
    expect(compileAbilities(card('Inquisitor Eisenhorn')).every(a=>a.confidence==='exact'||a.confidence==='parsed')).toBe(true);
  });
});
