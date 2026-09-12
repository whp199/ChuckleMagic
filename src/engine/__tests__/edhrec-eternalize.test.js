import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-paid-mana.json';
import copies from './fixtures/edhrec-copy-exceptions.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {manuallyActivatedAbilities,compileAbilities,decisionServedActivated} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {generateDummyActions} from '../../services/dummyAi';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {tokenCopySpec} from '../tokens';
import {stackCopy} from '../stackCopies';
import {getManaProduction,activationSummoningSick} from '../../services/rules';
import {computeStatics,effectiveStats} from '../statics';
import {cardColors} from '../colors';
import {toScenario,loadScenario} from '../../services/scenario';
const card=(name,side='ai2',over={})=>({...[...fixture.cards,...copies.cards].find(c=>c.name===name),owner:side,instanceId:side+'_'+name,counters:{},...over});
const setup=(side='ai2',over={})=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Graveyard']:[card('Fanatic of Rhonas',side)],[side+'ManaPool']:{G:2,C:2},...over});
const action=(s,side=s.activePlayer)=>{const c=s[side+'Graveyard'][0],ability=manuallyActivatedAbilities(c,'graveyard')[0];expect(ability).toBeTruthy();return {type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id};};
const activate=(s,side=s.activePlayer,a=action(s,side))=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const resolve=s=>{const result=resolveScriptedItem(s,s.stack.at(-1));expect(result.handled).toBe(true);expect(result.requests).toBeUndefined();return result.state;};
const tokens=(s,side=s.activePlayer)=>s[side+'Battlefield'].filter(c=>c.isToken);
const manaTotal=(s,side=s.activePlayer)=>Object.values(s[side+'ManaPool']).filter(Number.isInteger).reduce((a,b)=>a+b,0);
describe('graveyard token copies',()=>{
 it.each(SEATS)('%s eternalize pays and exiles immediately, then creates its black 4/4 Zombie through the stack',side=>{
  const s=setup(side),a=action(s);expect(validateAiAction(viewFor(s,side),swapAction(a,side,'ai')).ok).toBe(true);const paid=activate(s);expect(paid[side+'Graveyard']).toEqual([]);expect(paid[side+'Exile'][0].name).toBe('Fanatic of Rhonas');expect(manaTotal(paid)).toBe(0);expect(tokens(paid)).toEqual([]);expect(paid.stack).toHaveLength(1);
  const done=resolve(paid),token=tokens(done)[0];expect(token.name).toBe('Fanatic of Rhonas');expect(token.typeLine).toMatch(/Snake Druid Zombie/);expect(cardColors(token)).toEqual(new Set(['black']));expect(effectiveStats(done,token)).toEqual({power:4,toughness:4});expect(token.manaCost).toBe('');expect(token.cmc).toBe(0);expect(token.rulesText).toBe(s[side+'Graveyard'][0].rulesText);expect(activationSummoningSick(token,computeStatics(done))).toBe(true);expect(done[side+'Exile']).toHaveLength(1);
 });
 it.each(['opponentTurn','combat','stack','insufficientMana','hand','battlefield'])('refuses %s before paying or exiling the source',kind=>{
  const s=setup(),a=action(s);if(kind==='opponentTurn')s.activePlayer='ai3';if(kind==='combat')s.currentPhase='beginCombat';if(kind==='stack')s.stack=[{instanceId:'waiting',controller:'ai',card:{name:'Waiting',typeLine:'Instant'}}];if(kind==='insufficientMana')s.ai2ManaPool={C:4};if(['hand','battlefield'].includes(kind)){s['ai2'+(kind==='hand'?'Hand':'Battlefield')]=[s.ai2Graveyard.shift()];}
  const done=activate(s,'ai2',a);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);expect(done.ai2Graveyard).toEqual(s.ai2Graveyard);expect(done.ai2Exile).toEqual([]);
 });
 it('Practice proposes the paid graveyard ability, and no battlefield control offers eternalize',()=>{
  const s=setup(),view=viewFor(s,'ai2'),proposal=generateDummyActions(view).actions.find(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===view.aiGraveyard[0].instanceId);expect(proposal).toBeTruthy();
  expect(applyAiAction(view,proposal).state.aiExile).toHaveLength(1);
  const c=s.ai2Graveyard[0],a=compileAbilities(c).find(a=>a.keyword==='eternalize');expect(a.timing).toBe('sorcery');expect(decisionServedActivated(a)).toBe(true);expect(manuallyActivatedAbilities(c).some(a=>a.keyword==='eternalize')).toBe(false);
 });
 it('countering eternalize leaves its mana paid and the card exiled',()=>{
  const paid=activate(setup()),done=resolve({...paid,stack:paid.stack.map(i=>({...i,countered:true}))});expect(tokens(done)).toEqual([]);expect(done.ai2Exile).toHaveLength(1);expect(manaTotal(done)).toBe(0);
 });
 it('moving the exiled card after payment cannot prevent the snapshot from making a token',()=>{
  const paid=activate(setup()),moved=applyMutations(paid,[{type:'MOVE_CARD',cardId:paid.ai2Exile[0].instanceId,to:'hand'}],'ai2'),done=resolve(moved);expect(tokens(done)).toHaveLength(1);expect(done.ai2Hand).toHaveLength(1);expect(done.ai2Exile).toEqual([]);
 });
 it('copying the activation creates two tokens from the one payment',()=>{
  const paid=activate(setup()),copied={...paid,stack:[...paid.stack,stackCopy(paid.stack[0],'ai2','eternalize_copy')]},done=resolve(resolve(copied));expect(tokens(done)).toHaveLength(2);expect(done.ai2Exile).toHaveLength(1);expect(manaTotal(done)).toBe(0);
 });
 it('token doublers preserve all eternalize exceptions on every token',()=>{
  const done=resolve(activate(setup('ai2',{ai2Battlefield:[card('Doubling Season')]})));expect(tokens(done)).toHaveLength(2);for(const token of tokens(done)){expect(token.cmc).toBe(0);expect(cardColors(token)).toEqual(new Set(['black']));expect(effectiveStats(done,token).power).toBe(4);}
 });
 it('token copies inherit eternalize exceptions but never old counters or temporary bonuses',()=>{
  const s=setup('ai2',{ai2Graveyard:[card('Fanatic of Rhonas','ai2',{counters:{'+1/+1':8},tempPower:12})]}),done=resolve(activate(s)),token=tokens(done)[0],copy=tokenCopySpec(token,{controller:'ai2'});expect(effectiveStats(done,token).power).toBe(4);expect(copy.power).toBe(4);expect(copy.toughness).toBe(4);expect(copy.colors).toEqual(['B']);expect(copy.manaCost).toBe('');expect(copy.typeLine).toMatch(/Zombie/);
 });
 it('the eternalized Fanatic enables its own ferocious once it can tap',()=>{
  const done=resolve(activate(setup())),token=tokens(done)[0],ready={...done,ai2Battlefield:done.ai2Battlefield.map(c=>({...c,summoningSickness:false}))},source=ready.ai2Battlefield[0];
  expect(activationSummoningSick(token,computeStatics(done))).toBe(true);expect(getManaProduction(source,{battlefield:ready.ai2Battlefield,staticsMap:computeStatics(ready)}).options.some(o=>o.bundle.G===4)).toBe(true);
  const ability=manuallyActivatedAbilities(source)[0],paid=activate(ready,'ai2',{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id});expect(paid.ai2ManaPool.G).toBe(4);
 });
 it('a dying eternalized token disappears and cannot eternalize again',()=>{
  const done=resolve(activate(setup())),token=tokens(done)[0],dead=applyMutations(done,[{type:'MOVE_CARD',cardId:token.instanceId,to:'graveyard'}],'ai2');expect(dead.ai2Graveyard.some(c=>c.instanceId===token.instanceId)).toBe(false);expect(tokens(dead)).toEqual([]);
 });
 it('capture preserves a paid activation, its exiled source and resulting token across every seat view',async()=>{
  const paid=activate(setup()),r=await loadScenario(JSON.parse(JSON.stringify(toScenario(paid,{mode:'capture'}))));expect(r.warnings).toEqual([]);expect(r.state.ai2Graveyard).toEqual([]);expect(r.state.ai2Exile).toHaveLength(1);for(const side of SEATS)expect(fromView(viewFor(r.state,side),side)).toEqual(r.state);const done=resolve(r.state);expect(tokens(done)).toHaveLength(1);expect(manaTotal(done)).toBe(0);
 });
 it('embalm uses the same paid stack path but keeps printed stats and produces white',()=>{
  const c=card('Grizzly Bears','ai2',{rulesText:'Embalm {1}{G}',keywords:['Embalm']}),done=resolve(activate(setup('ai2',{ai2Graveyard:[c],ai2ManaPool:{G:1,C:1}}))),token=tokens(done)[0];expect(effectiveStats(done,token)).toEqual({power:2,toughness:2});expect(cardColors(token)).toEqual(new Set(['white']));expect(token.typeLine).toMatch(/Bear Zombie/);expect(token.manaCost).toBe('');expect(done.ai2Exile[0].instanceId).toBe(c.instanceId);
 });
 it('unread additional eternalize costs are never offered as a mana-only activation',()=>{
  const c=card('Fanatic of Rhonas','ai2',{rulesText:'Eternalize {2}{W}, Discard a card.'});expect(manuallyActivatedAbilities(c,'graveyard')).toEqual([]);
 });
});
