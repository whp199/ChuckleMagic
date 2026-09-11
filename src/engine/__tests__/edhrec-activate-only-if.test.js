// EDHREC top-1000 — four more "Activate only if …" restrictions the engine
// can check (a board type, a power threshold, and two per-turn facts it now
// tracks — tokens created, attackers declared), hoisted onto
// `activationCondition` and enforced by validateCosts on every surface; and
// Sensei's Divining Top, whose {1} reorder rides the Ponder rung as an
// ACTIVATED ability and whose tap draws then puts the Top on its library.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, orphanedManaAbilities, decisionServedActivated, toMutations } from '../abilities';
import { validateCosts, activationConditionHolds } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { viewFor, fromView } from '../mirror';
import '../abilityTriggers';
import { twoSeatState, fourSeatState, human, perm, bear } from './deckd.fixture';

const IDOL = '{T}: Draw a card. Activate only if you created a token this turn.\n{8}, {T}, Sacrifice this artifact: Create a 10/10 colorless Eldrazi creature token.';
const SPIRE = '{T}: Add {C}.\n{T}, Pay 1 life: Add one mana of any color. Activate only if you control an artifact.';
const MINAS = 'Minas Tirith enters tapped unless you control a legendary creature.\n{T}: Add {W}.\n{1}{W}, {T}: Draw a card. Activate only if you attacked with two or more creatures this turn.';
const ENCLAVE = '{T}: Add {C}.\n{3}, {T}: Draw a card. Activate only if you control a creature with power 4 or greater.';
const TOP = "{1}: Look at the top three cards of your library, then put them back in any order.\n{T}: Draw a card, then put this artifact on top of its owner's library.";

const idol = (owner) => perm(owner, 'idol', 'Idol of Oblivion', 'Artifact', { rulesText: IDOL, manaCost: '{2}', cmc: 2 });
const spire = (owner) => perm(owner, 'spire', 'Spire of Industry', 'Land', { rulesText: SPIRE, manaCost: '', cmc: 0 });
const minas = (owner) => perm(owner, 'minas', 'Minas Tirith', 'Legendary Land', { rulesText: MINAS, manaCost: '', cmc: 0 });
const enclave = (owner) => perm(owner, 'enclave', "Bonders' Enclave", 'Land', { rulesText: ENCLAVE, manaCost: '', cmc: 0 });
const topCard = (owner) => perm(owner, 'top', "Sensei's Divining Top", 'Artifact', { rulesText: TOP, manaCost: '{1}', cmc: 1 });
const drawAbility = (card) => compileAbilities(card).find(a => a.kind === 'activated' && a.effects?.[0]?.kind === 'draw');
const abilityItem = (source, ability, controller, over = {}) => ({ instanceId: `stack_${source.instanceId}_${ability.id}`, controller, countered: false, isAbility: true,
  card: { name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0, rulesText: ability.effectText || ability.raw, instanceId: `${source.instanceId}_ability`, isAbility: true, originalCard: source, ability }, ...over });

describe('the compiler', () => {
  it('hoists the four conditions and keeps the draw; Spire\'s life-paid tap stays a mana ability', () => {
    expect(drawAbility(idol('player'))).toMatchObject({ confidence: 'parsed', activationCondition: { kind: 'createdTokenThisTurn' }, effects: [{ kind: 'draw' }] });
    expect(drawAbility(minas('player'))).toMatchObject({ confidence: 'parsed', activationCondition: { kind: 'attackedWithAtLeast', min: 2 } });
    expect(drawAbility(enclave('player'))).toMatchObject({ confidence: 'parsed', activationCondition: { kind: 'creaturePowerAtLeast', min: 4 } });
    const life = compileAbilities(spire('player')).find(a => a.costs?.some(c => c.kind === 'life'));
    expect(life).toMatchObject({ kind: 'mana', confidence: 'parsed', activationCondition: { kind: 'controlsType', type: 'artifact' } });
    expect(orphanedManaAbilities(spire('player')).map(a => a.activationCondition?.kind)).toEqual(['controlsType']);
  });
  it("Sensei's Top: the reorder is a decision the activated rung serves; the tap is a draw then the self-move", () => {
    const [look, tap] = compileAbilities(topCard('player'));
    expect(look).toMatchObject({ kind: 'activated', confidence: 'parsed', effects: [{ kind: 'reorderTop', amount: 3 }] });
    expect(decisionServedActivated(look)).toBe(true);
    expect(tap).toMatchObject({ kind: 'activated', confidence: 'parsed', effects: [{ kind: 'drawThenSelfToTop' }] });
    expect(toMutations(tap, { controller: 'player', sourceCard: topCard('player'), state: twoSeatState() })).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 1 }, { type: 'MOVE_CARD', cardId: 'player_top', to: 'library' }]);
  });
});

