// 0.8.2 S14 — Phyrexian mana: {G/P} is the colour or 2 life. The solver pays
// mana whenever it can, life only when it must, and never the last of it;
// the life rides the payment and is paid (not dealt) with the taps.

import { describe, it, expect } from 'vitest';
import { parseManaCost, solveManaPayment, formatManaCost, totalManaCost } from '../../services/rules';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { applyTapPlanSacrifices } from '../mutations';

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, owner: id.startsWith('ai') ? 'ai' : 'player', summoningSickness: false, ...over });
const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', turnNumber: 3, ...over
});

describe('S14 — the parsed cost', () => {
  it('keeps Phyrexian pips apart from coloured ones and prints them back', () => {
    const c = parseManaCost('{1}{G/P}{U}');
    expect(c.phyrexian).toEqual(['G']);
    expect(c.pips.G).toBe(0);
    expect(c.pips.U).toBe(1);
    expect(totalManaCost(c)).toBe(3);
    expect(formatManaCost(c)).toBe('{1}{U}{G/P}');
  });
});

describe('S14 — the solver', () => {
  const forest = card('p_forest', 'Forest', 'Basic Land — Forest', '');
  const island = card('p_island', 'Island', 'Basic Land — Island', '');
  it('pays with the colour when it can', () => {
    const p = solveManaPayment(parseManaCost('{G/P}'), emptyPool(), [forest], 0, { life: 40 });
    expect(p.ok).toBe(true);
    expect(p.lifePaid).toBe(0);
    expect(p.tapPlan.map(t => t.name)).toEqual(['Forest']);
  });
  it('pays 2 life when the colour is not there, and never the last of it', () => {
    const p = solveManaPayment(parseManaCost('{G/P}'), emptyPool(), [island], 0, { life: 40 });
    expect(p.ok).toBe(true);
    expect(p.lifePaid).toBe(2);
    expect(p.tapPlan).toEqual([]);
    const dying = solveManaPayment(parseManaCost('{G/P}'), emptyPool(), [island], 0, { life: 2 });
    expect(dying.ok).toBe(false);
    const both = solveManaPayment(parseManaCost('{G/P}{G/P}'), emptyPool(), [forest], 0, { life: 10 });
    expect(both.ok).toBe(true);
    expect(both.lifePaid).toBe(2);
    expect(both.tapPlan.map(t => t.name)).toEqual(['Forest']);
  });
  it('the applier pays the life with the taps', () => {
    const p = solveManaPayment(parseManaCost('{G/P}'), emptyPool(), [island], 0, { life: 40 });
    const after = applyTapPlanSacrifices(base({ playerBattlefield: [island] }), p.tapPlan, 'player', { tokensData: [], lifePaid: p.lifePaid });
    expect(after.playerLife).toBe(38);
    expect(after.logHistory.some(l => /pays 2 life for Phyrexian mana/.test(l))).toBe(true);
  });
  it('the AI casts Gitaxian Probe off an Island for 2 life', () => {
    const probe = card('ai_probe', 'Gitaxian Probe', 'Sorcery', "({U/P} can be paid with either {U} or 2 life.)\nLook at target player's hand.\nDraw a card.", { manaCost: '{U/P}', cmc: 1 });
    const s = base({ aiBattlefield: [card('ai_mtn', 'Mountain', 'Basic Land — Mountain', '')], aiHand: [probe] });
    // EDHREC cluster 66 — the Probe targets a player now, so the cast names one.
    const { state: after } = applyAiAction(s, { type: 'CAST_SPELL', cardId: 'ai_probe', targetCardId: 'player' }, { tokensData: [] });
    expect(after.stack.map(i => i.card.name)).toEqual(['Gitaxian Probe']);
    expect(after.stack[0].targetCardId).toBe('player');
    expect(after.aiLife).toBe(38);
  });
  it('the reminder sentence is a property the solver serves', () => {
    const abilities = compileAbilities({ name: 'Gitaxian Probe', typeLine: 'Sorcery', rulesText: "{U/P} can be paid with either {U} or 2 life.\nLook at target player's hand.\nDraw a card." });
    expect(abilities[0]).toMatchObject({ kind: 'property', confidence: 'exact' });
  });
});
