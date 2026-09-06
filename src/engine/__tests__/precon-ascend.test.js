import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {updateCityBlessing,hasCityBlessing} from '../ascend';
import {applyMutations,enterBattlefield} from '../mutations';
import {runStateBasedActions} from '../sba';
import {compileAbilities} from '../abilities';
import {validateCosts} from '../abilityCosts';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';

const setup=(side='ai2',count=10)=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;
  s[side+'Battlefield']=[card('Orazca Relic',side),...Array.from({length:count-1},(_,i)=>card('Forest',side,{instanceId:side+'_land_'+i}))];
  s[side+'Library']=[card('Island',side)];return s;
};
const source=s=>s[s.activePlayer+'Battlefield'].find(c=>c.name==='Orazca Relic');
const sacrifice=s=>compileAbilities(source(s)).find(a=>a.activationCondition);

describe('Orazca Relic and ascend',()=>{
  it.each(seats)('%s gains the blessing, sacrifices the Relic, then gains life and draws on resolution',side=>{
    const s=setup(side),ability=sacrifice(s),a={type:'ACTIVATE_ABILITY',cardId:source(s).instanceId,abilityId:ability.id};
    expect(validateCosts(ability,source(s),s,side).ok).toBe(true);
    const pending=fromView(applyAiAction(viewFor(s,side),swapAction(a,side,'ai')).state,side);
    expect(pending.cityBlessing?.[side]).toBe(true);expect(pending[side+'Battlefield']).toHaveLength(9);
    expect(pending[side+'Graveyard'][0].name).toBe('Orazca Relic');expect(pending.stack).toHaveLength(1);
    expect(pending[side+'Life']).toBe(40);expect(pending[side+'Hand']).toHaveLength(0);
    const next=resolveScriptedItem(pending,pending.stack[0]).state;
    expect(next[side+'Life']).toBe(43);expect(next[side+'Hand'][0].name).toBe('Island');expect(next.cityBlessing[side]).toBe(true);
    expect(next.logHistory.filter(l=>l.includes('[Ascend]'))).toHaveLength(1);
    expect(fromView(viewFor(next,'ai3'),'ai3')).toEqual(next);
  });
  it('nine permanents cannot unlock the sacrifice ability, but the mana ability still works',()=>{
    const s=setup('ai2',9);expect(validateCosts(sacrifice(s),source(s),s,'ai2').ok).toBe(false);
    const mana=compileAbilities(source(s)).find(a=>a.kind==='mana');expect(validateCosts(mana,source(s),s,'ai2').ok).toBe(true);
    expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
  });
  it('counts tokens and lands belonging to the controller, not permanents elsewhere or cards on the stack',()=>{
    const s=setup('ai2',9);s.ai3Battlefield=[card('Sol Ring','ai3')];s.stack=[{instanceId:'spell',controller:'ai2',card:card('Sol Ring','ai2')}];
    expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
    const next=applyMutations(s,[{type:'CREATE_TOKEN',controller:'ai2',name:'Treasure',typeLine:'Token Artifact — Treasure',amount:1,custom:true}],'ai2');
    expect(next.cityBlessing.ai2).toBe(true);expect(next.cityBlessing.ai3).toBeUndefined();
  });
  it('an entering tenth permanent grants the blessing before a zero-toughness creature dies',()=>{
    const s=setup('ai2',9);const entered=enterBattlefield(s,creature('ai2_zero',{owner:'ai2',power:'0',toughness:'0'}),'ai2');
    expect(entered.cityBlessing.ai2).toBe(true);const next=runStateBasedActions(entered);
    expect(next.ai2Battlefield).toHaveLength(9);expect(next.cityBlessing.ai2).toBe(true);
  });
  it('gains the blessing between sequential instructions even if the next one removes a permanent',()=>{
    const s=setup('ai2',9);s.ai2Hand=[card('Sol Ring','ai2')];
    const next=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Sol Ring',to:'battlefield'},
      {type:'MOVE_CARD',cardId:'ai2_Sol Ring',to:'graveyard'}],'ai2');
    expect(next.cityBlessing.ai2).toBe(true);expect(next.ai2Battlefield).toHaveLength(9);
  });
  it('retains the blessing through losing all permanents, turn changes, and JSON saves',()=>{
    const s=updateCityBlessing(setup());s.ai2Battlefield=[];s.activePlayer='ai3';s.turnNumber++;
    const next=updateCityBlessing(JSON.parse(JSON.stringify(s)));expect(hasCityBlessing(next,'ai2')).toBe(true);
    expect(hasCityBlessing(next,'ai3')).toBe(false);
  });
  it('ten permanents alone do not grant the blessing without ascend',()=>{
    const s=setup();s.ai2Battlefield[0]=card('Sol Ring','ai2');expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
  });
  it('phased-out permanents do not count and a phased-out ascend source cannot grant the blessing',()=>{
    const s=setup();s.ai2Battlefield[1].phasedOut=true;expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
    const t=setup('ai2',11);t.ai2Battlefield[0].phasedOut=true;expect(updateCityBlessing(t).cityBlessing).toBeUndefined();
  });
  it('an ascend source with its abilities removed cannot grant the blessing',()=>{
    const s=setup();s.ai3Battlefield=[{instanceId:'ai3_aura',owner:'ai3',name:'Song of the Dryads',typeLine:'Enchantment — Aura',
      rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:'ai2_Orazca Relic'}];
    expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
    s.ai3Battlefield=[];expect(updateCityBlessing(s).cityBlessing.ai2).toBe(true);
  });
  it('ascend on a spell checks during its resolution, not while the spell is waiting on the stack',()=>{
    const s=setup();s.ai2Battlefield[0]=card('Sol Ring','ai2');const spell={instanceId:'ai2_ascend',owner:'ai2',name:'Ascend draw fixture',typeLine:'Sorcery',rulesText:'Ascend\nDraw a card.'};
    s.stack=[{instanceId:'spell',controller:'ai2',card:spell}];expect(updateCityBlessing(s).cityBlessing).toBeUndefined();
    const next=resolveScriptedItem(s,s.stack[0]).state;expect(next.cityBlessing.ai2).toBe(true);expect(next.ai2Hand).toHaveLength(1);
  });
  it('countering the sacrifice ability keeps the paid sacrifice and blessing but prevents its benefits',()=>{
    const s=setup('ai'),ability=sacrifice(s);
    const pending=applyAiAction(s,{type:'ACTIVATE_ABILITY',cardId:source(s).instanceId,abilityId:ability.id}).state;
    const next=applyMutations(pending,[{type:'COUNTER_STACK_ITEM',stackItemId:pending.stack[0].instanceId}],'ai3');
    expect(next.aiLife).toBe(40);expect(next.aiHand).toHaveLength(0);expect(next.cityBlessing.ai).toBe(true);expect(next.aiGraveyard).toHaveLength(1);
  });
});
