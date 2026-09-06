import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,parseTokenSpec,stackedEffectRequired} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {resolveScriptedItem} from '../resolution';
import {applyMutations,enterBattlefield} from '../mutations';
import {viewFor,fromView,swapAction} from '../mirror';
import {validateAiAction} from '../../services/aiValidation';
import {validateCosts} from '../abilityCosts';
import {generateDummyActions} from '../../services/dummyAi';
import {hasKeyword} from '../../services/rules';

const name='Defenders of Humanity';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Battlefield']=[card(name,side)];s[side+'ManaPool']={C:12,W:2};return s;};
const ability=c=>compileAbilities(c).find(a=>a.kind==='activated');
const action=(s,side,xValue)=>({type:'ACTIVATE_ABILITY',cardId:side+'_'+name,abilityId:ability(s[side+'Battlefield'][0]).id,xValue});
const act=(s,side='ai2',x=3)=>fromView(applyAiAction(viewFor(s,side),swapAction(action(s,side,x),side,'ai')).state,side);
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const tokens=(s,side='ai2')=>s[side+'Battlefield'].filter(c=>c.isToken);
const entry=(x=2,side='ai2')=>{const s=setup(side);s[side+'Battlefield']=[];return enterBattlefield(s,card(name,side,{xValue:x}),side,{castEntry:true});};

