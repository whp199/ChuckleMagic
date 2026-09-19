import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-consultation.json';
import {fourSeatState,SEATS,human,perm,spellItem} from './deckd.fixture';
import {compiledSpellEffects,consultationShape} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {answerResolutionChoice} from '../resolutionChoices';
import {canRestorePendingRequests} from '../../services/captureEligibility';
import {toScenario,loadScenario} from '../../services/scenario';
import {viewFor,fromView} from '../mirror';
const c=(seat,id,name='Forest',extra={})=>perm(seat,id,name,name==='Forest'?'Basic Land — Forest':'Creature — Bear',{...extra});
const setup=(name,seat,names)=>{
 const card={...fixture.cards.find(c=>c.name===name),instanceId:seat+'_spell',owner:seat};
 return fourSeatState({activePlayer:seat,priorityPlayer:seat,stack:[spellItem(card,seat)],
  [seat+'Library']:names.map((name,i)=>c(seat,'lib'+i,name))});
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const saved=async s=>{expect(canRestorePendingRequests(s)).toBe(true);const r=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(r.warnings).toEqual([]);return r.state;};

describe('the consultation tutors',()=>{
 it('compiles the full instructions as decisions, including a renamed copy of the card',()=>{
  for(const card of fixture.cards){expect(consultationShape(compiledSpellEffects(card))).toBeTruthy();expect(consultationShape(compiledSpellEffects({...card,name:'Renamed tutor'}))).toBeTruthy();}
 });
 it.each(SEATS)('%s exiles six then finds the chosen name; these are not draws',seat=>{
  const s=setup('Demonic Consultation',seat,['Forest','Forest','Forest','Forest','Forest','Forest','Forest','Grizzly Bears','Forest']);
  const next=resolve(s);
  expect(next[seat+'Hand'].map(c=>c.name)).toEqual(['Forest']); // policy names the alphabetically first equal-value card
  expect(next[seat+'Exile']).toHaveLength(6);expect(next[seat+'Library']).toHaveLength(2);
  expect(next[seat+'Graveyard'].map(c=>c.name)).toEqual(['Demonic Consultation']);
  expect(next.cardsDrawnThisTurn?.[seat]||0).toBe(0);
 });
 it('a human names before exiling, can name a card absent from the deck, and can resume that question',async()=>{
  let s=resolve(human(setup('Demonic Consultation','player',Array(8).fill('Forest')),'player'));
  expect(s.pendingResolutionChoice.kind).toBe('cardName');expect(s.playerExile).toEqual([]);
  expect(answerResolutionChoice(s,{name:'made up'})).toBe(s);
  s=await saved(s);
  const next=answerResolutionChoice(s,{name:'Swamp',card:c('player','known','Swamp',{typeLine:'Basic Land — Swamp'})});
  expect(next.playerLibrary).toEqual([]);expect(next.playerExile).toHaveLength(8);expect(next.playerHand).toEqual([]);expect(next.gameOver).toBeFalsy();
  expect(next.stack).toEqual([]);
 });
 it('the chosen card in the first six is exiled, and a short library resolves without a draw loss',()=>{
  for(const names of [[],['Forest'],['Grizzly Bears','Forest','Forest','Forest','Forest','Forest','Forest']]){
   let s=resolve(human(setup('Demonic Consultation','player',names),'player'));
   s=answerResolutionChoice(s,{name:'Grizzly Bears',card:c('player','known','Grizzly Bears')});
   expect(s.playerLibrary).toEqual([]);expect(s.playerHand).toEqual([]);expect(s.gameOver).toBeFalsy();expect(s.playerExile).toHaveLength(names.length);
  }
 });
 it.each(SEATS)('%s makes Pact choices until a nonland, without comparing unrelated exile cards',seat=>{
  const s=setup('Tainted Pact',seat,['Forest','Grizzly Bears','Forest']);s[seat+'Exile']=[c(seat,'old','Forest')];
  const next=resolve(s);
  expect(next[seat+'Hand'].map(c=>c.name)).toEqual(['Grizzly Bears']);expect(next[seat+'Library']).toHaveLength(1);expect(next[seat+'Exile']).toHaveLength(2);
  for(const side of SEATS)expect(fromView(viewFor(next,side),side)).toEqual(next);
 });
 it('a duplicate stops before the human can take it, including after save/load',async()=>{
  let s=resolve(human(setup('Tainted Pact','player',['Forest','Grizzly Bears','Forest','Swamp']),'player'));
  expect(s.playerExile.map(c=>c.name)).toEqual(['Forest']);
  s=answerResolutionChoice(await saved(s),1);
  expect(s.pendingResolutionChoice.labels[0]).toContain('Grizzly Bears');
  s=answerResolutionChoice(await saved(s),1);
  expect(s.pendingResolutionChoice).toBeFalsy();expect(s.playerExile.map(c=>c.name)).toEqual(['Forest','Grizzly Bears','Forest']);
  expect(s.playerLibrary.map(c=>c.name)).toEqual(['Swamp']);expect(s.playerHand).toEqual([]);expect(s.stack).toEqual([]);
 });
 it('a human can take the first card, while copies cease to exist and empty libraries terminate',()=>{
  let s=human(setup('Tainted Pact','player',['Forest','Grizzly Bears']),'player');s.stack[0].isCopy=true;s.stack[0].card.isCopy=true;
  s=answerResolutionChoice(resolve(s),0);expect(s.playerHand[0].name).toBe('Forest');expect(s.playerLibrary).toHaveLength(1);expect(s.playerGraveyard).toEqual([]);
  s=resolve(setup('Tainted Pact','ai2',[]));expect(s.stack).toEqual([]);expect(s.gameOver).toBeFalsy();
 });
 it('compares both names of split cards but only the front of a double-faced card',()=>{
  let s=human(setup('Tainted Pact','player',['Fire // Ice','Ice','Forest']),'player');s.playerLibrary[0].layout='split';
  s=answerResolutionChoice(resolve(s),1);expect(s.stack).toEqual([]);expect(s.playerExile).toHaveLength(2);
  s=human(setup('Tainted Pact','player',['Front // Back','Back','Forest']),'player');s.playerLibrary[0].layout='transform';
  s=answerResolutionChoice(resolve(s),1);expect(s.pendingResolutionChoice.labels[0]).toContain('Back');
 });
});
