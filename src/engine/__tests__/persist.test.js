// Persist (CR 702.79a): "When this permanent is put into a graveyard from the
// battlefield, if it had no -1/-1 counters on it, return it to the battlefield
// under its owner's control with a -1/-1 counter on it."
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { twoSeatState, perm } from './deckd.fixture';

const PERSIST = 'Persist (When this creature dies, if it had no -1/-1 counters on it, return it to the battlefield under its owner\'s control with a -1/-1 counter on it.)';
const finks = (owner, extra = {}) => perm(owner, 'finks', 'Kitchen Finks', 'Creature — Ouphe', { manaCost: '{1}{G/W}{G/W}', power: '3', toughness: '2',
  keywords: ['Persist'], rulesText: `When this creature enters, you gain 2 life.\n${PERSIST}`, ...extra });
const die = (s, id, seat) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard' }], seat, { forceStackTriggers: true });
const settle = s => { let next = s; for (let i = 0; next.stack.length && i < 9; i++) { const r = resolveScriptedItem(next, next.stack.at(-1), { forceStackTriggers: true }); expect(r.handled).toBe(true); next = r.state; } return next; };

describe('persist', () => {
  it('returns the creature that died with a -1/-1 counter, and its entry triggers again', () => {
    const s = twoSeatState({ aiBattlefield: [finks('ai')] }), life = s.aiLife, dead = die(s, 'ai_finks', 'ai');
    expect(dead.stack.map(i => i.card.name)).toEqual(['Kitchen Finks — Persist']);
    const back = settle(dead);
    expect([back.aiBattlefield.map(c => c.counters), back.aiGraveyard, back.aiLife - life]).toEqual([[{ '-1/-1': 1 }], [], 2]);
  });
  it('does nothing for a creature that had a -1/-1 counter, whatever else it had', () => {
    for (const counters of [{ '-1/-1': 1 }, { '-1/-1': 1, charge: 2 }]) {
      const s = die(twoSeatState({ aiBattlefield: [finks('ai', { counters })] }), 'ai_finks', 'ai');
      expect([s.stack, s.aiGraveyard.map(c => c.name)]).toEqual([[], ['Kitchen Finks']]);
    }
    expect(die(twoSeatState({ aiBattlefield: [finks('ai', { counters: { '+1/+1': 1 } })] }), 'ai_finks', 'ai').stack).toHaveLength(1);
  });
  it('a stolen creature returns under its owner\'s control', () => {
    const s = settle(die(twoSeatState({ aiBattlefield: [finks('player', { controller: 'ai' })] }), 'player_finks', 'ai'));
    expect([s.playerBattlefield.map(c => c.name), s.aiBattlefield]).toEqual([['Kitchen Finks'], []]);
  });
  it('does not return a card that has left the graveyard meanwhile, nor one that was exiled or bounced', () => {
    const dead = die(twoSeatState({ aiBattlefield: [finks('ai')] }), 'ai_finks', 'ai');
    const gone = settle(applyMutations(dead, [{ type: 'MOVE_CARD', cardId: 'ai_finks', to: 'exile' }], 'player', {}));
    expect(gone.aiBattlefield).toEqual([]);
    for (const to of ['exile', 'hand']) expect(applyMutations(twoSeatState({ aiBattlefield: [finks('ai')] }), [{ type: 'MOVE_CARD', cardId: 'ai_finks', to }], 'ai', {}).stack).toEqual([]);
  });
  it('is granted until end of turn like any keyword', () => {
    const bear = perm('ai', 'elf', 'Elvish Warrior', 'Creature — Elf Warrior', { manaCost: '{G}{G}', power: '2', toughness: '3', rulesText: '' });
    const s = applyMutations(twoSeatState({ aiBattlefield: [bear] }), [{ type: 'GRANT_TEMP', cardIds: ['ai_elf'], flags: ['persist'] }], 'ai');
    expect(settle(die(s, 'ai_elf', 'ai')).aiBattlefield.map(c => c.counters)).toEqual([{ '-1/-1': 1 }]);
    expect(die(twoSeatState({ aiBattlefield: [bear] }), 'ai_elf', 'ai').stack).toEqual([]);
  });
});
