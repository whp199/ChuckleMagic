import { describe, it, expect } from 'vitest';
import { podState, seats, preconCard, creature } from './precon-helpers';
import { applyMutations, beginPhaseTriggers, enterBattlefield } from '../mutations';
import { progressPhase } from '../../services/gameEngine';
import { resolveScriptedItem } from '../resolution';
import { viewFor, fromView } from '../mirror';
import { compileAbilities, toMutations } from '../abilities';
import { emitEvent } from '../events';

const orb = (owner='ai3', extra={}) => ({ instanceId:`${owner}_orb`, owner, name:'Mesmeric Orb',
  typeLine:'Artifact', manaCost:'{2}', rulesText:"Whenever a permanent becomes untapped, that permanent's controller mills a card.", ...extra });
const hook = (owner='ai3', extra={}) => ({ instanceId:`${owner}_hook`, owner, name:'The Meathook Massacre',
  typeLine:'Legendary Enchantment', manaCost:'{X}{B}{B}',
  rulesText:'When The Meathook Massacre enters, each creature gets -X/-X until end of turn.\nWhenever a creature you control dies, each opponent loses 1 life.\nWhenever a creature an opponent controls dies, you gain 1 life.', ...extra });
const resolveAll = (state) => {
  let s=state;
  for(let i=0;s.stack.length&&i<100;i++) {
    const result=resolveScriptedItem(s,s.stack.at(-1));
    expect(result.handled, s.stack.at(-1).card.name).toBe(true);
    expect(result.requests||[]).toHaveLength(0);
    s=result.state;
  }
  expect(s.stack).toHaveLength(0);
  return s;
};
const setup = () => {
  const s=podState();s.ai3Battlefield=[orb()];
  for(const side of seats) {
    s[`${side}Library`]=Array.from({length:8},(_,i)=>preconCard('Forest',side,{instanceId:`${side}_lib_${i}`}));
    s[`${side}Battlefield`].push(preconCard('Sol Ring',side,{tapped:true}));
  }
  return s;
};

describe('Mesmeric Orb observes actual untaps across the table',()=>{
  it.each(seats)('mills the controller of the permanent untapped on %s, after priority',side=>{
    const s=setup();
    const triggered=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:`${side}_Sol Ring`,tapped:false}],side);
    expect(triggered.stack).toHaveLength(1);expect(triggered[`${side}Graveyard`]).toHaveLength(0);
    expect(triggered.stack[0]).toMatchObject({controller:'ai3',triggerContext:{subjectController:side}});
    const done=resolveAll(triggered);
    for(const seat of seats)expect(done[`${seat}Graveyard`]).toHaveLength(seat===side?1:0);
  });
  it('has a deterministic, untargeted mill effect, with no invented recipient when context is absent',()=>{
    const ability=compileAbilities(orb())[0];
    expect(ability.effects).toEqual([{kind:'mill',who:'subjectController',amount:1}]);
    expect(toMutations(ability,{sourceCard:orb(),controller:'ai3',state:setup()})).toEqual([]);
    expect(emitEvent(setup(),{type:'untapped',controller:'player',subject:preconCard('Sol Ring','player')}).state.stack).toHaveLength(1);
  });
  it('waits until upkeep, one trigger per untap, preserving snapshots and seat transposition',()=>{
    const s=setup();s.currentPhase='end';s.activePlayer='player';
    s.aiBattlefield.push(preconCard('Forest','ai',{tapped:true}));
    const step=progressPhase(s);
    expect(step.currentPhase).toBe('untap');expect(step.stack).toHaveLength(0);
    expect(fromView(viewFor(step,'ai3'),'ai3')).toEqual(step);
    const restored=JSON.parse(JSON.stringify(step));
    restored.ai3Battlefield=restored.ai3Battlefield.filter(c=>c.name!=='Mesmeric Orb');
    const upkeep=beginPhaseTriggers(progressPhase(restored));
    expect(upkeep.stack).toHaveLength(2);
    const done=resolveAll(upkeep);expect(done.aiGraveyard).toHaveLength(2);
    expect(beginPhaseTriggers(done)).toBe(done);
  });
  it('does not trigger for unchanged tap state, skipped untaps, phasing, or a silenced observer',()=>{
    let s=setup();s.playerBattlefield[0].tapped=false;
    expect(applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'player_Sol Ring',tapped:false}],'player').stack).toHaveLength(0);
    for(const mode of ['phased subject','phased orb','silenced orb']) {
      s=setup();
      if(mode==='phased subject')s.playerBattlefield[0].phasedOut=true;
      if(mode==='phased orb')s.ai3Battlefield[0].phasedOut=true;
      if(mode==='silenced orb')s.ai3Battlefield.push({instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai3_orb'});
      expect(applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'player_Sol Ring',tapped:false}],'player').stack).toHaveLength(0);
    }
    s=setup();s.aiBattlefield[0].skipNextUntap=true;s.currentPhase='end';s.activePlayer='player';
    expect(beginPhaseTriggers(progressPhase(progressPhase(s))).stack).toHaveLength(0);
  });
  it('multiple Orbs each trigger, and countering one trigger prevents only that mill',()=>{
    const s=setup();s.aiBattlefield.push(orb('ai'));
    const triggered=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'player_Sol Ring',tapped:false}],'player');
    expect(triggered.stack).toHaveLength(2);triggered.stack.at(-1).countered=true;
    expect(resolveAll(triggered).playerGraveyard).toHaveLength(1);
  });
  it('Key to the City still watches only itself alongside an Orb',()=>{
    const s=setup();s.ai2Battlefield.push(preconCard('Key to the City','ai2',{tapped:true}));
    const triggered=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'player_Sol Ring',tapped:false}],'player');
    expect(triggered.stack.map(i=>i.card.originalCard.name)).toEqual(['Mesmeric Orb']);
  });
  it('an untap trigger survives the permanent leaving, and does nothing if its controller has left the game',()=>{
    const s=setup();
    let triggered=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'player_Sol Ring',tapped:false}],'player');
    triggered.playerBattlefield=[];
    expect(resolveAll(triggered).playerGraveyard).toHaveLength(1);
    triggered={...triggered,seats:{...triggered.seats,player:{kind:'ai',eliminated:{reason:'conceded'}}}};
    expect(resolveAll(triggered).playerGraveyard).toHaveLength(0);
  });
});

