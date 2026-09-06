import { describe, it, expect, vi } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { creatureTypeNames } from '../creatureTypeEffects';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const names=cards=>cards.map(c=>c.name);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1),{});expect(r.handled).toBe(true);return r;};
const bladeBoard=(side='ai2',host='Tectonic Giant')=>{
  const s=podState();s[side+'Battlefield']=[card(host,side),card('Heirloom Blade',side,{attachedTo:side+'_'+host})];
  s[side+'Library']=['Forest','Phyrexian Rager','Earth-Cult Elemental','Swamp','Island'].map(n=>card(n,side));
  return s;
};
const killHost=(s,side='ai2',host='Tectonic Giant')=>applyMutations(s,[{type:'MOVE_CARD',cardId:side+'_'+host,to:'graveyard'}],side);
const summons=(side='ai2')=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Hand']=[card('Kindred Summons',side)];s[side+'ManaPool']={G:7};
  s[side+'Battlefield']=['Savage Ventmaw','Chaos Dragon'].map(n=>card(n,side));
  s[side+'Library']=['Forest','Dragonborn Champion','Swamp','Atarka, World Render','Island'].map(n=>card(n,side));
  s=fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_Kindred Summons'},side,'ai')).state,side);
  expect(s.stack).toHaveLength(1);return s;
};

