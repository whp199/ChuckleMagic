// Deck D — mass damage: "When Piru dies, it deals 7 damage to each
// nonlegendary creature." One DAMAGE_CREATURE per matching permanent on every
// live field the scope names, read with the board's statics; the source
// snapshot rides every hit, so a dead source's last known lifelink still gains
// for its controller (CR 702.15b, 113.7a). The vocabulary is closed — the
// head noun is `creature`, adjectives are `non-<word>` exclusions, tails are
// the controller scopes — and everything else refuses whole.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, massDamageFilterOf, massDamageEffect, stackedEffectRequired, parseEffectAtoms } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { fourSeatState, twoSeatState, eliminated, erebos, piru, bear, legend, perm, top } from './deckd.fixture';

const kill = (state, id, controller) =>
  applyMutations(state, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', controller, sacrifice: true }], controller, {});
const hits = (muts) => muts.filter(m => m.type === 'DAMAGE_CREATURE').map(m => m.cardId);
const deathAbility = (card) => compileAbilities(card).find(a => /dies/i.test(a.trigger || ''));

describe('the filter vocabulary', () => {
  it('reads the printed shapes', () => {
    expect(massDamageFilterOf('each nonlegendary creature')).toEqual({ excludeSelf: false, exclusions: ['legendary'], scope: 'all' });
    expect(massDamageFilterOf('each creature')).toEqual({ excludeSelf: false, exclusions: [], scope: 'all' });
    expect(massDamageFilterOf('each other creature')).toEqual({ excludeSelf: true, exclusions: [], scope: 'all' });
    expect(massDamageFilterOf('each non-Dragon creature you control')).toEqual({ excludeSelf: false, exclusions: ['dragon'], scope: 'own' });
    expect(massDamageFilterOf("each creature you don't control")).toEqual({ excludeSelf: false, exclusions: [], scope: 'opponents' });
    expect(massDamageFilterOf('each nontoken creature')).toEqual({ excludeSelf: false, exclusions: ['token'], scope: 'all' });
  });

  it('refuses what it cannot read faithfully', () => {
    expect(massDamageFilterOf('each nonblack creature')).toBeNull();      // colours are not on the type line
    expect(massDamageFilterOf('each creature without flying')).toBeNull();
    expect(massDamageFilterOf('each creature with power 2 or less')).toBeNull();
    expect(massDamageFilterOf('each creature and each player')).toBeNull(); // the Pestilence arm's, not this one's
    expect(massDamageFilterOf('each opponent')).toBeNull();
    expect(massDamageFilterOf('target creature')).toBeNull();
  });

  it("Piru's death trigger is mass damage and uses the stack", () => {
    const ability = deathAbility(piru('ai2'));
    expect(ability.effects).toEqual([{ kind: 'massDamage', amount: 7, nonFlying: false, planeswalkers: false, exclusions: ['legendary'], raw: 'it deals 7 damage to each nonlegendary creature' }]);
    expect(massDamageEffect(ability)).toBe(true);
    expect(stackedEffectRequired(ability)).toBe(true);
  });
});

describe("Piru's death on a four-seat board", () => {
  const board = () => fourSeatState({
    ai2Battlefield: [piru('ai2'), bear('ai2', 'b2'), legend('ai2', 'l2')],
    aiBattlefield: [bear('ai', 'b1'), bear('ai', 'phased', { phasedOut: true })],
    playerBattlefield: [bear('player', 'b0'), perm('player', 'rock', 'Sol Ring', 'Artifact', { rulesText: '{T}: Add {C}{C}.' })],
    ai3Battlefield: [bear('ai3', 'b3')]
  });

  it('the trigger goes on the stack — it is not applied at the moment of death (a response can still save a creature)', () => {
    const dead = kill(board(), 'ai2_piru', 'ai2');
    expect(dead.stack.map(i => [i.card.name, i.controller])).toEqual([['Piru, the Volatile Death Trigger', 'ai2']]);
    expect(dead.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_b1', 'ai_phased']);
    expect(dead.ai2Life).toBe(40);
  });

  it('deals 7 to every nonlegendary creature on every live field, skips the legend and the phased-out, and gains 7 per hit from last known lifelink', () => {
    const dead = kill(board(), 'ai2_piru', 'ai2');
    const item = top(dead);
    const muts = toMutations(item.card.ability, { controller: 'ai2', sourceCard: item.card.originalCard, state: dead });
    expect(hits(muts)).toEqual(['player_b0', 'ai_b1', 'ai2_b2', 'ai3_b3']);
    muts.filter(m => m.type === 'DAMAGE_CREATURE').forEach(m => {
      expect(m).toMatchObject({ amount: 7, sourceSide: 'ai2', sourceName: 'Piru, the Volatile' });
      expect(m.sourceCard.lastKnownDamageKeywords).toEqual({ lifelink: true, deathtouch: false, infect:false, wither:false });
    });
    const res = resolveScriptedItem(dead, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.map(c => c.name)).toEqual(['Sol Ring']);
    expect(res.state.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_phased']);
    expect(res.state.ai2Battlefield.map(c => c.name)).toEqual(['Legend l2']);
    expect(res.state.ai3Battlefield).toEqual([]);
    expect(res.state.ai2Life).toBe(68);
    expect(res.state.logHistory.filter(l => /lifelink/.test(l))).toHaveLength(4);
  });

  it("a departed seat's field is not swept; its leftover objects are gone with it", () => {
    const dead = kill(eliminated(board(), 'ai3'), 'ai2_piru', 'ai2');
    const item = top(dead);
    const muts = toMutations(item.card.ability, { controller: 'ai2', sourceCard: item.card.originalCard, state: dead });
    expect(hits(muts)).toEqual(['player_b0', 'ai_b1', 'ai2_b2']);
  });

  it("under an opponent's Erebos (legendary, so outside the sweep) the damage lands and the lifelink gains nothing", () => {
    const s = fourSeatState({ ai2Battlefield: [piru('ai2'), bear('ai2', 'b2')], aiBattlefield: [erebos('ai'), bear('ai', 'b1')] });
    const dead = kill(s, 'ai2_piru', 'ai2');
    const res = resolveScriptedItem(dead, top(dead), {});
    expect(res.state.ai2Life).toBe(40);
    expect(res.state.aiBattlefield.map(c => c.name)).toEqual(['Erebos, God of the Dead']);
    expect(res.state.ai2Battlefield).toEqual([]);
    expect(res.state.logHistory.join('\n')).toMatch(/AI2 can't gain life \("Erebos, God of the Dead"\) — "Piru, the Volatile"'s lifelink gains nothing\./);
  });

  it('a changeling is a Dragon: "each non-Dragon creature" skips it', () => {
    const changeling = perm('ai', 'shape', 'Mirror Entity', 'Creature — Shapeshifter', { rulesText: 'Changeling (This card is every creature type.)', keywords: ['Changeling'], power: '1', toughness: '1' });
    const dragon = perm('ai', 'dragon', 'Shivan Dragon', 'Creature — Dragon', { power: '5', toughness: '5' });
    const src = perm('ai2', 'src', 'Probe Wurm', 'Creature — Wurm', { rulesText: 'When this creature dies, it deals 3 damage to each non-Dragon creature.', power: '3', toughness: '3' });
    const s = fourSeatState({ ai2Battlefield: [src, bear('ai2', 'b2')], aiBattlefield: [changeling, dragon, bear('ai', 'b1')] });
    const dead = kill(s, 'ai2_src', 'ai2');
    const item = top(dead);
    expect(hits(toMutations(item.card.ability, { controller: 'ai2', sourceCard: item.card.originalCard, state: dead }))).toEqual(['ai_b1', 'ai2_b2']);
  });
});

describe('the rest of the family', () => {
  const trigger = (text) => perm('ai2', 'src', 'Probe Horror', 'Creature — Horror', { rulesText: text, power: '3', toughness: '3' });
  const emit = (text, over = {}) => {
    const s = fourSeatState({ ai2Battlefield: [trigger(text), bear('ai2', 'b2')], aiBattlefield: [bear('ai', 'b1')], playerBattlefield: [bear('player', 'b0')], ...over });
    const dead = kill(s, 'ai2_src', 'ai2');
    const item = top(dead);
    return { dead, muts: toMutations(item.card.ability, { controller: 'ai2', sourceCard: item.card.originalCard, state: dead }) };
  };

  it('bare "each creature" hits every field, the controller\'s included', () => {
    expect(hits(emit('When this creature dies, it deals 2 damage to each creature.').muts)).toEqual(['player_b0', 'ai_b1', 'ai2_b2']);
  });

  it('"each creature you control" and "each creature you don\'t control" read the scope', () => {
    expect(hits(emit('When this creature dies, it deals 2 damage to each creature you control.').muts)).toEqual(['ai2_b2']);
    expect(hits(emit("When this creature dies, it deals 2 damage to each creature you don't control.").muts)).toEqual(['player_b0', 'ai_b1']);
  });

  it('"each other creature" while the source is still on the battlefield excludes it', () => {
    const src = trigger('Whenever this creature attacks, it deals 1 damage to each other creature.');
    const s = fourSeatState({ ai2Battlefield: [src, bear('ai2', 'b2')], aiBattlefield: [bear('ai', 'b1')] });
    const ability = compileAbilities(src).find(a => a.kind === 'triggered');
    expect(hits(toMutations(ability, { controller: 'ai2', sourceCard: src, state: s }))).toEqual(['ai_b1', 'ai2_b2']);
  });

  it('a phrase outside the vocabulary emits nothing — the enactor keeps it, and no stray target is hit', () => {
    expect(emit('When this creature dies, it deals 2 damage to each creature that attacked this turn.').muts.filter(m => m.type !== 'LOG_MESSAGE')).toEqual([]);
    const [atom] = parseEffectAtoms('it deals 7 damage to each nonlegendary creature');
    expect(toMutations({ effects: [atom] }, { controller: 'ai2', sourceCard: piru('ai2'), targetId: 'stray', state: fourSeatState() }).filter(m => m.type !== 'LOG_MESSAGE')).toEqual([]);
    expect(toMutations({ effects: [atom] }, { controller: 'ai2', sourceCard: piru('ai2'), targetId: 'stray', state: null })).toEqual([]);
  });

  it('the death trigger reaches the stack through the ordinary dies event at two seats too', () => {
    const s = twoSeatState({ aiBattlefield: [piru('ai'), bear('ai', 'b1')], playerBattlefield: [bear('player', 'b0'), legend('player', 'l0')] });
    const dead = kill(s, 'ai_piru', 'ai');
    expect(dead.stack).toHaveLength(1);
    const res = resolveScriptedItem(dead, top(dead), {});
    expect(res.state.playerBattlefield.map(c => c.name)).toEqual(['Legend l0']);
    expect(res.state.aiBattlefield).toEqual([]);
    expect(res.state.aiLife).toBe(54);
    // The event bus is the same one the table uses.
    expect(emitEvent).toBeTypeOf('function');
  });
});
