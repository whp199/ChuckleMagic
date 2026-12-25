// A computer seat never cast a disturb card whose back is an Aura: it planned
// the front face without a host, was refused, and left the card in its
// graveyard for good.
// CR 702.146a — the card is cast transformed, so the spell is the back face,
// and an Aura spell needs a target (CR 303.4a).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { generateDummyActions } from '../dummyAi';
import { validateAiAction } from '../aiValidation';
import { applyAiAction } from '../../engine/aiExecutor';
import { resolveScriptedItem } from '../../engine/resolution';
import { twoSeatState, card, island, serra } from './seats-prompts.fixture';

beforeEach(() => vi.stubGlobal('localStorage', { getItem: key => (key === 'ai_config' ? JSON.stringify({ provider: 'practice', apiKey: '' }) : null), setItem() {}, removeItem() {} }));
afterEach(() => vi.unstubAllGlobals());

const geist = (back, auraText, cost = '{2}{U}') => card('ai_geist', 'ai', `Twinblade Geist // ${back}`, 'Creature — Spirit Warrior // Enchantment — Aura', {
  layout: 'transform', manaCost: '{1}{W}', cmc: 2, power: '1', toughness: '1', rulesText: `Double strike\nDisturb ${cost} (You may cast this card from your graveyard transformed for its disturb cost.)`,
  cardFaces: [
    { name: 'Twinblade Geist', typeLine: 'Creature — Spirit Warrior', manaCost: '{1}{W}', power: '1', toughness: '1', rulesText: `Double strike\nDisturb ${cost} (You may cast this card from your graveyard transformed for its disturb cost.)` },
    { name: back, typeLine: 'Enchantment — Aura', manaCost: '', rulesText: `Enchant creature\n${auraText}\nIf ${back} would be put into a graveyard from anywhere, exile it instead.` },
  ],
});
const invocation = () => geist('Twinblade Invocation', 'Enchanted creature has double strike.');
const binding = () => geist('Spectral Binding', 'Enchanted creature gets -2/-0.');
const giant = (id, owner) => card(id, owner, 'Hill Giant', 'Creature — Giant', { manaCost: '{3}{R}', cmc: 4, power: '3', toughness: '3', summoningSickness: false });
const table = over => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 6, stack: [], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, aiHand: [], aiBattlefield: ['l1', 'l2', 'l3', 'l4'].map(id => island(id, 'ai')), playerBattlefield: [], playerExile: [], aiExile: [], aiCommandZone: [], aiLibrary: [island('x1', 'ai')], ...over });
const lands = () => ['l1', 'l2', 'l3', 'l4'].map(id => island(id, 'ai'));
const casts = state => generateDummyActions(state).actions.filter(a => a.type === 'CAST_SPELL');

describe('a disturb card with an Aura on its back', () => {
  it('is cast from the graveyard on the seat\'s own creature, and is attached to it', () => {
    const state = table({ aiGraveyard: [invocation()], aiBattlefield: [...lands(), serra('ai_serra', 'ai')], playerBattlefield: [giant('p_giant', 'player')] });
    const [plan] = casts(state), checked = validateAiAction(state, plan);
    expect(plan).toMatchObject({ cardId: 'ai_geist', targetCardId: 'ai_serra', graveyardMode: 'printed-disturb' });
    expect(checked.ok).toBe(true);
    const cast = applyAiAction(state, checked.action, { forceStackTriggers: true }).state, after = resolveScriptedItem(cast, cast.stack.at(-1), { forceStackTriggers: true }).state;
    expect(after.aiBattlefield.find(c => c.instanceId === 'ai_geist')).toMatchObject({ name: 'Twinblade Invocation', attachedTo: 'ai_serra' });
  });
  it('that shrinks goes on an opponent\'s creature', () => {
    const state = table({ aiGraveyard: [binding()], aiBattlefield: [...lands(), serra('ai_serra', 'ai')], playerBattlefield: [giant('p_giant', 'player')] });
    expect(casts(state)).toMatchObject([{ cardId: 'ai_geist', targetCardId: 'p_giant' }]);
  });
  it('stays there while no creature is in play, or its cost cannot be paid', () => {
    expect(casts(table({ aiGraveyard: [invocation()] }))).toEqual([]);
    expect(casts(table({ aiGraveyard: [invocation()], aiBattlefield: [...lands().slice(0, 2), serra('ai_serra', 'ai')] }))).toEqual([]);
  });
});
