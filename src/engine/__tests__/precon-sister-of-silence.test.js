import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget, announcedTargetSpec, zoneTargetCandidates } from '../zoneTargets';
import { passPriority } from '../priority';
import { applyMutations } from '../mutations';
import { matchesCounterFilter } from '../counterTargets';

const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), {}); expect(r.handled).toBe(true); return r.state; };
const entry = (s, side = 'ai2') => {
  s.stack.push({ instanceId:'sister_spell', controller:side, card:card('Sister of Silence', side) });
  return resolve(s);
};
const pending = (name = 'Explore', side = 'ai3') => ({ instanceId:'target_spell', controller:side, card:card(name, side) });

describe('Sister of Silence', () => {
  it.each(seats)('%s casts it with flash, then announces a separate counter trigger', side => {
    let s = podState(); const opponent = seats.find(x => x !== side); s.activePlayer = opponent; s.priorityPlayer = side;
    s.stack = [pending('Explore', opponent)]; s[side + 'Hand'] = [card('Sister of Silence', side)]; s[side + 'ManaPool'] = { U:5 };
    s = fromView(applyAiAction(viewFor(s, side), swapAction({type:'CAST_SPELL',cardId:side+'_Sister of Silence'},side,'ai')).state, side);
    expect(s.stack.at(-1).card.name).toBe('Sister of Silence'); expect(s[side + 'ManaPool'].U).toBe(0);
    s = resolve(s); expect(s[side + 'Battlefield'][0].name).toBe('Sister of Silence');
    expect(s.stack).toHaveLength(2); expect(s.stack[0].countered).not.toBe(true);
    expect(s.stack[1]).toMatchObject({ controller:side, targetCardId:'target_spell' });
    s = resolve(s); expect(s.stack).toHaveLength(0);
    expect(s[opponent + 'Graveyard'][0].name).toBe('Explore');
    expect(s[side + 'Battlefield']).toHaveLength(1);
  });
  it('requires a human to announce its stack target before priority, excluding itself and permanent spells', () => {
    const s = podState(); s.seats.player.kind = 'human';
    s.stack = [pending('Explore'), { instanceId:'terror', controller:'ai', card:card('Bogardan Hellkite','ai') }];
    let next = entry(s, 'player'); expect(next.pendingZoneTarget.controller).toBe('player');
    expect(passPriority(next).action).toBe('NONE');
    const trigger = next.stack.at(-1); const spec = announcedTargetSpec(trigger.card.ability, trigger.instanceId);
    expect(zoneTargetCandidates(next,spec,'player').map(c => c.instanceId)).toEqual(['target_spell']);
    expect(chooseZoneTriggerTarget(next,trigger.instanceId)).toBe(next);
    next = chooseZoneTriggerTarget(next,'target_spell'); expect(next.pendingZoneTarget).toBeNull();
    expect(next.stack.at(-1).targetCardId).toBe('target_spell');
    next = resolve(next); expect(next.stack.find(i => i.instanceId === 'target_spell')).toBeUndefined();
    expect(next.ai3Graveyard.map(c=>c.name)).toContain('Explore');
    expect(next.stack.find(i => i.instanceId === 'terror').countered).not.toBe(true);
  });
  it.each(['instant','activated','triggered'])('can counter an opposing %s on the stack', kind => {
    const s = podState();
    const target = kind === 'instant' ? pending('Memory Plunder') : { instanceId:'target_spell', controller:'ai3', card:{
      instanceId:'target_card', name:kind+' ability', typeLine:kind==='activated'?'Activated Ability':'Triggered Ability',
      isAbility:kind==='activated', isTrigger:kind==='triggered'
    } };
    s.stack = [target]; const next = resolve(entry(s)); expect(next.stack).toHaveLength(0);
    expect(next.ai3Graveyard.map(c=>c.name)).toEqual(kind==='instant'?['Memory Plunder']:[]);
  });
  it('does not put an unfulfillable trigger on the stack when only permanent spells remain', () => {
    const s = podState(); s.stack = [pending('Bogardan Hellkite')];
    const next = entry(s); expect(next.stack).toHaveLength(1); expect(next.stack[0].card.name).toBe('Bogardan Hellkite');
  });
  it('does not counter a different spell when the announced target disappears', () => {
    const s = podState(); s.stack = [pending()]; let next = entry(s);
    next.stack = next.stack.filter(i => i.instanceId !== 'target_spell');
    next.stack.unshift({ ...pending('Memory Plunder'), instanceId:'another_spell' });
    next = resolve(next); expect(next.stack[0].countered).not.toBe(true);
  });
  it('its trigger survives source removal and can itself be countered', () => {
    const s = podState(); s.stack = [pending()]; let next = entry(s);
    next = applyMutations(next,[{type:'MOVE_CARD',cardId:'ai2_Sister of Silence',to:'graveyard'}],'ai2');
    const denied = resolve({...next,stack:next.stack.map((i,n) => n===1?{...i,countered:true}:i)});
    expect(denied.stack[0].countered).not.toBe(true);
    expect(resolve(next).stack).toHaveLength(0);
  });
  it('an uncounterable legal target leaves Sister’s trigger resolved without countering', () => {
    const s = podState(); const target = pending(); target.card.rulesText += "\nThis spell can't be countered."; s.stack=[target];
    const next=resolve(entry(s)); expect(next.stack).toHaveLength(1); expect(next.stack[0].countered).not.toBe(true);
  });
  it('keeps ordinary spell-only counter filters from targeting abilities', () => {
    const ability = {card:{isAbility:true,typeLine:'Activated Ability'}};
    expect(matchesCounterFilter(ability,{any:true})).toBe(false);
    expect(matchesCounterFilter(ability,{include:['instant','sorcery'],allowAbilities:true})).toBe(true);
    expect(matchesCounterFilter(pending('Bogardan Hellkite'),{include:['instant','sorcery'],allowAbilities:true})).toBe(false);
  });
});
