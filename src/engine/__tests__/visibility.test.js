import { describe, it, expect } from 'vitest';
import { isAiHandRevealed, isPlayerHandRevealed } from '../visibility';

const perm = (rulesText) => ({ name: 'Perm', typeLine: 'Enchantment', rulesText });
const hand = (over = {}) => ({ name: 'Card', instanceId: Math.random().toString(36).slice(2), ...over });

describe('revealed hands (Telepathy-style statics)', () => {
  it('Telepathy on your battlefield reveals the AI hand', () => {
    const telepathy = perm('Opponents play with their hands revealed.');
    expect(isAiHandRevealed({ playerBattlefield: [telepathy], aiHand: [hand()] })).toBe(true);
  });

  it('Telepathy on the AI battlefield reveals your hand', () => {
    const telepathy = perm('Opponents play with their hands revealed.');
    expect(isPlayerHandRevealed({ aiBattlefield: [telepathy] })).toBe(true);
  });

  it('self-reveal text ("You play with your hand revealed") reveals the owner\'s hand', () => {
    const selfReveal = perm('You play with your hand revealed.');
    expect(isPlayerHandRevealed({ playerBattlefield: [selfReveal] })).toBe(true);
    // It does NOT reveal the opponent's hand
    expect(isAiHandRevealed({ playerBattlefield: [selfReveal], aiHand: [hand()] })).toBe(false);
  });

  it('per-card revealed flags expose single AI-held cards', () => {
    expect(isAiHandRevealed({ playerBattlefield: [], aiHand: [hand({ revealed: true })] })).toBe(true);
    expect(isAiHandRevealed({ playerBattlefield: [], aiHand: [hand()] })).toBe(false);
  });

  it('no reveal sources means hidden hands', () => {
    expect(isAiHandRevealed({ playerBattlefield: [], aiHand: [hand()] })).toBe(false);
    expect(isPlayerHandRevealed({ playerBattlefield: [], aiBattlefield: [] })).toBe(false);
  });

  it('unrelated oracle text does not trigger a reveal', () => {
    const decoy = perm('Players can\'t gain life. Hands off!');
    expect(isAiHandRevealed({ playerBattlefield: [decoy], aiHand: [hand()] })).toBe(false);
    expect(isPlayerHandRevealed({ aiBattlefield: [decoy] })).toBe(false);
  });
});
