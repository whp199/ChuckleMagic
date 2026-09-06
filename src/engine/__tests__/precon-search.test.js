import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { emitEvent, emitPermanentLeft } from '../events';
import { resolveScriptedItem } from '../resolution';
import { matchesSearchFilter, searchSelectionLegal, manuallyActivatedAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

const setup = (name, side) => {
  const s = podState(); const source = card(name, side);
  s[`${side}Battlefield`] = [source];
  for (const seat of seats) s[`${seat}Library`] = [card('Sol Ring', seat),
    card('Command Tower', seat), card('Forest', seat), card('Island', seat)];
  return { s, source };
};

describe('included precon optional search triggers', () => {
  it.each(seats)('Myriad Landscape pays its costs and finds two basics sharing a type for %s', side => {
    const { s, source } = setup('Myriad Landscape', side);
    s[`${side}ManaPool`] = { C: 2 }; s.activePlayer = side; s.priorityPlayer = side;
    s[`${side}Library`].push(card('Forest', side, { instanceId: `${side}_forest2` }));
    const ability = manuallyActivatedAbilities(source)[0];
    const action = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id };
    const activated = fromView(applyAiAction(viewFor(s, side), swapAction(action, side, 'ai'), {}).state, side);
    expect(activated[`${side}Graveyard`].map(c => c.name)).toEqual(['Myriad Landscape']);
    expect(activated[`${side}ManaPool`].C).toBe(0);
    const done = resolveScriptedItem(activated, activated.stack[0], {}).state;
    expect(done[`${side}Battlefield`].map(c => c.name)).toEqual(['Forest', 'Forest']);
    expect(done[`${side}Battlefield`].every(c => c.tapped)).toBe(true);
    expect(done[`${side}Library`].map(c => c.name)).toContain('Island');
  });

  it('Myriad’s shared-type restriction applies to pairs, including snow basics and typeless Wastes', () => {
    const filter = { sharedLandType: true };
    const forest = card('Forest'); const island = card('Island');
    const snow = { name: 'Snow-Covered Forest', typeLine: 'Basic Snow Land — Forest' };
    const wastes = { name: 'Wastes', typeLine: 'Basic Land' };
    expect(searchSelectionLegal([forest, snow], filter)).toBe(true);
    expect(searchSelectionLegal([forest, island], filter)).toBe(false);
    expect(searchSelectionLegal([wastes, { ...wastes }], filter)).toBe(false);
    expect(searchSelectionLegal([wastes], filter)).toBe(true);
    expect(searchSelectionLegal([], filter)).toBe(true);
  });

  it('Myriad’s human search carries the shared-type rule and allows finding fewer than two', () => {
    const { s, source } = setup('Myriad Landscape', 'player'); s.seats.player.kind = 'human';
    const ability = manuallyActivatedAbilities(source)[0];
    const item = { instanceId: 'activation', card: { isAbility: true, originalCard: source, ability }, controller: 'player' }; s.stack = [item];
    const request = resolveScriptedItem(s, item, {}).requests[0];
    expect(request.cardFilter).toMatchObject({ basicOnly: true, sharedLandType: true });
    expect(request.slotConfig).toMatchObject([{ count: 2, tapped: true }]);
    expect(request.slotConfig[0].exact).not.toBe(true);
  });

  it.each(seats)('Pilgrim’s Eye searches only %s’s library for a basic land', side => {
    const { s, source } = setup("Pilgrim's Eye", side);
    const triggered = emitEvent(s, { type: 'etb', controller: side, subject: source }).state;
    expect(triggered.stack).toHaveLength(1);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    expect(result.state[`${side}Hand`].map(c => c.name)).toEqual(['Forest']);
    expect(result.state[`${side}Battlefield`]).toEqual([source]);
    expect(result.state[`${side}Graveyard`]).toEqual([]);
    expect(result.state.stack).toEqual([]);
    expect(result.state.logHistory.some(line => line.includes('reveals "Forest"'))).toBe(true);
    for (const other of seats.filter(seat => seat !== side)) {
      expect(result.state[`${other}Library`]).toHaveLength(4);
      expect(result.state[`${other}Hand`]).toEqual([]);
    }
  });

  it('offers the human an optional basic-land-to-hand search', () => {
    const { s, source } = setup("Pilgrim's Eye", 'player');
    s.seats.player.kind = 'human';
    const triggered = emitEvent(s, { type: 'etb', controller: 'player', subject: source }).state;
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    const request = result.requests[0];
    expect(request).toMatchObject({ type: 'search', optional: true, reveal: true,
      slotConfig: [{ id: 'hand', count: 1 }] });
    expect(s.playerLibrary.filter(c => matchesSearchFilter(c, request.cardFilter))
      .map(c => c.name)).toEqual(['Forest', 'Island']);
  });

  it.each(['etb', 'dies'])('Mycosynth Wellspring searches on its own %s', type => {
    const { s, source } = setup('Mycosynth Wellspring', 'ai2');
    if (type === 'dies') { s.ai2Battlefield = []; s.ai2Graveyard = [source]; }
    const triggered = type === 'dies'
      ? emitPermanentLeft(s, source, 'ai2').state
      : emitEvent(s, { type, controller: 'ai2', subject: source }).state;
    expect(triggered.stack).toHaveLength(1);
    const result = resolveScriptedItem(triggered, triggered.stack[0], {});
    expect(result.handled).toBe(true);
    expect(result.state.ai2Hand.map(c => c.name)).toEqual(['Forest']);
  });

  it('Wellspring does not search on another permanent’s death or its own exile', () => {
    const { s, source } = setup('Mycosynth Wellspring', 'ai2');
    expect(emitPermanentLeft(s, card('Sol Ring'), 'ai2').state.stack).toEqual([]);
    expect(emitPermanentLeft({ ...s, ai2Battlefield: [] }, source, 'ai2', {}, { toGraveyard: false }).state.stack).toEqual([]);
  });
});
