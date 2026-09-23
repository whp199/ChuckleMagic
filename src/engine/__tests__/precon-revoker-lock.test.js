import {describe,it,expect} from 'vitest';
import {preconCard as card,creature,podState,seats} from './precon-helpers';
import {computeStatics,ownsStaticGrant} from '../statics';
import {namedActivationLockError,namedActivationProhibitionServed} from '../namedActivations';
import {validateCosts,payNonManaCosts} from '../abilityCosts';
import {compileAbilities,manuallyActivatedAbilities,handActivatableAbilities,graveyardActivatableAbilities} from '../abilities';
import {getManaProduction,solveManaPayment,parseManaCost,hasKeywordWithStatics} from '../../services/rules';
import {applyAiAction} from '../aiExecutor';
import {validateAiAction} from '../../services/aiValidation';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {equipActivationError} from '../equipment';
import {respondableOptions} from '../priority';
import {generateDummyActions} from '../../services/dummyAi';
import {compileGameStatePrompt} from '../../services/gemini';
import {counterManaShape} from '../counterMana';
import {requestCounterMana,allocateMana} from '../manaAllocation';
import {payManaPool} from '../manaPool';

const revoker=(name,side='player',extra={})=>card('Phyrexian Revoker',side,{chosenCardName:name,...extra});
const setup=(name='Mind Stone',side='ai')=>{
  const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.landsPlayedThisTurn=1;
  for (const seat of seats) s[seat+'CommandZone']={commander:null,inZone:false,taxCount:0};
  s[side+'Battlefield']=[card(name,side)];s.playerBattlefield.push(revoker(name));
  s[side+'ManaPool']={C:10,B:2};s[side+'Library']=[card('Forest',side),card('Island',side)];
  return s;
};
const check=(s,action,side='ai')=>validateAiAction(viewFor(s,side),swapAction(action,side,'ai'));
const act=(s,action,side='ai')=>fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
const source=(s,side='ai')=>s[side+'Battlefield'][0];
const actionFor=(s,side='ai')=>({type:'ACTIVATE_ABILITY',cardId:source(s,side).instanceId,
  abilityId:manuallyActivatedAbilities(source(s,side)).find(a=>a.kind!=='mana').id});
const withoutLock=s=>({...s,playerBattlefield:s.playerBattlefield.filter(c=>c.name!=='Phyrexian Revoker')});

