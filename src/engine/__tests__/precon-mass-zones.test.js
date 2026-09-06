import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { applyMutations, enterBattlefieldBatch } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';
import { stripUntilEndOfTurn } from '../temporary';
const spell = (s,name,controller) => {
  const c=card(name,controller);const item={instanceId:'spell',card:c,controller};
  const result=resolveScriptedItem({...s,stack:[item]},item,{});expect(result.handled).toBe(true);return result.state;
};

describe('Wake the Past simultaneous artifact return',()=>{
  it.each(seats)('%s returns only its artifacts with haste, including artifact lands and creatures',side=>{
    const s=podState(); s[`${side}Graveyard`]=['Sol Ring','Triplicate Titan','Great Furnace','Anger'].map(n=>card(n,side));
    const other=seats.find(x=>x!==side);s[`${other}Graveyard`]=[card('Sol Ring',other)];
    const done=spell(s,'Wake the Past',side);
    expect(done[`${side}Battlefield`].map(c=>c.name)).toEqual(['Sol Ring','Triplicate Titan','Great Furnace']);
    expect(done[`${side}Battlefield`].every(c=>c.haste&&c.summoningSickness)).toBe(true);
    expect(done[`${side}Graveyard`].map(c=>c.name)).toEqual(['Anger','Wake the Past']);
    expect(done[`${other}Graveyard`]).toEqual(s[`${other}Graveyard`]);
    expect(stripUntilEndOfTurn(done[`${side}Battlefield`][1]).haste).toBeUndefined();
  });
  it('lets artifacts entering together see one another, independent of graveyard order',()=>{
    for(const names of [['Sol Ring','Triplicate Titan'],['Triplicate Titan','Sol Ring']]){
      const s=podState();
      // A synthetic observer isolates the simultaneous-entry rule from specific deck ETBs.
      s.ai2Graveyard=names.map(n=>card(n,'ai2',n==='Triplicate Titan'?{rulesText:'Whenever another artifact enters under your control, put a charge counter on this creature.'}:{}));
      const done=spell(s,'Wake the Past','ai2');
      expect(done.stack.filter(i=>i.card.originalCard?.name==='Triplicate Titan')).toHaveLength(1);
      expect(done.ai2Battlefield.find(c=>c.name==='Triplicate Titan').counters).toEqual({});
    }
  });
  it('collects a human Cursed Mirror choice before any artifact enters and returns the batch with haste',()=>{
    const s=podState();s.seats.player.kind='human';s.playerBattlefield=[card('Anger','player')];
    s.playerGraveyard=['Sol Ring','Cursed Mirror','Triplicate Titan'].map(n=>card(n,'player'));
    const pending=spell(s,'Wake the Past','player');
    expect(pending.playerBattlefield).toHaveLength(1);
    const req=pending.pendingCardPick;expect(req.sourceCardName).toBe('Cursed Mirror');
    expect(req.candidateIds).toEqual(['player_Anger']);
    const done=applyMutations({...pending,pendingCardPick:null},[{type:'ENTER_AS_COPY',...req.rider,copyOfId:'player_Anger'}],'player');
    expect(done.playerBattlefield).toHaveLength(4);
    expect(done.playerBattlefield.find(c=>c.instanceId==='player_Cursed Mirror')).toMatchObject({name:'Anger',haste:true});
    expect(done.playerGraveyard.map(c=>c.name)).toEqual(['Wake the Past']);
  });
  it('does not let an AI Cursed Mirror copy a creature entering with it',()=>{
    const s=podState();s.ai2Graveyard=['Triplicate Titan','Cursed Mirror'].map(n=>card(n,'ai2'));
    expect(spell(s,'Wake the Past','ai2').ai2Battlefield.map(c=>c.name)).toEqual(['Triplicate Titan','Cursed Mirror']);
  });
  it('does not apply one arriving permanent’s replacement to another arriving permanent',()=>{
    const s=podState();
    const replacement=card('Sol Ring','ai2',{rulesText:'Creatures you control enter with an additional +1/+1 counter on them.'});
    const done=enterBattlefieldBatch(s,[replacement,creature('bear',{owner:'ai2'})],'ai2');
    expect(done.ai2Battlefield.find(c=>c.instanceId==='bear').counters).toEqual({});
    expect(new Set(done.ai2Battlefield.map(c=>c.enteredAt)).size).toBe(2);
  });
});

describe('Exterminatus and current board wipe characteristics',()=>{
  it.each(seats)('%s removes opposing indestructible, preserves its own and leaves lands and phased cards',side=>{
    const s=podState();
    for(const seat of seats){
      s[`${seat}Battlefield`]=[
        creature(`${seat}_indestructible`,{owner:seat,keywords:['Indestructible']}),
        card('Sol Ring',seat),card('Great Furnace',seat),
        creature(`${seat}_phased`,{owner:seat,phasedOut:true})
      ];
    }
    const done=spell(s,'Exterminatus',side);
    for(const seat of seats){
      expect(done[`${seat}Battlefield`].map(c=>c.instanceId)).toEqual([
        ...(seat===side?[`${seat}_indestructible`]:[]),`${seat}_Great Furnace`,`${seat}_phased`
      ]);
    }
  });
  it('removes an existing continuous grant, permits a later grant, and expires in cleanup',()=>{
    let s=podState(); const c=creature('bear',{owner:'ai',keywords:['Indestructible']});
    s.aiBattlefield=[c,card('Sol Ring','ai',{rulesText:'Creatures you control have indestructible.'})];
    s=applyMutations(s,[{type:'REMOVE_KEYWORDS_TEMP',cardIds:['bear'],keywords:['indestructible']}],'ai2');
    expect(hasKeywordWithStatics(s.aiBattlefield[0],'indestructible',computeStatics(s))).toBe(false);
    const clean=stripUntilEndOfTurn(s.aiBattlefield[0]);expect(hasKeywordWithStatics(clean,'indestructible')).toBe(true);
    s=applyMutations(s,[{type:'GRANT_TEMP',cardIds:['bear'],flags:['indestructible']}],'ai');
    expect(hasKeywordWithStatics(s.aiBattlefield[0],'indestructible',computeStatics(s))).toBe(true);
  });
  it('uses artifact types granted by counters when filtering a wipe',()=>{
    const s=podState();s.ai2Battlefield=[card('The Flesh Is Weak','ai2'),creature('countered',{owner:'ai2',counters:{'+1/+1':1}}),creature('plain',{owner:'ai2'})];
    const done=applyMutations(s,[{type:'DESTROY_ALL',filter:{types:['creature'],notTypes:['artifact']}}],'ai');
    expect(done.ai2Battlefield.map(c=>c.instanceId)).toContain('countered');expect(done.ai2Battlefield.map(c=>c.instanceId)).not.toContain('plain');
  });
});
