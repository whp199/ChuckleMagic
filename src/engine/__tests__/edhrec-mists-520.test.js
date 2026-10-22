// EDHREC cluster 520 — Constant Mists: "Buyback—Sacrifice a land. (You may
// sacrifice a land in addition to any other costs as you cast this spell. If
// you do, put this card into your hand as it resolves.) Prevent all combat
// damage that would be dealt this turn." The non-mana buyback is an optional
// additional cost chosen as the spell is cast (CR 702.27a, 601.2b); a
// countered spell still goes to the graveyard. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mists-520.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, additionalCastCostOptions } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { resolveCombatDamageStep } from '../combatDamage';
import { applyAiAction } from '../aiExecutor';
import { applyMutations } from '../mutations';
import { viewFor, fromView, swapAction } from '../mirror';
import { buybackCostOf } from '../buyback';
import { castLandBuyback } from '../bargain';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name).sort();
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
// The engine seat's own plan on its view, read back in real seats.
const planned = (s, who) => swapAction(generateDummyActions(viewFor(s, who)).actions.find(a => a.type === 'CAST_SPELL'), who, 'ai');
const lands = (who, n, extra = {}) => Array.from({ length: n }, (_, i) => card(i % 2 ? 'Island' : 'Forest', who, i === 0 ? extra : {}));
const table = (who, landCount) => {
  const mists = card('Constant Mists', who);
  return { mists, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Hand']: [mists], [who + 'Battlefield']: lands(who, landCount), [who + 'Library']: [card('Island', who)] } };
};

describe('Constant Mists (EDHREC cluster 520)', () => {
  it('reads the land buyback as an optional additional cost; three Islands or two discards are not read', () => {
    const mists = card('Constant Mists', 'ai');
    expect(compileAbilities(mists)).toMatchObject([
      { kind: 'additionalCost', keyword: 'buyback', confidence: 'exact', costs: [{ kind: 'choice', buyback: true, declined: 1, options: [[{ kind: 'sacrifice', filter: 'land', count: 1 }], []] }] },
      { kind: 'spell', effects: [{ kind: 'combatShield' }] }]);
    expect(buybackCostOf(mists)).toBeNull();
    for (const name of ['Reaping the Rewards', 'Pegasus Stampede'])
      expect(compileAbilities(card(name, 'ai'))[0]).toMatchObject({ kind: 'additionalCost', keyword: 'buyback' });
    for (const name of ['Walk the Aeons', 'Forbid'])
      expect(compileAbilities(card(name, 'ai'))[0].effects).toMatchObject([{ kind: 'unparsed' }]);
  });

  it.each(ENGINE)('%s: with an eighth land it buys Constant Mists back with its tapped Forest; combat damage is prevented', who => {
    const { s: base, mists } = table(who, 8);
    const tapped = card('Forest', who, { tapped: true });
    const s = { ...base, [who + 'Battlefield']: [...base[who + 'Battlefield'].slice(1), tapped] };
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: mists.instanceId, additionalCostChoices: [0], sacrificeIds: [tapped.instanceId] });
    expect(validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok).toBe(true);
    const cast = act(s, who, action);
    expect([cast.stack[0]?.card.castBuyback, names(cast[who + 'Graveyard'])]).toEqual([true, ['Forest']]);
    const done = drain(cast);
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), done[who + 'Battlefield'].length]).toEqual([['Constant Mists'], ['Forest'], 7]);
    expect(done[who + 'Hand'][0].castBuyback).toBeUndefined();
    expect(done.logHistory.some(l => /\[Buyback\] "Constant Mists" resolves and returns to its owner's hand/.test(l))).toBe(true);
    const foe = SEATS.find(x => x !== who);
    const fight = resolveCombatDamageStep({ ...done, activePlayer: foe, currentPhase: 'declareBlockers', blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true },
      [foe + 'Battlefield']: [card('Craw Wurm', foe, { attacking: true, attackingPlayer: who, tapped: true })] });
    expect(fight[who + 'Life']).toBe(40);
  });

  it.each(ENGINE)('%s: with seven lands it keeps them and Constant Mists goes to its graveyard', who => {
    const { s, mists } = table(who, 7);
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: mists.instanceId, additionalCostChoices: [1] });
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), done[who + 'Battlefield'].length]).toEqual([[], ['Constant Mists'], 7]);
  });

  it('the human is asked: sacrifice a land (any of theirs), or don\'t; Island given up, the Mists comes back', () => {
    const { s: base, mists } = table('player', 2);
    const s = human(base, 'player');
    const [group] = additionalCastCostOptions(mists, s, 'player');
    expect(group.options.map(o => [o.label, o.available])).toEqual([
      ['Buyback — sacrifice a land (it returns to your hand as it resolves)', true], ["Don't pay buyback", true]]);
    expect(names(group.options[0].candidates)).toEqual(['Forest', 'Island']);
    const island = s.playerBattlefield.find(c => c.name === 'Island');
    // {1}{G} from both lands, the Island then sacrificed (CR 601.2g–h: mana abilities before costs).
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: mists.instanceId, additionalCostChoices: [0], sacrificeIds: [island.instanceId] }));
    expect([names(done.playerHand), names(done.playerGraveyard), names(done.playerBattlefield)]).toEqual([['Constant Mists'], ['Island'], ['Forest']]);
    expect(done.combatPreventionEffects).toBeTruthy();
    const plain = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: mists.instanceId, additionalCostChoices: [1] }));
    expect([names(plain.playerHand), names(plain.playerGraveyard), plain.playerBattlefield.length]).toEqual([[], ['Constant Mists'], 2]);
  });

  it('a seat naming no choice declines; countered, a bought-back Mists still goes to the graveyard', () => {
    const { s, mists } = table('ai2', 3);
    expect(castLandBuyback(mists, s, 'ai2', undefined)).toBe(false);
    const plain = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: mists.instanceId }));
    expect([names(plain.ai2Graveyard), plain.ai2Battlefield.length]).toEqual([['Constant Mists'], 3]);
    const forest = s.ai2Battlefield[0];
    const cast = act(s, 'ai2', { type: 'CAST_SPELL', cardId: mists.instanceId, additionalCostChoices: [0], sacrificeIds: [forest.instanceId] });
    const countered = applyMutations(cast, [{ type: 'MOVE_CARD', cardId: mists.instanceId, to: 'graveyard' }], 'ai3');
    expect(names(countered.ai2Graveyard)).toEqual(['Constant Mists', 'Forest']);
    expect(countered.ai2Graveyard.find(c => c.name === 'Constant Mists').castBuyback).toBeUndefined();
  });

  it('with no land the buyback is unavailable and a cast naming it is refused', () => {
    const { s: base, mists } = table('ai3', 0);
    const s = { ...base, ai3ManaPool: { W: 0, U: 0, B: 0, R: 0, G: 2, C: 0 } };
    expect(additionalCastCostOptions(mists, s, 'ai3')[0].options.map(o => o.available)).toEqual([false, true]);
    expect(act(s, 'ai3', { type: 'CAST_SPELL', cardId: mists.instanceId, additionalCostChoices: [0] }).stack).toHaveLength(0);
    const plan = planned(s, 'ai3');
    expect(plan).toMatchObject({ cardId: mists.instanceId, additionalCostChoices: [1] });
  });

  it('Reaping the Rewards bought back: 2 life, and back to hand', () => {
    const reaping = card('Reaping the Rewards', 'ai');
    const s = { ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1' }), aiHand: [reaping], aiBattlefield: lands('ai', 2), aiManaPool: { W: 1, U: 0, B: 0, R: 0, G: 0, C: 0 } };
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: reaping.instanceId, additionalCostChoices: [0], sacrificeIds: [s.aiBattlefield[0].instanceId] }));
    expect([done.aiLife, names(done.aiHand), names(done.aiGraveyard)]).toEqual([42, ['Reaping the Rewards'], ['Forest']]);
  });
});
