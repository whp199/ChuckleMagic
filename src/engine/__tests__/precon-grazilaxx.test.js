import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { toMutations } from '../abilities';
import { viewFor, fromView } from '../mirror';

const name='Grazilaxx, Illithid Scholar';
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const setup=(side='ai2')=>{
 const s=podState(),opp=seats.find(x=>x!==side);s.activePlayer=side;s.currentPhase='declareBlockers';s.blocksDeclared=true;
 s[side+'Battlefield']=[card(name,side),card('Anger',side,{attacking:true,attackingPlayer:opp,blockedBy:[opp+'_block']})];
 s[opp+'Battlefield']=[creature(opp+'_block',{owner:opp,blocking:side+'_Anger'})];
 s[side+'Library']=['Forest','Swamp','Island'].map(n=>card(n,side));return s;
};

describe('Grazilaxx blocked-creature choice',()=>{
 it.each(seats)('%s gets a separate trigger after blocks, and can bounce the blocked creature before damage',side=>{
  let s=setup(side);s=finishBlockDeclarations(s);expect(s.stack).toHaveLength(1);expect(s[side+'Hand']).toHaveLength(0);
  expect(finishBlockDeclarations(s)).toBe(s);expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  s=resolve(s);expect(s[side+'Hand'][0].name).toBe('Anger');expect(s[side+'Battlefield'].map(c=>c.name)).toEqual([name]);
  s=resolveCombatDamageStep(s);expect(seats.map(side=>s[side+'Life'])).toEqual([40,40,40,40]);
 });
 it.each([true,false])('the human can choose whether to bounce: %s',take=>{
  let s=setup('player');s.seats.player.kind='human';s=finishBlockDeclarations(s);
  const r=resolveScriptedItem(s,s.stack.at(-1),{}),req=r.requests[0];
  expect(req).toMatchObject({type:'mayGate',subject:{instanceId:'player_Anger'}});
  const next=applyMutations({...s,stack:[]},take?toMutations({effects:req.mayEffects},{state:s,controller:'player',sourceCard:req.sourceCard,subject:req.subject}):[],'player');
  expect(next.playerHand.some(c=>c.name==='Anger')).toBe(take);
 });
 it('multiple blockers cause one trigger, while two blocked attackers cause two',()=>{
  const s=setup();s.ai2Battlefield[1].blockedBy.push('second_blocker');expect(finishBlockDeclarations(s).stack).toHaveLength(1);
  s.ai2Battlefield.push(card('Phyrexian Rager','ai2',{attacking:true,attackingPlayer:'ai3',blockedBy:['third_blocker']}));
  expect(finishBlockDeclarations(s).stack).toHaveLength(2);
 });
 it('it can return itself when blocked and does not target a creature with shroud',()=>{
  const s=setup();s.ai2Battlefield=[card(name,'ai2',{attacking:true,attackingPlayer:'player',blockedBy:['player_block'],shroud:true})];
  const done=resolve(finishBlockDeclarations(s));expect(done.ai2Hand[0].name).toBe(name);
 });
 it('unblocked attackers and opponents’ blocked attackers do not trigger the return',()=>{
  const s=setup();s.ai2Battlefield[1].blockedBy=[];
  s.ai3Battlefield=[creature('ai3_attacker',{attacking:true,attackingPlayer:'ai',blockedBy:['block']})];
  expect(finishBlockDeclarations(s).stack).toHaveLength(0);
 });
 it('the trigger survives the observer leaving and returns a stolen card to its owner',()=>{
  let s=setup();s.ai2Battlefield[1]={...s.ai2Battlefield[1],owner:'ai3'};s=finishBlockDeclarations(s);
  s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'graveyard'}],'ai2');s=resolve(s);
  expect(s.ai3Hand[0].name).toBe('Anger');expect(s.ai2Hand).toHaveLength(0);
 });
 it.each(['countered','gone','phased'])('a %s return does not move another creature',reason=>{
  let s=finishBlockDeclarations(setup());
  if(reason==='countered')s.stack[0].countered=true;
  if(reason==='gone')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Anger',to:'graveyard'}],'ai2');
  if(reason==='phased')s.ai2Battlefield[1]={...s.ai2Battlefield[1],phasedOut:true};
  s=resolve(s);expect(s.ai2Hand).toHaveLength(0);expect(s.ai2Battlefield[0].name).toBe(name);
 });
});

describe('Grazilaxx combat-damage draw',()=>{
 const attackers=(s,defenders)=>{
  s.blockTriggersFired=true;
  s.ai2Battlefield=[card(name),...defenders.map((defender,i)=>creature('ai2_attacker_'+i,{owner:'ai2',attacking:true,attackingPlayer:defender}))];return s;
 };
 it.each([['ai3','ai3'],['ai','ai3']])('one draw trigger for each damaged player: %s and %s',(a,b)=>{
  let s=attackers(setup(),[a,b]);s.playerBattlefield=[];s=resolveCombatDamageStep(s);
  const n=new Set([a,b]).size;expect(s.stack).toHaveLength(n);expect(s.ai2Hand).toHaveLength(0);
  for(let i=0;i<n;i++)s=resolve(s);expect(s.ai2Hand).toHaveLength(n);
 });
 it('countering a draw trigger prevents that draw',()=>{
  let s=resolveCombatDamageStep(attackers(setup(),['ai3']));s.stack[0].countered=true;s=resolve(s);expect(s.ai2Hand).toHaveLength(0);
 });
 it('first strike and regular damage produce separate draw triggers',()=>{
  let s=attackers(setup(),['ai3']);s.ai2Battlefield[1].keywords=['Double strike'];
  s=resolveCombatDamageStep(s);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand).toHaveLength(1);
  s=resolveCombatDamageStep(s);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand).toHaveLength(2);
 });
 it('sees another creature connect even if Grazilaxx dies in that same damage step',()=>{
  let s=attackers(setup(),['ai3']);s.ai2Battlefield[0]={...s.ai2Battlefield[0],attacking:true,attackingPlayer:'player',blockedBy:['player_block']};
  s.playerBattlefield[0].blocking='ai2_'+name;s=resolveCombatDamageStep(s);
  expect(s.ai2Graveyard.some(c=>c.name===name)).toBe(true);expect(s.stack).toHaveLength(1);s=resolve(s);expect(s.ai2Hand).toHaveLength(1);
 });
});
