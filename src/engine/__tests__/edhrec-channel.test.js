// EDHREC top-1000 — Channel and the activations paid from the HAND:
//
// - the five legendary Channel lands (Boseiju, Otawara, Eiganjo, Sokenzan,
//   Takenuma): "Channel — {cost}, Discard this card: …" compiles as a hand
//   activation with the self-discard cycling already pays, the printed
//   "costs {1} less to activate for each legendary creature you control"
//   hoisted onto the ability and read by the mana cost with the board;
// - the Spirit Guides' "Exile this card from your hand: Add {R}" as a mana
//   ability paid from the hand; Talon Gates of Madara's "{4}: Put this card
//   from your hand onto the battlefield";
// - the vocabulary each effect needed: "target attacking or blocking
//   creature", "nonbasic land", "That player may search their library for a
//   land card with a basic land type", and "They gain haste until end of turn"
//   folded onto the tokens it names.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, handActivatableAbilities, manaCostOf, triggerTargetSpec, toMutations, matchesSearchFilter } from '../abilities';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { computeStatics } from '../statics';
import { stripUntilEndOfTurn } from '../temporary';
import { hasKeywordWithStatics } from '../../services/rules';
import '../abilityTriggers';
import {
  fourSeatState, twoSeatState, perm, bear, abilityItem, critter, landCard,
  boseiju, otawara, eiganjo, sokenzan, takenuma, simianGuide, talonGates
} from './deckd.fixture';

const names = (cards) => (cards || []).map(c => c.name).sort();
const channelOf = (card) => handActivatableAbilities(card)[0];
const legends = (owner, n) => Array.from({ length: n }, (_, i) => perm(owner, `leg${i}`, `Legend ${i}`, 'Legendary Creature — Human Knight', { power: '2', toughness: '2', manaCost: '{1}{W}', cmc: 2 }));

describe('the compiler', () => {
  it('reads Channel as a hand activation: the printed mana, the self-discard, the effect, and the legendary discount as a cost fact', () => {
    for (const [mk, generic, pip, kinds] of [[boseiju, 1, 'G', ['destroy', 'search']], [otawara, 3, 'U', ['bounce']], [eiganjo, 2, 'W', ['damage']], [sokenzan, 3, 'R', ['token']], [takenuma, 3, 'B', ['mill', 'regrowth']]]) {
      const card = mk('player');
      const hand = handActivatableAbilities(card);
      expect(hand).toHaveLength(1);
      const a = hand[0];
      expect(a.kind).toBe('activated');
      expect(a.activationZone).toBe('hand');
      expect(a.keyword).toBe('channel');
      expect(a.confidence).toBe('parsed');
      expect(a.costs).toMatchObject([{ kind: 'mana', cost: { generic } }, { kind: 'discard', self: true, amount: 1 }]);
      expect(a.costs[0].cost.pips[pip]).toBe(1);
      expect(a.activationReduction).toEqual({ amount: 1, per: 'legendaryCreature' });
      expect(a.effects.map(e => e.kind)).toEqual(kinds);
      // The mana ability beside it is untouched.
      expect(compileAbilities(card).filter(x => x.kind === 'mana')).toHaveLength(1);
    }
  });

  it("the legendary discount comes off the generic with the board, never below zero and never a pip", () => {
    const a = channelOf(otawara('player'));
    expect(manaCostOf(a)).toMatchObject({ generic: 3 });
    expect(manaCostOf(a, twoSeatState(), 'player')).toMatchObject({ generic: 3 });
    expect(manaCostOf(a, twoSeatState({ playerBattlefield: legends('player', 2) }), 'player')).toMatchObject({ generic: 1 });
    const five = manaCostOf(a, twoSeatState({ playerBattlefield: legends('player', 5) }), 'player');
    expect(five.generic).toBe(0);
    expect(five.pips.U).toBe(1);
    // The opponent's legends are not yours.
    expect(manaCostOf(a, twoSeatState({ aiBattlefield: legends('ai', 3) }), 'player')).toMatchObject({ generic: 3 });
  });

  it('the Spirit Guide is a mana ability paid from the hand; Talon Gates a hand activation that moves itself', () => {
    const guide = channelOf(simianGuide('player'));
    expect(guide).toMatchObject({ kind: 'mana', activationZone: 'hand', costs: [{ kind: 'exileSelf', zone: 'hand' }] });
    expect(guide.effects).toMatchObject([{ kind: 'mana', produces: '{R}' }]);
    const gates = channelOf(talonGates('player'));
    expect(gates).toMatchObject({ kind: 'activated', activationZone: 'hand', costs: [{ kind: 'mana', cost: { generic: 4 } }], effects: [{ kind: 'selfToBattlefield', from: 'hand' }] });
    expect(compileAbilities(talonGates('player')).filter(a => a.activationZone !== 'hand')).toHaveLength(3);
  });

  it("Eiganjo aims at an attacking or blocking creature only; Boseiju at an opponent's artifact, enchantment or NONBASIC land", () => {
    const spec = triggerTargetSpec(channelOf(eiganjo('player')));
    expect(spec).toBeTruthy();
    const statics = computeStatics(twoSeatState());
    expect(spec.legal(critter('ai', 'a', 'Attacker', ['R'], 3, 3, { attacking: true }), statics)).toBe(true);
    expect(spec.legal(critter('ai', 'b', 'Blocker', ['R'], 3, 3, { blocking: true }), statics)).toBe(true);
    expect(spec.legal(critter('ai', 'c', 'Bystander', ['R'], 3, 3), statics)).toBe(false);
    const bspec = triggerTargetSpec(channelOf(boseiju('player')));
    expect(bspec.opponentOnly).toBe(true);
    expect(bspec.legal(landCard('ai', 'pool', 'Breeding Pool', 'Land — Forest Island'), statics)).toBe(true);
    expect(bspec.legal(landCard('ai', 'forest', 'Forest', 'Basic Land — Forest'), statics)).toBe(false);
    expect(bspec.legal(perm('ai', 'ench', 'Rhystic Study', 'Enchantment'), statics)).toBe(true);
    expect(bspec.legal(critter('ai', 'c', 'Bystander', ['R'], 3, 3), statics)).toBe(false);
  });

  it("Boseiju's search is the victim's, for a land with a basic land type, onto the battlefield", () => {
    const search = channelOf(boseiju('player')).effects.find(e => e.kind === 'search');
    expect(search).toMatchObject({ who: 'targetController', destination: 'battlefield', optional: true, filter: { types: ['land'], basicLandType: true } });
    expect(matchesSearchFilter(landCard('ai', 'pool', 'Breeding Pool', 'Land — Forest Island'), search.filter)).toBe(true);
    expect(matchesSearchFilter(landCard('ai', 'forest', 'Forest', 'Basic Land — Forest'), search.filter)).toBe(true);
    expect(matchesSearchFilter(landCard('ai', 'tower', 'Reliquary Tower', 'Land'), search.filter)).toBe(false);
  });
});

