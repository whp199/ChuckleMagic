import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities} from '../abilities';
import {applyMutations,enterBattlefield} from '../mutations';
import {pushSpellToStack} from '../events';
import {resolveScriptedItem} from '../resolution';
import {resolveCombatDamageStep} from '../combatDamage';
import {stripUntilEndOfTurn} from '../temporary';
import {stampPlayerProtection} from '../playerProtection';
import {viewFor,fromView} from '../mirror';
import {stackCopy} from '../stackCopies';
import {tokenCopySpec} from '../tokens';
import {toScenario,loadScenario} from '../../services/scenario';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Hellish Rebuke';
const source=(side='ai3',extra={})=>creature(`${side}_bear`,{owner:side,enteredAt:1,...extra});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const cast=(s,side='ai2',change=null)=>{
 let next=pushSpellToStack(s,{instanceId:`spell_${s.stack.length}`,controller:side,card:card(name,side)}).state;
 if(change)next={...next,stack:next.stack.map(i=>({...i,controller:change}))};
 return resolve(next);
};
const damage=(s,side='ai3',target='ai2',amount=3)=>applyMutations(s,[{type:'CHANGE_LIFE',target,amount:-amount,isDamage:true,
 sourceCard:s[side+'Battlefield'][0],sourceSide:side}],side);
const setup=(caster='ai2',owner='ai3')=>{const s={...podState(),entryOrdinal:10};s[owner+'Battlefield']=[source(owner)];return cast(s,caster);};
const aura=(host,id='ai_aura')=>({instanceId:id,name:'Lignify fixture',owner:'ai',typeLine:'Enchantment — Aura',
 rulesText:'Enchant creature\nEnchanted creature is a Treefolk with base power and toughness 0/4 and loses all abilities.',attachedTo:host,enteredAt:2});

