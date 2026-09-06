import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { stampPlayerProtection } from '../playerProtection';
const setup = (caster='ai2',kind='spell') => {
  const s=podState(),victim=seats.find(x=>x!==caster);s.priorityPlayer=caster;
  s[caster+'Hand']=[card('Deny the Witch',caster)];s[caster+'ManaPool']={W:1,U:1,B:1,C:1};
  s[caster+'Battlefield']=['Anger','Phyrexian Rager'].map(n=>card(n,caster));
  s[victim+'Battlefield']=[card('Earth-Cult Elemental',victim)];
  const target=card('Sol Ring',victim);
  s.stack=[{instanceId:'target',controller:victim,card:kind==='spell'?target:{...target,isAbility:kind==='ability',isTrigger:kind==='trigger',typeLine:kind==='ability'?'Activated Ability':'Triggered Ability'}}];
  return fromView(applyAiAction(viewFor(s,caster),swapAction({type:'CAST_SPELL',cardId:caster+'_Deny the Witch',targetCardId:'target'},caster,'ai')).state,caster);
};
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
describe('Deny the Witch',()=>{
  it.each(seats)('%s counters and the actual target controller loses life for the caster’s creatures',caster=>{
    const victim=seats.find(x=>x!==caster);const pending=setup(caster);expect(pending.stack).toHaveLength(2);
    const s=resolve(pending);expect(s[victim+'Life']).toBe(38);expect(s[caster+'Life']).toBe(40);expect(s.stack).toHaveLength(0);
    expect(s[victim+'Graveyard'][0].name).toBe('Sol Ring');
  });
  it.each(['ability','trigger'])('counters a %s without adding a synthetic graveyard card',kind=>{
    const s=resolve(setup('ai2',kind));expect(s.stack).toHaveLength(0);expect(s.playerLife).toBe(38);expect(s.playerGraveyard).toHaveLength(0);
  });
  it('counts creatures on resolution, ignoring phased permanents',()=>{
    const s=setup();s.ai2Battlefield[0].phasedOut=true;s.ai2Battlefield.push(card('Sol Ring','ai2'));
    expect(resolve(s).playerLife).toBe(39);
  });
  it('a vanished target fizzles the whole spell, leaving unrelated stack items alone',()=>{
    const s=setup();s.stack=s.stack.filter(i=>i.instanceId!=='target');s.stack.unshift({instanceId:'other',controller:'ai3',card:card('Sol Ring','ai3')});
    const next=resolve(s);expect(next.playerLife).toBe(40);expect(next.stack.map(i=>i.instanceId)).toEqual(['other']);
  });
  it('an uncounterable target still causes life loss',()=>{
    const s=setup();s.stack[0].card.rulesText="This spell can't be countered.";const next=resolve(s);
    expect(next.stack).toHaveLength(1);expect(next.playerLife).toBe(38);
  });
  it('life loss triggers survive the counter’s stack removal',()=>{
    const s=setup();s.ai2Battlefield.push(card('Mindcrank','ai2'));s.playerLibrary=['Forest','Swamp'].map(n=>card(n,'player'));
    let next=resolve(s);expect(next.stack).toHaveLength(1);expect(next.stack[0].card.originalCard.name).toBe('Mindcrank');
    next=resolve(next);expect(next.playerLibrary).toHaveLength(0);expect(next.playerGraveyard.map(c=>c.name)).toEqual(['Sol Ring','Forest','Swamp']);
  });
  it('a life-total lock prevents the rider while the spell is still countered',()=>{
    const s=stampPlayerProtection(setup(),'player',{everything:true,lifeLock:true});
    const next=resolve(s);expect(next.playerLife).toBe(40);expect(next.stack).toHaveLength(0);
  });
  it('an ordinary counter does not redirect to a new spell after its target leaves',()=>{
    const s=podState();s.stack=[{instanceId:'other',controller:'ai3',card:card('Sol Ring','ai3')},
      {instanceId:'counter',controller:'ai2',targetCardId:'missing',card:{name:'Counterspell',owner:'ai2',instanceId:'ai2_counter',typeLine:'Instant',rulesText:'Counter target spell.'}}];
    expect(resolve(s).stack.map(i=>i.instanceId)).toEqual(['other']);
    expect(applyMutations(s,[{type:'COUNTER_STACK_ITEM',stackItemId:'missing'}],'ai2').stack).toHaveLength(2);
  });
});