describe('paying from the hand', () => {
  it("Channel's discard is paid from the hand, and the ability is refused when the card is not there", () => {
    const land = otawara('player');
    const a = channelOf(land);
    const inHand = twoSeatState({ playerHand: [land], playerBattlefield: legends('player', 3) });
    expect(validateCosts(a, land, inHand, 'player').ok).toBe(true);
    const paid = payNonManaCosts(inHand, a, land, 'player', {});
    const after = applyMutations(paid.state, paid.mutations, 'player', {});
    expect(names(after.playerHand)).toEqual([]);
    expect(names(after.playerGraveyard)).toEqual(['Otawara, Soaring City']);
  });

  it("the Spirit Guide's exile is paid from the hand and its mana lands in the pool", () => {
    const guide = simianGuide('player');
    const a = channelOf(guide);
    const s = twoSeatState({ playerHand: [guide] });
    const paid = payNonManaCosts(s, a, guide, 'player', {});
    const after = applyMutations(paid.state, [...paid.mutations, { type: 'ADD_MANA', controller: 'player', mana: { R: 1 } }], 'player', {});
    expect(names(after.playerHand)).toEqual([]);
    expect(names(after.playerExile)).toEqual(['Simian Spirit Guide']);
    expect(after.playerManaPool.R).toBe(1);
  });
});