describe('the conditions', () => {
  it('hold and fail on the board and the turn facts, with a printed reason', () => {
    const s = twoSeatState();
    s.playerBattlefield = [bear('player', 'b1'), spire('player')];
    expect(activationConditionHolds({ kind: 'controlsType', type: 'artifact' }, s, 'player')).toMatchObject({ ok: false, reason: 'Activate only if you control an artifact.' });
    s.playerBattlefield.push(idol('player'));
    expect(activationConditionHolds({ kind: 'controlsType', type: 'artifact' }, s, 'player').ok).toBe(true);
    expect(activationConditionHolds({ kind: 'creaturePowerAtLeast', min: 4 }, s, 'player').ok).toBe(false);
    s.playerBattlefield.push(bear('player', 'big', { power: '4' }));
    expect(activationConditionHolds({ kind: 'creaturePowerAtLeast', min: 4 }, s, 'player').ok).toBe(true);
    expect(activationConditionHolds({ kind: 'createdTokenThisTurn' }, s, 'player')).toMatchObject({ ok: false, reason: 'Activate only if you created a token this turn.' });
    expect(activationConditionHolds({ kind: 'createdTokenThisTurn' }, { ...s, tokensCreatedThisTurn: { player: 1 } }, 'player').ok).toBe(true);
    expect(activationConditionHolds({ kind: 'attackedWithAtLeast', min: 2 }, { ...s, attackedWithThisTurn: { player: 1 } }, 'player')).toMatchObject({ ok: false });
    expect(activationConditionHolds({ kind: 'attackedWithAtLeast', min: 2 }, { ...s, attackedWithThisTurn: { player: 2 } }, 'player').ok).toBe(true);
    // The opponent's board and turn are not mine.
    expect(activationConditionHolds({ kind: 'createdTokenThisTurn' }, { ...s, tokensCreatedThisTurn: { ai: 3 } }, 'player').ok).toBe(false);
  });
  it('validateCosts refuses the ability until the condition holds, and the mana orphan too', () => {
    const s = twoSeatState();
    s.playerBattlefield = [idol('player'), spire('player'), enclave('player'), bear('player', 'b1')];
    s.playerLife = 20;
    expect(validateCosts(drawAbility(idol('player')), idol('player'), s, 'player').ok).toBe(false);
    expect(validateCosts(drawAbility(idol('player')), idol('player'), { ...s, tokensCreatedThisTurn: { player: 1 } }, 'player').ok).toBe(true);
    expect(validateCosts(drawAbility(enclave('player')), enclave('player'), s, 'player').ok).toBe(false);
    const life = orphanedManaAbilities(spire('player'))[0];
    expect(validateCosts(life, spire('player'), s, 'player').ok).toBe(true);
    const noArtifact = { ...s, playerBattlefield: [spire('player'), bear('player', 'b1')] };
    expect(validateCosts(life, spire('player'), noArtifact, 'player')).toMatchObject({ ok: false, reason: 'Activate only if you control an artifact.' });
  });
});

