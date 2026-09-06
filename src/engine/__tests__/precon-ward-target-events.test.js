import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { observeTargetEvents } from '../targetEvents';
import { resumeRequest } from '../requests';
import { compileAbilities } from '../abilities';
import { stampPlayerProtection } from '../playerProtection';

const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r;};
const cast=(s,side,name,target)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,targetCardId:target},side,'ai')).state,side);
const setup=(side='ai2',target='ai3',mana=2)=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card('Terminate',side)];
  s[side+'ManaPool']={B:1,R:1,C:mana};s[target+'Battlefield']=[card('Bronze Guardian',target)];
  return cast(s,side,'Terminate',target+'_Bronze Guardian');
};

describe('ward is a separate triggered ability',()=>{
  it.each(seats)('%s pays the spell cost first and may pay ward only when that trigger resolves',side=>{
    const target=seats.find(x=>x!==side);let s=setup(side,target);
    expect(s.stack).toHaveLength(2);expect(s.stack[0].card.name).toBe('Terminate');expect(s.stack[1].ward).toMatchObject({cost:2,who:side});
    expect(s[side+'ManaPool']).toMatchObject({B:0,R:0,C:2});expect(s[target+'Battlefield']).toHaveLength(1);
    expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
    s=resolve(s).state;expect(s[side+'ManaPool'].C).toBe(0);expect(s.stack).toHaveLength(1);expect(s.stack[0].countered).toBe(false);
    s=resolve(s).state;expect(s[target+'Battlefield']).toHaveLength(0);expect(s[target+'Graveyard'][0].name).toBe('Bronze Guardian');
  });
  it('unpaid ward counters the spell while its casting cost stays spent',()=>{
    let s=setup('ai2','ai3',0);s=resolve(s).state;expect(s.stack).toHaveLength(0);
    expect(s.ai2Hand).toHaveLength(0);expect(s.ai3Battlefield).toHaveLength(1);expect(s.ai2Graveyard[0].name).toBe('Terminate');
  });
  it.each([true,false])('the human explicitly chooses whether to pay (%s)',pay=>{
    let s=setup('player','ai3');s.seats.player.kind='human';
    const req=resolve(s).requests[0];expect(req.audience).toBe('player');expect(req.labels).toEqual(['Pay {2}','Do not pay']);
    s=resumeRequest(s,JSON.parse(JSON.stringify(req)),pay?0:1).state;
    expect(s.playerManaPool.C).toBe(pay?0:2);expect(s.stack).toHaveLength(pay?1:0);expect(s.playerGraveyard.some(c=>c.name==='Terminate')).toBe(!pay);
  });
  it('ward can be countered independently, leaving the original spell and mana intact',()=>{
    let s=setup();s.stack[1].countered=true;s=resolve(s).state;
    expect(s.ai2ManaPool.C).toBe(2);expect(s.stack[0].countered).toBe(false);expect(resolve(s).state.ai3Battlefield).toHaveLength(0);
  });
  it('the ward source leaving does not erase its trigger',()=>{
    let s=setup();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai3_Bronze Guardian',to:'exile'}],'ai2');
    expect(s.stack).toHaveLength(2);s=resolve(s).state;expect(s.ai2ManaPool.C).toBe(0);
  });
  it('the original spell leaving makes the pending ward do nothing',()=>{
    let s=setup();s.stack=s.stack.filter(i=>i.ward);s=resolve(s).state;expect(s.ai2ManaPool.C).toBe(2);expect(s.stack).toHaveLength(0);
  });
  it('an uncounterable spell survives declined ward',()=>{
    let s=setup('ai2','ai3',0);s.stack[0].card.rulesText+='\nThis spell can\'t be countered.';
    s=resolve(s).state;expect(s.stack[0].countered).toBe(false);expect(resolve(s).state.ai3Battlefield).toHaveLength(0);
  });
  it('own targeting does not trigger ward',()=>{
    const s=setup('ai2','ai2');expect(s.stack).toHaveLength(1);expect(s.ai2ManaPool.C).toBe(2);
  });
  it('printed ward plus a second Guardian’s grant produces two separate triggers',()=>{
    const s=podState();s.ai3Battlefield=[card('Bronze Guardian','ai3'),card('Bronze Guardian','ai3',{instanceId:'ai3_second'})];
    s.stack=[{instanceId:'spell',controller:'ai2',card:card('Terminate','ai2'),targetCardId:'ai3_Bronze Guardian'}];
    let done=observeTargetEvents(s);expect(done.stack.filter(i=>i.ward)).toHaveLength(2);
    done.ai2ManaPool={C:4};done=resolve(done).state;expect(done.ai2ManaPool.C).toBe(2);done=resolve(done).state;expect(done.ai2ManaPool.C).toBe(0);
  });
  it('granted ward applies to other artifacts, even noncreatures',()=>{
    const s=podState();s.ai3Battlefield=[card('Bronze Guardian','ai3'),card('Sol Ring','ai3')];
    s.stack=[{instanceId:'spell',controller:'ai2',card:card('Return to Nature','ai2'),targetCardId:'ai3_Sol Ring'}];
    expect(observeTargetEvents(s).stack.at(-1).ward.cost).toBe(2);
  });
  it('targeting a permanent twice in separate modes triggers ward once, and refreshing never repeats it',()=>{
    const s=podState();s.ai3Battlefield=[card('Bronze Guardian','ai3')];
    s.stack=[{instanceId:'spell',controller:'ai2',card:{name:'Modal removal',typeLine:'Sorcery'},targetCardId:'ai3_Bronze Guardian',targetCardIds:['ai3_Bronze Guardian','ai3_Bronze Guardian']}];
    const done=observeTargetEvents(s);expect(done.stack.filter(i=>i.ward)).toHaveLength(1);expect(observeTargetEvents(done)).toBe(done);
    expect(observeTargetEvents(JSON.parse(JSON.stringify(done))).stack).toHaveLength(2);
  });
  it('a copied spell targeting the same permanent gets its own ward trigger',()=>{
    const s=setup();const done=applyMutations(s,[{type:'COPY_SPELL',stackItemId:s.stack[0].instanceId,controller:'ai2'}],'ai2');
    expect(done.stack.filter(i=>i.ward)).toHaveLength(2);
  });
  it('gaining ward after becoming a target does not trigger it retroactively',()=>{
    const s=podState();s.ai3Battlefield=[card('Sol Ring','ai3')];s.stack=[{instanceId:'spell',controller:'ai2',card:card('Return to Nature','ai2'),targetCardId:'ai3_Sol Ring'}];
    const done=observeTargetEvents(s);done.ai3Battlefield.push(card('Bronze Guardian','ai3'));
    expect(observeTargetEvents(done).stack).toHaveLength(1);
  });
  it('losing abilities removes printed ward while a separate live grant still applies',()=>{
    const s=podState();s.ai3Battlefield=[card('Bronze Guardian','ai3',{tempLostKeywords:['ward']})];
    s.stack=[{instanceId:'spell',controller:'ai2',card:card('Terminate','ai2'),targetCardId:'ai3_Bronze Guardian'}];
    expect(observeTargetEvents(s).stack).toHaveLength(1);
  });
  it('an activated ability can trigger ward after paying and tapping its source',()=>{
    const s=podState();s.aiBattlefield=[card('Inquisitor Greyfax','ai')];s.aiManaPool={C:3};s.ai3Battlefield=[card('Bronze Guardian','ai3')];
    const source=s.aiBattlefield[0],ability=compileAbilities(source).find(a=>a.kind==='activated');
    let done=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,targetCardId:'ai3_Bronze Guardian'}).state;
    expect(done.aiBattlefield[0].tapped).toBe(true);expect(done.aiManaPool.C).toBe(2);expect(done.stack.at(-1).ward).toBeTruthy();
    done=resolve(done).state;expect(done.aiManaPool.C).toBe(0);done=resolve(done).state;expect(done.ai3Battlefield[0].tapped).toBe(true);
  });
});

