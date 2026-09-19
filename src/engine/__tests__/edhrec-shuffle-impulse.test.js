import {describe,it,expect,vi,afterEach} from 'vitest';
import fixture from './fixtures/edhrec-mana-tap-targets.json';
import {fourSeatState,SEATS} from './deckd.fixture';
import {compileAbilities,soleSelfImpulse,decisionServedActivated,castableFromExile,ghostHandEntries} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {windowExpiry} from '../phases';
const name='Urza, Lord High Artificer';
const card=(n,side='ai2',extra={})=>({...fixture.cards.find(c=>c.name===n),instanceId:side+'_'+n,owner:side,enteredAt:1,counters:{},tapped:false,summoningSickness:false,...extra});
const setup=(side='ai2')=>fourSeatState({activePlayer:side,priorityPlayer:side,[side+'Battlefield']:[card(name,side)],[side+'Library']:['Forest','Sol Ring','Grizzly Bears'].map(n=>card(n,side)),[side+'ManaPool']:{C:5}});
const perform=(s,a,side=s.activePlayer)=>fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
const action=side=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+name,abilityId:compileAbilities(card(name,side)).find(a=>a.kind==='activated').id});
const activate=s=>perform(s,action(s.activePlayer));
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
afterEach(()=>vi.restoreAllMocks());
describe('shuffle then impulse activation',()=>{
 it.each(SEATS)('%s pays five, shuffles on resolution and casts the new top for free',side=>{
  let s=setup(side);expect(validateAiAction(viewFor(s,side),swapAction(action(side),side,'ai')).ok).toBe(true);s=activate(s);expect(s[side+'ManaPool'].C).toBe(0);expect(s[side+'Library'].map(c=>c.name)).toEqual(['Forest','Sol Ring','Grizzly Bears']);expect(s[side+'Exile']).toEqual([]);expect(s[side+'Battlefield'][0].tapped).toBe(false);vi.spyOn(Math,'random').mockReturnValue(0);s=resolve(s);expect(s[side+'Library'].map(c=>c.name)).toEqual(['Grizzly Bears','Forest']);const exile=s[side+'Exile'][0];expect(exile.name).toBe('Sol Ring');expect(exile.castPermission).toMatchObject({by:side,free:true,includeLands:true,expiresAfterTurn:windowExpiry(s,side,'endOfTurn')});const cast={type:'CAST_SPELL',cardId:exile.instanceId};expect(validateAiAction(viewFor(s,side),swapAction(cast,side,'ai')).ok).toBe(true);s=perform(s,cast);expect(s.stack).toHaveLength(1);expect(s[side+'Exile']).toEqual([]);s=resolve(s);expect(s[side+'Battlefield'].some(c=>c.name==='Sol Ring')).toBe(true);expect(s[side+'ManaPool'].C).toBe(0);
 });
 it.each(SEATS)('%s may play an exiled land using its ordinary land drop',side=>{
  let s=setup(side);s[side+'Library']=[card('Forest',side)];s=resolve(activate(s));const exile=s[side+'Exile'][0];expect(castableFromExile(exile,s,side)).toBe(true);const play={type:'PLAY_LAND',cardId:exile.instanceId};expect(validateAiAction(viewFor(s,side),swapAction(play,side,'ai')).ok).toBe(true);s=perform(s,play);expect(s[side+'Exile']).toEqual([]);expect(s[side+'Battlefield'].some(c=>c.name==='Forest')).toBe(true);expect(s.stack).toHaveLength(0);
 });
 it('keeps the library unchanged when countered and preserves the five-mana payment',()=>{
  let s=activate(setup());const old=s.ai2Library;s=applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:s.stack[0].instanceId}],'ai2');expect(s.ai2Library).toEqual(old);expect(s.ai2Exile).toEqual([]);expect(s.ai2ManaPool.C).toBe(0);
 });
 it('uses the live library even if Urza has left, and does not emit a library-search event',()=>{
  let s=activate(setup());s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'graveyard'},{type:'DRAW_CARDS',controller:'ai2',amount:1}],'ai2');vi.spyOn(Math,'random').mockReturnValue(0);s=resolve(s);expect(s.ai2Exile[0].name).toBe('Grizzly Bears');expect(s.ai2Library.map(c=>c.name)).toEqual(['Sol Ring']);expect(s.stack).toHaveLength(0);expect(s.logHistory.some(l=>/shuffles their Library/.test(l))).toBe(true);
 });
 it('refuses unpaid and blanked activation, but permits repeated paid activations',()=>{
  let s=setup();s.ai2ManaPool={C:4};expect(activate(s).stack).toHaveLength(0);expect(activate(s).ai2ManaPool.C).toBe(4);s=setup();s.ai3Battlefield=[card('Song of the Dryads','ai3',{attachedTo:'ai2_'+name})];expect(validateAiAction(viewFor(s,'ai2'),swapAction(action('ai2'),'ai2','ai')).ok).toBe(false);s=setup();s.ai2ManaPool={C:10};s=activate(activate(s));expect(s.stack).toHaveLength(2);expect(s.ai2ManaPool.C).toBe(0);s=resolve(resolve(s));expect(s.ai2Exile).toHaveLength(2);
 });
 it('handles an empty library without drawing, losing, or granting a nonexistent card',()=>{
  let s=setup();s.ai2Library=[];s=resolve(activate(s));expect(s.ai2Exile).toEqual([]);expect(s.stack).toEqual([]);expect(s.winner).toBeFalsy();
 });
 it('preserves exact stack and permission captures across all seat views, and expiry removes play access',async()=>{
  let s=activate(setup());s=(await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))))).state;s=resolve(s);const restored=await loadScenario(JSON.parse(JSON.stringify(toScenario(s,{mode:'capture'}))));expect(restored.warnings).toEqual([]);s=restored.state;for(const side of SEATS)expect(fromView(viewFor(s,side),side)).toEqual(s);expect(ghostHandEntries(s,'ai2')).toHaveLength(1);s={...s,activePlayer:'ai3'};expect(ghostHandEntries(s,'ai2')).toEqual([]);expect(castableFromExile(s.ai2Exile[0],s,'ai2')).toBe(false);
 });
 it('normal timing still prevents a free permanent spell during another player’s turn',()=>{
  let s=setup();s.ai2Library=[card('Sol Ring')];s.activePlayer='ai3';s=perform(s,action('ai2'),'ai2');s=resolve(s);const cast={type:'CAST_SPELL',cardId:s.ai2Exile[0].instanceId};expect(castableFromExile(s.ai2Exile[0],s,'ai2')).toBe(true);expect(validateAiAction(viewFor(s,'ai2'),swapAction(cast,'ai2','ai')).ok).toBe(false);
 });
 it('claims only the complete supported activation and refuses an unreadable trailing rider',()=>{
  const ability=compileAbilities(card(name)).find(a=>a.kind==='activated');expect(soleSelfImpulse(ability)).toMatchObject({shuffleFirst:true,free:true,amount:1});expect(decisionServedActivated(ability)).toBe(true);const changed={...card(name),rulesText:card(name).rulesText+' Then ransack eternity.'};expect(decisionServedActivated(compileAbilities(changed).find(a=>a.kind==='activated'))).toBe(false);expect(soleSelfImpulse({...ability,kind:'spell'})).toBeNull();
 });
});
