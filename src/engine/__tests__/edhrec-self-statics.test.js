import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-self-statics.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {computeStatics,devotionOf,staticClauseServed} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {hasKeyword,hasKeywordWithStatics,canDeclareAttacker} from '../../services/rules';
import {enterBattlefield,applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
const card=(name,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===name),instanceId:side+'_'+name,owner:side,counters:{},tapped:false,summoningSickness:false,...extra});
const god='Purphoros, God of the Forge',needle='Razorkin Needlehead';
const setup=(side='ai2',extra={})=>fourSeatState({[side+'Battlefield']:[card(god,side)],...extra});
const type=(s,c)=>effectiveTypeLine(c,computeStatics(s));
const keyword=(s,c,k='first strike')=>hasKeywordWithStatics(c,k,computeStatics(s));
describe('devotion-gated creature types',()=>{
 it.each(SEATS)('%s has an enchantment below five devotion, a creature at five, and loses creature status when devotion drops',side=>{
  let s=setup(side),c=s[side+'Battlefield'][0];
  expect(type(s,c)).toBe('Legendary Enchantment');expect(canDeclareAttacker(c,computeStatics(s)).ok).toBe(false);
  s={...s,[side+'Battlefield']:[c,card('Boros Reckoner',side),card(needle,side)]};expect(type(s,c)).toBe(c.typeLine);expect(canDeclareAttacker(c,computeStatics(s)).ok).toBe(true);
  s={...s,[side+'Battlefield']:[c,card('Boros Reckoner',side)]};expect(type(s,c)).toBe('Legendary Enchantment');
 });
 it('counts both colors of devotion once per hybrid symbol, ignoring color identity, X and phased permanents',()=>{
  const c=card('Xenagos, God of Revels'),hybrid=card('Grizzly Bears','ai2',{manaCost:'{R/G}{R/G}{R/G}'});
  expect(devotionOf([c,hybrid],['R','G'])).toBe(5);
  let s=fourSeatState({ai2Battlefield:[c,hybrid]});expect(type(s,c)).not.toMatch(/Creature|God/);
  s={...s,ai2Battlefield:[c,hybrid,card(needle)]};expect(type(s,c)).toMatch(/Creature/);
  expect(devotionOf([{manaCost:'{X}{R/P}{2/G}{3}',colors:['R']},{manaCost:'{R}{R}',phasedOut:true}],['R','G'])).toBe(2);
 });
 it('reads the controller’s board after control changes and through every seat view',()=>{
  let s=setup();const c=s.ai2Battlefield[0];s.ai3Battlefield=[card(needle,'ai3'),card('Boros Reckoner','ai3')];
  s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:c.instanceId,controller:'ai3'}],'ai2');expect(type(s,c)).toMatch(/Creature/);
  for(const side of SEATS){const v=viewFor(s,side);expect(fromView(v,side)).toEqual(s);expect(type(v,c)).toMatch(/Creature/);}
 });
 it('does not trigger a creature-entry watcher when the entering god lacks devotion',()=>{
  const watcher=card('Soul Warden','ai');
  for(const enough of [false,true]){
   const s=fourSeatState({aiBattlefield:[watcher],ai2Battlefield:enough?[card(needle),card('Boros Reckoner')]:[]});
   const arrived=enterBattlefield(s,card(god),'ai2',{castEntry:true,forceStackTriggers:true});
   expect(arrived.stack.filter(i=>i.card.originalCard?.name==='Soul Warden')).toHaveLength(enough?1:0);
  }
 });
 it('retains the god’s other abilities below devotion, and a later type-setting Aura wins',()=>{
  let s=setup();s=enterBattlefield(s,card('Grizzly Bears'),'ai2',{forceStackTriggers:true});
  const trigger=s.stack.find(i=>i.card.originalCard?.name===god);expect(trigger).toBeTruthy();
  s=resolveScriptedItem(s,trigger).state;expect(s.playerLife).toBe(38);
  const aura=card('Darksteel Mutation','ai',{attachedTo:s.ai2Battlefield[0].instanceId});
  s={...s,aiBattlefield:[aura]};expect(type(s,s.ai2Battlefield[0])).toBe('Legendary Artifact Creature — Insect'); // CR 205.4b
 });
 it('serves the printed devotion clause and refuses another object’s clause',()=>{
  const c=card(god),line=c.rulesText.split('\n').find(l=>l.startsWith('As long'));
  expect(staticClauseServed(c,line)).toBe(true);
  expect(staticClauseServed(c,line.replace('Purphoros', 'Another creature'))).toBe(false);
 });
});
describe('self-granted keywords during your turn',()=>{
 it.each(SEATS)('%s gets first strike only during its own turn even with a Scryfall keyword entry',side=>{
  const c=card(needle,side,{keywords:['First strike']}),s=fourSeatState({activePlayer:side,[side+'Battlefield']:[c]});
  expect(hasKeyword(c,'first strike')).toBe(false);expect(keyword(s,c)).toBe(true);
  expect(keyword({...s,activePlayer:SEATS.find(p=>p!==side)},c)).toBe(false);
  expect(staticClauseServed(c,c.rulesText.split('\n')[0])).toBe(true);
 });
 it('respects ability loss, external grants, phasing and a separate unconditional keyword',()=>{
  const c=card(needle),aura=card('Darksteel Mutation','ai',{attachedTo:c.instanceId});
  expect(keyword(fourSeatState({activePlayer:'ai2',ai2Battlefield:[c],aiBattlefield:[aura]}),c)).toBe(false);
  const lord=card('Grizzly Bears','ai2',{instanceId:'lord',rulesText:'Creatures you control have first strike.'});
  expect(keyword(fourSeatState({activePlayer:'ai',ai2Battlefield:[c,lord]}),c)).toBe(true);
  const phased={...c,phasedOut:true};expect(keyword(fourSeatState({activePlayer:'ai2',ai2Battlefield:[phased]}),phased)).toBe(false);
  expect(hasKeyword({...c,rulesText:c.rulesText+'\nFirst strike',keywords:['First strike']},'first strike')).toBe(true);
 });
});
