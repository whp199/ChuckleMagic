// EDHREC cluster 57 — gift (engine/gift.js): Dawn's Truce and Into the Flood
// Maw. The promise is stamped on the cast card, the compiled spell reads it
// (the "instead" gate widens the bounce; the plain gate adds indestructible),
// the spell rung delivers the gift first, the caster's own hexproof lapses at
// the cleanup sweep, and the validator holds the promise to a live opponent.
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-gift.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {giftOf,giftPromisedTo,giftMutations,giftRecipients,resolveGiftGates} from '../gift';
import {compiledSpellEffects,compiledSpellTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {isPlayerHexproof,legalPlayerTargets,clearPlayerHexproof} from '../playerProtection';
import {clearCleanupEffects} from '../../services/gameEngine';
import {validateAiAction} from '../../services/aiValidation';
import {toScenario,loadScenario} from '../../services/scenario';
import {aiGiftPromise} from '../../services/dummyAi';
const ctx={forceStackTriggers:true};
const card=(name,side,extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const others=side=>SEATS.filter(s=>s!==side);
const setup=(side,over={})=>{
 const s=fourSeatState({activePlayer:side,priorityPlayer:side,currentPhase:'main1',
  [side+'Hand']:[card("Dawn's Truce",side),card('Into the Flood Maw',side)],[side+'ManaPool']:{U:2,W:2,G:1},
  [side+'Battlefield']:[card('Grizzly Bears',side),card('Sol Ring',side),card('Forest',side)],
  ...Object.fromEntries(SEATS.map(s=>[s+'Library',Array.from({length:4},(_,i)=>card('Island',s,{instanceId:s+'_lib_'+i}))]))});
 for(const o of others(side)){s[o+'Battlefield']=[card('Rhystic Study',o)];}
 return Object.assign(s,over);
};
const cast=(state,side,action)=>fromView(applyAiAction(viewFor(state,side),swapAction({type:'CAST_SPELL',...action},side,'ai'),ctx).state,side);
const validate=(state,side,action)=>validateAiAction(viewFor(state,side),swapAction({type:'CAST_SPELL',...action},side,'ai'));
const resolveTop=state=>{const r=resolveScriptedItem(state,state.stack.at(-1),ctx);expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const bears=(s,side)=>s[side+'Battlefield'].find(c=>c.name==='Grizzly Bears');

describe('the gift keyword compiles and reads its promise',()=>{
 it('names the gift and resolves the gates from the stamp',()=>{
  const truce=card("Dawn's Truce",'ai'),maw=card('Into the Flood Maw','ai');
  expect(giftOf(truce)).toEqual({kind:'card',label:'card'});expect(giftOf(maw)).toEqual({kind:'tappedFish',label:'tapped fish'});
  expect(giftOf(card('Grizzly Bears','ai'))).toBeNull();
  expect(compiledSpellEffects(maw).flatMap(a=>a.effects).map(e=>e.target)).toEqual(['creature an opponent controls']);
  expect(compiledSpellEffects({...maw,giftPromised:'ai2'}).flatMap(a=>a.effects).map(e=>e.target)).toEqual(['nonland permanent an opponent controls']);
  expect(compiledSpellTargetSpec(maw).hint).toBe('creature an opponent controls');
  expect(compiledSpellTargetSpec({...maw,giftPromised:'player'}).hint).toBe('nonland permanent an opponent controls');
  expect(compiledSpellEffects(truce).flatMap(a=>a.effects).map(e=>e.keywords)).toEqual([['hexproof']]);
  expect(compiledSpellEffects({...truce,giftPromised:'ai3'}).flatMap(a=>a.effects).map(e=>e.keywords)).toEqual([['hexproof'],['indestructible']]);
  expect(resolveGiftGates({effects:[{kind:'draw'},{kind:'giftGate',instead:false,then:[{kind:'mill'}]}]},false).effects).toEqual([{kind:'draw'}]);
 });
 it('delivers the gift only to a promised opponent still at the table',()=>{
  const s=setup('ai');const truce=card("Dawn's Truce",'ai');
  expect(giftPromisedTo(s,{...truce,giftPromised:'ai2'})).toBe('ai2');expect(giftPromisedTo(s,{...truce,giftPromised:false})).toBeNull();
  expect(giftMutations(s,{...truce,giftPromised:'ai2'},'ai').mutations).toEqual([{type:'DRAW_CARDS',controller:'ai2',amount:1}]);
  const gone={...s,seats:{...s.seats,ai2:{...s.seats.ai2,eliminated:{reason:'life',turn:4,sweep:1,by:null}}}};
  expect(giftPromisedTo(gone,{...truce,giftPromised:'ai2'})).toBeNull();expect([...giftRecipients(gone,'ai')].sort()).toEqual(['ai3','player']);
 });
});

describe('Into the Flood Maw',()=>{
 it.each(SEATS)('%s: the promised form bounces an opponent enchantment and hands the promised opponent a tapped Fish first',side=>{
  const s=setup(side),[victim,gifted]=others(side);
  const study=s[victim+'Battlefield'][0];
  const pending=cast(s,side,{cardId:side+'_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:gifted});
  expect(pending.stack).toHaveLength(1);expect(pending.stack[0].card.giftPromised).toBe(gifted);
  const done=resolveTop(pending);
  expect(done[victim+'Battlefield']).toEqual([]);expect(done[victim+'Hand'].map(c=>c.name)).toEqual(['Rhystic Study']);
  const fish=done[gifted+'Battlefield'].find(c=>c.isToken);
  expect(fish).toMatchObject({name:'Fish Token',tapped:true,power:'1',toughness:'1'});expect(fish.owner).toBe(gifted);
  const lines=done.logHistory,g=lines.findIndex(l=>/\[Gift\]/.test(l));
  expect(g).toBeGreaterThan(-1);expect(lines.slice(0,g).some(l=>/Fish Token|returned? .*Rhystic Study/i.test(l))).toBe(false);
  expect(lines.findIndex((l,i)=>i>g&&/Rhystic Study/.test(l)&&/hand/i.test(l))).toBeGreaterThan(g);
 });
 it.each(SEATS)('%s: without the promise the enchantment is not a legal target and a creature is',side=>{
  const s=setup(side),[victim]=others(side);
  s[victim+'Battlefield'].push(card('Grizzly Bears',victim));
  const study=s[victim+'Battlefield'][0],theirBears=s[victim+'Battlefield'][1];
  expect(validate(s,side,{cardId:side+'_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:false}).ok).toBe(false);
  expect(cast(s,side,{cardId:side+'_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:false}).stack).toEqual([]);
  const done=resolveTop(cast(s,side,{cardId:side+'_Into the Flood Maw',targetCardId:theirBears.instanceId,giftPromised:false}));
  expect(done[victim+'Battlefield'].map(c=>c.name)).toEqual(['Rhystic Study']);expect(done[victim+'Hand'].map(c=>c.name)).toEqual(['Grizzly Bears']);
  expect(SEATS.every(seat=>!done[seat+'Battlefield'].some(c=>c.isToken))).toBe(true);
  expect(done.logHistory.some(l=>/\[Gift\]/.test(l))).toBe(false);
 });
 it('refuses a promise to the caster, a stranger, an eliminated seat, or on a spell with no gift',()=>{
  const s=setup('ai');const study=s.ai2Battlefield[0];
  for(const to of ['ai','nobody','player_x'])expect(validate(s,'ai',{cardId:'ai_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:to}).ok).toBe(false);
  const gone={...s,seats:{...s.seats,ai3:{...s.seats.ai3,eliminated:{reason:'life',turn:4,sweep:1,by:null}}}};
  expect(validate(gone,'ai',{cardId:'ai_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:'ai3'}).ok).toBe(false);
  expect(validate(s,'ai',{cardId:'ai_Into the Flood Maw',targetCardId:study.instanceId,giftPromised:'player'}).ok).toBe(true);
  s.aiHand.push(card('Lightning Bolt','ai'));
  expect(validate(s,'ai',{cardId:'ai_Lightning Bolt',targetCardId:study.instanceId,giftPromised:'player'}).ok).toBe(false);
 });
});

describe("Dawn's Truce",()=>{
 it.each(SEATS)('%s: the promised opponent draws first; the caster and its permanents gain hexproof, and indestructible only when promised',side=>{
  for(const promised of [false,others(side)[1]]){
   const s=setup(side);const handBefore=promised?s[promised+'Hand'].length:0;
   const done=resolveTop(cast(s,side,{cardId:side+"_Dawn's Truce",giftPromised:promised}));
   if(promised)expect(done[promised+'Hand']).toHaveLength(handBefore+1);
   const statics=computeStatics(done);
   for(const c of done[side+'Battlefield']){
    expect(hasKeywordWithStatics(c,'hexproof',statics)).toBe(true);
    expect(hasKeywordWithStatics(c,'indestructible',statics)).toBe(!!promised);
   }
   expect(isPlayerHexproof(done,side)).toBe(true);
   for(const o of others(side)){expect(legalPlayerTargets(done,o)).not.toContain(side);expect(isPlayerHexproof(done,o)).toBe(false);}
   expect(legalPlayerTargets(done,side)).toContain(side);
   expect(legalPlayerTargets(done)).toContain(side);
   const swept=clearCleanupEffects(done);
   expect(isPlayerHexproof(swept,side)).toBe(false);expect(hasKeywordWithStatics(bears(swept,side),'hexproof',computeStatics(swept))).toBe(false);
   expect(clearPlayerHexproof(swept)).toBe(swept);
  }
 });
 it('keeps a promise made to an opponent who has since left: no gift, the gate still applies',()=>{
  const s=setup('ai2');const gone={...s,seats:{...s.seats,ai3:{...s.seats.ai3,eliminated:{reason:'life',turn:4,sweep:1,by:null}}},ai3Battlefield:[],ai3Hand:[],ai3Library:[]};
  const pending={...gone,stack:[{instanceId:'stack_truce',card:{...card("Dawn's Truce",'ai2'),giftPromised:'ai3'},controller:'ai2'}]};
  const done=resolveTop(pending);
  expect(done.ai3Hand).toEqual([]);expect(done.logHistory.some(l=>/\[Gift\]/.test(l))).toBe(false);
  expect(hasKeywordWithStatics(bears(done,'ai2'),'indestructible',computeStatics(done))).toBe(true);
 });
 it("an opponent's Bolt cannot aim at the hexproof caster, the caster's own can",()=>{
  const s=setup('player');const done=resolveTop(cast(s,'player',{cardId:"player_Dawn's Truce",giftPromised:false}));
  const withBolt={...done,aiHand:[card('Lightning Bolt','ai')],aiManaPool:{R:1},playerHand:[card('Lightning Bolt','player')],playerManaPool:{R:1}};
  expect(validate(withBolt,'ai',{cardId:'ai_Lightning Bolt',targetCardId:'player'}).ok).toBe(false);
  expect(validate(withBolt,'ai',{cardId:'ai_Lightning Bolt',targetCardId:'ai2'}).ok).toBe(true);
  expect(validate(withBolt,'player',{cardId:'player_Lightning Bolt',targetCardId:'player'}).ok).toBe(true);
 });
});

describe('the practice seat and the table plumbing',()=>{
 it('promises the wider bounce only when it unlocks a target, to an opponent who does not control it',()=>{
  const s=setup('ai');const maw=s.aiHand[1];
  // Only ai2 has a nonland permanent: the gift goes to one of the OTHER opponents, the poorer one.
  s.playerBattlefield=[];s.ai3Battlefield=[];s.ai3Life=20;
  expect(aiGiftPromise(s,maw)).toBe('ai3');
  s.ai3Life=40;s.playerLife=15;expect(aiGiftPromise(s,maw)).toBe('player');
  // Every opponent has one: whoever is poorest among them.
  const all=setup('ai');all.ai2Life=9;expect(aiGiftPromise(all,maw)).toBe('ai2');
  const bears={...s,ai2Battlefield:[...s.ai2Battlefield,card('Grizzly Bears','ai2')]};
  expect(aiGiftPromise(bears,maw)).toBe(false);
  const empty={...s,playerBattlefield:[],ai2Battlefield:[],ai3Battlefield:[]};
  expect(aiGiftPromise(empty,maw)).toBe(false);
 });
 it('always promises the free indestructible, to the opponent with the least life',()=>{
  const s=setup('ai');s.ai3Life=12;s.playerLife=30;s.ai2Life=40;
  expect(aiGiftPromise(s,s.aiHand[0])).toBe('ai3');
  const alone={...s,seats:{...s.seats,player:{...s.seats.player,eliminated:{reason:'life',turn:4,sweep:1,by:null}},ai2:{...s.seats.ai2,eliminated:{reason:'life',turn:4,sweep:1,by:null}},ai3:{...s.seats.ai3,eliminated:{reason:'life',turn:4,sweep:1,by:null}}}};
  expect(aiGiftPromise(alone,s.aiHand[0])).toBe(false);
 });
 it.each(SEATS)('%s: the promise transposes through the mirror and survives a capture',async side=>{
  const s=setup(side),[victim,gifted]=others(side);
  const pending=cast(s,side,{cardId:side+'_Into the Flood Maw',targetCardId:s[victim+'Battlefield'][0].instanceId,giftPromised:gifted});
  expect(fromView(viewFor(pending,side),side)).toEqual(pending);
  expect(viewFor(pending,side).stack[0].card.giftPromised).toBe(side==='ai'?gifted:swapAction({giftPromised:gifted},side,'ai').giftPromised);
  const restored=(await loadScenario(JSON.parse(JSON.stringify(toScenario(pending,{mode:'capture'}))))).state;
  expect(restored.stack[0].card.giftPromised).toBe(gifted);
  const done=resolveTop(restored);
  expect(done[gifted+'Battlefield'].some(c=>c.isToken&&c.tapped)).toBe(true);expect(done[victim+'Hand'].map(c=>c.name)).toEqual(['Rhystic Study']);
 });
});