describe('Thunderbreak Regent',()=>{
  it.each(seats)('reacts when %s targets its controller’s Dragon',caster=>{
    const side=seats.find(x=>x!==caster);const s=podState();s[caster+'Hand']=[card('Terminate',caster)];s[caster+'ManaPool']={B:1,R:1};
    s[side+'Battlefield']=[card('Thunderbreak Regent',side)];const pending=cast(s,caster,'Terminate',side+'_Thunderbreak Regent');
    expect(pending.stack).toHaveLength(2);expect(pending.stack[1].controller).toBe(side);
    const done=resolve(pending).state;expect(done[caster+'Life']).toBe(37);expect(done[side+'Battlefield']).toHaveLength(1);
    expect(resolve(done).state[side+'Battlefield']).toHaveLength(0);
  });
  it('its trigger survives the original spell being countered and Regent leaving',()=>{
    let s=podState();s.ai2Battlefield=[card('Thunderbreak Regent','ai2'),card('Savage Ventmaw','ai2')];
    s.stack=[{instanceId:'spell',controller:'ai3',card:card('Terminate','ai3'),targetCardId:'ai2_Savage Ventmaw'}];
    s=observeTargetEvents(s);expect(s.stack).toHaveLength(2);s.stack[0].countered=true;
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Thunderbreak Regent',to:'graveyard'}],'ai2');expect(resolve(s).state.ai3Life).toBe(37);
  });
  it('does not trigger for its controller’s own spell or an opponent’s Dragon',()=>{
    const s=podState();s.ai2Battlefield=[card('Thunderbreak Regent','ai2')];s.ai3Battlefield=[card('Savage Ventmaw','ai3')];
    s.stack=[{instanceId:'spell',controller:'ai2',card:card('Terminate','ai2'),targetCardId:'ai2_Thunderbreak Regent'}];expect(observeTargetEvents(s).stack).toHaveLength(1);
    s.stack=[{instanceId:'spell',controller:'ai',card:card('Terminate','ai'),targetCardId:'ai3_Savage Ventmaw'}];expect(observeTargetEvents(s).stack).toHaveLength(1);
  });
  it('a changeling is a Dragon, and protection prevents damage without stopping the nontargeted trigger',()=>{
    let s=podState();s.ai2Battlefield=[card('Thunderbreak Regent','ai2'),card('Anger','ai2',{keywords:['Changeling']})];
    s.stack=[{instanceId:'spell',controller:'ai3',card:card('Terminate','ai3'),targetCardId:'ai2_Anger'}];
    s=observeTargetEvents(s);expect(s.stack).toHaveLength(2);s=stampPlayerProtection(s,'ai3',{everything:true});
    expect(resolve(s).state.ai3Life).toBe(40);
  });
});
