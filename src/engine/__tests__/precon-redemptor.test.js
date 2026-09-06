import {describe,it,expect,vi} from 'vitest';
import {preconCard as card,podState,seats,creature} from './precon-helpers';
import {compileAbilities,castExileSelection,castExileCandidates} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {applyMutations,applyCloneOnto} from '../mutations';
import {emitEvent} from '../events';
import {resolveScriptedItem} from '../resolution';
import {viewFor,fromView,swapAction} from '../mirror';
import {linkedCastCard} from '../linkedCastExile';
import {effectiveStats} from '../statics';
import {stripUntilEndOfTurn} from '../temporary';
import {validateAiAction} from '../../services/aiValidation';
import {loadScenario,toScenario} from '../../services/scenario';

vi.mock('../../services/scryfall',()=>({fetchCardDetails:async name=>card(name)}));
const name='Redemptor Dreadnought';
const setup=(side='ai2')=>{const s=podState();s.activePlayer=side;s.priorityPlayer=side;s[side+'Hand']=[card(name,side)];s[side+'Graveyard']=[card('Anger',side)];s[side+'ManaPool']={C:5};return s;};
const cast=(s,side='ai2',exileIds)=>fromView(applyAiAction(viewFor(s,side),swapAction({type:'CAST_SPELL',cardId:side+'_'+name,...(exileIds===undefined?{}:{exileIds})},side,'ai')).state,side);
const enter=s=>{const i=s.stack.at(-1);return applyMutations({...s,stack:s.stack.slice(0,-1)},[],i.controller,{resolvingCard:i.card});};
const source=(s,side='ai2')=>s[side+'Battlefield'].find(c=>c.name===name);
const attack=(s,side='ai2')=>emitEvent(s,{type:'attack',controller:side,subject:source(s,side),payload:{defender:seats.find(w=>w!==side)}}).state;
const resolve=s=>{const r=resolveScriptedItem(s,s.stack.at(-1));expect(r.handled).toBe(true);return r.state;};
const power=(s,side='ai2')=>effectiveStats(s,source(s,side)).power;
const move=(s,id,to)=>applyMutations(s,[{type:'MOVE_CARD',cardId:id,to}],'ai2');

