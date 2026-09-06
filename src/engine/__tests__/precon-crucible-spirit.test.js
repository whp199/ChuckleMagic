import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compileAbilities,manuallyActivatedAbilities} from '../abilities';
import {counterManaShape} from '../counterMana';
import {requestCounterMana,allocateMana} from '../manaAllocation';
import {parseManaCost,solveManaPayment,parseManaRestriction,manaRestrictionAllows} from '../../services/rules';
import {applyMutations} from '../mutations';
import {computeStatics} from '../statics';
import {payManaPool,emptyManaAtBoundary} from '../manaPool';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {toScenario,loadScenario} from '../../services/scenario';
import {generateDummyActions} from '../../services/dummyAi';
import {resolveScriptedItem} from '../resolution';
import {effectiveStats} from '../statics';
vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Crucible of the Spirit Dragon';
const setup=(side='player',amount=4)=>{
 const s=podState();s.activePlayer=side;s.priorityPlayer=side;s.seats[side].kind='human';
 s[side+'Battlefield']=[card(name,side,{counters:{storage:amount},enteredAt:1})];return s;
};
const begin=(s,side='player')=>{const source=s[side+'Battlefield'].find(c=>c.name===name);return requestCounterMana(s,source,compileAbilities(source).find(counterManaShape),side);};
const add=(s,mana,side='player')=>allocateMana(begin(s,side),mana);
const total=p=>['W','U','B','R','G','C'].reduce((n,c)=>n+(p[c]||0),0);
const pay=(s,cost,ctx={},sources=s.playerBattlefield)=>solveManaPayment(parseManaCost(cost),s.playerManaPool,sources,0,{battlefield:s.playerBattlefield,staticsMap:computeStatics(s),...ctx});

