import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-buyback-214.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { buybackCostOf } from '../buyback';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bb_${++seq}`, owner, summoningSickness: false, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const resolveTop = s => resolveScriptedItem(s, s.stack.at(-1)).state;
const lib = (who, n) => Array.from({ length: n }, () => card('Island', who));

describe('buyback', () => {
  it('reads a mana buyback cost; a land one is an additional-cost choice instead (cluster 520)', () => {
    expect(buybackCostOf(card('Whispers of the Muse', 'ai'))).toBe('{5}');
    expect(buybackCostOf(card('Constant Mists', 'ai'))).toBeNull();
    expect(compileAbilities(card('Constant Mists', 'ai'))[0]).toMatchObject({ kind: 'additionalCost', keyword: 'buyback' });
    expect(compileAbilities(card('Capsize', 'ai')).find(a => a.keyword === 'buyback')).toMatchObject({ kind: 'property' });
  });

  it.each(SEATS)('%s pays buyback: the spell resolves and returns to its owner\'s hand', who => {
    const s = fourSeatState({ activePlayer: who, priorityPlayer: who });
    const muse = card('Whispers of the Muse', who);
    s[who + 'Hand'] = [muse]; s[who + 'Library'] = lib(who, 3);
    s[who + 'ManaPool'] = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 5 };
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: muse.instanceId, buyback: true });
    expect(cast.stack).toHaveLength(1);
    expect(cast.stack[0].card.castBuyback).toBe(true);
    expect(cast[who + 'ManaPool'].C).toBe(0);
    const done = resolveTop(cast);
    expect(done[who + 'Hand'].map(c => c.name).sort()).toEqual(['Island', 'Whispers of the Muse']);
    expect(done[who + 'Graveyard']).toHaveLength(0);
    expect(done[who + 'Hand'].find(c => c.name === 'Whispers of the Muse').castBuyback).toBeUndefined();
  });

  it('without buyback, or when countered, the spell goes to the graveyard; buyback needs its mana', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2' });
    const muse = card('Whispers of the Muse', 'ai2');
    s.ai2Hand = [muse]; s.ai2Library = lib('ai2', 3); s.ai2ManaPool = { W: 0, U: 1, B: 0, R: 0, G: 0, C: 5 };
    const plain = resolveTop(act(s, 'ai2', { type: 'CAST_SPELL', cardId: muse.instanceId }));
    expect(plain.ai2Graveyard.map(c => c.name)).toEqual(['Whispers of the Muse']);
    const poor = { ...s, ai2ManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 4 } };
    expect(act(poor, 'ai2', { type: 'CAST_SPELL', cardId: muse.instanceId, buyback: true }).stack).toHaveLength(0);
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: muse.instanceId, buyback: true });
    const countered = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: muse.instanceId, to: 'graveyard' }], 'ai3');
    expect(countered.ai2Graveyard.map(c => c.name)).toEqual(['Whispers of the Muse']);
    expect(countered.ai2Graveyard[0].castBuyback).toBeUndefined();
  });

  it('Capsize with buyback bounces a permanent and comes back', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const cap = card('Capsize', 'ai');
    const bears = card('Grizzly Bears', 'ai3');
    s.aiHand = [cap]; s.ai3Battlefield = [bears]; s.aiManaPool = { W: 0, U: 2, B: 0, R: 0, G: 0, C: 4 };
    const done = resolveTop(act(s, 'ai', { type: 'CAST_SPELL', cardId: cap.instanceId, targetCardId: bears.instanceId, buyback: true }));
    expect(done.ai3Hand.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.aiHand.map(c => c.name)).toEqual(['Capsize']);
  });

  it('the validator refuses buyback on a card without one; the practice AI pays it when it can', () => {
    const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' });
    const rats = card('Lab Rats', 'ai');
    s.aiHand = [rats]; s.aiManaPool = { W: 0, U: 0, B: 1, R: 0, G: 0, C: 4 };
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: rats.instanceId, buyback: true }).ok).toBe(true);
    const bears = card('Grizzly Bears', 'ai');
    expect(validateAiAction({ ...s, aiHand: [bears], aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 1, C: 1 } }, { type: 'CAST_SPELL', cardId: bears.instanceId, buyback: true }).ok).toBe(false);
    const plan = generateDummyActions(s).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === rats.instanceId);
    expect(plan).toMatchObject({ buyback: true });
    const plain = generateDummyActions({ ...s, aiManaPool: { W: 0, U: 0, B: 1, R: 0, G: 0, C: 1 } }).actions.find(a => a.type === 'CAST_SPELL' && a.cardId === rats.instanceId);
    expect(plain?.buyback).toBeUndefined();
  });
});