describe('Heirloom Blade',()=>{
  it.each(seats)('%s receives the first matching creature and bottoms only the revealed misses',side=>{
    const s=killHost(bladeBoard(side),side);expect(s.stack).toHaveLength(1);expect(s[side+'Hand']).toHaveLength(0);
    const done=resolve(s).state;
    expect(names(done[side+'Hand'])).toEqual(['Earth-Cult Elemental']);
    expect(names(done[side+'Library']).slice(0,2)).toEqual(['Swamp','Island']);
    expect(names(done[side+'Library']).slice(2).sort()).toEqual(['Forest','Phyrexian Rager']);
    expect(done[side+'DeckedOut']).not.toBe(true);expect(done.stack).toHaveLength(0);
  });
  it('the human may decline without revealing or moving a card',()=>{
    const s=killHost(bladeBoard('player'),'player');s.seats.player.kind='human';
    const req=resolve(s).requests[0];expect(req.labels).toHaveLength(2);
    const done=resumeRequest(s,JSON.parse(JSON.stringify(req)),1).state;
    expect(done.playerLibrary).toEqual(s.playerLibrary);expect(done.playerHand).toHaveLength(0);expect(done.stack).toHaveLength(0);
  });
  it('takes the types of the dead creature even if the Blade moves or leaves',()=>{
    let s=killHost(bladeBoard());s.ai2Battlefield[0].attachedTo='ai2_new_host';
    s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Heirloom Blade',to:'exile'}],'ai3');
    expect(names(resolve(s).state.ai2Hand)).toEqual(['Earth-Cult Elemental']);
  });
  it('a simultaneous wipe still triggers for the equipped creature',()=>{
    const s=applyMutations(bladeBoard(),[{type:'DESTROY_ALL',filter:{}}],'ai3');
    expect(s.stack).toHaveLength(1);expect(names(resolve(s).state.ai2Hand)).toEqual(['Earth-Cult Elemental']);
  });
  it('does not trigger for another creature’s death or for the host’s exile',()=>{
    const s=bladeBoard();s.ai3Battlefield=[card('Tectonic Giant','ai3')];
    expect(killHost(s,'ai3').stack).toHaveLength(0);
    expect(applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Tectonic Giant',to:'exile'}],'ai3').stack).toHaveLength(0);
  });
  it('the Equipment’s controller uses their library even when the host belongs to another player',()=>{
    const s=bladeBoard();const host=s.ai2Battlefield.shift();s.ai3Battlefield=[{...host,owner:'ai3'}];
    const pending=killHost(s);expect(pending.stack[0].controller).toBe('ai2');
    expect(names(resolve(pending).state.ai2Hand)).toEqual(['Earth-Cult Elemental']);
  });
  it('no matching creature reveals and randomizes the whole library without a draw failure',()=>{
    const s=bladeBoard();s.ai2Library=s.ai2Library.filter(c=>c.name!=='Earth-Cult Elemental');
    const random=vi.spyOn(Math,'random').mockReturnValue(0);
    try{const done=resolve(killHost(s)).state;expect(names(done.ai2Library)).not.toEqual(names(s.ai2Library));
      expect(names(done.ai2Library).sort()).toEqual(names(s.ai2Library).sort());expect(done.ai2Hand).toHaveLength(0);expect(done.ai2DeckedOut).not.toBe(true);
    }finally{random.mockRestore();}
  });
  it('the countered trigger does nothing and an empty library is a legal outcome',()=>{
    const s=killHost(bladeBoard());s.stack[0].countered=true;expect(resolve(s).state.ai2Library).toEqual(s.ai2Library);
    const t=killHost(bladeBoard());t.ai2Library=[];expect(resolve(t).state.ai2DeckedOut).not.toBe(true);
  });
  it('matches any shared type, including changeling, but not a noncreature with the subtype',()=>{
    const s=bladeBoard();s.ai2Battlefield[0].typeLine='Creature — Dragon Warrior';
    s.ai2Library=[card('Sol Ring','ai2',{typeLine:'Kindred Artifact — Dragon'}),card('Tectonic Giant','ai2',{keywords:['Changeling']}),card('Forest','ai2')];
    const done=resolve(killHost(s)).state;expect(names(done.ai2Hand)).toEqual(['Tectonic Giant']);expect(names(done.ai2Library)).toEqual(['Forest','Sol Ring']);
  });
  it('a creature with no creature types shares none, even with changeling',()=>{
    const s=bladeBoard();s.ai2Battlefield[0].typeLine='Creature';s.ai2Library=[card('Tectonic Giant','ai2',{keywords:['Changeling']})];
    expect(resolve(killHost(s)).state.ai2Hand).toHaveLength(0);
    expect(creatureTypeNames({typeLine:'Creature — Time Lord Doctor'})).toEqual(expect.arrayContaining(['Time Lord','Doctor']));
  });
});

describe('Kindred Summons',()=>{
  it.each(seats)('%s pays seven mana, then puts exactly the matching count onto the battlefield',side=>{
    const s=summons(side);expect(s[side+'ManaPool'].G||0).toBe(0);
    const done=resolve(s).state;expect(names(done[side+'Battlefield'])).toEqual(['Savage Ventmaw','Chaos Dragon','Dragonborn Champion','Atarka, World Render']);
    expect(names(done[side+'Library']).sort()).toEqual(['Forest','Island','Swamp']);
    expect(names(done[side+'Graveyard'])).toEqual(['Kindred Summons']);expect(done.stack).toHaveLength(0);
    expect(done[side+'Battlefield'].slice(2).every(c=>c.summoningSickness)).toBe(true);
  });
  it('the human can choose any creature type at resolution, including one they do not control',()=>{
    const s=summons('player');s.seats.player.kind='human';const req=resolve(s).requests[0];
    expect(req.choiceKind).toBe('creatureType');expect(req.labels).toContain('Time Lord');
    const done=resumeRequest(s,req,req.labels.indexOf('Time Lord')).state;
    expect(done.playerBattlefield).toHaveLength(2);expect(done.playerLibrary).toHaveLength(5);expect(names(done.playerGraveyard)).toEqual(['Kindred Summons']);
  });
  it('counts the current battlefield after responses; phased creatures and opposing creatures do not count',()=>{
    let s=summons();s.ai2Battlefield[0].phasedOut=true;s.ai3Battlefield=[card('Bogardan Hellkite','ai3')];
    const done=resolve(s).state;expect(done.ai2Battlefield).toHaveLength(3);expect(names(done.ai2Library)).toContain('Atarka, World Render');
  });
  it('puts fewer cards onto the battlefield if the library contains fewer matching creatures',()=>{
    const s=summons();s.ai2Library=s.ai2Library.filter(c=>c.name!=='Atarka, World Render');
    const done=resolve(s).state;expect(done.ai2Battlefield).toHaveLength(3);expect(done.ai2Library).toHaveLength(3);expect(done.ai2DeckedOut).not.toBe(true);
  });
  it('all found creatures enter together and see each other for entry triggers',()=>{
    const s=summons();s.ai2Library=['Scourge of Valkas','Skyline Despot','Forest'].map(n=>card(n,'ai2'));
    const done=resolve(s).state;expect(done.ai2Battlefield).toHaveLength(4);
    const scourge=done.stack.filter(i=>i.card.originalCard?.name==='Scourge of Valkas');expect(scourge).toHaveLength(2);
    expect(done.ai2Library[0].name).toBe('Forest');expect(names(done.ai2Graveyard)).toEqual(['Kindred Summons']);
  });
  it('counts changelings and tokens on the battlefield and accepts changelings in the library',()=>{
    const s=summons();s.ai2Battlefield[0]={...s.ai2Battlefield[0],isToken:true,typeLine:'Creature — Shapeshifter',keywords:['Changeling']};
    s.ai2Library[1]={...s.ai2Library[1],typeLine:'Creature — Shapeshifter',keywords:['Changeling']};
    expect(resolve(s).state.ai2Battlefield).toHaveLength(4);
  });
  it('a countered Summons moves to its owner’s graveyard without revealing cards',()=>{
    const s=summons();s.stack[0].countered=true;s.stack[0].card.owner='ai3';
    const done=resolve(s).state;expect(done.ai2Library).toEqual(s.ai2Library);expect(names(done.ai3Graveyard)).toEqual(['Kindred Summons']);
  });
});
