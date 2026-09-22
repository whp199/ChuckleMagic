// EDHREC cluster 112 — Breach the Multiverse (each player mills ten, the
// caster takes one creature or planeswalker card from EACH graveyard under
// their control, then every creature they control becomes a Phyrexian) and
// Tempt with Discovery (the tempting offer: the caster's land, each
// opponent's may, one more land for the caster per opponent who accepted).
import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-breach-and-tempt.json';
import {fourSeatState,human} from './deckd.fixture';
import {compiledSpellEffects,soleMillReanimate,soleTemptingOffer} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {resumeRequest} from '../requests';
import {completeLibraryEntry} from '../libraryEntry';
import {acceptsTemptingOffer} from '../temptingOffer';
import {effectiveTypeLine} from '../replacements';
import {canRestorePendingRequests} from '../../services/captureEligibility';

const ctx={tokensData:[]};
let seq=0;
const card=(name,side='player',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:`${side}_${name.replace(/\W+/g,'_')}_${++seq}`,owner:side,
 enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const many=(name,side,n)=>Array.from({length:n},()=>card(name,side));
const spellItem=(spell,controller)=>({instanceId:'stack_'+spell.instanceId,card:spell,controller,targetCardId:null,countered:false});
const names=cards=>(cards||[]).map(c=>c.name).sort();
const lands=(s,side)=>(s[side+'Battlefield']||[]).filter(c=>/\bland\b/i.test(c.typeLine)).length;
const log=s=>s.logHistory.join('\n');
const phyrexian=c=>/\bPhyrexian\b/.test(effectiveTypeLine(c));

describe('Breach the Multiverse — mill ten each, one card from every graveyard, then Phyrexians',()=>{
 it('compiles whole: the per-player mill-then-reanimate with creature or planeswalker and the type addition',()=>{
  const spells=compiledSpellEffects(card('Breach the Multiverse'));
  expect(spells).toHaveLength(1);
  expect(spells[0].effects).toEqual([expect.objectContaining({kind:'millThenReanimate',amount:10,perPlayer:true,types:['creature','planeswalker'],addTypes:['Phyrexian']})]);
  expect(soleMillReanimate(spells)).toBeTruthy();
 });
 it('an engine seat mills every library, takes the biggest card from each graveyard that has one, and its creatures become Phyrexians',()=>{
  const breach=card('Breach the Multiverse','ai');
  const s=fourSeatState({
   aiBattlefield:[card('Grizzly Bears','ai'),card('Sol Ring','ai')],
   playerLibrary:[card('Serra Angel','player'),...many('Forest','player',10)],
   aiLibrary:[card('Jace Beleren','ai'),card('Grizzly Bears','ai'),...many('Plains','ai',8)],
   ai2Library:[card('Llanowar Elves','ai2'),...many('Forest','ai2',9)],
   ai3Library:many('Forest','ai3',10),
   stack:[spellItem(breach,'ai')]});
  const r=resolveScriptedItem(s,s.stack[0],ctx);
  expect(r.handled).toBe(true);
  const a=r.state;
  expect(a.playerLibrary).toHaveLength(1);expect(a.aiLibrary).toHaveLength(0);expect(a.ai2Library).toHaveLength(0);expect(a.ai3Library).toHaveLength(0);
  expect(names(a.aiBattlefield)).toEqual(['Grizzly Bears','Jace Beleren','Llanowar Elves','Serra Angel','Sol Ring']);
  expect(names(a.playerGraveyard)).toEqual(Array(9).fill('Forest'));
  expect(names(a.aiGraveyard)).toEqual(['Breach the Multiverse','Grizzly Bears',...Array(8).fill('Plains')]);
  expect(names(a.ai2Graveyard)).toEqual(Array(9).fill('Forest'));
  for(const c of a.aiBattlefield){
   if(/creature/i.test(c.typeLine)){expect(c.permanentAddedTypes).toEqual(['Phyrexian']);expect(phyrexian(c)).toBe(true);}
   else expect(c.permanentAddedTypes).toBeUndefined();
  }
  expect(log(a)).toMatch(/\[Spell\] "Breach the Multiverse": AI takes .*"Serra Angel" from PLAYER's graveyard.* under their control\./);
  expect(log(a)).toMatch(/"Jace Beleren" from AI's graveyard/);expect(log(a)).toMatch(/"Llanowar Elves" from AI2's graveyard/);
  expect(log(a)).toMatch(/"Breach the Multiverse": "Grizzly Bears", .*become Phyrexian in addition to their other types\./);
 });
 it('the human is asked one graveyard at a time, in turn order, skipping graveyards with nothing to take; a pick outside the offer is refused; the walk is capture-eligible',()=>{
  const breach=card('Breach the Multiverse','player');
  const s=human(fourSeatState({
   playerLibrary:[card('Grizzly Bears','player'),card('Serra Angel','player'),...many('Forest','player',8)],
   aiLibrary:[card('Jace Beleren','ai'),...many('Plains','ai',9)],
   ai2Library:many('Forest','ai2',10),
   ai3Library:[card('Llanowar Elves','ai3'),...many('Forest','ai3',9)],
   stack:[spellItem(breach,'player')]}),'player');
  let a=resolveScriptedItem(s,s.stack[0],ctx).state;
  // APNAP from the active seat ai2: ai2 has nothing, so ai3 is asked first.
  let req=a.pendingResolutionChoice;
  expect(req).toMatchObject({resumeKey:'millReanimate',kind:'cards',min:1,max:1,controller:'player',sourceCardName:'Breach the Multiverse'});
  expect(req.cards.map(c=>c.name)).toEqual(['Llanowar Elves']);
  expect(req.choiceLabel).toMatch(/AI3's graveyard/);
  expect(canRestorePendingRequests(a)).toBe(true);
  // An id that was not offered leaves the question standing.
  const bearsId=a.playerGraveyard.find(c=>c.name==='Grizzly Bears').instanceId;
  expect(resumeRequest(a,req,[bearsId],ctx).state.pendingResolutionChoice).toBe(req);
  a=resumeRequest(a,req,[req.cards[0].instanceId],ctx).state;
  req=a.pendingResolutionChoice;
  expect(req.cards.map(c=>c.name).sort()).toEqual(['Grizzly Bears','Serra Angel']);
  expect(req.choiceLabel).toMatch(/PLAYER's graveyard/);
  a=resumeRequest(a,req,[bearsId],ctx).state;
  req=a.pendingResolutionChoice;
  expect(req.cards.map(c=>c.name)).toEqual(['Jace Beleren']);
  a=resumeRequest(a,req,[req.cards[0].instanceId],ctx).state;
  expect(a.pendingResolutionChoice).toBeFalsy();
  expect(names(a.playerBattlefield)).toEqual(['Grizzly Bears','Jace Beleren','Llanowar Elves']);
  expect(names(a.playerGraveyard)).toEqual(['Breach the Multiverse',...Array(8).fill('Forest'),'Serra Angel']);
  expect(a.playerBattlefield.filter(c=>/creature/i.test(c.typeLine)).every(phyrexian)).toBe(true);
  expect(phyrexian(a.playerBattlefield.find(c=>c.name==='Jace Beleren'))).toBe(false);
  expect(a.ai3Battlefield).toEqual([]);
 });
 it('nothing to take anywhere still mills, files the spell and says so',()=>{
  const breach=card('Breach the Multiverse','ai');
  const s=fourSeatState({playerLibrary:many('Forest','player',10),aiLibrary:many('Plains','ai',3),stack:[spellItem(breach,'ai')]});
  const a=resolveScriptedItem(s,s.stack[0],ctx).state;
  expect(a.playerLibrary).toHaveLength(0);expect(a.aiLibrary).toHaveLength(0);
  expect(names(a.aiGraveyard)).toEqual(['Breach the Multiverse','Plains','Plains','Plains']);
  expect(log(a)).toMatch(/no creature or planeswalker card to take from any graveyard\./);
 });
 it('ADD_PERMANENT_TYPES adds the type once, only to creatures, never to one already of that type; a zone change ends it',()=>{
  const bears=card('Grizzly Bears','player'),ring=card('Sol Ring','player');
  const already=card('Grizzly Bears','player',{typeLine:'Creature — Phyrexian Bear'});
  let s=fourSeatState({playerBattlefield:[bears,ring,already]});
  s=applyMutations(s,[{type:'ADD_PERMANENT_TYPES',controller:'player',types:['Phyrexian'],scope:'creatures',sourceName:'Breach the Multiverse'}],'player',ctx);
  s=applyMutations(s,[{type:'ADD_PERMANENT_TYPES',controller:'player',types:['Phyrexian'],scope:'creatures',sourceName:'Breach the Multiverse'}],'player',ctx);
  const live=id=>s.playerBattlefield.find(c=>c.instanceId===id);
  expect(live(bears.instanceId).permanentAddedTypes).toEqual(['Phyrexian']);
  expect(live(ring.instanceId).permanentAddedTypes).toBeUndefined();
  expect(live(already.instanceId).permanentAddedTypes).toBeUndefined();
  expect(effectiveTypeLine(live(bears.instanceId))).toBe('Creature — Bear Phyrexian');
  expect(log(s)).toMatch(/"Breach the Multiverse": "Grizzly Bears" becomes Phyrexian in addition to its other types\./);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:bears.instanceId,to:'hand'}],'player',ctx);
  expect(s.playerHand.find(c=>c.instanceId===bears.instanceId).permanentAddedTypes).toBeUndefined();
 });
});

describe('Tempt with Discovery — the tempting offer',()=>{
 const landsFor=(side,n)=>many(side==='player'?'Plains':'Forest',side,n);
 it('compiles whole: one offer atom the rung serves',()=>{
  const spells=compiledSpellEffects(card('Tempt with Discovery'));
  expect(spells).toHaveLength(1);
  expect(spells[0].effects).toEqual([expect.objectContaining({kind:'temptingOfferSearch',filter:{types:['land']},destination:'battlefield'})]);
  expect(soleTemptingOffer(spells)).toBeTruthy();
 });
 it('an engine opponent accepts when it has a land to take and is not ahead of the caster on lands',()=>{
  const s=fourSeatState({aiBattlefield:landsFor('ai',3),ai2Battlefield:landsFor('ai2',2),ai3Battlefield:landsFor('ai3',5),playerBattlefield:landsFor('player',3),
   ai2Library:[card('Forest','ai2')],ai3Library:[card('Forest','ai3')],playerLibrary:[card('Grizzly Bears','player')]});
  const filter={types:['land']};
  expect(acceptsTemptingOffer(s,'ai2','ai',filter)).toBe(true);
  expect(acceptsTemptingOffer(s,'ai3','ai',filter)).toBe(false);
  expect(acceptsTemptingOffer(s,'player','ai',filter)).toBe(false);
 });
 it('an engine caster among engine opponents: its land, each acceptance, one more land per acceptance, the spell filed',()=>{
  const tempt=card('Tempt with Discovery','ai');
  const s=fourSeatState({aiBattlefield:landsFor('ai',3),ai2Battlefield:landsFor('ai2',2),ai3Battlefield:landsFor('ai3',5),playerBattlefield:landsFor('player',3),
   aiLibrary:[...landsFor('ai',4),card('Grizzly Bears','ai')],ai2Library:[card('Forest','ai2'),card('Llanowar Elves','ai2')],ai3Library:landsFor('ai3',2),playerLibrary:[card('Plains','player'),card('Serra Angel','player')],
   stack:[spellItem(tempt,'ai')]});
  const r=resolveScriptedItem(s,s.stack[0],ctx);
  expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();
  const a=r.state;
  expect(lands(a,'ai')).toBe(6);expect(lands(a,'ai2')).toBe(3);expect(lands(a,'ai3')).toBe(5);expect(lands(a,'player')).toBe(4);
  expect(a.aiLibrary).toHaveLength(2);expect(a.ai2Library).toHaveLength(1);expect(a.ai3Library).toHaveLength(2);expect(a.playerLibrary).toHaveLength(1);
  expect(names(a.aiGraveyard)).toEqual(['Tempt with Discovery']);
  expect(log(a)).toMatch(/\[Spell\] "Tempt with Discovery": AI searches for a land card \(the offer\); AI2 accepts the offer; AI3 declines the offer; PLAYER accepts the offer\./);
 });
 it('a human opponent may search: taking a land hands the caster another, declining does not',()=>{
  const setup=()=>{
   const tempt=card('Tempt with Discovery','ai');
   const s=human(fourSeatState({aiBattlefield:landsFor('ai',3),playerBattlefield:landsFor('player',2),ai2Battlefield:landsFor('ai2',6),ai3Battlefield:landsFor('ai3',6),
    aiLibrary:landsFor('ai',5),playerLibrary:[card('Plains','player'),card('Grizzly Bears','player')],ai2Library:landsFor('ai2',2),ai3Library:landsFor('ai3',2),
    stack:[spellItem(tempt,'ai')]}),'player');
   const r=resolveScriptedItem(s,s.stack[0],ctx);
   const req=r.requests[0];
   expect(req).toMatchObject({type:'search',optional:true,spellController:'ai',cardFilter:{types:['land']},slotConfig:[{id:'battlefield',count:1}]});
   expect(req.afterSearchEffects).toEqual([expect.objectContaining({kind:'searchPolicy',seat:'ai',onlyIfSearched:true})]);
   // The table applies the riders as it opens the search: the caster's own land and the engine opponents' answers.
   const opened=applyMutations(s,req.preMutations,'ai',ctx);
   expect(lands(opened,'ai')).toBe(4);expect(lands(opened,'ai2')).toBe(6);expect(lands(opened,'ai3')).toBe(6);
   expect(log(opened)).toMatch(/AI2 declines the offer; AI3 declines the offer/);
   return {s:opened,req:{...req,card:tempt,newStack:[]}};
  };
  let {s,req}=setup();
  const plains=s.playerLibrary.find(c=>c.name==='Plains');
  let a=completeLibraryEntry(s,{controller:'player',assignments:{battlefield:[plains]},newLibrary:s.playerLibrary.filter(c=>c!==plains),request:req});
  expect(lands(a,'player')).toBe(3);
  expect(lands(a,'ai')).toBe(5);
  expect(names(a.aiGraveyard)).toEqual(['Tempt with Discovery']);
  ({s,req}=setup());
  a=completeLibraryEntry(s,{controller:'player',assignments:{},newLibrary:s.playerLibrary,request:{...req,declined:true}});
  expect(lands(a,'player')).toBe(2);
  expect(lands(a,'ai')).toBe(4);
  expect(names(a.aiGraveyard)).toEqual(['Tempt with Discovery']);
  expect(log(a)).toMatch(/PLAYER declines to search their library\./);
 });
 it('a human caster gets one request for the offer plus one land per accepting engine opponent, who have already searched',()=>{
  const tempt=card('Tempt with Discovery','player');
  const s=human(fourSeatState({playerBattlefield:landsFor('player',3),aiBattlefield:landsFor('ai',3),ai2Battlefield:landsFor('ai2',1),ai3Battlefield:landsFor('ai3',7),
   playerLibrary:[...landsFor('player',4),card('Serra Angel','player')],aiLibrary:landsFor('ai',2),ai2Library:landsFor('ai2',2),ai3Library:landsFor('ai3',2),
   stack:[spellItem(tempt,'player')]}),'player');
  const r=resolveScriptedItem(s,s.stack[0],ctx);
  const req=r.requests[0];
  expect(req).toMatchObject({type:'search',optional:false,spellController:'player',slotConfig:[{id:'battlefield',count:3,tapped:false}]});
  expect(req.preMutations.filter(m=>m.type==='SEARCH_LIBRARY_POLICY').map(m=>m.controller)).toEqual(['ai','ai2']);
  const opened=applyMutations(s,req.preMutations,'player',ctx);
  expect(lands(opened,'ai')).toBe(4);expect(lands(opened,'ai2')).toBe(2);expect(lands(opened,'ai3')).toBe(7);
  expect(log(opened)).toMatch(/AI accepts the offer; AI2 accepts the offer; AI3 declines the offer\. PLAYER searches for 3 land cards \(the offer and one for each of the 2 opponents who accepted\)\./);
  const picks=opened.playerLibrary.filter(c=>/land/i.test(c.typeLine)).slice(0,3);
  const a=completeLibraryEntry(opened,{controller:'player',assignments:{battlefield:picks},newLibrary:opened.playerLibrary.filter(c=>!picks.includes(c)),request:{...req,card:tempt,newStack:[]}});
  expect(lands(a,'player')).toBe(6);
  expect(names(a.playerGraveyard)).toEqual(['Tempt with Discovery']);
 });
});