describe('multiple death clauses on The Meathook Massacre',()=>{
  it.each(seats)('%s gains for opposing creatures and drains every opponent for its own creatures',side=>{
    let s=podState();s[`${side}Battlefield`]=[hook(side)];
    for(const seat of seats) s[`${seat}Battlefield`].push(creature(`${seat}_token`,{owner:seat,isToken:true,power:'1',toughness:'1'}));
    s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:seats.map(seat=>`${seat}_token`),tempPower:-1,tempToughness:-1}],side,{forceStackTriggers:true});
    expect(s.stack).toHaveLength(4);
    const done=resolveAll(s);
    for(const seat of seats)expect(done[`${seat}Life`]).toBe(seat===side?43:39);
  });
  it('the entry wipe accounts for tokens, nontokens, and current controller rather than owner',()=>{
    const s=podState();s.playerBattlefield=Array.from({length:12},(_,i)=>creature(`plant_${i}`,{owner:'player',isToken:true,power:'0',toughness:'1'}));
    s.playerBattlefield.push(creature('stolen',{owner:'ai3',power:'1',toughness:'1'}));
    s.ai3Battlefield=[creature('warden',{owner:'ai3',power:'1',toughness:'1'})];
    const done=resolveAll(enterBattlefield(s,hook('ai3',{xValue:1}),'ai3',{castEntry:true,forceStackTriggers:true}));
    expect(done.ai3Life).toBe(53);expect(done.playerLife).toBe(39);expect(done.aiLife).toBe(39);expect(done.ai2Life).toBe(39);
    expect(done.playerBattlefield).toHaveLength(0);
    expect(done.ai3Graveyard.map(c=>c.instanceId)).toContain('stolen');
  });
  it('ignores noncreature artifacts and exiled creatures, and a renamed card uses the same clauses',()=>{
    const s=podState();s.ai3Battlefield=[hook('ai3',{name:'Renamed enchantment'}),preconCard('Sol Ring','ai3')];
    s.playerBattlefield=[creature('bear',{owner:'player'})];
    const done=resolveAll(applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Sol Ring',to:'graveyard'},{type:'MOVE_CARD',cardId:'bear',to:'exile'}],'ai3'));
    for(const seat of seats)expect(done[`${seat}Life`]).toBe(40);
  });
  it('each death trigger stays on the stack after Meathook leaves and can be countered separately',()=>{
    const s=podState();s.ai3Battlefield=[hook()];s.playerBattlefield=[creature('a',{owner:'player'}),creature('b',{owner:'player'})];
    let triggered=applyMutations(s,[{type:'DESTROY_ALL',filter:'creatures'}],'ai3');
    expect(triggered.stack).toHaveLength(2);expect(triggered.ai3Life).toBe(40);
    triggered=applyMutations(triggered,[{type:'MOVE_CARD',cardId:'ai3_hook',to:'exile'}],'ai3');
    triggered.stack.at(-1).countered=true;
    expect(resolveAll(triggered).ai3Life).toBe(41);
  });
});
