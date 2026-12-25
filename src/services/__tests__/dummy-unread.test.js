// 0.101 — the built-in opponent in Practice Mode does not spend cards or mana
// on a spell or ability the engine cannot read: nothing would happen. With an
// AI connected the effect can still be worked out, so its plan is unchanged.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateDummyActions, generateDummyResponse } from '../dummyAi';
import { isPracticeTable } from '../aiConfig';
import { applyAiAction } from '../../engine/aiExecutor';
import { resolveScriptedItem } from '../../engine/resolution';
import { isUnreadSpell, isUnreadAbility } from '../../engine/unreadEffects';
import { twoSeatState, card, island, swamp, forest, counterspell, murder, serra } from './seats-prompts.fixture';

// The real answers, counted.
vi.mock('../../engine/unreadEffects', async load => {
  const real = await load();
  return { ...real, isUnreadSpell: vi.fn(real.isUnreadSpell), isUnreadAbility: vi.fn(real.isUnreadAbility) };
});

const connect = provider => vi.stubGlobal('localStorage', { getItem: key => (key === 'ai_config' ? JSON.stringify({ provider, apiKey: 'x', model: 'm', baseUrl: 'http://localhost/v1' }) : null), setItem() {}, removeItem() {} });
afterEach(() => vi.unstubAllGlobals());

const meld = card('ai_meld', 'ai', 'Vulcan Mind-Meld', 'Sorcery', { manaCost: '{U}', cmc: 1, rulesText: 'Target opponent looks at the top card of your library, then exiles it face down. You look at the top two cards of their library, then exile them face down.' });
const divination = card('ai_div', 'ai', 'Divination', 'Sorcery', { manaCost: '{2}{U}', cmc: 3, rulesText: 'Draw two cards.' });
const lands = [island('ai_l1', 'ai'), island('ai_l2', 'ai'), swamp('ai_l3', 'ai')];
const main = (over = {}) => twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 6, stack: [], hasPlayedLandThisTurn: true, landsPlayedThisTurn: 1,
  aiHand: [meld], aiBattlefield: lands, playerBattlefield: [], playerExile: [], aiExile: [], aiCommandZone: [], ...over });
const casts = plan => plan.actions.filter(a => a.type === 'CAST_SPELL').map(a => a.cardId);

describe('the built-in opponent and a card the engine cannot read', () => {
  it('Practice Mode is the saved provider, and nothing saved is not Practice Mode', () => {
    connect('practice'); expect(isPracticeTable()).toBe(true);
    connect('custom'); expect(isPracticeTable()).toBe(false);
    vi.unstubAllGlobals(); expect(isPracticeTable()).toBe(false);
  });
  it('keeps the spell and its mana in Practice Mode, and casts it with an AI connected', () => {
    connect('practice'); expect(casts(generateDummyActions(main()))).toEqual([]);
    connect('custom'); expect(casts(generateDummyActions(main()))).toEqual(['ai_meld']);
  });
  it('still casts what the engine reads', () => {
    connect('practice');
    expect(casts(generateDummyActions(main({ aiHand: [meld, divination], aiLibrary: [island('ai_x', 'ai'), island('ai_y', 'ai'), island('ai_z', 'ai')] })))).toEqual(['ai_div']);
  });
  it('unearths a creature', () => {
    connect('practice');
    const used = plan => plan.actions.filter(x => x.type === 'ACTIVATE_ABILITY').map(x => x.cardId);
    const zombie = card('ai_zombie', 'ai', 'Dregscape Zombie', 'Creature — Zombie', { manaCost: '{1}{B}', cmc: 2, power: '2', toughness: '1',
      rulesText: 'Unearth {B} ({B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)' });
    const table = main({ aiHand: [], aiGraveyard: [zombie] });
    const plan = generateDummyActions(table);
    expect(used(plan)).toEqual(['ai_zombie']);
    const paid = applyAiAction(table, plan.actions.find(x => x.type === 'ACTIVATE_ABILITY'), 'ai', {});
    const { handled, state } = resolveScriptedItem(paid.state, paid.state.stack.at(-1), {});
    expect(handled).toBe(true);
    expect(state.aiBattlefield.map(c => c.name)).toContain('Dregscape Zombie');
  });
  it('gives no sign of the card it kept', () => {
    connect('practice');
    const plan = generateDummyActions(main());
    expect(`${plan.thoughtProcess} ${plan.dialogue}`).not.toMatch(/Mind-Meld|read|unread/i);
  });
  it('does not tap a creature for an ability that would do nothing', () => {
    const slinger = card('ai_sling', 'ai', 'Mine Worker', 'Artifact Creature — Assembly-Worker', { manaCost: '{1}', cmc: 1, power: '1', toughness: '1', summoningSickness: false,
      rulesText: '{T}: You gain 1 life. If you control creatures named Power Plant Worker and Tower Worker, you gain 3 life instead.' });
    const used = plan => plan.actions.filter(a => a.type === 'ACTIVATE_ABILITY').map(a => a.cardId);
    connect('custom');
    expect(used(generateDummyActions(main({ currentPhase: 'main2', aiHand: [], aiBattlefield: [slinger] })))).toEqual(['ai_sling']);
    connect('practice');
    expect(used(generateDummyActions(main({ currentPhase: 'main2', aiHand: [], aiBattlefield: [slinger] })))).toEqual([]);
    expect(used(generateDummyResponse(main({ activePlayer: 'player', currentPhase: 'main2', aiHand: [], aiBattlefield: [slinger] })) || { actions: [] })).toEqual([]);
  });
});

