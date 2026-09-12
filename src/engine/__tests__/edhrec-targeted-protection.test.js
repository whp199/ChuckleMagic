import {describe,it,expect} from 'vitest';
import fixture from './fixtures/edhrec-targeted-protection.json';
import {activatableAbilities,triggerTargetSpec} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {computeStatics} from '../statics';
import {hasKeywordWithStatics} from '../../services/rules';
import {blockPairError} from '../../services/combat';
import {canTarget} from '../targeting';
import {stripUntilEndOfTurn} from '../temporary';
import {fourSeatState,bear,legend,perm,basic} from './deckd.fixture';
const card=(name,owner='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),owner,instanceId:owner+'_'+name,enteredAt:1,counters:{},...over});
const ability=c=>activatableAbilities(c)[0];
const activate=(s,c,target)=>fromView(applyAiAction(viewFor(s,c.owner),swapAction({type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability(c).id,targetCardId:target?.instanceId},c.owner,'ai'),{}).state,c.owner);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);expect(r.requests).toBeUndefined();return r.state;};
const mutate=(s,mutations)=>applyMutations(s,mutations,s.activePlayer,{});
const live=(s,c)=>s[c.owner+'Battlefield'].find(x=>x.instanceId===c.instanceId);
const has=(s,c,k)=>hasKeywordWithStatics(live(s,c),k,computeStatics(s));

