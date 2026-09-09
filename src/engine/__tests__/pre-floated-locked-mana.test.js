import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {applyMutations} from '../mutations';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {manuallyActivatedAbilities,handActivatableAbilities} from '../abilities';
import {declareAttackers} from '../attackers';
import {resolveWard} from '../ward';
import {resolveCopyInstruction} from '../copyTriggerResolution';

const setup=(side='ai')=>{
  let s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Battlefield']=[card('Sol Ring',side,{tapped:true,floatingFrom:{C:2}})];
  s[side+'ManaPool']={C:2};s[side+'Library']=[card('Forest',side)];
  const opponent=side==='player'?'ai':'player';
  s[opponent+'Battlefield']=[card('Phyrexian Revoker',opponent,{chosenCardName:'Sol Ring'})];
  s=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:side+'_Sol Ring',tapped:false}],side);
  expect(s[side+'Battlefield'][0]).toMatchObject({tapped:false,floatingFrom:{C:2}});
  return s;
};
const act=(s,action,side='ai')=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const assertPaid=(state,side='ai')=>{
  expect(state[side+'ManaPool'].C).toBe(0);
  expect(state[side+'Battlefield'].find(c=>c.name==='Sol Ring')).toMatchObject({tapped:false,floatingFrom:undefined});
};

describe('paid mana does not tap its source again after a later untap',()=>{
  it.each(seats)('%s casts using mana floated before the named prohibition',side=>{
    const s=setup(side);s[side+'Hand']=[card('Mind Stone',side)];
    const done=act(s,{type:'CAST_SPELL',cardId:side+'_Mind Stone'},side);
    expect(done.stack).toHaveLength(1);assertPaid(done,side);
  });
  it('still taps fresh sources when a payment uses both old and new mana',()=>{
    const s=setup();s.aiBattlefield.push(card('Island','ai'));s.aiHand=[card("Commander's Sphere",'ai')];
    const done=act(s,{type:'CAST_SPELL',cardId:"ai_Commander's Sphere"});
    expect(done.stack).toHaveLength(1);assertPaid(done);expect(done.aiBattlefield.find(c=>c.name==='Island').tapped).toBe(true);
  });
  it('pays a separate activated ability without re-tapping the mana source',()=>{
    const s=setup(),sink={instanceId:'sink',name:'Draw Engine',typeLine:'Artifact',rulesText:'{2}: Draw a card.'};
    s.aiBattlefield.push(sink);
    const done=act(s,{type:'ACTIVATE_ABILITY',cardId:sink.instanceId,abilityId:manuallyActivatedAbilities(sink)[0].id});
    expect(done.stack).toHaveLength(1);assertPaid(done);
  });
  it('pays a cycling cost without re-tapping the mana source',()=>{
    const s=setup(),angel=card('Angel of the Ruins','ai');s.aiHand=[angel];
    const done=act(s,{type:'CYCLE_CARD',cardId:angel.instanceId,abilityId:handActivatableAbilities(angel)[0].id});
    expect(done.stack).toHaveLength(1);expect(done.aiGraveyard[0].name).toBe(angel.name);assertPaid(done);
  });
  it('pays a triggered optional cost without re-tapping the mana source',()=>{
    const s=setup();s.aiBattlefield.push(card('Key to the City','ai',{tapped:true}));
    const triggered=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:'ai_Key to the City',tapped:false}],'ai');
    expect(triggered.stack).toHaveLength(1);
    const done=resolveScriptedItem(triggered,triggered.stack[0]).state;
    expect(done.aiHand).toHaveLength(1);assertPaid(done);
  });
  it('pays an attack tax without re-tapping the mana source',()=>{
    const s=setup();s.aiBattlefield.push(creature('attacker',{owner:'ai'}));
    s.playerBattlefield.push({instanceId:'tax',name:'Propaganda',typeLine:'Enchantment',
      rulesText:"Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you."});
    const result=declareAttackers(s,'ai',[{cardId:'attacker',defender:'player'}]);
    expect(result.refused).toEqual([]);expect(result.state.aiBattlefield.find(c=>c.instanceId==='attacker').attacking).toBeTruthy();assertPaid(result.state);
  });
  it('pays ward without re-tapping the mana source',()=>{
    const s=setup(),spell={instanceId:'spell',controller:'ai',card:{name:'Targeted Spell',typeLine:'Instant'}},
      ward={instanceId:'ward',controller:'player',card:{name:'Ward'},ward:{who:'ai',cost:2,stackItemId:'spell'}};
    s.stack=[spell,ward];const done=resolveWard(s,ward).state;
    expect(done.stack).toEqual([spell]);assertPaid(done);
  });
  it('pays a copy-trigger cost without re-tapping the mana source',()=>{
    const s=setup(),spell={instanceId:'spell',controller:'ai',card:{name:'Divination',typeLine:'Sorcery',rulesText:'Draw two cards.'}},
      copy={instanceId:'copy-trigger',controller:'ai',card:{name:'Rings of Brighthearth',isTrigger:true,copyInstruction:{kind:'copy',cost:'{2}',original:spell}}};
    s.stack=[spell,copy];const done=resolveCopyInstruction(s,copy).state;
    expect(done.stack).toHaveLength(2);expect(done.stack.filter(i=>i.isCopy)).toHaveLength(1);assertPaid(done);
  });
});