describe('Crucible storage mana',()=>{
 it('compiles the printed third ability and offers it for manual activation',()=>{
  const source=card(name),ability=compileAbilities(source)[2];expect(counterManaShape(ability)).toMatchObject({counterType:'storage'});
  expect(manuallyActivatedAbilities(source).map(a=>a.id)).toContain(ability.id);
 });
 it('accepts the older self-name wording in an existing card cache',()=>{
  const s=setup();s.playerBattlefield=s.playerBattlefield.map(c=>({...c,rulesText:c.rulesText.replace('counters from this land','counters from '+name)}));
  expect(add(s,{R:2}).playerBattlefield[0].counters.storage).toBe(2);
 });
 it.each(seats)('%s chooses counters and colors, pays once, and does not use the stack',side=>{
  const s=begin(setup(side),side);expect(s[side+'Battlefield'][0].tapped).toBeFalsy();expect(s[side+'Battlefield'][0].counters.storage).toBe(4);
  const next=allocateMana(s,{R:1,G:2});expect(next.pendingManaAllocation).toBeNull();expect(next.stack).toHaveLength(0);
  expect(next[side+'Battlefield'][0]).toMatchObject({tapped:true,counters:{storage:1}});expect(next[side+'ManaPool']).toMatchObject({R:1,G:2});
  expect(next[side+'ManaPool'].lots[0].restriction.dragonSpellsOrAbilities).toBe(true);
 });
 it.each([{R:5},{C:1},{R:-1},{R:1.5},{R:NaN},{R:Infinity}])('rejects invalid allocation %j without spending counters',mana=>{
  const s=begin(setup());expect(allocateMana(s,mana)).toBe(s);
 });
 it('X=0 is legal, taps the land, and adds no mana',()=>{
  const next=add(setup('player',0),{});expect(next.playerBattlefield[0].tapped).toBe(true);expect(total(next.playerManaPool)).toBe(0);expect(next.playerManaPool.lots).toBeUndefined();
 });
 it('can leave any number of counters and revalidates the live amount',()=>{
  const s=begin(setup()),less={...s,playerBattlefield:s.playerBattlefield.map(c=>({...c,counters:{storage:1}}))};
  expect(allocateMana(less,{R:2})).toBe(less);expect(allocateMana(less,{U:1}).playerBattlefield[0].counters.storage).toBe(0);
 });
 it('rejects a departed or re-entered source and an activation lock',()=>{
  const s=begin(setup());for(const board of [[],s.playerBattlefield.map(c=>({...c,enteredAt:2})),s.playerBattlefield.map(c=>({...c,activationLocked:true}))]){
   const next={...s,playerBattlefield:board};expect(allocateMana(next,{R:1})).toBe(next);
  }
 });
 it('rejects tapped, phased, and summoning-sick creature sources',()=>{
  for(const extra of [{tapped:true},{phasedOut:true},{typeLine:'Land Creature — Dragon',summoningSickness:true}]){
   const s=setup();s.playerBattlefield=s.playerBattlefield.map(c=>({...c,...extra}));expect(begin(s)).toBe(s);
  }
 });
 it('preserves the pending choice and restricted pool through JSON and every seat view',()=>{
  const pending=JSON.parse(JSON.stringify(begin(setup()))),done=allocateMana(pending,{B:2});
  for(const side of seats){expect(fromView(viewFor(pending,side),side)).toEqual(pending);expect(fromView(viewFor(done,side),side)).toEqual(done);}
 });
 it('keeps restrictions after the source leaves and after completed-board scenario reload',async()=>{
  let s=add(setup(),{R:2});s=applyMutations(s,[{type:'MOVE_CARD',cardId:s.playerBattlefield[0].instanceId,to:'graveyard'}],'player');
  const loaded=(await loadScenario(toScenario(s))).state;expect(loaded.playerManaPool.lots[0].restriction.dragonSpellsOrAbilities).toBe(true);
  expect(pay(loaded,'{R}',{spell:card('Chaos Warp')}).ok).toBe(false);
  expect(total(emptyManaAtBoundary(loaded.playerManaPool,0))).toBe(0);
 });
 it.each(seats)('%s AI action removes the requested counters and adds the requested combination',side=>{
  const s=setup(side);s.seats[side].kind='ai';const source=s[side+'Battlefield'][0],ability=compileAbilities(source).find(counterManaShape);
  const next=fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id,xValue:3,manaColors:'RRG'},side,'ai')).state,side);
  expect(next.stack).toHaveLength(0);expect(next[side+'ManaPool']).toMatchObject({R:2,G:1});expect(next[side+'Battlefield'][0].counters.storage).toBe(1);
 });
});

describe('Crucible actual casts and activations',()=>{
 it('stores a counter through the normal activated-ability stack',()=>{
  const s=setup('ai2',0);s.seats.ai2.kind='ai';s.ai2ManaPool={C:1};const source=s.ai2Battlefield[0],ability=compileAbilities(source)[1];
  let next=fromView(applyAiAction(viewFor(s,'ai2'),swapAction({type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id},'ai2','ai')).state,'ai2');
  expect(next.ai2Battlefield[0].counters.storage).toBe(0);expect(next.stack).toHaveLength(1);
  const r=resolveScriptedItem(next,next.stack.at(-1));expect(r.handled).toBe(true);next=r.state;expect(next.ai2Battlefield[0].counters.storage).toBe(1);expect(total(next.ai2ManaPool)).toBe(0);
 });
 it.each(seats)('%s pays for a Dragon activated ability with the stored mana',side=>{
  let s=add(setup(side),{R:2},side);s.seats[side].kind='ai';const dragon=card('Steel Hellkite',side);s[side+'Battlefield'].push(dragon);
  const ability=compileAbilities(dragon).find(a=>a.kind==='activated'&&a.effectText.includes('+1/+0'));
  expect(ability).toBeTruthy();s=fromView(applyAiAction(viewFor(s,side),swapAction({type:'ACTIVATE_ABILITY',cardId:dragon.instanceId,abilityId:ability.id},side,'ai')).state,side);
  expect(s.stack).toHaveLength(1);expect(total(s[side+'ManaPool'])).toBe(0);
  const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);expect(effectiveStats(r.state,r.state[side+'Battlefield'].find(c=>c.instanceId===dragon.instanceId)).power).toBe(6);
 });
 it('Practice Mode spends counters then casts a Dragon instead of passing away the mana',()=>{
  let s=setup('ai',6);s.seats.ai.kind='ai';s.aiHand=[card('Steel Hellkite','ai')];s.aiLibrary=[card('Forest','ai')];
  const plan=generateDummyActions(s);expect(plan.actions.slice(0,2).map(a=>a.type)).toEqual(['ACTIVATE_ABILITY','CAST_SPELL']);expect(plan.actions[0].xValue).toBe(6);
  s=applyAiAction(s,plan.actions[0]).state;s=applyAiAction(s,plan.actions[1]).state;
  expect(s.stack.at(-1).card.name).toBe('Steel Hellkite');expect(total(s.aiManaPool)).toBe(0);expect(s.aiBattlefield[0].counters.storage).toBe(0);
 });
});

