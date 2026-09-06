import { describe, it, expect } from 'vitest';
import { preconCard as card, podState, seats } from './precon-helpers';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';

const landDrop = (state, side) => {
  const land = card('Island', side, { instanceId: `${side}_new_land` });
  return applyMutations({ ...state, [`${side}Hand`]: [land] },
    [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: side }], side);
};
const setup = (side = 'ai2') => {
  const s = podState(); s[`${side}Battlefield`] = [card("Archaeomancer's Map", side), card('Plains', side)];
  s[`${side}Hand`] = [card('Forest', side), card('Sol Ring', side)];
  return s;
};

describe('Archaeomancer’s Map', () => {
  it.each(seats)('%s may put a land when the actual opponent’s land count is greater', side => {
    const s = setup(side); const other = seats.find(x => x !== side);
    s[`${other}Battlefield`] = [card('Mountain', other)];
    const entered = landDrop(s, other);
    expect(entered.stack).toHaveLength(1);
    expect(entered.stack[0].triggerContext.subjectController).toBe(other);
    const done = resolveScriptedItem(entered, entered.stack[0], {}).state;
    expect(done[`${side}Battlefield`].map(c => c.name)).toContain('Forest');
    expect(done[`${side}Hand`].map(c => c.name)).toEqual(['Sol Ring']);
    expect(done[`${other}Battlefield`]).toHaveLength(2);
    expect(done.stack).toEqual([]);
  });

  it('does not trigger for tied counts, your own land, or a nonland', () => {
    const s = setup();
    // A different opponent being ahead cannot satisfy the entering land’s controller.
    s.aiBattlefield = [card('Mountain', 'ai'), card('Forest', 'ai')];
    expect(landDrop(s, 'ai3').stack).toEqual([]);
    expect(landDrop(s, 'ai2').stack).toEqual([]);
    expect(emitEvent(s, { type: 'etb', controller: 'ai', subject: card('Sol Ring', 'ai') }).state.stack).toEqual([]);
  });

  it('checks the comparison again at resolution after the opponent loses a land', () => {
    const s = setup(); const mountain = card('Mountain', 'ai3'); s.ai3Battlefield = [mountain];
    const entered = landDrop(s, 'ai3');
    const response = applyMutations(entered, [{ type: 'MOVE_CARD', cardId: mountain.instanceId, to: 'graveyard' }], 'ai2');
    const done = resolveScriptedItem(response, response.stack[0], {});
    expect(done.handled).toBe(true); expect(done.state.ai2Hand).toHaveLength(2);
    expect(done.state.ai2Battlefield).toHaveLength(2); expect(done.state.stack).toEqual([]);
  });

  it('offers the human an optional hand-to-battlefield choice', () => {
    const s = setup('player'); s.seats.player.kind = 'human'; s.ai3Battlefield = [card('Mountain', 'ai3')];
    const entered = landDrop(s, 'ai3');
    const req = resolveScriptedItem(entered, entered.stack[0], {}).requests[0];
    expect(req).toMatchObject({ type: 'cardPick', zone: 'playerHand', min: 0, count: 1,
      filterTypes: ['land'], action: 'putToBattlefield' });
  });

  it('entering finds up to two basic Plains and reveals them', () => {
    const s = setup(); const map = s.ai2Battlefield[0];
    s.ai2Hand = []; s.ai2Library = [card('Forest'), card('Plains'), card('Plains', 'ai2', { instanceId: 'plains2' }), card('Command Tower')];
    const entered = emitEvent(s, { type: 'etb', controller: 'ai2', subject: map }).state;
    const done = resolveScriptedItem(entered, entered.stack[0], {}).state;
    expect(done.ai2Hand.map(c => c.name)).toEqual(['Plains', 'Plains']);
    expect(done.logHistory.filter(l => l.includes('reveals "Plains"'))).toHaveLength(2);
  });
});