describe('resolution, at two seats', () => {
  it('Otawara bounces the target to its owner\'s hand', () => {
    const land = otawara('ai');
    const a = channelOf(land);
    const s = twoSeatState({ playerBattlefield: [bear('player', 'b1')], stack: [abilityItem(land, a, 'ai', { targetCardId: 'player_b1' })] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.playerBattlefield)).toEqual([]);
    expect(names(res.state.playerHand)).toEqual(['Bear b1']);
  });

  it('Eiganjo deals 4 to the attacking creature it was aimed at', () => {
    const land = eiganjo('ai');
    const a = channelOf(land);
    const attacker = critter('player', 'att', 'Charger', ['G'], 3, 3, { attacking: true, tapped: true });
    const s = twoSeatState({ playerBattlefield: [attacker], stack: [abilityItem(land, a, 'ai', { targetCardId: 'player_att' })] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    const settled = runStateBasedActions(res.state, {});
    expect(names(settled.playerBattlefield)).toEqual([]);
    expect(names(settled.playerGraveyard)).toEqual(['Charger']);
  });

  it('Sokenzan makes two 1/1 Spirits with haste that lose it at cleanup', () => {
    const land = sokenzan('ai');
    const a = channelOf(land);
    const s = twoSeatState({ stack: [abilityItem(land, a, 'ai')] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    const spirits = res.state.aiBattlefield.filter(c => c.isToken);
    expect(spirits).toHaveLength(2);
    const map = computeStatics(res.state);
    spirits.forEach(t => {
      expect(`${t.power}/${t.toughness}`).toBe('1/1');
      expect(hasKeywordWithStatics(t, 'haste', map)).toBe(true);
      expect(t.tempGrants).toEqual(['haste']);
      expect(hasKeywordWithStatics(stripUntilEndOfTurn(t), 'haste', map)).toBe(false);
    });
  });

  it('Takenuma mills three and returns a creature card from the graveyard as it stands', () => {
    const land = takenuma('ai');
    const a = channelOf(land);
    const s = twoSeatState({ aiLibrary: [landCard('ai', 'l1', 'Swamp', 'Basic Land — Swamp'), bear('ai', 'milled'), landCard('ai', 'l2', 'Swamp', 'Basic Land — Swamp'), bear('ai', 'stays')], stack: [abilityItem(land, a, 'ai')] });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.aiLibrary)).toEqual(['Bear stays']);
    expect(names(res.state.aiHand)).toEqual(['Bear milled']);
    expect(names(res.state.aiGraveyard)).toEqual(['Swamp', 'Swamp']);
  });

  it('Talon Gates puts itself from the hand onto the battlefield', () => {
    const gates = talonGates('ai');
    const a = channelOf(gates);
    const s = twoSeatState({ aiHand: [gates], stack: [abilityItem(gates, a, 'ai')] });
    expect(toMutations(a, { controller: 'ai', sourceCard: gates, state: s })).toMatchObject([{ type: 'MOVE_CARD', cardId: 'ai_talon', to: 'battlefield' }]);
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.aiHand)).toEqual([]);
    expect(names(res.state.aiBattlefield)).toEqual(['Talon Gates of Madara']);
  });
});

describe('Boseiju at four seats', () => {
  it("destroys the opponent's nonbasic land and THAT player — not another opponent — fetches a land with a basic type onto the battlefield", () => {
    const land = boseiju('ai');
    const a = channelOf(land);
    const s = fourSeatState({
      ai3Battlefield: [landCard('ai3', 'pool', 'Breeding Pool', 'Land — Forest Island')],
      ai3Library: [landCard('ai3', 'tower', 'Reliquary Tower', 'Land'), landCard('ai3', 'glade', 'Cinder Glade', 'Land — Mountain Forest')],
      ai2Library: [landCard('ai2', 'x', 'Overgrown Tomb', 'Land — Swamp Forest')],
      stack: [abilityItem(land, a, 'ai', { targetCardId: 'ai3_pool' })]
    });
    const res = resolveScriptedItem(s, s.stack[0], {});
    expect(res.handled).toBe(true);
    expect(names(res.state.ai3Graveyard)).toEqual(['Breeding Pool']);
    expect(names(res.state.ai3Battlefield)).toEqual(['Cinder Glade']);
    expect(names(res.state.ai3Library)).toEqual(['Reliquary Tower']);
    expect(names(res.state.ai2Library)).toEqual(['Overgrown Tomb']);
    expect(res.state.ai3Battlefield[0].tapped).toBe(false);
  });
});

describe('the AI seats', () => {
  it('the validator binds a Channel target the way it binds an activation, and refuses a mana ability from hand', async () => {
    const { validateAiAction } = await import('../../services/aiValidation');
    const land = otawara('ai');
    const guide = simianGuide('ai');
    const s = twoSeatState({ aiHand: [land, guide], playerBattlefield: [bear('player', 'b1')], aiBattlefield: [bear('ai', 'own'), ...legends('ai', 3)], aiManaPool: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 } });
    const ok = validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'ai_otawara', targetCardId: 'player_b1' });
    expect(ok.ok).toBe(true);
    expect(ok.action.abilityId).toBe(channelOf(land).id);
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'ai_otawara' }).reason).toMatch(/no target was named/);
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'ai_otawara', targetCardId: 'nope' }).reason).toMatch(/is not one/);
    expect(validateAiAction(s, { type: 'CYCLE_CARD', cardId: 'ai_simian' }).reason).toMatch(/mana ability from hand/);
  });

  it("the practice opponent channels Otawara at the human's best permanent once its land drop is spent, and never while the land could still be played", async () => {
    const { generateDummyActions } = await import('../../services/dummyAi');
    const land = otawara('ai');
    const base = twoSeatState({
      aiHand: [land], playerBattlefield: [bear('player', 'b1'), critter('player', 'big', 'Big Beast', ['G'], 6, 6)],
      aiBattlefield: [...legends('ai', 3), landCard('ai', 'isl', 'Island', 'Basic Land — Island')],
      activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 1
    });
    const spent = generateDummyActions(base);
    const cycle = spent.actions.find(a => a.type === 'CYCLE_CARD');
    expect(cycle).toMatchObject({ cardId: 'ai_otawara', targetCardId: 'player_big' });
    const fresh = generateDummyActions({ ...base, landsPlayedThisTurn: 0 });
    expect(fresh.actions.some(a => a.type === 'CYCLE_CARD')).toBe(false);
  });
});