describe('Dragon mana restrictions',()=>{
 it('recognizes the complete printed restriction',()=>{
  const restriction=parseManaRestriction(card(name).rulesText);expect(restriction.dragonSpellsOrAbilities).toBe(true);expect(restriction.unreadable).toBeUndefined();
 });
 it('allows Dragon spells, including noncreature kindred and changeling spells',()=>{
  const s=add(setup(),{R:4});
  for(const spell of [card('Bogardan Hellkite'),{typeLine:'Kindred Instant — Dragon'},{typeLine:'Creature — Shapeshifter',keywords:['Changeling']}])expect(pay(s,'{2}{R}{R}',{spell}).ok).toBe(true);
 });
 it('refuses other spells, taxes, and triggered-ability payments',()=>{
  const s=add(setup(),{R:4});expect(pay(s,'{R}').ok).toBe(false);expect(pay(s,'{R}',{spell:card('Chaos Warp')}).ok).toBe(false);
  expect(pay(s,'{1}',{triggerSource:card('Bogardan Hellkite')}).ok).toBe(false);
 });
 it('pays activated abilities of live Dragons but not Dragon cards in other zones',()=>{
  const s=add(setup(),{R:3}),dragon=card('Steel Hellkite','player');s.playerBattlefield=[...s.playerBattlefield,dragon];
  expect(pay(s,'{2}',{abilitySource:dragon}).ok).toBe(true);
  const absent={...s,playerBattlefield:[]};expect(pay(absent,'{2}',{abilitySource:dragon}).ok).toBe(false);
 });
 it('reads the current permanent rather than a stale Dragon snapshot',()=>{
  const s=add(setup(),{R:3}),dragon=card('Steel Hellkite','player');s.playerBattlefield=[...s.playerBattlefield,{...dragon,typeLine:'Artifact Creature — Frog'}];
  expect(pay(s,'{2}',{abilitySource:dragon}).ok).toBe(false);
 });
 it('consumes the correct restricted lot and preserves ordinary mana',()=>{
  const s=add(setup(),{R:3});s.playerManaPool={...s.playerManaPool,G:1};
  const p=pay(s,'{2}{R}',{spell:card('Bogardan Hellkite')});expect(p.ok).toBe(true);
  const next=payManaPool(s.playerManaPool,p);expect(total(next)).toBe(1);expect(next.R).toBe(0);expect(next.G).toBe(1);expect(next.lots).toBeUndefined();
 });
 it('funds a Dragon mana ability while paying for a non-Dragon spell',()=>{
  const s=add(setup(),{R:1}),filter={instanceId:'dragon-filter',name:'Dragon filter fixture',typeLine:'Creature — Dragon',rulesText:'{1}, {T}: Add {U}{U}.'};
  s.playerBattlefield=[...s.playerBattlefield,filter];
  const p=pay(s,'{U}{U}',{spell:{typeLine:'Instant'}});expect(p.ok).toBe(true);expect(p.tapPlan.map(c=>c.instanceId)).toEqual(['dragon-filter']);expect(total(payManaPool(s.playerManaPool,p))).toBe(0);
 });
 it('does not fund a non-Dragon mana ability or launder a leftover restricted unit',()=>{
  const s=add(setup(),{R:2}),filter={instanceId:'filter',name:'Filter fixture',typeLine:'Artifact',rulesText:'{1}, {T}: Add {U}{U}.'};s.playerBattlefield=[...s.playerBattlefield,filter];
  expect(pay(s,'{U}{U}',{spell:{typeLine:'Instant'}}).ok).toBe(false);
  s.playerBattlefield=s.playerBattlefield.map(c=>c.instanceId==='filter'?{...c,typeLine:'Artifact Creature — Dragon'}:c);
  expect(pay(s,'{1}{U}{U}',{spell:{typeLine:'Instant'}}).ok).toBe(false);
  const p=pay(s,'{U}{U}',{spell:{typeLine:'Instant'}});expect(p.ok).toBe(true);const pool=payManaPool(s.playerManaPool,p);expect(pool.R).toBe(1);expect(pool.lots[0].mana.R).toBe(1);
 });
 it('allows granted abilities of a Dragon and preserves the spell-only restriction on other mana',()=>{
  const s=setup(),dragon={...card('Steel Hellkite','player'),rulesText:'{2}: Draw a card.'};s.playerBattlefield=[dragon];
  expect(manaRestrictionAllows({dragonSpellsOrAbilities:true},null,null,{abilitySource:dragon,battlefield:s.playerBattlefield})).toBe(true);
  expect(manaRestrictionAllows({spellOnly:true},null,null,{abilitySource:dragon,battlefield:s.playerBattlefield})).toBe(false);
 });
});