describe('Redemptor Dreadnought optional cast exile and linked attack bonus',()=>{
 it('reads the printed ability-word cost and attack condition',()=>{
  const a=compileAbilities(card(name));expect(a[0]).toMatchObject({kind:'additionalCost',costs:[{kind:'exile',optional:true,linkedToSource:true,count:1}]});expect(a[2]).toMatchObject({kind:'triggered',interveningIf:{kind:'linkedCastCard'},effects:[{kind:'linkedExilePump'}]});
 });
 it.each(seats)('%s pays the optional cost before the spell resolves and gets +2/+2 only when the attack trigger resolves',side=>{
  let s=cast(setup(side),side);expect(s[side+'Graveyard']).toEqual([]);expect(s[side+'Exile'][0].name).toBe('Anger');expect(s[side+'ManaPool'].C).toBe(0);
  const link=s.stack[0].card.exileCostLink;expect(s[side+'Exile'][0].castCostExile).toBe(link);expect(link).toBeTruthy();
  s=enter(s);expect(power(s,side)).toBe(4);s=attack(s,side);expect(s.stack).toHaveLength(1);expect(power(s,side)).toBe(4);
  s=resolve(JSON.parse(JSON.stringify(s)));expect(power(s,side)).toBe(6);expect(effectiveStats(s,source(s,side)).toughness).toBe(6);expect(fromView(viewFor(s,'ai3'),'ai3')).toEqual(s);
  const cleaned={...s,[side+'Battlefield']:s[side+'Battlefield'].map(stripUntilEndOfTurn)};expect(power(cleaned,side)).toBe(4);
 });
 it.each([true,false])('can decline the cost with available creatures (%s)',available=>{
  const s=setup();if(!available)s.ai2Graveyard=[];const waiting=cast(s,'ai2',[]);expect(waiting.stack).toHaveLength(1);expect(waiting.ai2Exile).toEqual([]);
  const done=attack(enter(waiting));expect(done.stack).toEqual([]);expect(power(done)).toBe(4);
 });
 it('offers only creature cards from the caster’s own graveyard',()=>{
  const s=setup();s.ai2Graveyard.push(card('Sol Ring'));s.ai3Graveyard=[card('Sun Titan','ai3')];expect(castExileCandidates(s.ai2Hand[0],s,'ai2').map(c=>c.name)).toEqual(['Anger']);
 });
 it.each(['noncreature','opponent','duplicate','two','missing'])('rejects %s cost selection without spending mana or moving cards',kind=>{
  const s=setup();s.ai2Graveyard.push(card('Sol Ring'),card('Sun Titan'));s.ai3Graveyard=[card('Anger','ai3')];
  const ids={noncreature:['ai2_Sol Ring'],opponent:['ai3_Anger'],duplicate:['ai2_Anger','ai2_Anger'],two:['ai2_Anger','ai2_Sun Titan'],missing:['gone']}[kind];
  const a=swapAction({type:'CAST_SPELL',cardId:'ai2_'+name,exileIds:ids},'ai2','ai');expect(validateAiAction(viewFor(s,'ai2'),a).ok).toBe(false);
  const done=cast(s,'ai2',ids);expect(done.stack).toEqual([]);expect(done.ai2Hand).toEqual(s.ai2Hand);expect(done.ai2Graveyard).toEqual(s.ai2Graveyard);expect(done.ai2ManaPool.C).toBe(5);
 });
 it('cannot pay the exile cost before confirming an affordable cast',()=>{
  const s=setup();s.ai2ManaPool={C:4};const done=cast(s);expect(done.stack).toEqual([]);expect(done.ai2Exile).toEqual([]);expect(done.ai2Graveyard).toEqual(s.ai2Graveyard);
 });
 it('countering the creature spell leaves the paid card exiled and a later declined cast has no old link',()=>{
  let s=cast(setup());s.stack=[{...s.stack[0],countered:true}];s=resolve(s);expect(s.ai2Exile).toHaveLength(1);s=move(s,'ai2_'+name,'hand');s={...s,ai2ManaPool:{C:5}};s=enter(cast(s,'ai2',[]));expect(linkedCastCard(s,source(s))).toBeNull();expect(attack(s).stack).toEqual([]);
 });
 it('uses the current characteristic definition of the exiled creature',()=>{
  const s=setup();s.ai2Graveyard=[card('Uchuulon')];s.ai2Battlefield=[card('Sludge Monster'),card('Spellskite')];
  let next=attack(enter(cast(s)));next=move(next,'ai2_Spellskite','graveyard');next=resolve(next);expect(power(next)).toBe(5);
 });
 it.each(['left','left and returned'])('does nothing if the exiled card %s before resolution',kind=>{
  let s=attack(enter(cast(setup())));s=move(s,'ai2_Anger','hand');if(kind==='left and returned')s=move(s,'ai2_Anger','exile');
  s=resolve(s);expect(power(s)).toBe(4);expect(attack(s).stack).toEqual([]);
 });
 it('a returned source is a new object with no link, and an old attack trigger cannot pump it',()=>{
  let s=attack(enter(cast(setup())));s=move(s,'ai2_'+name,'exile');s=move(s,'ai2_'+name,'battlefield');expect(power(resolve(s))).toBe(4);expect(linkedCastCard(s,source(s))).toBeNull();
 });
 it('countering the attack trigger leaves the link available for a later attack',()=>{
  let s=attack(enter(cast(setup())));s.stack=[{...s.stack[0],countered:true}];s=resolve(s);expect(power(s)).toBe(4);expect(power(resolve(attack(s)))).toBe(6);
 });
 it('different casts keep different exiled cards linked to the correct source',()=>{
  let s=enter(cast(setup()));s={...s,ai3Hand:[card(name,'ai3')],ai3Graveyard:[card('Sun Titan','ai3')],ai3ManaPool:{C:5},activePlayer:'ai3',priorityPlayer:'ai3'};s=enter(cast(s,'ai3'));expect(linkedCastCard(s,source(s)).name).toBe('Anger');expect(linkedCastCard(s,source(s,'ai3')).name).toBe('Sun Titan');
 });
 it('a copied creature does not copy the exile link',()=>{
  const s=enter(cast(setup()));const clone=applyCloneOnto(creature('clone'),source(s),{});expect(clone.exileCostLink).toBeFalsy();
 });
 it('changing controller does not break the linked card or move the bonus to another creature',()=>{
  let s=attack(enter(cast(setup())));s=applyMutations(s,[{type:'GAIN_CONTROL',cardId:'ai2_'+name,controller:'ai3'}],'ai3');s=resolve(s);expect(power(s,'ai3')).toBe(6);
 });
 it('the default cost choice prefers the greatest current power and explicit decline remains possible',()=>{
  const s=setup();s.ai2Graveyard.push(card('Sun Titan'));expect(castExileSelection(s.ai2Hand[0],s,'ai2').ids).toEqual(['ai2_Sun Titan']);expect(castExileSelection(s.ai2Hand[0],s,'ai2',[]).ok).toBe(true);
 });
 it('scenario reload restores the exile link using the source’s new identity',async()=>{
  const s=enter(cast(setup()));const {state:loaded}=await loadScenario(toScenario(s));expect(linkedCastCard(loaded,source(loaded)).name).toBe('Anger');expect(power(resolve(attack(loaded)))).toBe(6);
 });
 it('phasing out a source prevents its pending attack ability from pumping it',()=>{
  const s=attack(enter(cast(setup()))),phased={...s,ai2Battlefield:s.ai2Battlefield.map(c=>({...c,phasedOut:true}))};
  const done=resolve(phased);expect(source(done).tempPower||0).toBe(0);
 });
 it('a creature whose power is negative gives a negative bonus',()=>{
  const s=setup();s.ai2Graveyard=[{...card('Anger'),power:'-1'}];expect(power(resolve(attack(enter(cast(s)))))).toBe(3);
 });
 it('a copy of the attack trigger applies the bonus again without paying the cost again',()=>{
  const s=attack(enter(cast(setup())));s.stack.push({...s.stack[0],instanceId:'copy',isCopy:true});const done=resolve(resolve(s));expect(power(done)).toBe(8);expect(done.ai2Exile).toHaveLength(1);
 });
});
