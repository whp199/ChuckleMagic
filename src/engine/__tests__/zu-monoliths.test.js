// 0.8.0 S7 — the mana rocks that stay tapped: "doesn't untap during your
// untap step" (a static the untap step reads), "{N}: Untap this artifact"
// (an activated untap of the source), Mana Vault's upkeep pay-to-untap and
// its draw-step "if this artifact is tapped, it deals 1 damage to you", and
// Bender's Waterskin's untap on the other player's untap step.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, evaluateCondition } from '../abilities';
import { progressPhase } from '../../services/gameEngine';
import { staysTappedInUntap, untapsDuringOthersUntap, staysTappedServed, untapsOnOthersServed } from '../../services/triggers';
import { phaseTriggerEventFor } from '../phases';
import { interveningConditionHolds, triggerEventOf } from '../abilityTriggers';
import { applyMutations } from '../mutations';

const VAULT = "This artifact doesn't untap during your untap step.\nAt the beginning of your upkeep, you may pay {4}. If you do, untap this artifact.\nAt the beginning of your draw step, if this artifact is tapped, it deals 1 damage to you.\n{T}: Add {C}{C}{C}.";
const BASALT = "This artifact doesn't untap during your untap step.\n{T}: Add {C}{C}{C}.\n{3}: Untap this artifact.";
const WATERSKIN = "Untap this artifact during each other player's untap step.\n{T}: Add one mana of any color.";

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, ...over });
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [card('pl1', 'Forest', 'Basic Land — Forest', '')], aiLibrary: [card('al1', 'Island', 'Basic Land — Island', '')],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'ai', priorityPlayer: null, currentPhase: 'end', turnNumber: 2, ...over
});

describe('S7 — the statics and the classifier', () => {
  it('reads both sentences off the printed text and claims them', () => {
    expect(staysTappedInUntap({ rulesText: VAULT })).toBe(true);
    expect(untapsDuringOthersUntap({ rulesText: WATERSKIN })).toBe(true);
    expect(staysTappedServed("This artifact doesn't untap during your untap step.")).toBe(true);
    expect(untapsOnOthersServed("Untap this artifact during each other player's untap step.")).toBe(true);
    const basalt = compileAbilities({ name: 'Basalt Monolith', typeLine: 'Artifact', rulesText: BASALT });
    expect(basalt.map(a => `${a.kind}:${a.confidence}`)).toEqual(['static:exact', 'mana:parsed', 'activated:parsed']);
    expect(basalt[2].effects).toMatchObject([{ kind: 'untapSelf' }]);
    const vault = compileAbilities({ name: 'Mana Vault', typeLine: 'Artifact', rulesText: VAULT });
    expect(vault.map(a => a.kind)).toEqual(['static', 'triggered', 'triggered', 'mana']);
    expect(vault.every(a => a.confidence === 'exact' || a.confidence === 'parsed')).toBe(true);
    // CR 603.4 — "if this artifact is tapped" decides whether it triggers.
    expect(vault[2].interveningIf).toMatchObject({ condition: { kind: 'selfTapped' } });
    expect(vault[2].effects[0]).toMatchObject({ kind: 'damage', amount: 1, target: 'you' });
  });
  it('the draw step is a phase event the trigger map knows', () => {
    expect(phaseTriggerEventFor('draw')).toBe('drawStep');
    expect(triggerEventOf('At the beginning of your draw step')).toBe('drawStep');
  });
});

describe('S7 — the untap step', () => {
  it('leaves a tapped Monolith tapped on its own untap step and untaps everything else', () => {
    const s = base({ playerBattlefield: [card('p_mono', 'Basalt Monolith', 'Artifact', BASALT, { tapped: true }), card('p_forest', 'Forest', 'Basic Land — Forest', '', { tapped: true })] });
    const next = progressPhase(s);
    expect(next.currentPhase).toBe('untap');
    expect(next.activePlayer).toBe('player');
    expect(next.playerBattlefield.map(c => [c.name, c.tapped])).toEqual([['Basalt Monolith', true], ['Forest', false]]);
  });
  it("untaps Bender's Waterskin on the OTHER player's untap step", () => {
    const s = base({ aiBattlefield: [card('a_skin', "Bender's Waterskin", 'Artifact', WATERSKIN, { tapped: true })] });
    const next = progressPhase(s);   // the player's untap step
    expect(next.aiBattlefield[0].tapped).toBe(false);
  });
});

describe('S7 — untap-self and the tapped intervening-if', () => {
  it('{3}: Untap this artifact untaps the source', () => {
    const mono = card('p_mono', 'Basalt Monolith', 'Artifact', BASALT, { tapped: true });
    const s = base({ playerBattlefield: [mono], activePlayer: 'player' });
    const ability = compileAbilities(mono)[2];
    const muts = toMutations(ability, { state: s, controller: 'player', sourceCard: mono });
    expect(muts).toEqual([{ type: 'TAP_UNTAP_CARD', cardId: 'p_mono', tapped: false }]);
    const after = applyMutations(s, muts, { tokensData: [] });
    expect(after.playerBattlefield[0].tapped).toBe(false);
  });
  it('the draw-step damage happens only while the Vault is tapped, read live', () => {
    const vault = card('p_vault', 'Mana Vault', 'Artifact', VAULT, { tapped: true });
    const s = base({ playerBattlefield: [vault], activePlayer: 'player' });
    expect(evaluateCondition(s, { kind: 'selfTapped' }, 'player', { ...vault, tapped: false })).toBe(true);
    const trig = compileAbilities(vault)[2];
    const muts = toMutations(trig, { state: s, controller: 'player', sourceCard: vault });
    expect(muts.find(m => m.type === 'CHANGE_LIFE')).toMatchObject({ target: 'player', amount: -1, isDamage: true });
    const untapped = { ...s, playerBattlefield: [{ ...vault, tapped: false }] };
    const triggers = state => interveningConditionHolds(trig, { state, controller: 'player', card: vault, sourceCard: vault });
    expect([triggers(s), triggers(untapped)]).toEqual([true, false]);
  });
});
