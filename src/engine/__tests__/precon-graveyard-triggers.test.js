import { describe, it, expect } from 'vitest';
import { preconCard as card, creature, podState, seats } from './precon-helpers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { compiledSpellTargetSpec, activatableAbilities } from '../abilities';

describe('graveyard triggers in the precons', () => {
  it('Spit Flame deals four damage as a spell despite its separate graveyard ability', () => {
    const s = podState(); const flame = card('Spit Flame');
    s.ai3Battlefield = [creature('victim', { toughness: '5' })];
    const item = { instanceId: 'spell', card: flame, controller: 'ai2', targetCardId: 'victim' }; s.stack = [item];
    expect(compiledSpellTargetSpec(flame)).toBeTruthy();
    const result = resolveScriptedItem(s, item, {});
    expect(result.handled).toBe(true);
    expect(result.state.ai3Battlefield[0].damageMarked).toBe(4);
    expect(result.state.ai2Graveyard.map(c => c.name)).toEqual(['Spit Flame']);
  });

  it.each(seats)('Spit Flame in %s’s graveyard offers a paid return only for their Dragon', side => {
    const s = podState(); const flame = card('Spit Flame', side); const dragon = card('Vrondiss, Rage of Ancients', side);
    s[`${side}Graveyard`] = [flame]; s[`${side}ManaPool`] = { R: 1 };
    const triggered = emitEvent(s, { type: 'etb', controller: side, subject: dragon }).state;
    expect(triggered.stack).toHaveLength(1);
    const done = resolveScriptedItem(triggered, triggered.stack[0], {}).state;
    expect(done[`${side}Hand`].map(c => c.name)).toEqual(['Spit Flame']);
    expect(done[`${side}ManaPool`].R).toBe(0);
    expect(emitEvent(s, { type: 'etb', controller: side, subject: card('Sol Ring', side) }).state.stack).toEqual([]);
    for (const other of seats.filter(x => x !== side)) expect(emitEvent(s, {
      type: 'etb', controller: other, subject: card('Vrondiss, Rage of Ancients', other)
    }).state.stack).toEqual([]);
  });

  it('a human gets a pay-or-decline request; hand and exile copies do not trigger', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerGraveyard = [card('Spit Flame', 'player')];
    const event = { type: 'etb', controller: 'player', subject: card('Vrondiss, Rage of Ancients', 'player') };
    const triggered = emitEvent(s, event).state;
    const request = resolveScriptedItem(triggered, triggered.stack[0], {}).requests[0];
    expect(request).toMatchObject({ type: 'payGate', manaCost: '{R}', sourceCardName: 'Spit Flame' });
    for (const zone of ['Hand', 'Exile']) {
      const elsewhere = { ...s, playerGraveyard: [], [`player${zone}`]: s.playerGraveyard };
      expect(emitEvent(elsewhere, event).state.stack).toEqual([]);
    }
  });

  it('an exiled Spit Flame cannot be returned by its pending graveyard trigger', () => {
    const s = podState(); const flame = card('Spit Flame'); s.ai2Graveyard = [flame]; s.ai2ManaPool = { R: 1 };
    const triggered = emitEvent(s, { type: 'etb', controller: 'ai2', subject: card('Vrondiss, Rage of Ancients') }).state;
    const response = applyMutations(triggered, [{ type: 'MOVE_CARD', cardId: flame.instanceId, to: 'exile' }], 'ai3');
    const done = resolveScriptedItem(response, response.stack[0], {}).state;
    expect(done.ai2Hand).toEqual([]); expect(done.ai2Exile.map(c => c.name)).toEqual(['Spit Flame']);
  });

  it('Mortuary Mire enters tapped and puts a chosen creature on top, preserving the other library cards', () => {
    const s = podState(); const mire = card('Mortuary Mire'); s.ai2Hand = [mire];
    s.ai2Graveyard = [card('Sol Ring'), card('Vrondiss, Rage of Ancients')]; s.ai2Library = [card('Mountain')];
    const entered = applyMutations(s, [{ type: 'MOVE_CARD', cardId: mire.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(entered.ai2Battlefield[0].tapped).toBe(true); expect(entered.stack).toHaveLength(1);
    const done = resolveScriptedItem(entered, entered.stack[0], {}).state;
    expect(done.ai2Library.map(c => c.name)).toEqual(['Vrondiss, Rage of Ancients', 'Mountain']);
    expect(done.ai2Graveyard.map(c => c.name)).toEqual(['Sol Ring']);
  });

  it('Mortuary Mire offers a human an optional creature-only graveyard choice', () => {
    const s = podState(); s.seats.player.kind = 'human'; s.playerGraveyard = [card('Sol Ring', 'player'), card('Anger', 'player')];
    const triggered = emitEvent(s, { type: 'etb', controller: 'player', subject: card('Mortuary Mire', 'player') }).state;
    const req = resolveScriptedItem(triggered, triggered.stack[0], {}).requests[0];
    expect(req).toMatchObject({ min: 0, action: 'toLibraryTop', candidateIds: [s.playerGraveyard[1].instanceId] });
  });

  it.each(['Death Tyrant', 'Drownyard Temple'])('%s’s graveyard return is unavailable while it is on the battlefield', name => {
    expect(activatableAbilities(card(name))).toEqual([]);
  });
});
