import { describe, expect, it } from 'vitest';
import fixture from './fixtures/edhrec-pump-grants.json';
import { compileAbilities, compiledSpellTargetSpec, toMutations } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { enterBattlefield } from '../mutations';
import { computeStatics, effectiveStats, costAdjustmentFor, hasCostModifier } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { fourSeatState, perm, bear, spellItem, abilityItem, triggerItem } from './deckd.fixture';
const card=(name,seat='ai2',over={})=>({...fixture.cards.find(c=>c.name===name),instanceId:seat+'_'+name,owner:seat,...over});
const keyword=(state,id,word)=>hasKeywordWithStatics(state.ai2Battlefield.find(c=>c.instanceId===id),word,computeStatics(state));
const resolve=(state,item)=>{const r=resolveScriptedItem({...state,stack:[item]},item,{});expect(r.handled).toBe(true);return r.state;};
const trigger=source=>compileAbilities(source).find(a=>a.kind==='triggered');

describe('counted and paid-X pump with keywords',()=>{
  it('Craterhoof counts creatures at resolution, includes tokens and excludes phased-out cards and other seats',()=>{
    const hoof=card('Craterhoof Behemoth'),one=bear('ai2','one'),token=bear('ai2','token',{isToken:true}),phased=bear('ai2','phased',{phasedOut:true});
    const state=fourSeatState({ai2Battlefield:[hoof,one,token,phased],aiBattlefield:[bear('ai')],ai3Battlefield:[bear('ai3')]});
    const after=resolve(state,triggerItem(hoof,trigger(hoof),'ai2','etb'));
    for(const c of [hoof,one,token]){expect(effectiveStats(after,after.ai2Battlefield.find(x=>x.instanceId===c.instanceId)).power).toBe(Number(c.power)+3);expect(keyword(after,c.instanceId,'trample')).toBe(true);}
    expect(keyword(after,phased.instanceId,'trample')).toBe(false);
    expect(after.aiBattlefield).toEqual(state.aiBattlefield);
    const late=bear('ai2','late');const later={...after,ai2Battlefield:[...after.ai2Battlefield.filter(c=>c.instanceId!==token.instanceId),late]};
    expect(effectiveStats(later,later.ai2Battlefield.find(c=>c.instanceId===one.instanceId)).power).toBe(5);
    expect(keyword(later,late.instanceId,'trample')).toBe(false);
  });
  it('Craterhoof can leave before its trigger resolves; the remaining creatures are still pumped',()=>{
    const hoof=card('Craterhoof Behemoth'),one=bear('ai2','one');
    const after=resolve(fourSeatState({ai2Battlefield:[one]}),triggerItem(hoof,trigger(hoof),'ai2','etb'));
    expect(effectiveStats(after,after.ai2Battlefield[0]).power).toBe(3);expect(keyword(after,one.instanceId,'trample')).toBe(true);
  });
  for(const xValue of [0,3])it(`Tyvar's Stand X=${xValue} buffs only its own target and grants both protections`,()=>{
    const stand=card("Tyvar's Stand",'ai2',{xValue}),one=bear('ai2','one');
    expect(compiledSpellTargetSpec(stand).ownSideOnly).toBe(true);
    const after=resolve(fourSeatState({ai2Battlefield:[one]}),spellItem(stand,'ai2',{targetCardId:one.instanceId}));
    expect(effectiveStats(after,after.ai2Battlefield[0]).power).toBe(2+xValue);
    for(const k of ['hexproof','indestructible'])expect(keyword(after,one.instanceId,k)).toBe(true);
  });
  for(const xValue of [0,4])it(`Kessig Wolf Run uses activation X=${xValue}, including trample at zero`,()=>{
    const run=card('Kessig Wolf Run','ai2',{xValue:99}),one=bear('ai2','one'),ability=compileAbilities(run).find(a=>a.kind==='activated');
    const after=resolve(fourSeatState({ai2Battlefield:[run,one]}),abilityItem(run,ability,'ai2',{xValue,targetCardId:one.instanceId}));
    expect(effectiveStats(after,after.ai2Battlefield[1])).toMatchObject({power:2+xValue,toughness:2});
    expect(keyword(after,one.instanceId,'trample')).toBe(true);
  });
  it('an unbound X or unknown keyword refuses instead of charging for a partial pump',()=>{
    const run=card('Kessig Wolf Run');const ability=compileAbilities(run).find(a=>a.kind==='activated');
    expect(toMutations(ability,{sourceCard:run,state:fourSeatState(),controller:'ai2',targetId:'ai2_one'})).toEqual([]);
    const bad=card("Tyvar's Stand",'ai2',{rulesText:'Target creature gets +X/+X and gains imaginary ability until end of turn.'});
    expect(compileAbilities(bad).some(a=>a.effects.some(e=>e.kind==='unparsed'))).toBe(true);
  });
  it('real entry stacks Craterhoof before the pump occurs',()=>{
    const hoof=card('Craterhoof Behemoth'),one=bear('ai2','one');
    const after=enterBattlefield(fourSeatState({ai2Battlefield:[one]}),hoof,'ai2',{});
    expect(after.stack.some(i=>i.card.originalCard?.name===hoof.name)).toBe(true);
    expect(effectiveStats(after,after.ai2Battlefield[0]).power).toBe(2);
  });
});

describe('Goreclaw power threshold',()=>{
  it('attack resolution reads current power and grants only to qualifying creatures',()=>{
    const source=card('Goreclaw, Terror of Qal Sisma'),big=bear('ai2','big',{counters:{'+1/+1':2}}),small=bear('ai2','small');
    const after=resolve(fourSeatState({ai2Battlefield:[source,big,small]}),triggerItem(source,trigger(source),'ai2','attack'));
    expect(effectiveStats(after,after.ai2Battlefield[0]).power).toBe(5);
    expect(effectiveStats(after,after.ai2Battlefield[1]).power).toBe(5);
    expect(keyword(after,big.instanceId,'trample')).toBe(true);expect(keyword(after,small.instanceId,'trample')).toBe(false);
  });
  it('discounts only its controller’s qualifying creature spells; battlefield boosts do not affect a card in hand',()=>{
    const source=card('Goreclaw, Terror of Qal Sisma'),hoof=card('Craterhoof Behemoth'),small=bear('ai2','small');
    const state=fourSeatState({ai2Battlefield:[source,perm('ai2','anthem','Anthem','Enchantment',{rulesText:'Creatures you control get +3/+3.'})]});
    expect(hasCostModifier(source)).toBe(true);
    expect(costAdjustmentFor(hoof,state,'ai2')).toBe(-2);expect(costAdjustmentFor(hoof,state,'ai3')).toBe(0);
    expect(costAdjustmentFor(small,state,'ai2')).toBe(0);
    expect(costAdjustmentFor({...hoof,typeLine:'Artifact'},state,'ai2')).toBe(0);
    expect(costAdjustmentFor(hoof,{...state,ai2Battlefield:[{...source,phasedOut:true}]},'ai2')).toBe(0);
  });
  it('uses characteristic-defined power in hand and adds multiple applicable reductions',()=>{
    const source=card('Goreclaw, Terror of Qal Sisma'),second={...source,instanceId:'ai2_other'};
    const state=fourSeatState({ai2Battlefield:[source,second,bear('ai2','one'),bear('ai2','two')]});
    const cda=bear('ai2','cda',{power:'*',rulesText:"This creature's power is equal to the number of creatures you control."});
    expect(costAdjustmentFor(cda,state,'ai2')).toBe(-4);
  });
});
