// "Whenever an opponent draws a card, that player may pay {2}. If the player
// doesn't, you create a Treasure token." (Smothering Tithe): it waits for a
// draw (CR 121.2, each card is a draw of its own), never for a spell.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { pushSpellToStack } from '../events';
import { compileIntervention } from '../../services/triggers';
import { fourSeatState, twoSeatState, perm, bear } from './deckd.fixture';

const TITHE = 'Whenever an opponent draws a card, that player may pay {2}. If the player doesn\'t, you create a Treasure token. (It\'s an artifact with "{T}, Sacrifice this token: Add one mana of any color.")';
const tithe = owner => perm(owner, 'tithe', 'Smothering Tithe', 'Enchantment', { manaCost: '{3}{W}', rulesText: TITHE });
const cards = seat => ['a', 'b', 'c', 'd'].map(id => bear(seat, id));
const draw = (s, seat, amount = 1) => applyMutations(s, [{ type: 'DRAW_CARDS', controller: seat, amount }], seat, { forceStackTriggers: true });
const treasures = (s, seat) => s[`${seat}Battlefield`].filter(c => /Treasure/.test(c.typeLine)).length;

describe('a tax on a card drawn', () => {
  it('each card an AI opponent draws and does not pay for is a Treasure; one it can pay for is not', () => {
    const s = twoSeatState({ playerBattlefield: [tithe('player')], aiLibrary: cards('ai') });
    expect(treasures(draw(s, 'ai', 2), 'player')).toBe(2);
    const paid = draw({ ...s, aiManaPool: { ...s.aiManaPool, W: 2 } }, 'ai');
    expect([treasures(paid, 'player'), paid.aiManaPool.W]).toEqual([0, 0]);
  });
  it('a person is asked once for each card, and nothing they drew is named', () => {
    const s = draw(twoSeatState({ aiBattlefield: [tithe('ai')], playerLibrary: cards('player') }), 'player', 2);
    expect(s.pendingTaxRequests).toHaveLength(2);
    expect(s.pendingTaxRequests[0]).toMatchObject({ cardName: 'Smothering Tithe', listenerController: 'ai', cost: { generic: 2 }, subjectName: null, subjectId: null });
    expect(s.pendingTaxRequests[0].prompt).toBe('Smothering Tithe: pay {2} for the card you drew, or AI will create a Treasure token.');
    expect(JSON.stringify(s.pendingTaxRequests)).not.toMatch(/Bear/);
    expect(treasures(s, 'ai')).toBe(0);
    // The answer finds the tax again in the card's own text.
    const [token] = compileIntervention(s.aiBattlefield[0]).intervention.onDecline({ controller: 'ai' }).filter(m => m.type === 'CREATE_TOKEN');
    expect(token).toMatchObject({ controller: 'ai', name: 'Treasure', amount: 1 });
  });
  it('its controller\'s own draws and an opponent\'s spells are free', () => {
    const s = twoSeatState({ playerBattlefield: [tithe('player')], playerLibrary: cards('player') });
    expect(treasures(draw(s, 'player', 2), 'player')).toBe(0);
    const cast = pushSpellToStack(s, { instanceId: 'sp', card: perm('ai', 'sp', 'Divination', 'Sorcery', { manaCost: '{2}{U}', rulesText: 'Draw two cards.' }), controller: 'ai', countered: false }, {}).state;
    expect(treasures(cast, 'player')).toBe(0);
  });
  it('in a pod every opponent pays or gives a Treasure', () => {
    const s = fourSeatState({ ai2Battlefield: [tithe('ai2')], ai3Library: cards('ai3'), aiLibrary: cards('ai') });
    expect(treasures(draw(draw(s, 'ai3'), 'ai'), 'ai2')).toBe(2);
  });
});