// A first answer runs the resolver on a whole table, which can take long enough
// to see. Asked about every castable instant at every priority, it would tell
// the player that the seat holds some.
describe('the question is asked about the card the seat picked, not about its hand', () => {
  const stroke = card('ai_stroke', 'ai', 'Scattering Stroke', 'Instant', { manaCost: '{2}{U}{U}', cmc: 4,
    rulesText: 'Counter target spell. Clash with an opponent. If you win, at the beginning of your next main phase, you may add an amount of {C} equal to that spell\'s mana value. (Each clashing player reveals the top card of their library, then puts that card on their choice of the top or bottom. A player wins if their card had a greater mana value.)' });
  const field = [...Array.from({ length: 6 }, (_, i) => island(`ai_i${i}`, 'ai')), swamp('ai_s1', 'ai'), swamp('ai_s2', 'ai'), swamp('ai_s3', 'ai')];
  const theirs = over => main({ activePlayer: 'player', currentPhase: 'main1', aiBattlefield: field, ...over });
  const asked = () => [...isUnreadSpell.mock.calls.map(([c]) => c.name), ...isUnreadAbility.mock.calls.map(([c]) => c.name)];
  const ask = plan => { isUnreadSpell.mockClear(); isUnreadAbility.mockClear(); return plan(); };

  it('nothing to answer: nothing is asked, whatever the seat could cast', () => {
    connect('practice');
    const plan = ask(() => generateDummyResponse(theirs({ aiHand: [counterspell('ai_c', 'ai'), stroke, murder('ai_m', 'ai')] })));
    expect(plan.actions).toEqual([]);
    expect(asked()).toEqual([]);
  });
  it('a spell to counter: only the counters are asked about, until one is read', () => {
    connect('practice');
    const stack = [{ instanceId: 'stk', controller: 'player', card: card('p_div', 'player', 'Divination', 'Sorcery', { manaCost: '{2}{U}', cmc: 3, rulesText: 'Draw two cards.' }), targetCardId: null }];
    const plan = ask(() => generateDummyResponse(theirs({ aiHand: [murder('ai_m', 'ai'), stroke, counterspell('ai_c', 'ai')], playerBattlefield: [serra('p_serra', 'player')], stack })));
    expect(plan.actions).toMatchObject([{ type: 'CAST_SPELL', cardId: 'ai_c', targetCardId: 'stk' }]);
    expect(asked()).toEqual(['Scattering Stroke', 'Counterspell']);
    // With only the unread one it passes, and says nothing of it.
    const alone = ask(() => generateDummyResponse(theirs({ aiHand: [stroke], stack })));
    expect(alone.actions).toEqual([]);
    expect(`${alone.thoughtProcess} ${alone.dialogue}`).not.toMatch(/Scattering|read|unread/i);
  });
  it('its own turn with spells it cannot pay for: none of them is asked about', () => {
    connect('practice');
    const plan = ask(() => generateDummyActions(main({ aiBattlefield: [forest('ai_f', 'ai')], aiHand: [divination, meld] })));
    expect(casts(plan)).toEqual([]);
    expect(asked()).toEqual([]);
  });
});
