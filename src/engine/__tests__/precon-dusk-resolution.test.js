// Printed order and simultaneous actions:
// https://media.wizards.com/2022/downloads/SNC_Release_Notes/EN_MTGSNC_ReleaseNotes_20220331.pdf
import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,compiledSpellEffects,compiledSpellTargetSpec,decisionServedTrigger,decisionServedActivated,parseEffectAtoms,toMutations} from '../abilities';
import {triggerReachable,emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice as answer} from '../resolutionChoices';
import {applyMutations} from '../mutations';
import {viewFor,fromView} from '../mirror';
import {stackCopy} from '../stackCopies';
import {stampPlayerProtection} from '../playerProtection';
import {eliminateSeat} from '../elimination';

const name='Dusk Mangler';
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);return result.state;};
const setup=(controller='ai2',humanSeats=[])=>{
 const state=podState();state.activePlayer=controller;
 for(const side of seats){
  state.seats[side].kind=humanSeats.includes(side)?'human':'ai';
  state[side+'Battlefield']=[creature(side+'_victim',{owner:side,enteredAt:1,cmc:1})];
  state[side+'Hand']=[card('Forest',side),card('Steel Hellkite',side)];
  state[side+'Library']=[card('Island',side),card('Swamp',side),card('Mountain',side)];
 }
 const source=card(name,controller,{enteredAt:2});state[controller+'Battlefield'].push(source);
 return emitEvent(state,{type:'etb',controller,subject:source}).state;
};
const finishChoices=state=>{
 let next=state;
 for(let n=0;next.pendingResolutionChoice&&n<20;n++){
  const req=next.pendingResolutionChoice;
  next=answer(next,req.cards.slice(0,req.min).map(c=>c.instanceId));
 }
 return next;
};