describe('Phyrexian Revoker static prohibition',()=>{
  it('claims only the complete printed static shape',()=>{
    const c=revoker('Sol Ring');
    expect(compileAbilities(c).find(a=>a.raw.startsWith('Activated abilities'))).toMatchObject({kind:'static',confidence:'exact',effects:[]});
    expect(ownsStaticGrant(c)).toBe(true);
    for(const text of ["Whenever this creature attacks, activated abilities of sources with the chosen name can't be activated.",
      "Activated abilities of sources with the chosen name can't be activated until end of turn."]){
      expect(namedActivationProhibitionServed(text)).toBe(false);
      const s=setup('Sol Ring');s.playerBattlefield=[{...c,rulesText:text}];
      expect(namedActivationLockError(source(s),computeStatics(s))).toBeNull();
    }
    // EDHREC cluster 132 — Pithing Needle's rider is served, and spares a mana ability (Sol Ring has only one).
    const rider="Activated abilities of sources with the chosen name can't be activated unless they're mana abilities.";
    expect(namedActivationProhibitionServed(rider)).toBe(true);
    const s=setup('Sol Ring');s.playerBattlefield=[{...c,rulesText:rider}];
    expect(namedActivationLockError(source(s),computeStatics(s))).toBeNull();
  });
  it.each(seats)('names every %s source including mana abilities, regardless of controller',side=>{
    const s=setup('Sol Ring',side),c=source(s,side),ctx={staticsMap:computeStatics(s),battlefield:s[side+'Battlefield']};
    expect(namedActivationLockError(c,ctx.staticsMap)).toContain('Phyrexian Revoker');
    expect(getManaProduction(c,ctx)).toBeNull();
    expect(solveManaPayment(parseManaCost('{2}'),{},s[side+'Battlefield'],0,ctx).ok).toBe(false);
    expect(check(s,{type:'TAP_CARD',cardId:c.instanceId,addMana:'C'},side).ok).toBe(false);
    const done=act(s,{type:'TAP_CARD',cardId:c.instanceId,addMana:'C'},side);
    expect(done[side+'ManaPool']).toEqual(s[side+'ManaPool']);expect(done[side+'Battlefield']).toEqual(s[side+'Battlefield']);
  });
  it('leaves floating mana spendable and unnamed sources available',()=>{
    const s=setup('Sol Ring');s.aiBattlefield.push(card('Mind Stone','ai'));
    const ctx={staticsMap:computeStatics(s),battlefield:s.aiBattlefield};
    const paid=solveManaPayment(parseManaCost('{2}'),{C:1},s.aiBattlefield,0,ctx);
    expect(paid.ok).toBe(true);expect(paid.tapPlan.map(c=>c.name)).toEqual(['Mind Stone']);
    expect(solveManaPayment(parseManaCost('{2}'),{C:2},s.aiBattlefield,0,ctx).tapPlan).toEqual([]);
  });
  it.each(seats)('spends %s mana floated before Revoker without activating again or paying twice',side=>{
    const s=setup('Sol Ring',side),c={...source(s,side),tapped:true,floatingFrom:{C:2}};
    s[side+'Battlefield']=s[side+'Battlefield'].map(x=>x.instanceId===c.instanceId?c:x);
    s[side+'ManaPool']={C:2};s[side+'Hand']=[card('Mind Stone',side)];
    const payment=solveManaPayment(parseManaCost('{2}'),s[side+'ManaPool'],s[side+'Battlefield'],0,
      {battlefield:s[side+'Battlefield'],staticsMap:computeStatics(s)});
    expect(payment.ok).toBe(true);expect(payment.poolSpend.C).toBe(2);
    expect(payment.tapPlan).toEqual([expect.objectContaining({instanceId:c.instanceId,preFloated:true,activationCost:0})]);
    expect(payment.tapPlan[0].pain).toBeUndefined();expect(payment.tapPlan[0].riders).toBeUndefined();expect(payment.tapPlan[0].sacrifice).toBeUndefined();
    const done=act(s,{type:'CAST_SPELL',cardId:side+'_Mind Stone'},side);
    expect(done.stack).toHaveLength(1);expect(done[side+'ManaPool'].C).toBe(0);
    expect(done[side+'Battlefield'].find(x=>x.instanceId===c.instanceId)).toMatchObject({tapped:true,floatingFrom:undefined});
    expect(solveManaPayment(parseManaCost('{1}'),done[side+'ManaPool'],done[side+'Battlefield'],0,
      {staticsMap:computeStatics(done)}).ok).toBe(false);
  });
  it.each(['named','temporary'])('a %s activation lock preserves paid colors without converting or expanding them',kind=>{
    const s=setup('Arcane Signet'),c={...source(s),tapped:true,floatingFrom:{R:1}};
    if(kind==='temporary'){s.playerBattlefield=[];c.activationLocked=true;}
    s.aiBattlefield=[c];s.aiManaPool={R:1};
    const ctx={battlefield:s.aiBattlefield,staticsMap:computeStatics(s)};
    const red=solveManaPayment(parseManaCost('{R}'),s.aiManaPool,s.aiBattlefield,0,ctx);
    expect(red.ok).toBe(true);expect(red.poolSpend.R).toBe(1);expect(red.tapPlan[0].produces.R).toBe(1);
    expect(solveManaPayment(parseManaCost('{U}'),s.aiManaPool,s.aiBattlefield,0,ctx).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{2}'),s.aiManaPool,s.aiBattlefield,0,ctx).ok).toBe(false);
  });
  it('preserves leftover paid mana without duplicating the named source output',()=>{
    const s=setup('Sol Ring');s.aiBattlefield=[{...source(s),tapped:true,floatingFrom:{C:2}}];s.aiManaPool={C:2};
    const first=solveManaPayment(parseManaCost('{1}'),s.aiManaPool,s.aiBattlefield,0,{staticsMap:computeStatics(s)});
    expect(first.ok).toBe(true);expect(first.poolSpend.C).toBe(2);expect(first.leftover.C).toBe(1);
    const paid={...s,aiManaPool:payManaPool(s.aiManaPool,first),aiBattlefield:s.aiBattlefield.map(c=>({...c,floatingFrom:undefined}))};
    expect(paid.aiManaPool.C).toBe(1);
    expect(solveManaPayment(parseManaCost('{2}'),paid.aiManaPool,paid.aiBattlefield,0,{staticsMap:computeStatics(paid)}).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{1}'),paid.aiManaPool,paid.aiBattlefield,0,{staticsMap:computeStatics(paid)}).tapPlan).toEqual([]);
  });
  it.each(['named','temporary'])('a %s lock preserves the original printed spending restriction on pre-floated mana',kind=>{
    const s=setup('Sol Ring'),c={...source(s),name:'Tribal Battery',typeLine:'Artifact',chosenType:'Elf',tapped:true,floatingFrom:{G:1},
      rulesText:'{T}: Add {C}.\n{T}: Add one mana of any color. Spend this mana only to cast a creature spell of the chosen type.'};
    s.aiBattlefield=[c];s.aiManaPool={G:1};s.playerBattlefield=[revoker(c.name)];
    if(kind==='temporary'){s.playerBattlefield=[];c.activationLocked=true;}
    const ctx={battlefield:s.aiBattlefield,staticsMap:computeStatics(s)};
    const pay=spell=>solveManaPayment(parseManaCost('{G}'),s.aiManaPool,s.aiBattlefield,0,{...ctx,spell});
    expect(pay({typeLine:'Creature — Elf Druid'}).ok).toBe(true);
    expect(pay({typeLine:'Creature — Human'}).ok).toBe(false);expect(pay({typeLine:'Instant'}).ok).toBe(false);
    expect(solveManaPayment(parseManaCost('{U}'),s.aiManaPool,s.aiBattlefield,0,{...ctx,spell:{typeLine:'Creature — Elf'}}).ok).toBe(false);
  });
  it('Practice keeps locked pre-float restrictions when weighing spells',()=>{
    const s=setup('Sol Ring'),c={...source(s),name:'Artifact Battery',typeLine:'Artifact',tapped:true,floatingFrom:{C:2},
      rulesText:'{T}: Add {C}{C}. Spend this mana only to cast artifact spells.'};
    s.aiBattlefield=[c];s.aiManaPool={C:2};s.playerBattlefield=[revoker(c.name)];
    s.aiHand=[{instanceId:'bad',name:'Draw Two',typeLine:'Sorcery',manaCost:'{2}',cmc:2,rulesText:'Draw two cards.'},card('Mind Stone','ai')];
    const action=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');
    expect(action?.cardId).toBe('ai_Mind Stone');expect(check(s,action).ok).toBe(true);
    const done=act(s,action);expect(done.stack).toHaveLength(1);expect(done.aiManaPool.C).toBe(0);
  });
  it.each(['removed','phased','ability loss','different name','no chosen name'])('releases the named source when Revoker is %s',reason=>{
    const s=setup('Sol Ring');
    if(reason==='removed')s.playerBattlefield=[];
    if(reason==='phased')s.playerBattlefield[0].phasedOut=true;
    if(reason==='different name')s.playerBattlefield[0].chosenCardName='Mind Stone';
    if(reason==='no chosen name')delete s.playerBattlefield[0].chosenCardName;
    if(reason==='ability loss')s.ai3Battlefield=[{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',
      rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:s.playerBattlefield[0].instanceId}];
    expect(namedActivationLockError(source(s),computeStatics(s))).toBeNull();
    expect(getManaProduction(source(s),{staticsMap:computeStatics(s)})).not.toBeNull();
  });
  it('keeps independent Revokers effective until the last matching source leaves',()=>{
    const s=setup('Sol Ring');s.ai3Battlefield=[revoker('Sol Ring','ai3')];
    const one=withoutLock(s);expect(namedActivationLockError(source(one),computeStatics(one))).toContain('Sol Ring');
    const none={...one,ai3Battlefield:[]};expect(namedActivationLockError(source(none),computeStatics(none))).toBeNull();
  });
  it('uses changed current source names and does not remove the source abilities',()=>{
    const s=setup('Sol Ring'),c={...source(s),name:'New Name'};s.aiBattlefield=[c];
    expect(getManaProduction(c,{staticsMap:computeStatics(s)})).not.toBeNull();
    expect(manuallyActivatedAbilities(source(setup('Mind Stone')))).toHaveLength(1);
  });
  it('keeps matching static abilities active',()=>{
    const s=setup('Lightning Greaves');s.aiBattlefield.push(creature('bear',{owner:'ai'}));s.aiBattlefield[0].attachedTo='bear';
    const statics=computeStatics(s);
    expect(namedActivationLockError(source(s),statics)).toBeTruthy();
    expect(hasKeywordWithStatics(s.aiBattlefield[1],'haste',statics)).toBe(true);
    expect(hasKeywordWithStatics(s.aiBattlefield[1],'shroud',statics)).toBe(true);
  });
  it('also prohibits a named token and a granted mana ability on a transformed named source',()=>{
    const s=setup('Sol Ring');s.aiBattlefield[0].isToken=true;
    expect(getManaProduction(source(s),{staticsMap:computeStatics(s)})).toBeNull();
    const transformed={...s,ai3Battlefield:[{instanceId:'song',name:'Song of the Dryads',typeLine:'Enchantment — Aura',
      rulesText:'Enchant permanent\nEnchanted permanent is a colorless Forest land.',attachedTo:source(s).instanceId}]};
    expect(computeStatics(transformed).get(source(s).instanceId).manaGrant).toBeTruthy();
    expect(getManaProduction(source(s),{staticsMap:computeStatics(transformed)})).toBeNull();
  });
  it('keeps matching triggered abilities active',()=>{
    const s=setup('Key to the City');s.aiBattlefield[0].tapped=true;
    const done=applyMutations(s,[{type:'TAP_UNTAP_CARD',cardId:source(s).instanceId,tapped:false}],'ai');
    expect(done.stack).toHaveLength(1);
    const resolved=resolveScriptedItem(done,done.stack[0]).state;
    expect(resolved.aiHand).toHaveLength(1);
  });
});

describe('Revoker activation boundaries and hidden-zone sources',()=>{
  it.each(seats)('refuses %s paid nonmana activation without paying or sacrificing anything',side=>{
    const s=setup('Mind Stone',side),c=source(s,side),action=actionFor(s,side),ability=manuallyActivatedAbilities(c)[0];
    expect(validateCosts(ability,c,s,side)).toMatchObject({ok:false});
    const payment=payNonManaCosts(s,ability,c,side);
    expect(payment).toMatchObject({ok:false,mutations:[]});expect(payment.state).toBe(s);
    expect(check(s,action,side).ok).toBe(false);
    const done=act(s,action,side);expect(done.stack).toEqual([]);
    expect(done[side+'ManaPool']).toEqual(s[side+'ManaPool']);expect(done[side+'Battlefield']).toEqual(s[side+'Battlefield']);
  });
  it('rechecks a previously legal activation before payment after a Revoker enters',()=>{
    const s=setup(),legal=withoutLock(s),action=actionFor(legal);
    expect(check(legal,action).ok).toBe(true);
    const done=act(s,action);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.aiBattlefield).toEqual(s.aiBattlefield);expect(done.stack).toEqual([]);
  });
  it('lets an already announced activation resolve without paying twice',()=>{
    const s=withoutLock(setup()),action=actionFor(s),announced=act(s,action);
    expect(announced.stack).toHaveLength(1);expect(Object.values(announced.aiManaPool).reduce((n,v)=>n+v,0)).toBe(11);
    announced.playerBattlefield=[revoker('Mind Stone')];
    const done=resolveScriptedItem(announced,announced.stack[0]).state;
    expect(done.aiHand).toHaveLength(1);expect(done.aiManaPool).toEqual(announced.aiManaPool);expect(done.aiGraveyard.map(c=>c.name)).toEqual(['Mind Stone']);
  });
  it('allows casting a named spell and only prohibits its resulting permanent activations',()=>{
    const s=setup('Sol Ring'),c=source(s);s.aiBattlefield=[];s.aiHand=[c];
    const action={type:'CAST_SPELL',cardId:c.instanceId};expect(check(s,action).ok).toBe(true);
    const announced=act(s,action);expect(announced.stack).toHaveLength(1);
    const done=resolveScriptedItem(announced,announced.stack[0]).state;
    expect(done.aiBattlefield.map(c=>c.name)).toEqual(['Sol Ring']);
    expect(getManaProduction(done.aiBattlefield[0],{staticsMap:computeStatics(done)})).toBeNull();
  });
  it('rejects mana activation costs before consuming counters',()=>{
    const s=setup('Component Pouch');s.aiBattlefield[0].counters={component:2};
    const c=source(s),ability=manuallyActivatedAbilities(c).find(a=>a.kind==='mana');
    const action={type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:ability.id,manaColors:'BG'};
    expect(check(s,action).ok).toBe(false);const done=act(s,action);
    expect(done.aiBattlefield).toEqual(s.aiBattlefield);expect(done.aiManaPool).toEqual(s.aiManaPool);expect(done.stack).toEqual([]);
  });
  it('rechecks a named restriction while a variable mana allocation is open',()=>{
    // The generic allocation path can belong to any nonland source carrying
    // this parsed mana ability; Revoker cannot choose the printed land name.
    const s=setup('Crucible of the Spirit Dragon'),c={...source(s),name:'Storage Battery',typeLine:'Artifact',counters:{storage:3}};
    s.aiBattlefield=[c];s.playerBattlefield=[];
    const ability=compileAbilities(c).find(counterManaShape),pending=requestCounterMana(s,c,ability,'ai');
    expect(pending.pendingManaAllocation).toBeTruthy();
    const locked={...pending,playerBattlefield:[revoker('Storage Battery')]};
    expect(allocateMana(locked,{R:2})).toBe(locked);
    const ready={...locked,pendingManaAllocation:null};expect(requestCounterMana(ready,c,ability,'ai')).toBe(ready);
  });
  it('refuses loyalty activation without changing loyalty or its per-turn flag',()=>{
    const s=setup('Daretti, Scrap Savant'),c=source(s),action=actionFor(s);
    expect(check(s,action).ok).toBe(false);const done=act(s,action);
    expect(done.aiBattlefield[0]).toEqual(c);expect(done.stack).toEqual([]);
  });
  it('refuses equip before its free cost can attach or enter the stack',()=>{
    const s=setup('Lightning Greaves');s.aiBattlefield.push(creature('bear',{owner:'ai'}));
    expect(equipActivationError(s,source(s),'ai','bear')).toContain('Phyrexian Revoker');
    const action={...actionFor(s),targetCardId:'bear'};expect(check(s,action).ok).toBe(false);
    const done=act(s,action);expect(done.stack).toEqual([]);expect(done.aiBattlefield[0].attachedTo).toBeUndefined();
  });
  it.each(seats)('refuses cycling from %s hand without revealing or discarding its card',side=>{
    const s=setup('Angel of the Ruins',side),c=source(s,side);
    s[side+'Hand']=[c];s[side+'Battlefield']=s[side+'Battlefield'].filter(x=>x!==c);
    const action={type:'CYCLE_CARD',cardId:c.instanceId,abilityId:handActivatableAbilities(c)[0].id};
    expect(validateCosts(handActivatableAbilities(c)[0],c,s,side).ok).toBe(false);expect(check(s,action,side).ok).toBe(false);
    const done=act(s,action,side);expect(done[side+'Hand']).toEqual([c]);expect(done[side+'ManaPool']).toEqual(s[side+'ManaPool']);expect(done.stack).toEqual([]);
  });
  it.each(seats)('refuses %s graveyard activation until the prohibition ends',side=>{
    const s=setup('Death Tyrant',side),c=source(s,side);
    s[side+'Graveyard']=[c];s[side+'Battlefield']=s[side+'Battlefield'].filter(x=>x!==c);
    const action={type:'ACTIVATE_ABILITY',cardId:c.instanceId,abilityId:graveyardActivatableAbilities(c)[0].id};
    expect(check(s,action,side).ok).toBe(false);expect(act(s,action,side)[side+'ManaPool']).toEqual(s[side+'ManaPool']);
    const unlocked=withoutLock(s);expect(check(unlocked,action,side).ok).toBe(true);
    const paid=act(unlocked,action,side);expect(paid.stack).toHaveLength(1);expect(Object.values(paid[side+'ManaPool']).reduce((n,v)=>n+v,0)).toBe(6);
  });
  it('does not manufacture a priority stop or Practice action for a locked activation',()=>{
    const s=setup();s.aiManaPool={C:1};
    expect(respondableOptions(s,'ai').abilities).toEqual([]);
    expect(generateDummyActions(s).actions.some(a=>a.type==='ACTIVATE_ABILITY'&&a.cardId===source(s).instanceId)).toBe(false);
  });
  it('omits locked mana, activated abilities, and cycling from the AI action lists',()=>{
    const s=setup('Sol Ring');s.playerBattlefield.push(revoker('Mind Stone','ai2',{instanceId:'lock2'}),revoker('Angel of the Ruins','ai3',{instanceId:'lock3'}));
    s.aiBattlefield.push(card('Mind Stone','ai'));s.aiHand=[card('Angel of the Ruins','ai')];
    const prompt=compileGameStatePrompt(s,'jace');
    const mana=prompt.split('-- YOUR AVAILABLE MANA SOURCES')[1].split('-- YOUR ACTIVATABLE ABILITIES')[0];
    expect(mana).toContain('None');expect(mana).not.toContain('Sol Ring');
    const abilities=prompt.split('-- YOUR ACTIVATABLE ABILITIES')[1].split('-- YOUR')[0];
    expect(abilities).toContain('None available');expect(prompt).not.toContain('-- CARDS YOU CAN CYCLE');
  });
});
