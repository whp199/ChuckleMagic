import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {compileAbilities,soleModalClause,modalChoiceRange,modalTargetSpecs,modalMutations,parseEffectAtoms,compiledSpellTargetSpec} from '../abilities';
import {modalSelectionLegal,stampModalTargets} from '../modalTargets';
import {applyMutations} from '../mutations';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView} from '../mirror';
import {stackCopy} from '../stackCopies';
import {stampPlayerProtection} from '../playerProtection';
import {computeStatics,effectiveStats} from '../statics';
import {effectiveTypeLine} from '../replacements';
import {zoneTargetCandidates} from '../zoneTargets';

const name='Collective Effort';
const setup=()=>{const s=podState();s.entryOrdinal=20;s.activePlayer='player';
 s.playerBattlefield=[creature('player_body',{owner:'player',enteredAt:1})];
 s.aiBattlefield=[creature('ai_large',{power:'4',toughness:'4',owner:'ai',enteredAt:2})];
 s.ai2Battlefield=[card('Barbarian Class','ai2',{enteredAt:3})];
 return s;};
const idsFor=modes=>modes.map(mode=>['ai_large','ai2_Barbarian Class','player'][mode]);
const spell=(s,modes=[0,1,2],ids=idsFor(modes),controller='player')=>({...s,stack:[...s.stack,
 {instanceId:'effort_spell',card:card(name,controller),controller,chosenModes:modes,targetCardIds:ids,
  targetCardId:ids[0],modeTargets:stampModalTargets(s,modes.map((mode,i)=>({mode,targetId:ids[i]})))}]});
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r.state;};
const count=c=>c?.counters?.['+1/+1']||0;
const scales=owner=>({instanceId:owner+'_scales',name:'Hardened Scales',owner,typeLine:'Enchantment',
 rulesText:'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.'});
const song=host=>({instanceId:'ai2_song',name:'Song of the Dryads',owner:'ai2',typeLine:'Enchantment — Aura',
 rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:host,enteredAt:4});

