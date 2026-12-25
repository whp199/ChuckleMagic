// A computer seat that keeps mana for an instant gave its whole turn away
// although it could pay for both: the payment it looked at spent every white
// source on a generic cost, so the instant seemed lost.
// CR 601.2g-h — the player chooses which sources pay for a spell.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { cheapestHeldInstant, sourcesToSpare } from '../../engine/manaHold';
import { twoSeatState, card } from './seats-prompts.fixture';

beforeEach(() => vi.stubGlobal('localStorage', { getItem: key => (key === 'ai_config' ? JSON.stringify({ provider: 'practice', apiKey: '' }) : null), setItem() {}, removeItem() {} }));
afterEach(() => vi.unstubAllGlobals());

const LETTER = { Plains: 'W', Island: 'U', Mountain: 'R' };
const lands = (...names) => names.map((name, i) => card(`l${i}`, 'ai', name, `Basic Land — ${name}`, { rulesText: `{T}: Add {${LETTER[name]}}.` }));
const gift = () => card('gift', 'ai', 'Generous Gift', 'Instant', { manaCost: '{2}{W}', cmc: 3, colors: ['W'], rulesText: "Destroy target permanent. Its controller creates a 3/3 green Elephant creature token." });
const giant = () => card('giant', 'ai', 'Hill Giant', 'Creature — Giant', { manaCost: '{3}{R}', cmc: 4, power: '3', toughness: '3', colors: ['R'] });
const table = (field, hand = [gift(), giant()]) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 6, stack: [], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, aiHand: hand, aiBattlefield: field, playerBattlefield: [], playerExile: [], aiExile: [], aiCommandZone: [], aiLibrary: [] });
const casts = state => generateDummyActions(state).actions.filter(a => a.type === 'CAST_SPELL');

describe('a computer seat that holds an instant', () => {
  it('casts its creature with the other lands, and can still cast the instant', () => {
    const state = table(lands('Plains', 'Plains', 'Plains', 'Mountain', 'Mountain', 'Mountain', 'Island'));
    const [plan] = casts(state), checked = validateAiAction(state, plan);
    expect(plan).toMatchObject({ cardId: 'giant' });
    expect(checked.ok).toBe(true);
    const after = applyAiAction(state, checked.action, { forceStackTriggers: true }).state;
    expect(after.stack.map(i => i.card.name)).toEqual(['Hill Giant']);
    expect(after.aiBattlefield.filter(c => !c.tapped).map(c => c.name)).toEqual(['Plains', 'Plains', 'Plains']);
    expect(cheapestHeldInstant(after, 'ai')?.card.name).toBe('Generous Gift');
  });
  it('still keeps the creature while the lands pay for only one of them', () => {
    const state = table(lands('Plains', 'Plains', 'Plains', 'Mountain', 'Mountain', 'Mountain'));
    expect(casts(state)).toEqual([]);
    expect(generateDummyActions(state).thoughtProcess).toMatch(/Not casting Hill Giant — holding 3 for Generous Gift/);
  });
  it('names no land the creature needs', () => {
    const field = lands('Mountain', 'Plains', 'Island', 'Island', 'Island', 'Island', 'Island'), state = table(field), held = cheapestHeldInstant(state, 'ai');
    const spared = sourcesToSpare(state, 'ai', held, field, ids => !ids.includes('l0') && field.length - ids.length >= 4);
    expect(spared).toHaveLength(3);
    expect(spared).toContain('l1');
    expect(casts(state)).toMatchObject([{ cardId: 'giant' }]);
    expect(sourcesToSpare(state, 'ai', held, field, () => false)).toBeNull();
  });
  it('a cast that names lands it needs is paid with them all the same', () => {
    const state = table(lands('Plains', 'Plains', 'Plains', 'Mountain'));
    const after = applyAiAction(state, { type: 'CAST_SPELL', cardId: 'giant', spareIds: ['l0', 'l3'] }, { forceStackTriggers: true }).state;
    expect(after.stack.map(i => i.card.name)).toEqual(['Hill Giant']);
  });
});