describe('targeted protection and evasion',()=>{
 for(const seat of ['player','ai','ai2','ai3'])it(seat+' pays Plaza of Heroes costs and protects a legendary creature',()=>{
  const source=card('Plaza of Heroes',seat),target=legend(seat),s=fourSeatState({activePlayer:seat,priorityPlayer:seat,[seat+'Battlefield']:[source,target],[seat+'ManaPool']:{C:3}});
  const paid=activate(s,source,target);expect(paid.stack).toHaveLength(1);expect(paid[seat+'ManaPool'].C).toBe(0);expect(paid[seat+'Exile'][0].name).toBe(source.name);
  const done=resolve(paid);for(const kw of ['hexproof','indestructible'])expect(has(done,target,kw)).toBe(true);
  expect(mutate(done,[{type:'MOVE_CARD',cardId:target.instanceId,to:'graveyard',destroy:true}])[seat+'Battlefield']).toHaveLength(1);
 });
 for(const name of ['Plaza of Heroes',"Shizo, Death's Storehouse"])it(name+' rejects nonlegendary creatures before paying costs',()=>{
  const source=card(name),target=bear('ai2'),s=fourSeatState({ai2Battlefield:[source,target],ai2ManaPool:{C:3,B:1}});
  expect(triggerTargetSpec(ability(source),source).legal(target,computeStatics(s))).toBe(false);
  const refused=activate(s,source,target);expect(refused.stack).toEqual([]);expect(refused.ai2Battlefield).toEqual(s.ai2Battlefield);expect(refused.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('Shizo grants fear that permits black and artifact blockers but refuses green blockers',()=>{
  const source=card("Shizo, Death's Storehouse"),target=legend('ai2'),s=fourSeatState({ai2Battlefield:[source,target],ai2ManaPool:{B:1}}),done=resolve(activate(s,source,target));
  const attacker=live(done,target),statics=computeStatics(done);expect(has(done,target,'fear')).toBe(true);
  expect(blockPairError(attacker,bear('ai3','green',{colors:['G']}),statics)).toMatch(/Fear/);
  expect(blockPairError(attacker,bear('ai3','black',{colors:['B']}),statics)).toBeNull();
  expect(blockPairError(attacker,bear('ai3','artifact',{typeLine:'Artifact Creature — Golem',colors:[]}),statics)).toBeNull();
  expect(hasKeywordWithStatics(stripUntilEndOfTurn(attacker),'fear')).toBe(false);
 });
 it('Access Tunnel reads power including counters at activation and rechecks it at resolution',()=>{
  const source=card('Access Tunnel'),small=bear('ai2','small',{counters:{'+1/+1':1}}),large=bear('ai2','large',{counters:{'+1/+1':2}}),s=fourSeatState({ai2Battlefield:[source,small,large],ai2ManaPool:{C:3}});
  expect(activate(s,source,large).stack).toEqual([]);const paid=activate(s,source,small);expect(paid.stack).toHaveLength(1);
  expect(has(resolve(paid),small,'unblockable')).toBe(true);
  const response=mutate(paid,[{type:'ADD_COUNTER',cardId:small.instanceId,amount:1}]);expect(has(resolve(response),small,'unblockable')).toBe(false);
 });
 it('a resolved Tunnel grant keeps working if the creature subsequently grows',()=>{
  const source=card('Access Tunnel'),target=bear('ai2'),s=fourSeatState({ai2Battlefield:[source,target],ai2ManaPool:{C:3}}),done=resolve(activate(s,source,target));
  const grown=mutate(done,[{type:'ADD_COUNTER',cardId:target.instanceId,amount:10}]);expect(has(grown,target,'unblockable')).toBe(true);
  expect(blockPairError(live(grown,target),bear('ai3'),computeStatics(grown))).toMatch(/can't be blocked/);
 });
 it('the target losing legendary status or leaving and returning fizzles the protection grant',()=>{
  const source=card('Plaza of Heroes'),target=legend('ai2','target',{enteredAt:1}),paid=activate(fourSeatState({ai2Battlefield:[source,target],ai2ManaPool:{C:3}}),source,target);
  for(const over of [{typeLine:'Creature — Human Knight'},{enteredAt:2}]){
   const changed={...paid,ai2Battlefield:[{...target,...over}]},done=resolve(changed);expect(has(done,target,'indestructible')).toBe(false);expect(done.ai2Exile).toHaveLength(1);
  }
 });
});

describe('Shadowspear keyword removal',()=>{
 const protectedCard=(seat,id='protected')=>bear(seat,id,{keywords:['Hexproof','Indestructible'],enteredAt:1});
 const setup=()=>fourSeatState({ai2Battlefield:[card('Shadowspear'),protectedCard('ai2')],aiBattlefield:[protectedCard('ai')],ai3Battlefield:[protectedCard('ai3'),basic('ai3','land','Darksteel Citadel','C',{keywords:['Indestructible']})],playerBattlefield:[protectedCard('player')],ai2ManaPool:{C:1}});
 it('removes both keywords across opponents, including lands, without targeting',()=>{
  let s=setup();s.ai3Battlefield[1]={...s.ai3Battlefield[1],keywords:['Indestructible']};const source=s.ai2Battlefield[0],done=resolve(activate(s,source));
  for(const seat of ['player','ai','ai3'])for(const c of done[seat+'Battlefield'])for(const kw of ['hexproof','indestructible'])expect(has(done,c,kw)).toBe(false);
  expect(has(done,done.ai2Battlefield[1],'hexproof')).toBe(true);
  expect(canTarget(source,'ai2',done.ai3Battlefield[0],'ai3',computeStatics(done))).toBe(true);
  const killed=mutate(done,[{type:'MOVE_CARD',cardId:done.ai3Battlefield[0].instanceId,to:'graveyard',destroy:true}]);expect(killed.ai3Graveyard).toHaveLength(1);
 });
 it('affects the creatures present at resolution and wears off at cleanup',()=>{
  const s=setup(),done=resolve(activate(s,s.ai2Battlefield[0])),target=done.ai3Battlefield[0],later={...done,ai3Battlefield:[...done.ai3Battlefield,protectedCard('ai3','late')]};
  expect(has(later,later.ai3Battlefield.at(-1),'hexproof')).toBe(true);expect(hasKeywordWithStatics(stripUntilEndOfTurn(target),'hexproof')).toBe(true);
 });
 it('phased-out permanents keep their keywords',()=>{
  const s=setup();s.ai3Battlefield[0]={...s.ai3Battlefield[0],phasedOut:true};const done=resolve(activate(s,s.ai2Battlefield[0]));expect(has(done,done.ai3Battlefield[0],'hexproof')).toBe(true);
 });
 it('later temporary grants restore a removed keyword',()=>{
  const s=setup(),done=resolve(activate(s,s.ai2Battlefield[0])),target=done.ai3Battlefield[0],regained=mutate(done,[{type:'GRANT_TEMP',cardIds:[target.instanceId],flags:['hexproof']}]);
  expect(has(regained,target,'hexproof')).toBe(true);expect(has(regained,target,'indestructible')).toBe(false);
 });
 it('an Equipment grant before removal loses to Shadowspear, while a later attachment wins',()=>{
  const source=card('Shadowspear'),target=bear('ai3'),boots=perm('ai3','boots','Swiftfoot Boots','Artifact — Equipment',{rulesText:'Equipped creature has hexproof and haste.\nEquip {1}',attachedTo:target.instanceId,attachedAt:2});
  const s=fourSeatState({ai2Battlefield:[source],ai2ManaPool:{C:1},ai3Battlefield:[target,boots]}),done=resolve(activate(s,source));expect(has(done,target,'hexproof')).toBe(false);
  const reattached={...done,ai3Battlefield:done.ai3Battlefield.map(c=>c.instanceId===boots.instanceId?{...c,attachedAt:done.entryOrdinal+1}:c)};expect(has(reattached,target,'hexproof')).toBe(true);
  expect(has(reattached,target,'haste')).toBe(true);
 });
});