describe('Collective Effort targets and ordered modes',()=>{
 it('compiles the complete three-mode spell with a player target for its counter mode',()=>{
  const modal=soleModalClause(card(name));expect(modal).toMatchObject({kind:'modal',confidence:'parsed'});
  expect(modalChoiceRange(modal,setup(),'player')).toEqual({min:1,max:3});
  expect(modal.modes[2].effects).toMatchObject([{kind:'playerCreatureCounters',targetPlayer:true,amount:1,counterType:'+1/+1'}]);
  expect(modalTargetSpecs(card(name))[2]).toMatchObject({zone:'players',hint:'player'});
  expect(compileAbilities(card(name)).filter(a=>a.kind!=='additionalCost')).toHaveLength(1);
 });
 it.each([[0],[1],[2],[0,1],[0,2],[1,2],[0,1,2]].map(modes=>({modes})))('resolves exactly the selected $modes modes',({modes})=>{
  const s=setup(),ids=idsFor(modes);expect(modalSelectionLegal(s,card(name),'player',modes,ids)).toBe(true);
  const done=resolve(spell(s,modes,ids));expect(done.aiBattlefield).toHaveLength(modes.includes(0)?0:1);
  expect(done.ai2Battlefield).toHaveLength(modes.includes(1)?0:1);expect(count(done.playerBattlefield[0])).toBe(modes.includes(2)?1:0);
  expect(done.playerGraveyard.filter(c=>c.name===name)).toHaveLength(1);
 });
 it.each([[],[0,0],[3],[-1],[1.5]].map(modes=>({modes})))('rejects invalid or repeated modes $modes',({modes})=>{
  expect(modalSelectionLegal(setup(),card(name),'player',modes,idsFor(modes))).toBe(false);
 });
 it.each(seats)('may target %s for counters on that player’s whole current board',side=>{
  const s=setup();s[side+'Battlefield']=[creature(side+'_a',{owner:side}),creature(side+'_b',{owner:side,keywords:['Hexproof','Shroud','Protection from white']}),card('Sol Ring',side)];
  expect(modalSelectionLegal(s,card(name),'player',[2],[side])).toBe(true);
  const done=resolve(spell(s,[2],[side]));expect(done[side+'Battlefield'].map(count)).toEqual([1,1,0]);
  for(const other of seats.filter(x=>x!==side))expect(done[other+'Battlefield'].every(c=>!count(c))).toBe(true);
 });
 it('requires one target per selected mode and accepts one enchantment creature for both destruction modes',()=>{
  const s=setup();s.aiBattlefield[0]={...s.aiBattlefield[0],typeLine:'Enchantment Creature — Spirit'};
  expect(modalSelectionLegal(s,card(name),'player',[0,1],['ai_large','ai_large'])).toBe(true);
  expect(modalSelectionLegal(s,card(name),'player',[0,1],['ai_large'])).toBe(false);
  expect(modalSelectionLegal(s,card(name),'player',[2],['player_body'])).toBe(false);
  const done=resolve(spell(s,[0,1],['ai_large','ai_large']));expect(done.aiGraveyard.filter(c=>c.instanceId==='ai_large')).toHaveLength(1);
 });
 it('a player with no creatures remains a legal target and resolves without counters',()=>{
  const s=setup();expect(modalSelectionLegal(s,card(name),'player',[2],['ai3'])).toBe(true);
  const done=resolve(spell(s,[2],['ai3']));expect(done.stack).toHaveLength(0);expect(done.playerGraveyard[0].name).toBe(name);
 });
 it('the power-four restriction reads counters, anthems, and characteristic definitions',()=>{
  let s=setup();const c=card(name);s.aiBattlefield=[creature('small',{owner:'ai',power:'3',toughness:'3',counters:{'+1/+1':1}})];
  expect(modalSelectionLegal(s,c,'player',[0],['small'])).toBe(true);
  s={...s,aiBattlefield:s.aiBattlefield.map(c=>({...c,counters:{}}))};expect(modalSelectionLegal(s,c,'player',[0],['small'])).toBe(false);
  s={...s,aiBattlefield:[...s.aiBattlefield,creature('lord',{owner:'ai',rulesText:'Other creatures you control get +1/+1.'})]};expect(modalSelectionLegal(s,c,'player',[0],['small'])).toBe(true);
  s={...s,aiBattlefield:[card('Sewer Nemesis','ai',{chosenPlayer:'ai3'})],ai3Graveyard:Array.from({length:4},(_,n)=>card('Forest','ai3',{instanceId:'ai3_grave_'+n}))};
  expect(modalSelectionLegal(s,c,'player',[0],['ai_Sewer Nemesis'])).toBe(true);
 });
 it.each(['lower power','hexproof','phased','left and returned'])('drops only the creature mode when its target has %s before resolution',change=>{
  let s=spell(setup(),[0,2]);
  if(change==='lower power')s.aiBattlefield[0].tempPower=-1;
  if(change==='hexproof')s.aiBattlefield[0].keywords=['Hexproof'];
  if(change==='phased')s.aiBattlefield[0].phasedOut=true;
  if(change==='left and returned')s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_large',to:'exile'},{type:'MOVE_CARD',cardId:'ai_large',to:'battlefield',controller:'ai'}],'ai');
  const done=resolve(s);expect(done.aiBattlefield).toHaveLength(1);expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it.each(['player','ai','ai2','ai3'])('protection from everything prevents targeting %s, including the caster',side=>{
  const s=stampPlayerProtection(setup(),side,{everything:true}),spec=modalTargetSpecs(card(name))[2];
  expect(zoneTargetCandidates(s,spec,'player').map(c=>c.instanceId)).not.toContain(side);
  expect(modalSelectionLegal(s,card(name),'player',[2],[side])).toBe(false);
 });
 it('eliminated players cannot be chosen',()=>{
  const s=setup();s.seats.ai3.eliminated=true;expect(modalSelectionLegal(s,card(name),'player',[2],['ai3'])).toBe(false);
 });
 it('a newly protected counter target drops only its mode',()=>{
  const s=stampPlayerProtection(spell(setup(),[0,2]),'player',{everything:true}),done=resolve(s);
  expect(done.aiBattlefield).toHaveLength(0);expect(count(done.playerBattlefield[0])).toBe(0);
 });
 it('all targets becoming illegal prevents the whole spell from resolving',()=>{
  let s=spell(setup(),[0,2]);s.aiBattlefield[0].tempPower=-1;s=stampPlayerProtection(s,'player',{everything:true});
  const done=resolve(s);expect(done.aiBattlefield).toHaveLength(1);expect(count(done.playerBattlefield[0])).toBe(0);expect(done.stack).toHaveLength(0);
 });
 it('an indestructible target survives and the other mode still places counters',()=>{
  const s=setup();s.aiBattlefield[0].keywords=['Indestructible'];const done=resolve(spell(s,[0,2]));
  expect(done.aiBattlefield).toHaveLength(1);expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it('does not re-evaluate the creature target after its own counter mode, and always uses printed order',()=>{
  const s=setup();const done=resolve(spell(s,[2,0],['ai','ai_large']));
  expect(done.aiBattlefield).toHaveLength(0);expect(done.aiGraveyard[0].counters).toBeUndefined();
 });
 it('destroying Song of the Dryads restores its host’s creature type before counters are placed',()=>{
  const s=setup();s.ai2Battlefield=[song('player_body')];
  expect(effectiveTypeLine(s.playerBattlefield[0],computeStatics(s))).toMatch(/land/i);
  const done=resolve(spell(s,[2,1],['player','ai2_song']));
  expect(done.ai2Battlefield).toHaveLength(0);expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it('reads counter replacements after an earlier mode destroys their source',()=>{
  const s=setup();s.playerBattlefield.push(scales('player'));
  const done=resolve(spell(s,[1,2],['player_scales','player']));expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it('applies the target player’s counter replacement to each creature',()=>{
  const s=setup();s.aiBattlefield.push(creature('ai_second',{owner:'ai'}),scales('ai'));
  const done=resolve(spell(s,[2],['ai']));expect(done.aiBattlefield.map(count)).toEqual([2,2,0]);
 });
 it('ignores phased-out creatures and includes currently animated noncreature cards',()=>{
  const s=setup();s.playerBattlefield.push(creature('phased',{owner:'player',phasedOut:true}),card('Sol Ring','player'));
  const animated=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['player_Sol Ring'],power:3,toughness:3,subtypes:['Golem']}],'player');
  const done=resolve(spell(animated,[2],['player']));expect(done.playerBattlefield.map(count)).toEqual([1,0,1]);
 });
 it('Hardened Scales recognizes the current creature type of an animated artifact',()=>{
  const s=setup();s.playerBattlefield=[card('Sol Ring','player'),scales('player')];
  const animated=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['player_Sol Ring'],power:3,toughness:3,subtypes:['Golem']}],'player');
  const done=resolve(spell(animated,[2],['player']));expect(count(done.playerBattlefield[0])).toBe(2);
 });
 it('state actions wait until the final mode can save a creature that temporarily has zero toughness',()=>{
  const s=setup();s.playerBattlefield=[creature('player_lord',{owner:'player',power:'4',toughness:'4',rulesText:'Other creatures you control get +0/+1.'}),
   creature('player_zero',{owner:'player',power:'0',toughness:'0'})];
  const done=resolve(spell(s,[0,2],['player_lord','player']));expect(done.playerBattlefield.map(c=>c.instanceId)).toEqual(['player_zero']);expect(effectiveStats(done,done.playerBattlefield[0]).toughness).toBe(1);
 });
 it('Hardened Scales does not add a creature-only bonus to a creature turned into a land',()=>{
  const s=setup();s.playerBattlefield.push(scales('player'));s.ai2Battlefield=[song('player_body')];
  const done=applyMutations(s,[{type:'ADD_COUNTER',cardId:'player_body',counterType:'+1/+1',amount:1}],'player');
  expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it('death triggers wait on the stack, so Triplicate Titan’s new tokens do not receive the counters',()=>{
  const s=setup();s.playerBattlefield=[card('Triplicate Titan','player')];
  const done=resolve(spell(s,[0,2],['player_Triplicate Titan','player']));expect(done.playerBattlefield).toHaveLength(0);expect(done.stack).toHaveLength(1);
  const after=resolve(done);expect(after.playerBattlefield).toHaveLength(3);expect(after.playerBattlefield.every(c=>count(c)===0)).toBe(true);
 });
 it('a simple compiled death trigger also waits until every mode has finished',()=>{
  const s=setup();s.playerBattlefield=[creature('player_dies',{owner:'player',power:'4',toughness:'4',
   rulesText:'When this creature dies, create a 1/1 white Spirit creature token with flying.'})];
  const done=resolve(spell(s,[0,2],['player_dies','player']));expect(done.playerBattlefield).toHaveLength(0);expect(done.stack).toHaveLength(1);
  const after=resolve(done);expect(after.playerBattlefield).toHaveLength(1);expect(count(after.playerBattlefield[0])).toBe(0);
 });
 it('countering the spell performs none of its modes',()=>{
  const s=spell(setup());s.stack[0].countered=true;const done=resolve(s);
  expect(done.aiBattlefield).toHaveLength(1);expect(done.ai2Battlefield).toHaveLength(1);expect(count(done.playerBattlefield[0])).toBe(0);
 });
 it('copies preserve modes and their player targets, without casting the copy again',()=>{
  let s=spell(setup(),[2],['player']);s.stack.push(stackCopy(s.stack[0],'ai3','effort_copy'));
  s=resolve(s);expect(count(s.playerBattlefield[0])).toBe(1);expect(s.ai3Graveyard).toHaveLength(0);
  s=resolve(s);expect(count(s.playerBattlefield[0])).toBe(2);expect(s.playerGraveyard.filter(c=>c.name===name)).toHaveLength(1);
 });
 it.each(seats)('announced modes and player targets survive JSON and %s seat views',side=>{
  const s=spell(setup(),[0,1,2]),view=viewFor(s,side);expect(fromView(view,side)).toEqual(s);
  const done=fromView(resolve(JSON.parse(JSON.stringify(view))),side);
  expect(done.aiBattlefield).toHaveLength(0);expect(done.ai2Battlefield).toHaveLength(0);expect(count(done.playerBattlefield[0])).toBe(1);
 });
 it('the player-counter emitter never guesses a missing player',()=>{
  const modal=soleModalClause(card(name));expect(modalMutations(modal,[2],{state:setup(),controller:'player',sourceCard:card(name)})).toEqual([]);
  expect(modalMutations(modal,[2],{state:setup(),controller:'player',sourceCard:card(name),targetId:'not_a_seat'})).toEqual([]);
 });
 it('does not claim unserved changes to the counter-player template',()=>{
  // EDHREC cluster 179 — the template takes any count and kind of counter on
  // each CREATURE the target player controls (Contagion Engine's -1/-1,
  // edhrec-triggers-179); another permanent type is still refused.
  expect(parseEffectAtoms('Put two +1/+1 counters on each creature target player controls.')).toEqual([expect.objectContaining({kind:'playerCreatureCounters',counterType:'+1/+1',amount:2})]);
  expect(parseEffectAtoms('Put a charge counter on each artifact target player controls.').some(a=>a.kind==='unparsed')).toBe(true);
  expect(compiledSpellTargetSpec({name:'Counter template',typeLine:'Sorcery',rulesText:'Put a +1/+1 counter on each creature target player controls.'})).toMatchObject({zone:'players'});
 });
});
