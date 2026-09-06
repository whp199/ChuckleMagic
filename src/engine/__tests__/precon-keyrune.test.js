import {describe,it,expect} from 'vitest';
import {preconCard as card,podState,seats} from './precon-helpers';
import {compileAbilities,toMutations} from '../abilities';
import {applyAiAction} from '../aiExecutor';
import {viewFor,fromView,swapAction} from '../mirror';
import {resolveScriptedItem} from '../resolution';
import {applyMutations} from '../mutations';
import {stripUntilEndOfTurn} from '../temporary';
import {cardColors,canTarget} from '../targeting';
import {creatureTypeNames} from '../creatureTypeEffects';
import {tokenCopySpec} from '../tokens';
import {blockPairError} from '../../services/combat';
import {canDeclareAttacker} from '../../services/rules';
const animate=(side='ai2',over={})=>{
  const s=podState();s[side+'Battlefield']=[card('Dimir Keyrune',side,over)];s[side+'ManaPool']={U:1,B:1};s.priorityPlayer=side;
  const source=s[side+'Battlefield'][0],ability=compileAbilities(source).find(a=>a.effects.some(e=>e.kind==='animateSelf'));
  expect(ability).toBeTruthy();const action={type:'ACTIVATE_ABILITY',cardId:source.instanceId,abilityId:ability.id};
  const pending=fromView(applyAiAction(viewFor(s,side),swapAction(action,side,'ai')).state,side);
  expect(pending.stack).toHaveLength(1);expect(pending[side+'Battlefield'][0].typeLine).toBe('Artifact');
  expect(pending[side+'ManaPool']).toMatchObject({U:0,B:0});return resolveScriptedItem(pending,pending.stack[0]).state;
};
describe('Dimir Keyrune and shared animation characteristics',()=>{
  it.each(seats)('%s pays UB and becomes an unblockable blue and black Horror artifact creature',side=>{
    const s=animate(side),c=s[side+'Battlefield'][0];expect(c.typeLine).toBe('Artifact Creature — Horror');
    expect(c.power).toBe(2);expect(c.toughness).toBe(2);expect([...cardColors(c)]).toEqual(['blue','black']);
    expect(creatureTypeNames(c)).toEqual(['Horror']);expect(canDeclareAttacker(c).ok).toBe(true);
    expect(blockPairError(c,card('Anger','ai3'))).toMatch(/can't be blocked/i);
    expect(compileAbilities(c).some(a=>a.kind==='mana')).toBe(true);
  });
  it('an artifact cast this turn cannot attack after animation',()=>{
    const c=animate('ai2',{summoningSickness:true}).ai2Battlefield[0];expect(canDeclareAttacker(c).ok).toBe(false);
  });
  it('animation colors affect protection and black-creature blocking',()=>{
    const c=animate().ai2Battlefield[0];expect(canTarget(c,'ai2',card('Anger','ai3',{tempProtection:['blue']}),'ai3')).toBe(false);
    const blackBlocker={...c,typeLine:'Creature — Horror'};
    expect(blockPairError(card('Anger','ai3',{fear:true}),blackBlocker)).toBeNull();
  });
  it('cleanup restores the colorless mana rock and removes Horror, power, and unblockable',()=>{
    const c=stripUntilEndOfTurn(animate().ai2Battlefield[0]);expect(c.typeLine).toBe('Artifact');expect(cardColors(c).size).toBe(0);
    expect(c.power).toBeUndefined();expect(c.toughness).toBeUndefined();expect(c.unblockable).toBeUndefined();expect(c.tempColors).toBeUndefined();
  });
  it('a copied animated Keyrune is a colorless unanimated artifact with its printed abilities',()=>{
    const copy=tokenCopySpec(animate().ai2Battlefield[0],{controller:'ai3',amount:1});expect(copy.typeLine).toBe('Token Artifact');
    expect(copy.power).toBeNull();expect(cardColors(copy).size).toBe(0);expect(copy.flags).toBeUndefined();
  });
  it('a new battlefield object loses the prior animation immediately',()=>{
    let s=animate();s=applyMutations(s,[{type:'MOVE_CARD',cardId:'ai2_Dimir Keyrune',to:'graveyard'},{type:'MOVE_CARD',cardId:'ai2_Dimir Keyrune',to:'battlefield',controller:'ai2'}],'ai2');
    expect(s.ai2Battlefield[0].typeLine).toBe('Artifact');expect(cardColors(s.ai2Battlefield[0]).size).toBe(0);
  });
  it('a colored land animation preserves land types and records its creature subtype after the separator',()=>{
    const c={name:'Animated test land',instanceId:'land',typeLine:'Land — Forest',rulesText:'{U}{B}: This land becomes a 3/2 blue and black Elemental creature until end of turn. It\'s still a land.'};
    const ability=compileAbilities(c).find(a=>a.kind==='activated');const s=podState();s.ai2Battlefield=[c];
    const next=applyMutations(s,toMutations(ability,{controller:'ai2',sourceCard:c,state:s}),'ai2');
    expect(next.ai2Battlefield[0].typeLine).toBe('Land Creature — Forest Elemental');expect(creatureTypeNames(next.ai2Battlefield[0])).toContain('Elemental');
    expect([...cardColors(next.ai2Battlefield[0])]).toEqual(['blue','black']);
  });
});
