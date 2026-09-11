// EDHREC top-1000 — the damage and life-loss amplifiers. Torbran, Thane of
// Red Fell's "a red source you control … deals that much damage plus 2
// instead" is an ADDITIVE damage replacement keyed on the source's colour;
// Solphim, Mayhem Dominus's "noncombat damage … double that damage" is a
// multiplier that steps aside for combat; both ride replaceDamageAmount
// (the applier seam and the combat ledger), multipliers before additions
// (CR 616.1, the affected player's order). Bloodletter of Aclazotz's "If an
// opponent would lose life during your turn, they lose twice that much life
// instead" is a life-LOSS replacement the two loss writers ask — the
// CHANGE_LIFE applier (damage's loss and a plain loss) and the combat ledger —
// after the damage layer has had its say: the damage dealt is unchanged, the
// life lost is not.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveCombatDamage } from '../../services/combatResolve';
import { collectReplacements, replaceDamageAmount, hasReplacementEffect } from '../replacements';
import { replaceLifeLoss } from '../lifeGain';
import { lifeLossDoublerOf } from '../lifeGainShape';
import { fourSeatState, twoSeatState, perm, bear } from './deckd.fixture';

const TORBRAN_TEXT = 'If a red source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus 2 instead.';
const SOLPHIM_TEXT = 'If a source you control would deal noncombat damage to an opponent or a permanent an opponent controls, it deals double that damage to that player or permanent instead.\n{1}{R/P}{R/P}, Discard two cards: Put an indestructible counter on Solphim. ({R/P} can be paid with either {R} or 2 life.)';
const BLOODLETTER_TEXT = 'Flying\nIf an opponent would lose life during your turn, they lose twice that much life instead. (Damage causes loss of life.)';

const torbran = (owner, over = {}) => perm(owner, 'torbran', 'Torbran, Thane of Red Fell', 'Legendary Creature — Dwarf Noble', { rulesText: TORBRAN_TEXT, manaCost: '{R}{R}{R}', cmc: 3, power: '2', toughness: '4', colors: ['R'], ...over });
const solphim = (owner, over = {}) => perm(owner, 'solphim', 'Solphim, Mayhem Dominus', 'Legendary Creature — Phyrexian Horror', { rulesText: SOLPHIM_TEXT, manaCost: '{2}{R}{R}', cmc: 4, power: '5', toughness: '4', colors: ['R'], ...over });
const bloodletter = (owner, over = {}) => perm(owner, 'bloodletter', 'Bloodletter of Aclazotz', 'Creature — Vampire Demon', { rulesText: BLOODLETTER_TEXT, keywords: ['Flying'], manaCost: '{3}{B}{B}', cmc: 5, power: '4', toughness: '4', colors: ['B'], ...over });
const bolt = (owner) => perm(owner, 'bolt', 'Lightning Bolt', 'Instant', { rulesText: 'Lightning Bolt deals 3 damage to any target.', manaCost: '{R}', cmc: 1, colors: ['R'] });
const growth = (owner) => perm(owner, 'growth', 'Giant Growth', 'Instant', { manaCost: '{G}', cmc: 1, colors: ['G'] });
const redBear = (owner, id, over = {}) => perm(owner, id, 'Raging Goblin', 'Creature — Goblin', { manaCost: '{R}', cmc: 1, power: '2', toughness: '2', colors: ['R'], ...over });

const damage = (state, event) => replaceDamageAmount(state, event);
const hit = (state, target, amount, sourceCard, sourceSide) =>
  applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount: -amount, isDamage: true, sourceCard, sourceSide }], sourceSide, {});
const lose = (state, target, amount) => applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount: -amount }], target, {});

describe('the readers and the claims', () => {
  it('collects Torbran as an additive coloured-source record and Solphim as a noncombat multiplier, and claims all three sentences', () => {
    const s = twoSeatState({ playerBattlefield: [torbran('player'), solphim('player')] });
    const records = collectReplacements(s).filter(r => r.event === 'damage');
    expect(records).toEqual(expect.arrayContaining([
      expect.objectContaining({ source: 'Torbran, Thane of Red Fell', side: 'player', mode: 'add', amount: 2, scope: 'fromOwnSourcesToOpponents', sourceColor: 'red' }),
      expect.objectContaining({ source: 'Solphim, Mayhem Dominus', side: 'player', mode: 'multiply', factor: 2, scope: 'fromOwnSourcesToOpponents', noncombatOnly: true })
    ]));
    expect(hasReplacementEffect(torbran('ai'))).toBe(true);
    expect(hasReplacementEffect(solphim('ai'))).toBe(true);
    expect(hasReplacementEffect(bloodletter('ai'))).toBe(true);
    expect(lifeLossDoublerOf(BLOODLETTER_TEXT.split('\n')[1])).toEqual({ audience: 'opponents', duringOwnTurn: true });
    expect(lifeLossDoublerOf('If you would lose life, you lose twice that much life instead.')).toBeNull();
  });
});