describe('Defenders of Humanity binds independent X values and enforces activation restrictions',()=>{
 it('classifies both printed abilities, keeping own-turn timing distinct from sorcery speed',()=>{
  const [etb,act]=compileAbilities(card(name));expect(etb.effects[0]).toMatchObject({kind:'token',amount:'X',xFrom:{kind:'entryX'}});
  expect(stackedEffectRequired(etb)).toBe(true);expect(act).toMatchObject({timing:'instant',activationTurn:'own',activationCondition:{kind:'noCreatures'}});
  expect(act.effects).toHaveLength(1);expect(act.effects[0].xFrom.kind).toBe('activationX');
 });
 it.each(seats)('%s exiles the source and pays X+2+W at activation, then creates X vigilant 2/2s',side=>{
  const paid=act(setup(side),side,3);expect(paid.stack).toHaveLength(1);expect(paid.stack[0].xValue).toBe(3);expect(paid[side+'Exile'][0].name).toBe(name);
  expect(paid[side+'Battlefield']).toEqual([]);expect(Object.values(paid[side+'ManaPool']).reduce((n,x)=>n+x,0)).toBe(8);
  const done=resolve(JSON.parse(JSON.stringify(paid)));expect(tokens(done,side)).toHaveLength(3);
  for(const t of tokens(done,side)){expect(t).toMatchObject({typeLine:'Token Creature — Astartes Warrior',power:2,toughness:2,color:'white',owner:side});expect(hasKeyword(t,'vigilance')).toBe(true);}
  expect(fromView(viewFor(done,'ai3'),'ai3')).toEqual(done);
 });
 it.each(['beginCombat','end','upkeep'])('can activate during its controller’s %s with a spell on the stack',phase=>{
  const s=setup();s.currentPhase=phase;s.stack=[{instanceId:'existing',controller:'ai3',card:card('Beast Within','ai3')}];
  const done=act(s);expect(done.stack).toHaveLength(2);expect(done.ai2Exile).toHaveLength(1);
 });
 it.each(['creature','animated artifact','other turn','phased source','source left','unaffordable'])('refuses %s without charging or exiling anything',reason=>{
  let s=setup();
  if(reason==='creature')s.ai2Battlefield.push(creature('bear'));
  if(reason==='animated artifact')s.ai2Battlefield.push(card('Sol Ring','ai2',{typeLine:'Artifact Creature — Golem',power:'3',toughness:'3'}));
  if(reason==='other turn')s.activePlayer='ai3';
  if(reason==='phased source')s.ai2Battlefield[0].phasedOut=true;
  const a=action(s,'ai2',reason==='unaffordable'?30:2);
  if(reason==='source left'){s.ai2Exile=s.ai2Battlefield;s.ai2Battlefield=[];}
  const done=fromView(applyAiAction(viewFor(s,'ai2'),swapAction(a,'ai2','ai')).state,'ai2');
  expect(done.stack).toEqual([]);expect(done.ai2Battlefield).toEqual(s.ai2Battlefield);expect(done.ai2Exile).toEqual(s.ai2Exile);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('phased-out creatures and opposing creatures do not prevent activation',()=>{
  const s=setup();s.ai2Battlefield.push(creature('phased',{phasedOut:true}));s.ai3Battlefield=[creature('opponent')];expect(act(s).stack).toHaveLength(1);
 });
 it('the no-creatures condition uses the effective type of an animated permanent',()=>{
  const s=setup();s.ai2Battlefield.push(card('Sol Ring'));
  const next=applyMutations(s,[{type:'ANIMATE_PERMANENT',cardIds:['ai2_Sol Ring'],power:3,toughness:3,subtypes:['Golem']}],'ai2');
  expect(validateCosts(ability(next.ai2Battlefield[0]),next.ai2Battlefield[0],next,'ai2').ok).toBe(false);
 });
 it.each([-1,1.5,NaN])('rejects invalid activation X %s',x=>{
  const s=setup(),a=swapAction(action(s,'ai2',x),'ai2','ai');expect(validateAiAction(viewFor(s,'ai2'),a).ok).toBe(false);expect(act(s,'ai2',x).stack).toEqual([]);
 });
 it('X=0 still pays and exiles, resolves without tokens, and never invokes a fallback',()=>{
  const s=resolve(act(setup(),'ai2',0));expect(tokens(s)).toEqual([]);expect(s.ai2Exile).toHaveLength(1);expect(Object.values(s.ai2ManaPool).reduce((n,x)=>n+x,0)).toBe(11);expect(s.stack).toEqual([]);
 });
 it('entry uses the paid cast X and creates nothing before its trigger resolves',()=>{
  const s=entry(4);expect(s.stack).toHaveLength(1);expect(tokens(s)).toEqual([]);expect(tokens(resolve(s))).toHaveLength(4);
 });
 it('can pay a different X in response to its own entry trigger; both abilities resolve after the source leaves',()=>{
  let s=entry(2);s=act(s,'ai2',4);expect(s.stack).toHaveLength(2);s=resolve(s);expect(tokens(s)).toHaveLength(4);s=resolve(s);expect(tokens(s)).toHaveLength(6);
 });
 it('gaining a creature after activation does not counter or condition the effect',()=>{
  const s=act(setup());const changed={...s,ai2Battlefield:[creature('new creature')]};expect(tokens(resolve(changed))).toHaveLength(3);
 });
 it('countering an activation does not refund mana or return the exiled source',()=>{
  const s=act(setup());s.stack=[{...s.stack[0],countered:true}];const done=resolve(s);expect(tokens(done)).toEqual([]);expect(done.ai2Exile).toHaveLength(1);expect(done.ai2ManaPool).toEqual(s.ai2ManaPool);
 });
 it('countering the entry trigger creates no tokens',()=>{
  const s=entry(3);s.stack=[{...s.stack[0],countered:true}];expect(tokens(resolve(s))).toEqual([]);
 });
 it('a returned enchantment has X=0, while the old entry trigger retains its own X',()=>{
  let s=entry(3);s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_'+name,to:'exile'},{type:'MOVE_CARD',cardId:'ai2_'+name,to:'battlefield'}],'ai2');
  expect(s.stack).toHaveLength(2);s=resolve(s);expect(tokens(s)).toEqual([]);expect(tokens(resolve(s))).toHaveLength(3);
 });
 it('an ordinary noncast entry ignores stale cast metadata',()=>{
  const s=setup();s.ai2Battlefield=[];const waiting=enterBattlefield(s,card(name,'ai2',{xValue:9,entryX:9}),'ai2');expect(tokens(resolve(waiting))).toEqual([]);
 });
 it('a copied entry ability retains X and its original controller',()=>{
  const s=entry(2);s.stack.push({...s.stack[0],instanceId:'copied trigger',isCopy:true});expect(tokens(resolve(resolve(s)))).toHaveLength(4);
 });
 it('unbound or compound X-token text remains unclaimed',()=>{
  expect(parseTokenSpec('Create X 2/2 white Warrior creature tokens')).toBeNull();
  const c={name:'Unbound',manaCost:'{2}',rulesText:'When this enchantment enters, create X 2/2 white Warrior creature tokens.'};expect(compileAbilities(c)[0].effects[0].kind).toBe('unparsed');
 });
 it('Practice Mode chooses a positive affordable X instead of exiling for zero tokens',()=>{
  const s=setup('ai');const a=generateDummyActions(s).actions.find(a=>a.type==='ACTIVATE_ABILITY');expect(a?.xValue).toBeGreaterThan(0);expect(validateAiAction(s,a).ok).toBe(true);expect(tokens(resolve(applyAiAction(s,a).state),'ai').length).toBe(a.xValue);
 });
 it('Practice Mode casts the enchantment with paid X, then its entry trigger creates that many tokens',()=>{
  const s=setup('ai');s.aiHand=s.aiBattlefield;s.aiBattlefield=[];
  const a=generateDummyActions(s).actions.find(a=>a.type==='CAST_SPELL');expect(a?.xValue).toBe(11);
  let next=applyAiAction(s,a).state;expect(next.stack[0].card.xValue).toBe(11);
  // The normal permanent fallback enters a resolved enchantment after its
  // spell body; this is the same applier used by the table's resolution.
  const item=next.stack.at(-1);next=applyMutations({...next,stack:[]},[],item.controller,{resolvingCard:item.card});
  expect(next.aiBattlefield[0].entryX).toBe(11);expect(tokens(resolve(next),'ai')).toHaveLength(11);
 });
 it('Practice Mode holds the card and activation when it can only afford X=0',()=>{
  const s=setup('ai');s.aiManaPool={C:2,W:1};expect(generateDummyActions(s).actions.some(a=>a.type==='ACTIVATE_ABILITY')).toBe(false);
  const hand={...s,aiHand:s.aiBattlefield,aiBattlefield:[]};expect(generateDummyActions(hand).actions.some(a=>a.type==='CAST_SPELL')).toBe(false);
 });
 it('the shared own-turn gate also handles an independent activation-timing sentence',()=>{
  const s=setup(),c={...s.ai2Battlefield[0],rulesText:'{1}: Draw a card. Activate only during your turn.'},a=ability(c);
  expect(a).toMatchObject({timing:'instant',activationTurn:'own'});expect(a.effects).toHaveLength(1);
  expect(validateCosts(a,c,{...s,currentPhase:'end'},'ai2').ok).toBe(true);expect(validateCosts(a,c,{...s,activePlayer:'ai3'},'ai2').ok).toBe(false);
 });
});