describe('the trackers', () => {
  it('minting tokens counts them for their controller this turn; the turn change clears the count', () => {
    const s = twoSeatState();
    const minted = applyMutations(s, [{ type: 'CREATE_TOKEN', controller: 'player', amount: 2, name: 'Goat Token', typeLine: 'Token Creature — Goat', power: '0', toughness: '1', color: 'white' }], 'player', { tokensData: {} });
    expect(minted.tokensCreatedThisTurn).toEqual({ player: 2 });
    const again = applyMutations(minted, [{ type: 'CREATE_TOKEN', controller: 'ai', amount: 1, name: 'Goat Token', typeLine: 'Token Creature — Goat', power: '0', toughness: '1', color: 'white' }], 'ai', { tokensData: {} });
    expect(again.tokensCreatedThisTurn).toEqual({ player: 2, ai: 1 });
  });
  it('declaring attackers counts them for the attacking seat', () => {
    const s = twoSeatState();
    s.activePlayer = 'player'; s.priorityPlayer = 'player'; s.currentPhase = 'declareAttackers';
    s.playerBattlefield = [bear('player', 'b1'), bear('player', 'b2'), bear('player', 'b3')];
    const declared = declareAttackers(s, 'player', [{ cardId: 'player_b1' }, { cardId: 'player_b2' }], {});
    const next = declared.state ?? declared;
    expect(next.attackedWithThisTurn).toEqual({ player: 2 });
    expect(next.playerBattlefield.filter(c => c.attacking)).toHaveLength(2);
  });
  it('the per-seat counts transpose through a four-seat view', () => {
    const s = fourSeatState();
    s.tokensCreatedThisTurn = { player: 0, ai: 0, ai2: 3, ai3: 0 };
    s.attackedWithThisTurn = { player: 0, ai: 0, ai2: 2, ai3: 0 };
    const view = viewFor(s, 'ai2');
    expect(view.tokensCreatedThisTurn.ai).toBe(3);
    expect(view.attackedWithThisTurn.ai).toBe(2);
    expect(fromView(view, 'ai2').tokensCreatedThisTurn).toEqual(s.tokensCreatedThisTurn);
  });
});

describe("Sensei's Divining Top", () => {
  it('the {1} asks a human to reorder the top three, and an AI seat keeps the printed order', () => {
    const s = twoSeatState();
    s.playerLibrary = [bear('player', 'l1'), bear('player', 'l2'), bear('player', 'l3'), bear('player', 'l4')];
    s.aiLibrary = [bear('ai', 'm1'), bear('ai', 'm2'), bear('ai', 'm3'), bear('ai', 'm4')];
    const [look] = compileAbilities(topCard('player'));
    const asked = resolveScriptedItem({ ...human(s, 'player'), stack: [abilityItem(topCard('player'), look, 'player')] }, abilityItem(topCard('player'), look, 'player'), {});
    expect(asked.handled).toBe(true);
    expect(asked.requests[0]).toMatchObject({ type: 'reorderTop', who: 'player', count: 3, mayShuffle: false, sourceCardName: "Sensei's Divining Top" });
    const ai = resolveScriptedItem({ ...s, stack: [abilityItem(topCard('ai'), compileAbilities(topCard('ai'))[0], 'ai')] }, abilityItem(topCard('ai'), compileAbilities(topCard('ai'))[0], 'ai'), {});
    expect(ai.handled).toBe(true);
    expect(ai.state.stack).toEqual([]);
    expect(ai.state.aiLibrary.map(c => c.instanceId)).toEqual(['ai_m1', 'ai_m2', 'ai_m3', 'ai_m4']);
  });
  it('the tap draws a card and puts the Top on top of its owner\'s library', () => {
    const s = twoSeatState();
    s.playerBattlefield = [topCard('player')];
    s.playerLibrary = [bear('player', 'l1'), bear('player', 'l2')];
    s.playerHand = [];
    const tap = compileAbilities(topCard('player'))[1];
    const r = resolveScriptedItem({ ...s, stack: [abilityItem(topCard('player'), tap, 'player')] }, abilityItem(topCard('player'), tap, 'player'), {});
    expect(r.handled).toBe(true);
    expect(r.state.playerHand.map(c => c.instanceId)).toEqual(['player_l1']);
    expect(r.state.playerLibrary.map(c => c.instanceId)).toEqual(['player_top', 'player_l2']);
    expect(r.state.playerBattlefield).toEqual([]);
  });
});