describe('Dusk Mangler ordered opponent instructions',()=>{
 it('compiles a single reachable stacked effect with no target',()=>{
  const c=card(name),ability=compileAbilities(c).find(a=>a.kind==='triggered');
  expect(ability.effects).toEqual([{kind:'opponentSequence',sacrificeType:'creature',discard:1,lifeLoss:4,
   raw:'each opponent sacrifices a creature of their choice, discards a card, and loses 4 life.'}]);
  expect(triggerReachable(c,ability)).toBe(true);expect(decisionServedTrigger(ability)).toBe(true);
  expect(compiledSpellTargetSpec(c)).toBeNull();expect(toMutations(ability,{controller:'ai2',state:podState()})).toEqual([]);
  const s=setup();expect(s.stack).toHaveLength(1);expect(s.stack[0].card.ability.effects[0].kind).toBe('opponentSequence');
  for(const who of seats){expect(s[who+'Life']).toBe(40);expect(s[who+'Hand']).toHaveLength(2);}
 });
 it('recognizes older self-name wording and refuses an unserved trailing instruction',()=>{
  const c=card(name,'ai2',{rulesText:'When Dusk Mangler enters the battlefield, each opponent sacrifices a creature, discards a card, and loses 4 life.'});
  expect(compileAbilities(c)[0].effects[0].kind).toBe('opponentSequence');
  expect(parseEffectAtoms('Each opponent sacrifices a creature, discards a card, and loses 4 life. Then choose a dessert.').some(e=>e.kind==='opponentSequence')).toBe(false);
 });
 it.each(seats)('Practice %s resolves every opponent’s instructions once, preserving its own resources',controller=>{
  const s=resolve(setup(controller));expect(s.stack).toHaveLength(0);expect(s.pendingResolutionChoice).toBeFalsy();
  for(const who of seats){
   expect(s[who+'Life']).toBe(who===controller?40:36);expect(s[who+'Hand']).toHaveLength(who===controller?2:1);
   expect(s[who+'Battlefield']).toHaveLength(who===controller?2:0);
   expect(s[who+'Graveyard']).toHaveLength(who===controller?0:2);
  }
 });
 it('collects all human sacrifices, then all hidden discards, then applies life loss',()=>{
  let s=resolve(setup('ai2',seats));const order=['ai3','player','ai'];
  for(const [n,who] of order.entries()){
   expect(s.pendingResolutionChoice).toMatchObject({kind:'cards',who,min:1,max:1,payload:{stage:'sacrifice'}});
   if(n)expect(s.pendingResolutionChoice.prompt).toContain(order[n-1]+'_victim');
   for(const other of order){expect(s[other+'Battlefield']).toHaveLength(1);expect(s[other+'Hand']).toHaveLength(2);expect(s[other+'Life']).toBe(40);}
   s=answer(JSON.parse(JSON.stringify(s)),[who+'_victim']);
  }
  for(const who of order){
   expect(s.pendingResolutionChoice).toMatchObject({who,payload:{stage:'discard'}});
   expect(s.pendingResolutionChoice.prompt).not.toContain('Steel Hellkite');
   for(const other of order){expect(s[other+'Battlefield']).toHaveLength(0);expect(s[other+'Hand']).toHaveLength(2);expect(s[other+'Life']).toBe(40);}
   expect(s.logHistory.some(l=>l.includes('discards'))).toBe(false);
   s=answer(JSON.parse(JSON.stringify(s)),[who+'_Steel Hellkite']);
  }
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toHaveLength(0);
  for(const who of order){expect(s[who+'Life']).toBe(36);expect(s[who+'Hand'][0].name).toBe('Forest');}
  const log=s.logHistory;expect(log.findIndex(l=>l.includes('discards'))).toBeGreaterThan(log.findLastIndex(l=>l.includes('sacrificed and moves')));
  expect(log.findIndex(l=>l.includes('life total changes by -4'))).toBeGreaterThan(log.findLastIndex(l=>l.includes('discards')));
 });
 it('starts choices with the active opponent when the trigger resolves on another player’s turn',()=>{
  const s=setup('ai2',seats);s.activePlayer='ai';const next=resolve(s);
  expect(next.pendingResolutionChoice.who).toBe('ai');expect(next.pendingResolutionChoice.remainingSeats).toEqual(['ai3','player']);
 });
 it.each(seats)('a human at %s makes both choices while other seats decide inline',who=>{
  const controller=who==='ai2'?'ai3':'ai2';let s=resolve(setup(controller,[who]));
  expect(s.pendingResolutionChoice.who).toBe(who);s=answer(s,[who+'_victim']);
  expect(s.pendingResolutionChoice).toMatchObject({who,payload:{stage:'discard'}});expect(s[who+'Life']).toBe(40);
  s=answer(s,[who+'_Forest']);expect(s[who+'Life']).toBe(36);expect(s[who+'Hand'][0].name).toBe('Steel Hellkite');
 });
 it.each(['sacrifice','discard'])('rejects empty, duplicate, excess, missing and other-seat %s choices',stage=>{
  let s=resolve(setup('ai2',['player']));if(stage==='discard')s=answer(s,['player_victim']);
  const id=s.pendingResolutionChoice.cards[0].instanceId;
  for(const ids of [[],[id,id],['missing'],['ai_victim']])expect(answer(s,ids)).toBe(s);
 });
 it.each(['creatures','hands','both'])('does as much as possible when opponents have no %s',missing=>{
  const s=setup();for(const who of seats.filter(w=>w!=='ai2')){
   if(missing!=='hands')s[who+'Battlefield']=[];
   if(missing!=='creatures')s[who+'Hand']=[];
  }
  const next=resolve(s);expect(next.stack).toHaveLength(0);
  for(const who of seats.filter(w=>w!=='ai2')){expect(next[who+'Life']).toBe(36);expect(next[who+'Hand']).toHaveLength(missing==='creatures'?1:0);}
 });
 it('sacrifices and discards even if life totals cannot change',()=>{
  let s=setup();s=stampPlayerProtection(s,'player',{lifeLock:true});s=resolve(s);
  expect(s.playerLife).toBe(40);expect(s.playerBattlefield).toHaveLength(0);expect(s.playerHand).toHaveLength(1);
  expect(s.lifeLostThisTurn.player).toBe(0);expect(s.aiLife).toBe(36);
 });
 it('life loss is not damage and is unaffected by player protection',()=>{
  const s=resolve(stampPlayerProtection(setup(),'player',{everything:true}));expect(s.playerLife).toBe(36);
  expect(s.damageToPlayersThisTurn?.player||0).toBe(0);expect(s.lifeLostThisTurn.player).toBe(4);
 });
 it('uses current creature types and excludes phased permanents without targeting',()=>{
  let s=setup('ai2',['player']);s.playerBattlefield=[card('Sol Ring','player'),creature('phased',{phasedOut:true}),card('Forest','player')];
  s=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['player_Sol Ring'],power:3,toughness:3,subtypes:['Golem']}],'player');
  s=resolve(s);expect(s.pendingResolutionChoice.cards.map(c=>c.instanceId)).toEqual(['player_Sol Ring']);
 });
 it('ignores indestructible, shroud, hexproof and regeneration and preserves the sacrificed card’s owner',()=>{
  const s=setup();s.playerBattlefield=[creature('stolen',{owner:'ai2',enteredAt:1,shroud:true,hexproof:true,indestructible:true,regenerationShields:1})];
  const next=resolve(s);expect(next.playerBattlefield).toHaveLength(0);expect(next.ai2Graveyard[0].instanceId).toBe('stolen');
 });
 it('sacrificed tokens vanish and a discarded borrowed card goes to its owner’s graveyard',()=>{
  const s=setup();s.playerBattlefield=[creature('token',{isToken:true})];s.playerHand=[card('Forest','ai2')];
  const next=resolve(s);expect(next.playerGraveyard).toHaveLength(0);expect(next.ai2Graveyard[0].name).toBe('Forest');
 });
 it('reopens a stale sacrifice without consuming a blinked replacement object',()=>{
  let s=resolve(setup('ai2',['player']));s={...s,playerBattlefield:s.playerBattlefield.map(c=>({...c,enteredAt:99}))};
  s=answer(s,['player_victim']);expect(s.pendingResolutionChoice.payload.stage).toBe('sacrifice');expect(s.playerBattlefield).toHaveLength(1);
  expect(finishChoices(s).playerBattlefield).toHaveLength(0);
 });
 it('reopens a stale discard while retaining already completed sacrifices',()=>{
  let s=answer(resolve(setup('ai2',['player'])),['player_victim']);s={...s,playerHand:[card('Mountain','player')]};
  s=answer(s,['player_Forest']);expect(s.pendingResolutionChoice.payload.stage).toBe('discard');
  expect(s.pendingResolutionChoice.cards[0].name).toBe('Mountain');expect(s.playerGraveyard).toHaveLength(1);
  s=answer(s,['player_Mountain']);expect(s.playerLife).toBe(36);expect(s.playerGraveyard).toHaveLength(2);
 });
 it.each(['removed','phased','silenced','control changed'])('the stacked trigger is independent of a source that is %s',mode=>{
  let s=setup();const source=s.ai2Battlefield.find(c=>c.name===name);
  if(mode==='removed')s=applyMutations(s,[{type:'MOVE_CARD',cardId:source.instanceId,to:'exile'}],'ai2');
  if(mode==='phased')s.ai2Battlefield=s.ai2Battlefield.map(c=>c===source?{...c,phasedOut:true}:c);
  if(mode==='silenced')s.ai2Battlefield=s.ai2Battlefield.map(c=>c===source?{...c,rulesText:'',keywords:[]}:c);
  if(mode==='control changed'){s.ai2Battlefield=s.ai2Battlefield.filter(c=>c!==source);s.playerBattlefield.push(source);}
  s=resolve(s);expect(s.ai2Life).toBe(40);expect(s.playerLife).toBe(36);expect(s.aiLife).toBe(36);expect(s.ai3Life).toBe(36);
 });
 it('countering the trigger prevents all instructions and all choices',()=>{
  const s=setup('ai2',seats);s.stack[0].countered=true;const next=resolve(s);
  expect(next.stack).toHaveLength(0);expect(next.pendingResolutionChoice).toBeFalsy();expect(next.playerLife).toBe(40);expect(next.playerBattlefield).toHaveLength(1);
 });
 it('a copied trigger resolves independently for the copy controller’s opponents',()=>{
  const s=setup();s.stack.push(stackCopy(s.stack[0],'ai3','copy'));
  const once=resolve(s);expect(once.stack).toHaveLength(1);expect(once.ai3Life).toBe(40);expect(once.ai2Life).toBe(36);
  const twice=resolve(once);expect(twice.stack).toHaveLength(0);expect(twice.playerLife).toBe(32);expect(twice.ai3Life).toBe(36);
 });
 it('does not reapply instructions when the resolving stack object disappears during a choice',()=>{
  const s=resolve(setup('ai2',['player'])),next=answer({...s,stack:[]},['player_victim']);
  expect(next.pendingResolutionChoice).toBeFalsy();expect(next.playerBattlefield).toHaveLength(1);expect(next.playerLife).toBe(40);
 });
 it('preserves both pending instruction stages through JSON and every seat transposition',()=>{
  let s=resolve(setup('ai2',seats));s=answer(s,['ai3_victim']);s=JSON.parse(JSON.stringify(s));
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  s=answer(s,['player_victim']);s=answer(s,['ai_victim']);s=answer(s,['ai3_Forest']);s=JSON.parse(JSON.stringify(s));
  for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
  expect(finishChoices(s).playerLife).toBe(36);
 });
 it('continues across a departing human opponent without losing the remaining instruction choices',()=>{
  let s=resolve(setup('ai2',seats));expect(s.pendingResolutionChoice.who).toBe('ai3');
  s=eliminateSeat(s,'ai3','concede');expect(s.pendingResolutionChoice.who).toBe('player');
  s=finishChoices(s);expect(s.playerLife).toBe(36);expect(s.aiLife).toBe(36);expect(s.stack).toHaveLength(0);
 });
 it('runs the same shared sequence for an arbitrary sorcery and activated ability',()=>{
  const text='Each opponent sacrifices an artifact, discards two cards, and loses 3 life.';
  const spell={instanceId:'generic-spell',name:'Sequence fixture',typeLine:'Sorcery',rulesText:text,owner:'ai2'};
  expect(compiledSpellEffects(spell)[0].effects[0].kind).toBe('opponentSequence');
  const state=podState();state.stack=[{instanceId:'spell',controller:'ai2',card:spell}];
  for(const who of seats){state[who+'Battlefield']=[card('Sol Ring',who)];state[who+'Hand']=[card('Forest',who),card('Island',who),card('Swamp',who)];}
  const next=resolve(state);expect(next.playerLife).toBe(37);expect(next.playerHand).toHaveLength(1);expect(next.playerBattlefield).toHaveLength(0);
  expect(next.ai2Graveyard[0].name).toBe('Sequence fixture');
  const source={...spell,typeLine:'Artifact',rulesText:'{1}: '+text};const ability=compileAbilities(source)[0];
  expect(decisionServedActivated(ability)).toBe(true);
  const activated=resolve({...state,stack:[{instanceId:'activation',controller:'ai2',card:{isAbility:true,name:'Activated sequence',originalCard:source,ability}}]});
  expect(activated.playerLife).toBe(37);expect(activated.ai2Graveyard).toHaveLength(0);
 });
});

