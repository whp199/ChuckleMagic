// A seat's view of the table shows a card that names neither of the two seats it
// swaps as the very same object, so nothing read off it has to be read again.
import { describe, it, expect } from 'vitest';
import { preconCard as card, podState } from './precon-helpers';
import { viewFor } from '../mirror';

describe('the view of a seat', () => {
  it('shows a card that names neither seat of a view as the same object', () => {
    const s = podState(), stone = { ...card('Sol Ring', 'ai3'), instanceId: 'stone', counters: { charge: 1 } };
    s.ai3Battlefield = [stone];
    expect(viewFor(s, 'ai2').ai3Battlefield[0]).toBe(stone);
    expect(viewFor(s, 'ai3').aiBattlefield[0]).not.toBe(stone);
    expect(viewFor(s, 'ai3').aiBattlefield[0].owner).toBe('ai');
  });
});
