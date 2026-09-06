import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { pushSpellToStack } from '../events';
import { resolveScriptedItem } from '../resolution';
import { beginCascadeResolution, finishResolutionCast, cascadeTriggersFor } from '../resolutionCast';
import { resolutionCastAllowed } from '../resolutionCastPermission';
import { castableFromExile } from '../abilities';
import { canCastNow } from '../../services/rules';
import { hasOpenRequest } from '../requests';
import { viewFor, fromView } from '../mirror';

const cast = (s, side = 'ai2', name = 'Bituminous Blast') => pushSpellToStack(s, {
  instanceId: 'original', controller: side, card: card(name, side), targetCardId: 'victim'
}).state;
const resolve = s => {
  const result = resolveScriptedItem(s, s.stack.at(-1), {});
  expect(result.handled).toBe(true); return result.state;
};

describe('cascade casts during its resolving trigger', () => {
  it.each(seats)('%s exiles through lands and equal-cost cards, casts the lesser card free, and resolves it first', side => {
    const s = podState();
    s[`${side}Library`] = [card('Forest', side), card('Skyline Despot', side), card('Bituminous Blast', side), card('Sol Ring', side), card('Island', side)];
    s.ai3Battlefield = [creature('victim', { owner: 'ai3', toughness: '5' })];
    const pending = cast(s, side);
    expect(pending.stack).toHaveLength(2);
    expect(pending.stack.at(-1).card.cascade.manaValue).toBe(5);
    const cascaded = resolve(pending);
    expect(cascaded.pendingResolutionCast).toBeNull();
    expect(cascaded.stack.map(i => i.card.name)).toEqual(['Bituminous Blast', 'Sol Ring']);
    expect(cascaded.stack.at(-1).castFrom).toBe('exile');
    expect(cascaded[`${side}Exile`]).toEqual([]);
    expect(cascaded[`${side}Library`][0].name).toBe('Island');
    expect(cascaded[`${side}Library`].slice(1).map(c => c.name).sort()).toEqual(['Bituminous Blast', 'Forest', 'Skyline Despot']);
    const ring = resolve(cascaded);
    expect(ring[`${side}Battlefield`].some(c => c.name === 'Sol Ring')).toBe(true);
    const blast = resolve(ring);
    expect(blast.ai3Battlefield.find(c => c.instanceId === 'victim').damageMarked).toBe(4);
  });

  it('lets the human decline, blocks priority, and preserves the same revealed choice across saves', () => {
    const s = podState(); s.seats.player.kind = 'human';
    s.playerLibrary = [card('Forest', 'player'), card('Sol Ring', 'player'), card('Island', 'player')];
    const pending = resolve(cast(s, 'player'));
    const candidate = pending.playerExile.at(-1);
    expect(pending.stack).toHaveLength(2);
    expect(hasOpenRequest(pending)).toBe(true);
    expect(resolutionCastAllowed(pending, candidate, 'player')).toBe(true);
    expect(castableFromExile(candidate, pending, 'player')).toBe(true);
    expect(canCastNow(candidate, { ...pending, activePlayer: 'ai3', currentPhase: 'end' }, 'player').ok).toBe(true);
    expect(canCastNow(card('Anger', 'player'), pending, 'player').ok).toBe(false);
    const saved = JSON.parse(JSON.stringify(pending));
    expect(beginCascadeResolution(saved, saved.stack.at(-1))).toBe(saved);
    expect(fromView(viewFor(saved, 'ai3'), 'ai3')).toEqual(saved);
    const declined = finishResolutionCast(saved);
    expect(declined.stack.map(i => i.card.name)).toEqual(['Bituminous Blast']);
    expect(declined.playerExile).toEqual([]);
    expect(declined.playerLibrary[0].name).toBe('Island');
    expect(castableFromExile(candidate, declined, 'player')).toBe(false);
  });

  it('does nothing when countered and remains independent when the original spell is countered', () => {
    const s = podState(); s.ai2Library = [card('Sol Ring')];
    const pending = cast(s); pending.stack.at(-1).countered = true;
    expect(resolve(pending).ai2Library).toHaveLength(1);
    const originalGone = cast(s); originalGone.stack.shift();
    expect(resolve(originalGone).stack.map(i => i.card.name)).toEqual(['Sol Ring']);
  });

  it('puts an exhausted library on the bottom without drawing or decking its controller', () => {
    const s = podState(); s.ai2Library = [card('Forest'), card('Island'), card('Skyline Despot')];
    const done = resolve(cast(s));
    expect(done.ai2Library).toHaveLength(3);
    expect(done.ai2Exile).toEqual([]);
    expect(done.ai2DeckedOut).not.toBe(true);
    expect(done.stack).toHaveLength(1);
  });

  it('cascades again when the first cascade casts Throes of Chaos', () => {
    const s = podState(); s.ai2Library = [card('Throes of Chaos'), card('Sol Ring'), card('Forest')];
    const first = resolve(cast(s));
    expect(first.stack.map(i => i.card.name)).toEqual(['Bituminous Blast', 'Throes of Chaos', 'Throes of Chaos Cascade']);
    const second = resolve(first);
    expect(second.stack.map(i => i.card.name)).toEqual(['Bituminous Blast', 'Throes of Chaos', 'Sol Ring']);
    const throes = resolve(resolve(second));
    expect(throes.stack.map(i => i.card.name)).toEqual(['Bituminous Blast']);
    expect(throes.ai2Graveyard.some(c => c.name === 'Throes of Chaos')).toBe(true);
  });

  it.each([0, 1])('a free cascaded spell still owes a one-mana tax (available: %s)', available => {
    const s = podState(); s.ai2Library = [card('Sol Ring')]; s.ai2ManaPool = { C: available };
    s.ai3Battlefield = [{ instanceId: 'taxer', name: 'Taxer', typeLine: 'Creature', power: '2', toughness: '2',
      rulesText: 'Noncreature spells cost {1} more to cast.' }];
    const done = resolve(cast(s));
    expect(done.stack.some(i => i.card.name === 'Sol Ring')).toBe(available === 1);
    expect(done.ai2ManaPool.C || 0).toBe(0);
  });

  it('a free creature can pay its optional squad cost', () => {
    const s = podState(); s.ai2Library = [card('Zephyrim')]; s.ai2ManaPool = { C: 2 };
    const done = resolve(cast(s));
    expect(done.stack.at(-1).card.name).toBe('Zephyrim');
    expect(done.stack.at(-1).card.squadCount).toBe(1);
    expect(done.ai2ManaPool.C).toBe(0);
  });

  it('uses X on the original stack spell but zero for X in an exiled card', () => {
    const original = { instanceId: 'original', controller: 'ai2', card: { name: 'X cascade', typeLine: 'Sorcery',
      manaCost: '{X}{R}', cmc: 1, xValue: 4, rulesText: 'Cascade' } };
    const trigger = cascadeTriggersFor(original)[0]; expect(trigger.card.cascade.manaValue).toBe(5);
    const s = podState(); s.seats.ai2.kind = 'human';
    s.ai2Library = [card('Magmaquake', 'ai2', { xValue: 99 })]; s.stack = [original, trigger];
    expect(beginCascadeResolution(s, trigger).pendingResolutionCast.cardIds).toHaveLength(1);
  });

  it('does not trigger for a spell copy put directly onto the stack', () => {
    const s = podState();
    expect(cascadeTriggersFor({ controller: 'ai2', card: card('Bituminous Blast', 'ai2', { isCopy: true }) })).toEqual([]);
    expect(pushSpellToStack(s, { controller: 'ai2', card: card('Bituminous Blast', 'ai2', { isCopy: true }) }).state.stack).toHaveLength(1);
  });

  it.each(seats)('Wild-Magic Sorcerer grants %s’s first exile cast cascade and counts countered casts', side => {
    const s = podState(); s[`${side}Battlefield`] = [card('Wild-Magic Sorcerer', side)];
    const castExile = (state, suffix) => pushSpellToStack(state, { instanceId: suffix, controller: side,
      card: card('Sol Ring', side, { instanceId: `${side}_${suffix}` }), castFrom: 'exile' }).state;
    const first = castExile(s, 'first');
    expect(first.stack.filter(i => i.card.cascade)).toHaveLength(1);
    expect(first.spellsCastThisTurn[side].fromExile).toBe(1);
    const second = castExile({ ...first, stack: [] }, 'second');
    expect(second.stack.filter(i => i.card.cascade)).toHaveLength(0);
    expect(second.spellsCastThisTurn[side].fromExile).toBe(2);
    const reset = { ...second, stack: [], spellsCastThisTurn: {} };
    expect(castExile(reset, 'next').stack.filter(i => i.card.cascade)).toHaveLength(1);
  });

  it('does not grant cascade if the first exile cast happened before Sorcerer entered', () => {
    const s = podState();
    const first = pushSpellToStack(s, { instanceId: 'first', controller: 'ai2', card: card('Sol Ring'), castFrom: 'exile' }).state;
    first.ai2Battlefield = [card('Wild-Magic Sorcerer')];
    const second = pushSpellToStack({ ...first, stack: [] }, { instanceId: 'second', controller: 'ai2', card: card('Sol Ring'), castFrom: 'exile' }).state;
    expect(second.stack).toHaveLength(1);
  });

  it('multiple Sorcerers add separate instances to a spell that already has cascade', () => {
    const s = podState(); s.ai2Battlefield = [card('Wild-Magic Sorcerer'), card('Wild-Magic Sorcerer', 'ai2', { instanceId: 'second' })];
    const first = pushSpellToStack(s, { instanceId: 'first', controller: 'ai2', card: card('Bituminous Blast'), castFrom: 'exile' }).state;
    expect(first.stack.filter(i => i.card.cascade)).toHaveLength(3);
  });
});
