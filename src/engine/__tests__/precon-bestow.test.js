import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { effectiveStats } from '../statics';
import { bestowCard } from '../bestow';
import { tokenCopySpec } from '../tokens';
import { bestowCostOf } from '../abilities';
import { viewFor, fromView, swapAction } from '../mirror';

const setup = (side = 'ai') => {
  const s = podState(); s.activePlayer = side; s.priorityPlayer = side;
  s[`${side}Hand`] = [card('Nighthowler', side)]; s[`${side}Battlefield`] = [card('Anger', side)];
  s[`${side}ManaPool`] = { C: 2, B: 2 };
  s.ai3Graveyard = [card('Spellskite','ai3'),card('Woe Strider','ai3')];
  return s;
};
const cast = (s, side = 'ai', fields = {}) => fromView(applyAiAction(viewFor(s, side), swapAction({
  type: 'CAST_SPELL', cardId: `${side}_Nighthowler`, bestow: true, targetCardId: `${side}_Anger`, ...fields
}, side, 'ai')).state, side);
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
const howler = (s, side = 'ai') => s[`${side}Battlefield`].find(c => c.name === 'Nighthowler');

describe('Nighthowler bestow', () => {
  it.each(seats)('%s pays 2BB and resolves as an Aura enhancing its creature', side => {
    const paid = cast(setup(side), side);
    expect(paid.stack).toHaveLength(1); expect(paid.stack[0].card.typeLine).toBe('Enchantment — Aura');
    expect(paid[`${side}ManaPool`]).toMatchObject({ C: 0, B: 0 });
    const done = resolve(paid), aura = howler(done,side);
    expect(aura).toMatchObject({ bestowed: true, attachedTo: `${side}_Anger` });
    expect(effectiveStats(done, done[`${side}Battlefield`][0])).toMatchObject({ power: 4, toughness: 4 });
  });
  it('lets the practice AI choose affordable bestow on its established creature', () => {
    expect(generateDummyActions(setup()).actions).toContainEqual({type:'CAST_SPELL',cardId:'ai_Nighthowler',bestow:true,targetCardId:'ai_Anger'});
  });
  it('can instead be cast as a creature for 1BB', () => {
    const s = setup(); s.aiManaPool = { C: 1, B: 2 };
    const done = resolve(cast(s,'ai',{bestow:false,targetCardId:null}));
    expect(howler(done)).toMatchObject({ typeLine: 'Enchantment Creature — Horror' });
    expect(howler(done).bestowed).toBeUndefined();
    expect(effectiveStats(done,howler(done))).toMatchObject({ power:2,toughness:2 });
  });
  it.each(['missing','noncreature','shroud','no mana','free permission'])('rejects %s at casting without paying', reason => {
    const s = setup(); const fields = {};
    if (reason === 'missing') fields.targetCardId = 'gone';
    if (reason === 'noncreature') s.aiBattlefield[0].typeLine = 'Artifact';
    if (reason === 'shroud') s.aiBattlefield[0].shroud = true;
    if (reason === 'no mana') s.aiManaPool = { B: 2, C: 1 };
    if (reason === 'free permission') {
      s.aiExile = [{ ...s.aiHand[0], castPermission: { by: 'ai', free: true } }]; s.aiHand = [];
    }
    const done = cast(s,'ai',fields);
    expect(done.stack).toEqual([]); expect(done.aiManaPool).toEqual(s.aiManaPool);
    if (!['no mana','free permission'].includes(reason)) expect(validateAiAction(s, {
      type:'CAST_SPELL',cardId:'ai_Nighthowler',bestow:true,targetCardId:'ai_Anger',...fields
    }).ok).toBe(false);
  });
  it.each(['removed','shroud','noncreature'])('resolves as a creature when its target is %s', reason => {
    let s = cast(setup());
    if (reason === 'removed') s = applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Anger',to:'exile'}],'ai3');
    if (reason === 'shroud') s.aiBattlefield = s.aiBattlefield.map(c => ({...c, shroud:true}));
    if (reason === 'noncreature') s.aiBattlefield = s.aiBattlefield.map(c => ({...c,typeLine:'Artifact'}));
    const done = resolve(s);
    expect(howler(done)).toMatchObject({typeLine:'Enchantment Creature — Horror'});
    expect(howler(done).attachedTo).toBeUndefined(); expect(howler(done).bestowed).toBeUndefined();
  });
  it('detaches after its host dies, preserving counters and control duration without another entry', () => {
    let s = resolve(cast(setup())); s.aiBattlefield = s.aiBattlefield.map(c => c.bestowed ? {...c, counters:{'+1/+1':1}, tapped:true,summoningSickness:false} : c);
    s = applyMutations(s,[{type:'MOVE_CARD',cardId:'ai_Anger',to:'graveyard'}],'ai3');
    expect(howler(s)).toMatchObject({typeLine:'Enchantment Creature — Horror',counters:{'+1/+1':1},tapped:true,summoningSickness:false});
    expect(effectiveStats(s,howler(s))).toMatchObject({power:4,toughness:4});
    expect(s.aiGraveyard.map(c=>c.name)).toEqual(['Anger']); expect(s.stack).toEqual([]);
  });
  it('restores its printed creature form when countered or removed itself', () => {
    const s = cast(setup()); s.stack[0].countered = true;
    const countered = resolve(s); expect(countered.aiGraveyard[0].typeLine).toBe('Enchantment Creature — Horror');
    expect(countered.aiGraveyard[0].bestowed).toBeUndefined();
    const removed = applyMutations(resolve(cast(setup())),[{type:'MOVE_CARD',cardId:'ai_Nighthowler',to:'hand'}],'ai3');
    expect(removed.aiHand[0].typeLine).toBe('Enchantment Creature — Horror'); expect(removed.aiHand[0].attachedTo).toBeUndefined();
  });
  it('copies a bestowed permanent as a creature and a bestowed spell as an Aura token', () => {
    const pending = cast(setup()), original = pending.stack[0];
    const copy = { ...original, instanceId:'copy_stack',card:{...original.card,instanceId:'copy_card',isCopy:true} };
    const done = resolve({...pending,stack:[original,copy]});
    const token = done.aiBattlefield.find(c=>c.isToken);
    expect(token).toMatchObject({bestowed:true,attachedTo:'ai_Anger'});
    expect(token.typeLine).toContain('Aura'); expect(token.typeLine).not.toContain('Creature');
    const permanentCopy = tokenCopySpec(bestowCard(card('Nighthowler','ai')),{controller:'ai2'});
    expect(permanentCopy.typeLine).toContain('Creature'); expect(permanentCopy.bestowed).toBeUndefined();
    expect(bestowCostOf(token)).toMatchObject({ generic: 2, pips: { B:2 } });
    const detached = applyMutations(done,[{type:'MOVE_CARD',cardId:'ai_Anger',to:'graveyard'}],'ai');
    expect(detached.aiBattlefield.find(c=>c.isToken).typeLine).toContain('Creature');
  });
});