describe('Torbran, Thane of Red Fell', () => {
  const s = fourSeatState({ ai2Battlefield: [torbran('ai2')], aiBattlefield: [bear('ai', 'victim')] });
  it("a red source of Torbran's controller deals 2 more to an opponent and to their permanent; a green source, an unknown source and the controller's own permanent are untouched", () => {
    expect(damage(s, { amount: 3, sourceCard: bolt('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: false }))
      .toEqual({ amount: 5, notes: ['[Replacement] "Torbran, Thane of Red Fell": 3 damage becomes 5.'] });
    expect(damage(s, { amount: 1, sourceCard: redBear('ai2', 'g'), sourceSide: 'ai2', targetKind: 'permanent', targetSide: 'ai', targetCard: bear('ai', 'victim'), isCombat: true }).amount).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: growth('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: false }).amount).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: null, sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: false }).amount).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: bolt('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai2', isCombat: false }).amount).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: bolt('ai'), sourceSide: 'ai', targetKind: 'player', targetSide: 'ai2', isCombat: false }).amount).toBe(3);
  });
  it('through the applier: a Bolt at an opponent costs 5 life and the hit is recorded as 5', () => {
    const after = hit(s, 'ai', 3, bolt('ai2'), 'ai2');
    expect(after.aiLife).toBe(35);
    expect(after.damageToPlayersThisTurn.ai).toBe(5);
    expect(after.lifeLostThisTurn.ai).toBe(5);
  });
});

describe('Solphim, Mayhem Dominus', () => {
  const s = fourSeatState({ ai2Battlefield: [solphim('ai2')] });
  it('doubles noncombat damage to an opponent and steps aside for combat damage', () => {
    expect(damage(s, { amount: 3, sourceCard: bolt('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: false }).amount).toBe(6);
    expect(damage(s, { amount: 3, sourceCard: redBear('ai2', 'g'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: true }).amount).toBe(3);
    expect(damage(s, { amount: 3, sourceCard: bolt('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai2', isCombat: false }).amount).toBe(3);
  });
  it('with Torbran beside it the multiplier goes first: 3 becomes 8, not 10', () => {
    const both = fourSeatState({ ai2Battlefield: [solphim('ai2'), torbran('ai2')] });
    const res = damage(both, { amount: 3, sourceCard: bolt('ai2'), sourceSide: 'ai2', targetKind: 'player', targetSide: 'ai', isCombat: false });
    expect(res.amount).toBe(8);
    expect(res.notes).toEqual(['[Replacement] "Solphim, Mayhem Dominus": 3 damage becomes 6.', '[Replacement] "Torbran, Thane of Red Fell": 6 damage becomes 8.']);
  });
});

describe('Bloodletter of Aclazotz', () => {
  it("replaceLifeLoss doubles an opponent's loss on Bloodletter's controller's turn only, never the controller's own, and a phased-out Bloodletter does nothing", () => {
    const s = fourSeatState({ ai2Battlefield: [bloodletter('ai2')], activePlayer: 'ai2' });
    expect(replaceLifeLoss(s, 'ai', 3)).toEqual({ amount: 6, lines: ['[Replacement] "Bloodletter of Aclazotz": AI loses 6 life instead of 3.'] });
    expect(replaceLifeLoss(s, 'player', 1).amount).toBe(2);
    expect(replaceLifeLoss(s, 'ai2', 3).amount).toBe(3);
    expect(replaceLifeLoss({ ...s, activePlayer: 'ai3' }, 'ai', 3).amount).toBe(3);
    expect(replaceLifeLoss({ ...s, ai2Battlefield: [bloodletter('ai2', { phasedOut: true })] }, 'ai', 3).amount).toBe(3);
    expect(replaceLifeLoss(s, 'ai', 0).amount).toBe(0);
  });
  it('through the applier: a plain loss and a damage loss are doubled, the tracker and the loss event carry the doubled figure, the damage tracker the hit', () => {
    const s = fourSeatState({ ai2Battlefield: [bloodletter('ai2')], activePlayer: 'ai2' });
    const drained = lose(s, 'ai', 2);
    expect(drained.aiLife).toBe(36);
    expect(drained.lifeLostThisTurn.ai).toBe(4);
    expect(drained.logHistory).toContain('[Replacement] "Bloodletter of Aclazotz": AI loses 4 life instead of 2.');
    const bolted = hit(s, 'ai', 3, bolt('ai2'), 'ai2');
    expect(bolted.aiLife).toBe(34);
    expect(bolted.damageToPlayersThisTurn.ai).toBe(3);
    expect(bolted.lifeLostThisTurn.ai).toBe(6);
    const offTurn = hit({ ...s, activePlayer: 'ai' }, 'ai', 3, bolt('ai2'), 'ai2');
    expect(offTurn.aiLife).toBe(37);
  });
  it('after Torbran: the Bolt deals 5 and the opponent loses 10', () => {
    const s = fourSeatState({ ai2Battlefield: [bloodletter('ai2'), torbran('ai2')], activePlayer: 'ai2' });
    const after = hit(s, 'ai', 3, bolt('ai2'), 'ai2');
    expect(after.aiLife).toBe(30);
    expect(after.damageToPlayersThisTurn.ai).toBe(5);
    expect(after.lifeLostThisTurn.ai).toBe(10);
  });
  it('the combat ledger: an unblocked 2/2 on its controller\'s turn costs the defender 4 life; the ledger says so and the batch carries the loss', () => {
    const goblin = redBear('player', 'gob', { attacking: true, tapped: true, attackingPlayer: 'ai' });
    const s = twoSeatState({ playerBattlefield: [goblin, bloodletter('player')], currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai', attackersDeclared: true, blocksDeclared: true });
    const batch = resolveCombatDamage(s).steps[0];
    expect(batch.state.aiLife).toBe(36);
    expect(batch.state.lifeLostThisTurn.ai).toBe(4);
    expect(batch.state.damageToPlayersThisTurn.ai).toBe(2);
    expect(batch.lifeLossBySeat).toEqual({ ai: 4, player: 0 });
    expect(batch.state.logHistory.join('\n')).toMatch(/Combat: \[Replacement\] "Bloodletter of Aclazotz": AI loses 4 life instead of 2\./);
    const theirTurn = resolveCombatDamage({ ...s, activePlayer: 'ai', playerBattlefield: [goblin, bloodletter('player')], aiBattlefield: [] }).steps[0];
    expect(theirTurn.state.aiLife).toBe(38);
  });
});