describe('Hellish Rebuke',()=>{
 it('compiles its complete quoted grant without triggering or losing life during resolution',()=>{
  expect(compileAbilities(card(name))[0].effects.map(e=>e.kind)).toEqual(['grantDamageSacrifice']);
  const s=setup();expect(s.stack).toHaveLength(0);expect(s.ai3Life).toBe(40);expect(s.ai3Battlefield[0].tempTriggeredAbilities).toHaveLength(1);
 });
 it.each(seats)('%s grants every opponent’s existing permanents an independently controlled damage trigger',caster=>{
  const s=podState();for(const side of seats)s[side+'Battlefield']=[card('Sol Ring',side)];
  let next=cast(s,caster);expect(next[caster+'Battlefield'][0].tempTriggeredAbilities).toBeUndefined();
  for(const side of seats.filter(s=>s!==caster)){
   next=damage(next,side,caster);expect(next.stack).toHaveLength(1);expect(next.stack[0].controller).toBe(side);
   expect(next[side+'Life']).toBe(40);next=resolve(next);expect(next[side+'Life']).toBe(38);expect(next[side+'Battlefield']).toHaveLength(0);
  }
  expect(next[caster+'Life']).toBe(31);expect(next[caster+'Battlefield']).toHaveLength(1);
 });
 it('does not target, and ignores newly entering permanents and phased-out permanents when granting',()=>{
  const s=podState();s.ai3Battlefield=[source('ai3',{shroud:true,indestructible:true}),source('ai3',{instanceId:'ai3_phased',phasedOut:true})];
  let next=cast(s);expect(next.ai3Battlefield[0].tempTriggeredAbilities).toHaveLength(1);expect(next.ai3Battlefield[1].tempTriggeredAbilities).toBeUndefined();
  next=enterBattlefield(next,source('ai3',{instanceId:'ai3_new'}),'ai3');expect(next.ai3Battlefield.at(-1).tempTriggeredAbilities).toBeUndefined();
 });
 it.each(['life loss','zero damage','other player','creature','planeswalker'])('does not trigger from %s',kind=>{
  let s=setup();const c=s.ai3Battlefield[0];
  if(kind==='creature'||kind==='planeswalker'){
   const target=kind==='creature'?source('ai2'):card('Daretti, Scrap Savant','ai2',{loyalty:5});s.ai2Battlefield=[target];
   s=applyMutations(s,[{type:'DAMAGE_CREATURE',cardId:target.instanceId,amount:1,sourceCard:c,sourceSide:'ai3'}],'ai3');
   expect(s.ai2Battlefield[0][kind==='creature'?'damageMarked':'counters']).toEqual(kind==='creature'?1:{loyalty:4});
  }else s=applyMutations(s,[{type:'CHANGE_LIFE',target:kind==='other player'?'player':'ai2',amount:kind==='zero damage'?0:-3,
   isDamage:kind!=='life loss',sourceCard:c,sourceSide:'ai3'}],'ai3');
  expect(s.stack).toHaveLength(0);
 });
 it('prevention stops the trigger, but life-total lock alone does not prevent damage',()=>{
  expect(damage(stampPlayerProtection(setup(),'ai2',{everything:true})).stack).toHaveLength(0);
  const s=damage(stampPlayerProtection(setup(),'ai2',{lifeLock:true}));expect(s.ai2Life).toBe(40);expect(s.stack).toHaveLength(1);
 });
 it('sacrifice ignores shroud, indestructible and regeneration and sends the permanent to its owner',()=>{
  let s=podState();s.ai3Battlefield=[source('ai3',{owner:'player',shroud:true,indestructible:true,regenerationShields:1})];s=resolve(damage(cast(s)));
  expect(s.ai3Battlefield).toHaveLength(0);expect(s.playerGraveyard[0].instanceId).toBe('ai3_bear');expect(s.ai3Life).toBe(38);
 });
 it.each(['left','reentered','control changed','phased'])('still loses life but cannot sacrifice the former object when it has %s',kind=>{
  let s=damage(setup());const c=s.ai3Battlefield[0];
  if(kind==='left'||kind==='reentered')s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'hand'}],'ai3');
  if(kind==='reentered')s=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'battlefield',controller:'ai3'}],'ai3');
  if(kind==='control changed'){s={...s,ai3Battlefield:[],playerBattlefield:[c]};}
  if(kind==='phased')s={...s,ai3Battlefield:[{...c,phasedOut:true}]};
  s=resolve(s);expect(s.ai3Life).toBe(38);expect(s.ai3Graveyard).toHaveLength(0);
  if(kind==='reentered')expect(s.ai3Battlefield).toHaveLength(1);
  if(kind==='control changed')expect(s.playerBattlefield).toHaveLength(1);
 });
 it('sacrifices even if its trigger’s controller cannot lose life',()=>{
  const s=resolve(stampPlayerProtection(damage(setup()),'ai3',{lifeLock:true}));expect(s.ai3Life).toBe(40);expect(s.ai3Battlefield).toHaveLength(0);
 });
 it('countering one trigger does not remove the ability for later damage',()=>{
  let s=damage(setup());s={...s,stack:s.stack.map(i=>({...i,countered:true}))};s=resolve(s);expect(s.ai3Life).toBe(40);
  s=resolve(damage(s));expect(s.ai3Life).toBe(38);expect(s.ai3Battlefield).toHaveLength(0);
 });
 it('multiple casts cause multiple triggers and life losses, but sacrifice the source only once',()=>{
  let s=damage(cast(setup()));expect(s.stack).toHaveLength(2);s=resolve(resolve(s));expect(s.ai3Life).toBe(36);expect(s.ai3Graveyard).toHaveLength(1);
 });
 it('different casters grant abilities that each watch only their own caster',()=>{
  let s=cast(setup(),'player');s=damage(s,'ai3','player');expect(s.stack).toHaveLength(1);
  expect(s.stack[0].triggerContext.payload.defender).toBe('player');
  const t=damage({...s,stack:[]});expect(t.stack).toHaveLength(1);expect(t.stack[0].triggerContext.payload.defender).toBe('ai2');
 });
 it('a spell controlled by someone else affects that controller’s opponents but still watches its original caster',()=>{
  const s=podState();s.ai2Battlefield=[source('ai2')];s.ai3Battlefield=[source('ai3')];
  const granted=cast(s,'ai2','ai3');expect(granted.ai3Battlefield[0].tempTriggeredAbilities).toBeUndefined();
  expect(granted.ai2Battlefield[0].tempTriggeredAbilities[0].castBy).toBe('ai2');
  expect(resolve(damage(granted,'ai2','ai2')).ai2Life).toBe(35);
 });
 it('a permanent changing control after the grant gives its damage trigger to its new controller',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const next=damage({...s,ai3Battlefield:[],playerBattlefield:[c]},'player');
  expect(next.stack[0].controller).toBe('player');const done=resolve(next);expect(done.playerLife).toBe(38);expect(done.ai3Graveyard).toHaveLength(1);
 });
 it('uncast spell copies grant inert abilities; a copy that actually gets cast records its caster',()=>{
  const s=podState();s.ai3Battlefield=[source()];
  const original={instanceId:'spell',controller:'ai2',castBy:'ai2',card:card(name)};
  const copy=stackCopy(original,'player','copy');expect(copy.castBy).toBeUndefined();
  let next=resolve({...s,stack:[copy]});expect(next.ai3Battlefield[0].tempTriggeredAbilities[0].castBy).toBeNull();expect(damage(next,'ai3','player').stack).toHaveLength(0);
  next=resolve(pushSpellToStack(s,{...copy,castFrom:'exile'}).state);expect(damage(next,'ai3','player').stack).toHaveLength(1);
 });
 it('a permanent’s copy does not inherit a granted trigger',()=>{
  const s=setup();const next=applyMutations(s,[tokenCopySpec(s.ai3Battlefield[0],{controller:'ai3'})],'ai3');
  expect(next.ai3Battlefield).toHaveLength(2);expect(next.ai3Battlefield[1].isToken).toBe(true);
  expect(next.ai3Battlefield.at(-1).tempTriggeredAbilities).toBeUndefined();
 });
 it('departure and cleanup erase the grant; a damage ability from a departed source does not trigger',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const left=applyMutations(s,[{type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'}],'ai3');
  expect(left.ai3Graveyard[0].tempTriggeredAbilities).toBeUndefined();
  expect(applyMutations(left,[{type:'CHANGE_LIFE',target:'ai2',amount:-3,isDamage:true,sourceCard:c,sourceSide:'ai3'}],'ai3').stack).toHaveLength(0);
  expect(damage({...s,ai3Battlefield:[stripUntilEndOfTurn(c)]}).stack).toHaveLength(0);
 });
 it('later ability removal suppresses the grant, while a grant after removal works',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const blanked={...s,aiBattlefield:[aura(c.instanceId)]};expect(damage(blanked).stack).toHaveLength(0);
  const after=cast(blanked);expect(damage(after).stack).toHaveLength(1);
  const unblanked={...after,aiBattlefield:[]};expect(damage(unblanked).stack).toHaveLength(2);
 });
 it('a vanilla transformation erases old grants, and grants after transformation still work',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const elk=applyMutations(s,[{type:'BECOME_VANILLA_CREATURE',cardId:c.instanceId,color:'green',subtype:'Elk',power:3,toughness:3}],'ai2');
  expect(damage(elk).stack).toHaveLength(0);expect(damage(cast(elk)).stack).toHaveLength(1);
 });
 it('preserves a pending damage trigger through JSON and all seat transpositions',()=>{
  const s=damage(setup());for(const side of seats){
   s[side+'CommandZone']=false;
   expect(fromView(viewFor(s,side),side)).toEqual(s);
   expect(fromView(resolve(viewFor(s,side)),side).ai3Life).toBe(38);
  }
  expect(resolve(JSON.parse(JSON.stringify(s))).ai3Life).toBe(38);
 });
 it('survives scenario reload with its caster and older ability-removing Aura rebound to new identities',async()=>{
  const s=podState();s.ai3Battlefield=[card('Anger','ai3')];s.aiBattlefield=[{...aura('ai3_Anger'),name:'Darksteel Mutation',rulesText:'Enchant creature\nEnchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities.'}];
  const granted=cast(s);const saved=toScenario(granted);const {state:loaded}=await loadScenario(saved);expect(damage(loaded).stack).toHaveLength(1);
 });
 it('unblocked combat damage produces one response window before sacrificing the attacker',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const next=resolveCombatDamageStep({...s,activePlayer:'ai3',currentPhase:'combatDamage',blocksDeclared:true,blockTriggersFired:true,
   ai3Battlefield:[{...c,attacking:true,attackingPlayer:'ai2'}]},{});
  expect(next.ai2Life).toBe(37);expect(next.ai3Battlefield).toHaveLength(1);expect(next.stack).toHaveLength(1);
  const done=resolve(next);expect(done.ai3Life).toBe(38);expect(done.ai3Battlefield).toHaveLength(0);
 });
 it('a countered spell grants no abilities',()=>{
  const s=podState();s.ai3Battlefield=[source()];s.stack=[{instanceId:'countered',controller:'ai2',countered:true,card:card(name)}];
  const done=resolve(s);expect(done.ai3Battlefield[0].tempTriggeredAbilities).toBeUndefined();expect(done.ai2Graveyard[0].name).toBe(name);
 });
 it('simultaneous damage from several opponents stacks their triggers in APNAP order',()=>{
  const s=podState();for(const side of ['player','ai','ai3'])s[side+'Battlefield']=[source(side)];
  const granted=cast(s);const next=applyMutations(granted,['ai3','player','ai'].map(side=>({type:'CHANGE_LIFE',target:'ai2',amount:-2,isDamage:true,
   sourceCard:granted[side+'Battlefield'][0],sourceSide:side})),'ai3');
  expect(next.stack.map(i=>i.controller)).toEqual(['ai3','player','ai']);expect(next.ai2Life).toBe(34);
 });
 it('a creature dealing lethal trample damage still triggers even when it dies in that same damage step',()=>{
  const s=setup(),c=s.ai3Battlefield[0];const next=resolveCombatDamageStep({...s,activePlayer:'ai3',currentPhase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,
   ai3Battlefield:[{...c,keywords:['Trample'],attacking:true,attackingPlayer:'ai2',blockedBy:['ai2_blocker']}],
   ai2Battlefield:[source('ai2',{instanceId:'ai2_blocker',power:3,toughness:1,blocking:c.instanceId})]});
  expect(next.ai2Life).toBe(38);expect(next.ai3Battlefield).toHaveLength(0);expect(next.stack).toHaveLength(1);
  expect(resolve(next).ai3Life).toBe(38);
 });
 it.each([false,true])('double strike has a trigger after each actual damage step (first trigger countered=%s)',countered=>{
  const s=setup(),c=s.ai3Battlefield[0];let next=resolveCombatDamageStep({...s,activePlayer:'ai3',currentPhase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,
   ai3Battlefield:[{...c,keywords:['Double strike'],attacking:true,attackingPlayer:'ai2'}]});
  expect(next.ai2Life).toBe(37);expect(next.stack).toHaveLength(1);expect(next.pendingCombatDamage).toBeTruthy();
  if(countered)next={...next,stack:next.stack.map(i=>({...i,countered:true}))};
  next=resolveCombatDamageStep(resolve(next));expect(next.ai2Life).toBe(countered?34:37);expect(next.stack).toHaveLength(countered?1:0);
 });
 it('life-locked combat still grants lifelink and damage triggers, while recording no life loss',()=>{
  let s=setup();s=stampPlayerProtection(s,'ai2',{lifeLock:true});const c=s.ai3Battlefield[0];
  const next=resolveCombatDamageStep({...s,activePlayer:'ai3',currentPhase:'declareBlockers',blocksDeclared:true,blockTriggersFired:true,
   ai3Battlefield:[{...c,keywords:['Lifelink'],attacking:true,attackingPlayer:'ai2'}]});
  expect(next.ai2Life).toBe(40);expect(next.ai3Life).toBe(43);expect(next.damageToPlayersThisTurn.ai2).toBe(3);
  expect(next.lifeLostThisTurn.ai2||0).toBe(0);expect(next.stack).toHaveLength(1);expect(resolve(next).ai3Life).toBe(41);
 });
 it('noncombat damage to locked life still grants lifelink, without recording life loss',()=>{
  let s=setup();s={...s,ai3Battlefield:[{...s.ai3Battlefield[0],keywords:['Lifelink']}]};
  const next=damage(stampPlayerProtection(s,'ai2',{lifeLock:true}));expect(next.ai3Life).toBe(43);expect(next.damageToPlayersThisTurn.ai2).toBe(3);
  expect(next.lifeLostThisTurn?.ai2||0).toBe(0);expect(next.stack).toHaveLength(1);
 });
});