describe('Dusk Mangler instruction boundaries and observers',()=>{
 it('all simultaneously sacrificed death observers see every other sacrificed creature',()=>{
  const s=setup();for(const who of seats.filter(w=>w!=='ai2'))s[who+'Battlefield']=[card('Assault Intercessor',who)];
  const next=resolve(s);expect(next.stack).toHaveLength(6);expect(next.stack.every(i=>i.card.originalCard.name==='Assault Intercessor')).toBe(true);
  for(const who of ['player','ai','ai3'])expect(next[who+'Life']).toBe(36);
 });
 it('death draws stay stacked while opponents select their existing hand cards',()=>{
  let s=setup('ai2',['player']);s.playerBattlefield=[creature('death-draw',{owner:'player',rulesText:'When this creature dies, draw a card.'})];
  s=answer(resolve(s),['death-draw']);expect(s.pendingResolutionChoice.payload.stage).toBe('discard');
  expect(s.pendingResolutionChoice.cards.map(c=>c.name)).toEqual(['Forest','Steel Hellkite']);expect(s.playerLibrary).toHaveLength(3);
  s=answer(s,['player_Forest']);expect(s.stack).toHaveLength(1);expect(s.playerLife).toBe(36);expect(s.playerHand).toHaveLength(1);
  s=resolve(s);expect(s.playerHand).toHaveLength(2);expect(s.playerLibrary).toHaveLength(2);
 });
 it('discard observers trigger after the full discard batch and resolve only after life loss',()=>{
  const s=setup();s.ai2Battlefield.push({instanceId:'discard-observer',name:'Discard observer',typeLine:'Enchantment',owner:'ai2',
   rulesText:'Whenever an opponent discards a card, draw a card.'});
  let next=resolve(s);expect(next.stack).toHaveLength(3);expect(next.ai2Library).toHaveLength(3);
  for(const who of ['player','ai','ai3']){expect(next[who+'Hand']).toHaveLength(1);expect(next[who+'Life']).toBe(36);}
  next=resolve(next);expect(next.ai2Hand).toHaveLength(3);
 });
 it('state-based creature deaths wait until the discard instruction and life loss finish',()=>{
  let s=setup('ai2',['player']);s.playerBattlefield=[creature('anthem',{owner:'player',cmc:1,rulesText:'Other creatures you control get +1/+1.'}),
   creature('zero',{owner:'player',power:'0',toughness:'0',cmc:2,rulesText:'When this creature dies, draw a card.'})];
  s=answer(resolve(s),['anthem']);expect(s.playerBattlefield.map(c=>c.instanceId)).toEqual(['zero']);
  expect(s.playerLibrary).toHaveLength(3);expect(s.playerLife).toBe(40);expect(s.pendingResolutionChoice.payload.stage).toBe('discard');
  s=answer(s,['player_Forest']);expect(s.playerBattlefield).toHaveLength(0);expect(s.playerLife).toBe(36);
  expect(s.playerLibrary).toHaveLength(3);expect(s.playerHand).toHaveLength(1);expect(s.stack).toHaveLength(1);
  s=resolve(s);expect(s.playerHand).toHaveLength(2);
 });
 it('asks every human controller to order their death and discard triggers after all instructions finish',()=>{
  let s=setup('ai2',seats);
  for(const who of ['player','ai','ai3']){
   s[who+'Battlefield'][0].rulesText='When this creature dies, draw a card.';
   s[who+'Battlefield'].push({instanceId:who+'_observer',owner:who,name:'Discard observer',typeLine:'Enchantment',
    rulesText:'Whenever you discard a card, draw a card.'});
  }
  s=resolve(s);
  while(s.pendingResolutionChoice?.resumeKey==='opponentSequence'){
   const req=s.pendingResolutionChoice;s=answer(s,[req.cards[0].instanceId]);
  }
  for(const who of ['ai3','player','ai']){
   expect(s.pendingResolutionChoice).toMatchObject({controller:who,resumeKey:'triggerOrder'});
   expect(s[who+'Life']).toBe(36);expect(s[who+'Hand']).toHaveLength(1);
   for(const side of seats)expect(fromView(viewFor(s,side),side)).toEqual(s);
   s=answer(JSON.parse(JSON.stringify(s)),[s.pendingResolutionChoice.cards[0].instanceId]);
  }
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.stack).toHaveLength(6);
 });
});