describe('storage mana replacement and triggered additions',()=>{
 it('offers a triggered mana echo only in a type actually produced, without the original restriction',()=>{
  const s=setup();s.playerBattlefield.push({instanceId:'echo',name:'Mana echo fixture',typeLine:'Enchantment',rulesText:'Whenever you tap a land for mana, add one mana of any type that land produced.'});
  const next=add(s,{U:1,R:1});expect(next.pendingManaAllocation).toMatchObject({amount:1,allowedColors:['U','R']});
  expect(allocateMana(next,{G:1})).toBe(next);const done=allocateMana(next,{U:1});expect(done.playerManaPool).toMatchObject({U:2,R:1});expect(done.playerManaPool.lots[0].mana).toEqual({U:1,R:1});expect(pay(done,'{U}').ok).toBe(true);
 });
 it('scales the mana without removing extra counters and keeps the restriction',()=>{
  const s=setup();s.playerBattlefield.push({instanceId:'multiplier',name:'Mana multiplier fixture',typeLine:'Enchantment',rulesText:'If you tap a permanent for mana, it produces twice as much of that mana instead.'});
  const next=add(s,{R:1,G:1});expect(next.playerBattlefield[0].counters.storage).toBe(2);expect(next.playerManaPool).toMatchObject({R:2,G:2});expect(next.playerManaPool.lots[0].mana).toMatchObject({R:2,G:2});
 });
 it('adds separate unrestricted Aura mana after the restricted production',()=>{
  const s=setup();s.playerBattlefield.push({instanceId:'growth',name:'Growth fixture',typeLine:'Enchantment — Aura',attachedTo:s.playerBattlefield[0].instanceId,rulesText:'Enchant land\nWhenever enchanted land is tapped for mana, its controller adds an additional {G}.'});
  const next=add(s,{R:2});expect(next.playerManaPool).toMatchObject({R:2,G:1});expect(next.playerManaPool.lots[0].mana).toEqual({R:2});expect(pay(next,'{G}').ok).toBe(true);
 });
});
