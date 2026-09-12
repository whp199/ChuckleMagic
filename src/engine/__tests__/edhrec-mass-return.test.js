import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-mass-return.json';
import {compileAbilities} from '../abilities';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {fourSeatState,human,perm,basic,bear,spellItem,abilityItem} from './deckd.fixture';
const card=(name,seat='ai2')=>({...fixture.cards.find(c=>c.name===name),instanceId:seat+'_'+name,owner:seat});
const resolve=(state,item)=>{const r=resolveScriptedItem({...state,stack:[item]},item,{forceStackTriggers:true});expect(r.handled).toBe(true);return r.state;};

describe('mass graveyard returns',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it('Rise of the Dark Realms gathers all creatures under '+seat+' control and preserves owners',()=>{
  const state=fourSeatState();for(const side of state.turnOrder)state[side+'Graveyard']=[bear(side,'creature'),basic(side,'land','Forest','G')];
  const spell=card('Rise of the Dark Realms',seat),after=resolve(state,spellItem(spell,seat));
  expect(after[seat+'Battlefield']).toHaveLength(4);expect(after[seat+'Battlefield'].map(c=>c.owner).sort()).toEqual([...state.turnOrder].sort());
  for(const side of state.turnOrder){expect(after[side+'Graveyard'].map(c=>c.name)).toContain('Forest');expect(after[side+'Graveyard'].some(c=>c.name.startsWith('Bear'))).toBe(false);}
  const killed=applyMutations(after,[{type:'DESTROY_ALL',filter:{side:seat,type:'creature'}}],seat,{});
  for(const side of state.turnOrder)expect(killed[side+'Graveyard'].some(c=>c.instanceId===side+'_creature')).toBe(true);
 });
 for(const name of ['Splendid Reclamation','Aftermath Analyst'])it(name+' returns its own lands tapped, including nonbasics, and leaves other cards behind',()=>{
  const source=card(name),land=basic('ai2','land','Forest','G'),nonbasic=perm('ai2','nonbasic','Utility Land','Land',{rulesText:'{T}: Add {C}.'}),creature=bear('ai2','dead');
  const state=fourSeatState({ai2Graveyard:[land,nonbasic,creature],aiGraveyard:[basic('ai','other','Forest','G')]});
  const item=name==='Aftermath Analyst'?abilityItem(source,compileAbilities(source).find(a=>a.kind==='activated'),'ai2'):spellItem(source,'ai2');
  const after=resolve(state,item);expect(after.ai2Battlefield.map(c=>c.instanceId).sort()).toEqual([land.instanceId,nonbasic.instanceId].sort());
  expect(after.ai2Battlefield.every(c=>c.tapped)).toBe(true);expect(after.aiGraveyard).toEqual(state.aiGraveyard);expect(after.ai2Graveyard.some(c=>c.instanceId===creature.instanceId)).toBe(true);
 });
 it('batch entrants see each other enter, but cannot see a later separate batch',()=>{
  const observer=perm('player','observer','Entry Observer','Creature — Elf',{power:'2',toughness:'2',rulesText:'Whenever another creature enters, you gain 1 life.'});
  const spell=card('Rise of the Dark Realms'),state=fourSeatState({playerGraveyard:[observer],ai3Graveyard:[bear('ai3','one'),bear('ai3','two')]});
  const after=resolve(state,spellItem(spell,'ai2'));expect(after.stack.filter(i=>i.card.originalCard?.name==='Entry Observer')).toHaveLength(2);expect(after.ai2Life).toBe(40);
 });
 it('human clone choice is made before any member of the batch leaves its graveyard',()=>{
  const clone=perm('ai3','clone','Clone','Creature — Shapeshifter',{power:'0',toughness:'0',rulesText:'You may have this creature enter as a copy of any creature on the battlefield.'});
  const other=bear('ai','other'),live=bear('player','live'),spell=card('Rise of the Dark Realms','player');
  const after=resolve(human(fourSeatState({playerBattlefield:[live],aiGraveyard:[other],ai3Graveyard:[clone]}),'player'),spellItem(spell,'player'));
  expect(after.pendingCardPick?.action).toBe('enterAsCopy');expect(after.aiGraveyard).toEqual([other]);expect(after.ai3Graveyard).toEqual([clone]);expect(after.playerBattlefield).toEqual([live]);
 });
 it('an empty return resolves normally and bins its spell',()=>{
  const spell=card('Splendid Reclamation'),after=resolve(fourSeatState(),spellItem(spell,'ai2'));
  expect(after.ai2Graveyard.map(c=>c.name)).toEqual(['Splendid Reclamation']);
 });
});
