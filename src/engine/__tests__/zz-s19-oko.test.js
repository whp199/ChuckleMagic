// 0.8.5 S19 — Oko, Thief of Crowns' +1 and −5.
//
// Reported from a real game: both abilities were handed to the LLM judge and
// fizzled "with no target specified" — no target session ever opened,
// because neither compiled. Now:
//
//   +1: "Target artifact or creature loses all abilities and becomes a green
//       Elk creature with base power and toughness 3/3." — a PERMANENT
//       characteristic-setting stamp (engine/vanilla.js): no longer an
//       artifact (layer 4), green (layer 5), no abilities (layer 6 — the
//       compiler reads an empty text, hasKeyword an empty array), base 3/3
//       with counters and pumps on top (layer 7b under 7c). The stamp ends
//       with the zone change (CR 400.7).
//   −5: "Exchange control of target artifact or creature you control and
//       target creature an opponent controls with power 3 or less." — two
//       targets with DIFFERENT specs (sequencedTargetSpecs), gathered one at
//       a time, riding the stack item as `targetCardIds`, re-checked per
//       target at resolution (CR 701.10b: either illegal → no exchange), and
//       an atomic EXCHANGE_CONTROL applier.
//
// Both seats: the human clicks through the sequenced session (its labels are
// pinned here; Tabletop composes the toasts from them), the AI decides by the
// policy in engine/sequencedTargets.js, and the validator accepts the
// two-target ACTIVATE_ABILITY. Two-seat AND four-seat states.
//
// Every oracle string below is the printing in .scryfall-cache.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, parseEffectAtoms, triggerTargetSpec, sequencedTargetSpecs,
  hasTargetedEffect, toMutations, activatableAbilities
} from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { computeStatics, hasLostAllAbilities, effectiveStats } from '../statics';
import { cardColors, canTarget, wardCost } from '../targeting';
import { getStats, hasKeyword, hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { applyAiAction } from '../aiExecutor';
import { atomPolarity, POLARITY } from '../polarity';
import { applyVanillaCreature, restorePrinted, isVanillaStamped } from '../vanilla';
import { runStateBasedActions } from '../sba';
import { sweepOrphanedEquipment, unattachReason } from '../equipment';
import {
  sequencedTargetLegal, legalSequencedTargets, aiVanillaTarget, aiSequencedTargets, aiPolicyTargetsFor, aiMayAim
} from '../sequencedTargets';
import { sweepOrphanedAuras } from '../auras';

const OKO_TEXT = '+2: Create a Food token. (It\'s an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")\n' +
  '+1: Target artifact or creature loses all abilities and becomes a green Elk creature with base power and toughness 3/3.\n' +
  '−5: Exchange control of target artifact or creature you control and target creature an opponent controls with power 3 or less.';

const oko = (id, owner, over = {}) => ({
  instanceId: id, name: 'Oko, Thief of Crowns', typeLine: 'Legendary Planeswalker — Oko', rulesText: OKO_TEXT,
  manaCost: '{1}{G}{U}', cmc: 3, loyalty: '4', keywords: [], colors: ['G', 'U'], owner,
  counters: { loyalty: 6 }, tapped: false, summoningSickness: false, ...over
});
const food = (id, owner, over = {}) => ({
  instanceId: id, name: 'Food', typeLine: 'Token Artifact — Food',
  rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.', keywords: [], isToken: true,
  cmc: 0, owner, counters: {}, tapped: false, ...over
});
const solRing = (id, owner, over = {}) => ({
  instanceId: id, name: 'Sol Ring', typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.', keywords: [],
  manaCost: '{1}', cmc: 1, owner, counters: {}, tapped: false, ...over
});
const creature = (id, owner, name, power, toughness, over = {}) => ({
  instanceId: id, name, typeLine: 'Creature — Bear', rulesText: '', keywords: [],
  power: String(power), toughness: String(toughness), manaCost: `{${power}}`, cmc: power, owner,
  counters: {}, tapped: false, summoningSickness: false, ...over
});
const twoSeat = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 4, landsPlayedThisTurn: 1, ...over
});
const SEATS = ['player', 'ai', 'ai2', 'ai3'];
/** A four-seat table (the seats-mutations fixture): every AI seat an AI, the human at `player`. */
const fourSeat = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, currentPhase: 'main1'
  };
  SEATS.forEach(seat => {
    ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].forEach(z => { s[`${seat}${z}`] = []; });
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  });
  return { ...s, ...over };
};

const abilitiesOf = (walker) => {
  const [plus2, plus1, minus5] = compileAbilities(walker);
  return { plus2, plus1, minus5 };
};
/** The stack item an activation builds (Tabletop finalizeAbilityActivation / aiExecutor), aimed. */
const abilityItem = (walker, ability, controller, aim = {}) => ({
  instanceId: `${walker.instanceId}_item`, controller, isAbility: true, countered: false,
  targetCardId: null, ...aim,
  card: {
    name: `${walker.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: ability.effectText, instanceId: `${walker.instanceId}_ability_${ability.id}`,
    isAbility: true, originalCard: walker, ability
  }
});
const find = (state, id) => [...(state.playerBattlefield || []), ...(state.aiBattlefield || []),
  ...(state.ai2Battlefield || []), ...(state.ai3Battlefield || [])].find(c => c.instanceId === id);
const names = (pile) => (pile || []).map(c => c.name);
const log = (state) => state.logHistory.join('\n');

describe('S19 — the two sentences and their closed vocabulary', () => {
  it('+1 compiles to one aimed becomeVanillaCreature atom with a target spec for artifacts and creatures on any seat', () => {
    const { plus1 } = abilitiesOf(oko('p_oko', 'player'));
    expect(plus1.kind).toBe('loyalty');
    expect(plus1.confidence).toBe('parsed');
    expect(plus1.effects).toEqual([expect.objectContaining({
      kind: 'becomeVanillaCreature', target: 'artifact or creature', color: 'green', subtype: 'Elk', power: 3, toughness: 3
    })]);
    expect(hasTargetedEffect(plus1)).toBe(true);
    const spec = triggerTargetSpec(plus1);
    expect(spec).toMatchObject({ hint: 'artifact or creature', zone: 'battlefield', opponentOnly: false, ownSideOnly: false, optional: false });
    expect(spec.legal({ typeLine: 'Artifact' })).toBe(true);
    expect(spec.legal({ typeLine: 'Creature — Bear' })).toBe(true);
    expect(spec.legal({ typeLine: 'Legendary Artifact Creature — Golem' })).toBe(true);
    // Lands are neither unless animated; a planeswalker is neither.
    expect(spec.legal({ typeLine: 'Basic Land — Forest' })).toBe(false);
    expect(spec.legal({ typeLine: 'Legendary Planeswalker — Oko' })).toBe(false);
    expect(atomPolarity(plus1.effects[0])).toBe(POLARITY.HARM);
    expect(sequencedTargetSpecs(plus1)).toBeNull();
  });

  it('−5 compiles to one exchangeControl atom carrying TWO filters, seen by sequencedTargetSpecs and by nothing single-target', () => {
    const { minus5 } = abilitiesOf(oko('p_oko', 'player'));
    expect(minus5.confidence).toBe('parsed');
    expect(minus5.effects).toEqual([expect.objectContaining({
      kind: 'exchangeControl',
      targets: ['artifact or creature you control', 'creature an opponent controls with power 3 or less']
    })]);
    expect(minus5.effects[0].target).toBeUndefined();
    expect(hasTargetedEffect(minus5)).toBe(false);
    expect(triggerTargetSpec(minus5)).toBeNull();
    const specs = sequencedTargetSpecs(minus5);
    expect(specs).toHaveLength(2);
    // The session order and the words the toasts use ("choose a target — <label> (n/2)").
    expect(specs.map(s => s.label)).toEqual(['your artifact or creature', 'their creature with power 3 or less']);
    expect(specs[0]).toMatchObject({ ownSideOnly: true, opponentOnly: false, hint: 'artifact or creature you control' });
    expect(specs[1]).toMatchObject({ ownSideOnly: false, opponentOnly: true, hint: 'creature an opponent controls with power 3 or less' });
    expect(specs[0].legal({ typeLine: 'Token Artifact — Food' })).toBe(true);
    expect(specs[0].legal({ typeLine: 'Enchantment' })).toBe(false);
    expect(specs[1].legal({ typeLine: 'Creature — Bear', power: '3', toughness: '3' })).toBe(true);
    expect(specs[1].legal({ typeLine: 'Creature — Bear', power: '4', toughness: '4' })).toBe(false);
    // Power is read as the creature IS: a +1/+1 counter on a 3/3 makes it 4.
    expect(specs[1].legal({ typeLine: 'Creature — Bear', power: '3', toughness: '3', counters: { '+1/+1': 1 } })).toBe(false);
    expect(specs[1].legal({ typeLine: 'Artifact', power: '1' })).toBe(false);
  });

  it('the until-end-of-turn siblings and a filter outside the vocabulary refuse whole', () => {
    // Turn to Frog — a duration this permanent stamp must never claim.
    expect(parseEffectAtoms('Target creature loses all abilities and becomes a blue Frog with base power and toughness 1/1 until end of turn.')
      .map(e => e.kind)).toEqual(['unparsed']);
    expect(parseEffectAtoms('Exchange control of target creature you control and target creature an opponent controls with power 3 or less until end of turn.')
      .map(e => e.kind)).toEqual(['unparsed']);
    expect(parseEffectAtoms('Exchange control of target creature you control and target Aura an opponent controls.')
      .map(e => e.kind)).toEqual(['unparsed']);
  });

  it('the +1 emits only when aimed; the −5 only with two distinct ids', () => {
    const walker = oko('p_oko', 'player');
    const { plus1, minus5 } = abilitiesOf(walker);
    expect(toMutations(plus1, { controller: 'player', sourceCard: walker })).toEqual([]);
    expect(toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'x' })).toEqual([
      { type: 'BECOME_VANILLA_CREATURE', cardId: 'x', color: 'green', subtype: 'Elk', power: 3, toughness: 3, sourceName: 'Oko, Thief of Crowns' }
    ]);
    expect(toMutations(minus5, { controller: 'player', sourceCard: walker, targetId: 'a' })).toEqual([]);
    expect(toMutations(minus5, { controller: 'player', sourceCard: walker, targetIds: ['a', 'a'] })).toEqual([]);
    expect(toMutations(minus5, { controller: 'player', sourceCard: walker, targetIds: ['a', 'b'] })).toEqual([
      { type: 'EXCHANGE_CONTROL', cardIds: ['a', 'b'], sourceName: 'Oko, Thief of Crowns' }
    ]);
  });
});

describe('S19 — the +1 stamp, applied (two seats)', () => {
  it("an opponent's Sol Ring with a +1/+1 counter becomes a green 4/4 Elk creature with no abilities that is no longer an artifact", () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const s = twoSeat({
      playerBattlefield: [walker],
      aiBattlefield: [solRing('ai_ring', 'ai', { counters: { '+1/+1': 1 } })]
    });
    const item = abilityItem(walker, plus1, 'player', { targetCardId: 'ai_ring' });
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    const elk = r.state.aiBattlefield.find(c => c.instanceId === 'ai_ring');
    expect(elk).toMatchObject({ name: 'Sol Ring', typeLine: 'Creature — Elk', power: 3, toughness: 3, rulesText: '', keywords: [], owner: 'ai' });
    expect(elk.typeLine).not.toMatch(/artifact/i);
    expect(isVanillaStamped(elk)).toBe(true);
    // the counter still applies on top of the new base (layer 7b under 7c)
    expect(getStats(elk)).toEqual({ power: 4, toughness: 4 });
    expect(elk.counters).toEqual({ '+1/+1': 1 });
    // green, by the colour-setting stamp, not by the printed {1}
    expect([...cardColors(elk)]).toEqual(['green']);
    expect(elk.colors).toEqual(['G']);
    // the compiler sees nothing to activate: no mana ability, no anything
    expect(compileAbilities(elk)).toEqual([]);
    expect(activatableAbilities(elk)).toEqual([]);
    expect(r.state.stack).toEqual([]);
    expect(log(r.state)).toMatch(/"Sol Ring" loses all abilities and becomes a green Elk creature with base power and toughness 3\/3\./);
    expect(log(r.state)).toMatch(/\[Ability\] "Oko, Thief of Crowns" resolves/);
  });

  it('a creature with abilities loses its keywords (array and statics reader) and its text; a pump still applies on top', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const dragon = creature('ai_dragon', 'ai', 'Shivan Dragon', 5, 5, {
      typeLine: 'Creature — Dragon', keywords: ['Flying'],
      rulesText: 'Flying\n{R}: Shivan Dragon gets +1/+0 until end of turn.', tempPower: 2, tempToughness: 0
    });
    const s = applyMutations(twoSeat({ playerBattlefield: [walker], aiBattlefield: [dragon] }),
      toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_dragon' }), 'player', {});
    const elk = s.aiBattlefield[0];
    expect(elk.typeLine).toBe('Creature — Elk');
    expect(hasKeyword(elk, 'flying')).toBe(false);
    expect(hasKeywordWithStatics(elk, 'flying', computeStatics(s))).toBe(false);
    expect(compileAbilities(elk)).toEqual([]);
    expect(getStats(elk)).toEqual({ power: 5, toughness: 3 });   // 3/3 + the +2/+0 pump
    // the +1 is a stamp, not a transform Aura: the statics record is untouched
    expect(hasLostAllAbilities(computeStatics(s), elk)).toBe(false);
  });

  it('a legendary commander turned into an Elk is still a legendary commander; Equipment on it stays attached; an elkified Equipment has no Equip and detaches (CR 704.5p)', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const cmd = creature('ai_cmd', 'ai', 'Kefka', 4, 4, {
      typeLine: 'Legendary Creature — Human Wizard', isCommander: true, rulesText: 'Flying', keywords: ['Flying']
    });
    const boots = { instanceId: 'ai_boots', name: 'Swiftfoot Boots', typeLine: 'Artifact — Equipment', owner: 'ai',
      rulesText: 'Equipped creature has hexproof and haste.\nEquip {1}', keywords: ['Equip'], cmc: 2, counters: {}, tapped: false, attachedTo: 'ai_cmd' };
    const s1 = applyMutations(twoSeat({ playerBattlefield: [walker], aiBattlefield: [cmd, boots] }),
      toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_cmd' }), 'player', {});
    const elk = s1.aiBattlefield.find(c => c.instanceId === 'ai_cmd');
    expect(elk.typeLine).toBe('Legendary Creature — Elk');
    expect(elk.isCommander).toBe(true);
    expect(s1.aiBattlefield.find(c => c.instanceId === 'ai_boots').attachedTo).toBe('ai_cmd');
    // Now the Equipment itself: Equip is gone, its grant is gone, and it is
    // NO LONGER ATTACHED. This pin used to assert `attachedTo === 'ai_cmd'`
    // as the intended state, and the verifier of the first cut caught it: an
    // Elk is neither an Aura, an Equipment nor a Fortification, so CR 704.5p
    // unattaches it as a state-based action (an Equipment that is also a
    // creature could not equip either, CR 301.5c) — and while it stayed, the
    // legend rule and "for each Equipment attached to it" both counted it.
    const s2 = applyMutations(s1, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_boots' }), 'player', {});
    const elkBoots = s2.aiBattlefield.find(c => c.instanceId === 'ai_boots');
    expect(elkBoots.typeLine).toBe('Creature — Elk');
    expect(elkBoots).not.toHaveProperty('attachedTo');
    expect(elkBoots).not.toHaveProperty('attachedToName');
    expect(log(s2)).toMatch(/\[Equipment\] "Swiftfoot Boots" detaches — it is neither an Aura, an Equipment nor a Fortification, so it can't be attached \(CR 704\.5p\)\./);
    expect(activatableAbilities(elkBoots)).toEqual([]);
    expect(hasKeywordWithStatics(elk, 'haste', computeStatics(s2))).toBe(false);
  });

  it('a Food token stays a token; a same-turn animation is superseded rather than restored at cleanup', () => {
    const stamp = { color: 'green', subtype: 'Elk', power: 3, toughness: 3 };
    const elkFood = applyVanillaCreature(food('p_food', 'player'), stamp);
    expect(elkFood.typeLine).toBe('Token Creature — Elk');
    expect(elkFood.isToken).toBe(true);
    // Cyberdrive-animated Sol Ring (originalPower: null, originalTypeLine)
    const animated = { ...solRing('ai_ring', 'ai'), typeLine: 'Artifact Creature', power: 4, toughness: 4, originalTypeLine: 'Artifact', originalPower: null, originalToughness: null };
    const elk = applyVanillaCreature(animated, stamp);
    expect(elk).not.toHaveProperty('originalTypeLine');
    expect(elk).not.toHaveProperty('originalPower');
    expect(elk.vanillaOf).toMatchObject({ typeLine: 'Artifact', power: null, toughness: null, rulesText: '{T}: Add {C}{C}.' });
    // a second stamp keeps the FIRST record
    expect(applyVanillaCreature(elk, { ...stamp, subtype: 'Frog' }).vanillaOf).toEqual(elk.vanillaOf);
    // and the restore is the printed rock
    const back = restorePrinted(elk);
    expect(back).toMatchObject({ typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.', keywords: [] });
    expect(back).not.toHaveProperty('power');
    expect(back).not.toHaveProperty('vanillaOf');
    expect(back).not.toHaveProperty('setColors');
  });

  it('an Elk that dies is its printed card again in the graveyard (CR 400.7), and the log says so', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const s1 = applyMutations(twoSeat({ playerBattlefield: [walker], aiBattlefield: [solRing('ai_ring', 'ai')] }),
      toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_ring' }), 'player', {});
    expect(s1.aiBattlefield[0].typeLine).toBe('Creature — Elk');
    const s2 = applyMutations(s1, [{ type: 'MOVE_CARD', cardId: 'ai_ring', to: 'graveyard' }], 'player', {});
    expect(s2.aiBattlefield).toEqual([]);
    const dead = s2.aiGraveyard.find(c => c.instanceId === 'ai_ring');
    expect(dead).toMatchObject({ name: 'Sol Ring', typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.' });
    expect(dead).not.toHaveProperty('vanillaOf');
    expect(dead).not.toHaveProperty('power');
    expect(log(s2)).toMatch(/\[Vanilla\] "Sol Ring" leaves the battlefield and has its printed characteristics again\./);
  });
});

describe('S19 — the +1 by the AI, by policy', () => {
  it("the policy elkifies the opponent's best permanent — a creature by power and mana value, an artifact by what it loses — never its own, never a gift", () => {
    const walker = oko('ai_oko', 'ai');
    const { plus1 } = abilitiesOf(walker);
    const spec = triggerTargetSpec(plus1);
    const s = twoSeat({
      aiBattlefield: [walker, creature('ai_big', 'ai', 'Own Titan', 6, 6), food('ai_food', 'ai')],
      playerBattlefield: [
        creature('p_token', 'player', 'Bear Token', 2, 2, { isToken: true, typeLine: 'Token Creature — Bear', cmc: 0 }),
        solRing('p_ring', 'player'),
        creature('p_titan', 'player', 'Grave Titan', 6, 6, { rulesText: 'Deathtouch', keywords: ['Deathtouch'] })
      ]
    });
    expect(aiVanillaTarget(s, 'ai', spec, walker)).toBe('p_titan');
    expect(aiPolicyTargetsFor(s, 'ai', plus1, walker)).toEqual({ targetCardId: 'p_titan' });
    // With only a vanilla 2/2 token to aim at, the Elk would be a gift: hold.
    const bare = { ...s, playerBattlefield: [s.playerBattlefield[0]] };
    expect(aiVanillaTarget(bare, 'ai', spec, walker)).toBeNull();
    expect(aiPolicyTargetsFor(bare, 'ai', plus1, walker)).toBeNull();
    // A Sol Ring alone is worth taking: it loses its whole function.
    const ringOnly = { ...s, playerBattlefield: [s.playerBattlefield[1]] };
    expect(aiVanillaTarget(ringOnly, 'ai', spec, walker)).toBe('p_ring');
    // Hexproof is honoured through canTarget.
    const shielded = { ...s, playerBattlefield: [{ ...s.playerBattlefield[2], keywords: ['Deathtouch', 'Hexproof'], rulesText: 'Deathtouch, hexproof' }] };
    expect(aiVanillaTarget(shielded, 'ai', spec, walker)).toBeNull();
  });

  it('the practice opponent proposes the +1 WITH its target, the validator accepts it, the executor stacks it and it resolves', () => {
    const walker = oko('ai_oko', 'ai');
    const s = twoSeat({
      activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 1,
      aiBattlefield: [walker],
      playerBattlefield: [creature('p_titan', 'player', 'Grave Titan', 6, 6, { rulesText: 'Deathtouch', keywords: ['Deathtouch'] })]
    });
    // The aimed +1 (their Titan) outranks the bare +2; the −5 has nothing to give and is held.
    const proposal = generateDummyActions(s);
    const activate = proposal.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_oko', abilityId: abilitiesOf(walker).plus1.id, targetCardId: 'p_titan' });
    const checked = validateAiAction(s, activate);
    expect(checked.ok).toBe(true);
    const applied = applyAiAction(s, checked.action, { tokensData: [], sandboxMode: false });
    const item = applied.state.stack[applied.state.stack.length - 1];
    expect(item).toMatchObject({ controller: 'ai', targetCardId: 'p_titan', isAbility: true });
    const r = resolveScriptedItem(applied.state, item, {});
    expect(r.handled).toBe(true);
    expect(r.state.playerBattlefield[0]).toMatchObject({ name: 'Grave Titan', typeLine: 'Creature — Elk', keywords: [], rulesText: '' });
    expect(getStats(r.state.playerBattlefield[0])).toEqual({ power: 3, toughness: 3 });
  });
});

describe('S19 — the −5 exchange (two seats)', () => {
  const board = () => {
    const walker = oko('p_oko', 'player');
    return {
      walker,
      state: twoSeat({
        playerBattlefield: [walker, food('p_food', 'player', { tapped: true }), creature('p_bear', 'player', 'Own Bear', 2, 2)],
        aiBattlefield: [
          creature('ai_bear', 'ai', 'Their Bear', 3, 3, { tapped: true, rulesText: 'Trample', keywords: ['Trample'], counters: { '+1/+1': 0 } }),
          creature('ai_big', 'ai', 'Their Titan', 4, 4)
        ]
      })
    };
  };

  it('legality per spec: the first must be yours, the second theirs with power 3 or less; hexproof and shroud count', () => {
    const { walker, state } = board();
    const [give, take] = sequencedTargetSpecs(abilitiesOf(walker).minus5);
    expect(sequencedTargetLegal(state, give, 'p_food', walker, 'player')).toBe(true);
    expect(sequencedTargetLegal(state, give, 'p_bear', walker, 'player')).toBe(true);
    expect(sequencedTargetLegal(state, give, 'ai_bear', walker, 'player')).toBe(false);   // theirs
    expect(sequencedTargetLegal(state, give, 'p_oko', walker, 'player')).toBe(false);     // a planeswalker
    expect(sequencedTargetLegal(state, take, 'ai_bear', walker, 'player')).toBe(true);
    expect(sequencedTargetLegal(state, take, 'ai_big', walker, 'player')).toBe(false);    // power 4
    expect(sequencedTargetLegal(state, take, 'p_bear', walker, 'player')).toBe(false);    // yours
    expect(legalSequencedTargets(state, give, walker, 'player').map(x => x.card.instanceId)).toEqual(['p_food', 'p_bear']);
    expect(legalSequencedTargets(state, take, walker, 'player').map(x => x.card.instanceId)).toEqual(['ai_bear']);
    const shrouded = { ...state, aiBattlefield: [{ ...state.aiBattlefield[0], keywords: ['Trample', 'Hexproof'] }] };
    expect(sequencedTargetLegal(shrouded, take, 'ai_bear', walker, 'player')).toBe(false);
    expect(canTarget(walker, 'player', shrouded.aiBattlefield[0], 'ai', computeStatics(shrouded))).toBe(false);
  });

  it('resolves: a tapped Food for a tapped 3-power creature — both move, tapped state and counters kept, the taken creature is summoning sick', () => {
    const { walker, state } = board();
    const { minus5 } = abilitiesOf(walker);
    const item = abilityItem(walker, minus5, 'player', { targetCardIds: ['p_food', 'ai_bear'] });
    const r = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(names(r.state.playerBattlefield)).toEqual(['Oko, Thief of Crowns', 'Own Bear', 'Their Bear']);
    expect(names(r.state.aiBattlefield)).toEqual(['Their Titan', 'Food']);
    const bear = r.state.playerBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(bear).toMatchObject({ owner: 'ai', tapped: true, summoningSickness: true, attacking: false, keywords: ['Trample'] });
    expect(canDeclareAttacker({ ...bear, tapped: false }).ok).toBe(false);          // no haste: not this turn
    expect(canDeclareAttacker({ ...bear, tapped: false, keywords: ['Trample', 'Haste'] }).ok).toBe(true);
    const gone = r.state.aiBattlefield.find(c => c.instanceId === 'p_food');
    expect(gone).toMatchObject({ owner: 'player', tapped: true, summoningSickness: true });
    expect(r.state.stack).toEqual([]);
    expect(log(r.state)).toMatch(/^PLAYER and AI exchange control of "Food" and "Their Bear"\.$/m);
  });

  it('fizzles WHOLE when one target left before resolution (CR 701.10b): the Food stays home', () => {
    const { walker, state } = board();
    const { minus5 } = abilitiesOf(walker);
    const item = abilityItem(walker, minus5, 'player', { targetCardIds: ['p_food', 'ai_bear'] });
    const gone = { ...state, aiBattlefield: state.aiBattlefield.filter(c => c.instanceId !== 'ai_bear'), stack: [item] };
    const r = resolveScriptedItem(gone, item, {});
    expect(r.handled).toBe(true);
    expect(names(r.state.playerBattlefield)).toEqual(['Oko, Thief of Crowns', 'Food', 'Own Bear']);
    expect(names(r.state.aiBattlefield)).toEqual(['Their Titan']);
    expect(r.state.stack).toEqual([]);
    expect(log(r.state)).toMatch(/\[Fizzle\] "Oko, Thief of Crowns": one of its targets has left the battlefield — no exchange, it does nothing\./);
  });

  it('fizzles WHOLE when one target became illegal in response: a +1/+1 counter takes the bear to power 4', () => {
    const { walker, state } = board();
    const { minus5 } = abilitiesOf(walker);
    const item = abilityItem(walker, minus5, 'player', { targetCardIds: ['p_food', 'ai_bear'] });
    const grown = { ...state, aiBattlefield: state.aiBattlefield.map(c => (c.instanceId === 'ai_bear' ? { ...c, counters: { '+1/+1': 1 } } : c)), stack: [item] };
    const r = resolveScriptedItem(grown, item, {});
    expect(r.handled).toBe(true);
    expect(names(r.state.aiBattlefield)).toEqual(['Their Bear', 'Their Titan']);
    expect(log(r.state)).toMatch(/\[Fizzle\] "Oko, Thief of Crowns": "Their Bear" is no longer a legal target \(their creature with power 3 or less\) — no exchange, it does nothing\./);
  });

  it('the applier alone refuses a one-sided or same-seat exchange out loud', () => {
    const { state } = board();
    const oneGone = applyMutations(state, [{ type: 'EXCHANGE_CONTROL', cardIds: ['p_food', 'nobody'] }], 'player', {});
    expect(names(oneGone.playerBattlefield)).toEqual(names(state.playerBattlefield));
    expect(log(oneGone)).toMatch(/\[Control\] No exchange — "Food" has no counterpart on the battlefield\./);
    const sameSeat = applyMutations(state, [{ type: 'EXCHANGE_CONTROL', cardIds: ['p_food', 'p_bear'] }], 'player', {});
    expect(names(sameSeat.playerBattlefield)).toEqual(names(state.playerBattlefield));
    expect(log(sameSeat)).toMatch(/\[Control\] No exchange — "Food" and "Own Bear" are controlled by the same player\./);
  });

  it('the validator accepts the two-target ACTIVATE_ABILITY in spec order and refuses power 4, a duplicate, the wrong side and a missing list', () => {
    const walker = oko('ai_oko', 'ai');
    const { minus5 } = abilitiesOf(walker);
    const s = twoSeat({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [walker, food('ai_food', 'ai')],
      playerBattlefield: [creature('p_bear', 'player', 'Bear', 3, 3), creature('p_big', 'player', 'Titan', 4, 4)]
    });
    const base = { type: 'ACTIVATE_ABILITY', cardId: 'ai_oko', abilityId: minus5.id };
    expect(validateAiAction(s, { ...base, targetCardIds: ['ai_food', 'p_bear'] })).toMatchObject({ ok: true, action: { targetCardIds: ['ai_food', 'p_bear'] } });
    expect(validateAiAction(s, { ...base, targetCardIds: ['ai_food', 'p_big'] })).toMatchObject({ ok: false, reason: expect.stringMatching(/target 2 must be their creature with power 3 or less, and "Titan" is not one/) });
    expect(validateAiAction(s, { ...base, targetCardIds: ['p_bear', 'ai_food'] })).toMatchObject({ ok: false, reason: expect.stringMatching(/target 1 must be your artifact or creature/) });
    expect(validateAiAction(s, { ...base, targetCardIds: ['ai_food', 'ai_food'] })).toMatchObject({ ok: false, reason: expect.stringMatching(/different permanents/) });
    expect(validateAiAction(s, { ...base, targetCardId: 'p_bear' })).toMatchObject({ ok: false, reason: expect.stringMatching(/pass targetCardIds with 2 battlefield instance ids/) });
  });

  it("the AI's policy gives its worst permanent (the Food) for the opponent's best eligible creature, holds when the trade is not a gain, and the executor carries both ids", () => {
    const walker = oko('ai_oko', 'ai');
    const { minus5 } = abilitiesOf(walker);
    const s = twoSeat({
      activePlayer: 'ai', priorityPlayer: 'ai',
      aiBattlefield: [walker, creature('ai_bear', 'ai', 'Own Bear', 2, 2), food('ai_food', 'ai')],
      playerBattlefield: [
        creature('p_small', 'player', 'Small', 1, 1),
        creature('p_bear', 'player', 'Best', 3, 3, { rulesText: 'Trample', keywords: ['Trample'] }),
        creature('p_big', 'player', 'Titan', 4, 4)
      ]
    });
    expect(aiSequencedTargets(s, 'ai', minus5, walker)).toEqual(['ai_food', 'p_bear']);
    expect(aiPolicyTargetsFor(s, 'ai', minus5, walker)).toEqual({ targetCardIds: ['ai_food', 'p_bear'] });
    // nothing worth taking: only a 1/1 across the table, and only a 2/2 to give
    const poor = { ...s, aiBattlefield: [walker, s.aiBattlefield[1]], playerBattlefield: [s.playerBattlefield[0]] };
    expect(aiSequencedTargets(poor, 'ai', minus5, walker)).toBeNull();
    // The practice opponent's own proposal carries the pair, and the executor
    // stamps it on the item. A board where the +1 has nothing worth elkifying
    // (two vanilla tokens — an Elk would be a gift) and the −5 has a gainful
    // trade (a Food for a 3/3 token): the aimed −5 outranks the bare +2.
    const trade = twoSeat({
      activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 1,
      aiBattlefield: [walker, food('ai_food', 'ai')],
      playerBattlefield: [
        creature('p_small', 'player', 'Small', 1, 1, { isToken: true, typeLine: 'Token Creature — Bear', cmc: 0 }),
        creature('p_bear', 'player', 'Best', 3, 3, { isToken: true, typeLine: 'Token Creature — Bear', cmc: 0 })
      ]
    });
    expect(aiPolicyTargetsFor(trade, 'ai', abilitiesOf(walker).plus1, walker)).toBeNull();
    const proposal = generateDummyActions(trade);
    const activate = proposal.actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_oko', abilityId: minus5.id, targetCardIds: ['ai_food', 'p_bear'] });
    const applied = applyAiAction(trade, validateAiAction(trade, activate).action, { tokensData: [], sandboxMode: false });
    const item = applied.state.stack[applied.state.stack.length - 1];
    expect(item.targetCardIds).toEqual(['ai_food', 'p_bear']);
    const r = resolveScriptedItem(applied.state, item, {});
    expect(names(r.state.aiBattlefield)).toEqual(['Oko, Thief of Crowns', 'Best']);
    expect(names(r.state.playerBattlefield)).toEqual(['Small', 'Food']);
  });
});

describe('S19 — four seats', () => {
  it('ai2 exchanges its Food with ai3 (by policy, through the rung): both cross the table, owners kept', () => {
    const walker = oko('ai2_oko', 'ai2');
    const { minus5 } = abilitiesOf(walker);
    const s = fourSeat({
      activePlayer: 'ai2', priorityPlayer: 'ai2',
      ai2Battlefield: [walker, food('ai2_food', 'ai2')],
      ai3Battlefield: [creature('ai3_bear', 'ai3', 'AI3 Bear', 3, 3, { rulesText: 'Trample', keywords: ['Trample'] })],
      aiBattlefield: [creature('ai_small', 'ai', 'AI Small', 1, 1)],
      playerBattlefield: [creature('p_big', 'player', 'Player Titan', 4, 4)]
    });
    expect(aiSequencedTargets(s, 'ai2', minus5, walker)).toEqual(['ai2_food', 'ai3_bear']);
    // an item with no ids (the harness's bare activation) takes the policy pick in the rung
    const item = abilityItem(walker, minus5, 'ai2');
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(names(r.state.ai2Battlefield)).toEqual(['Oko, Thief of Crowns', 'AI3 Bear']);
    expect(names(r.state.ai3Battlefield)).toEqual(['Food']);
    expect(r.state.ai2Battlefield[1]).toMatchObject({ owner: 'ai3', summoningSickness: true });
    expect(r.state.ai3Battlefield[0]).toMatchObject({ owner: 'ai2', summoningSickness: true });
    expect(names(r.state.aiBattlefield)).toEqual(['AI Small']);
    expect(names(r.state.playerBattlefield)).toEqual(['Player Titan']);
    expect(log(r.state)).toMatch(/^AI2 and AI3 exchange control of "Food" and "AI3 Bear"\.$/m);
  });

  it("the human targets ai3's creature with the +1 and with the −5; a third seat's Elk that dies is restored in ai3's graveyard", () => {
    const walker = oko('p_oko', 'player');
    const { plus1, minus5 } = abilitiesOf(walker);
    const s = fourSeat({
      playerBattlefield: [walker, food('p_food', 'player')],
      aiBattlefield: [creature('ai_bear', 'ai', 'AI Bear', 2, 2)],
      ai2Battlefield: [solRing('ai2_ring', 'ai2')],
      ai3Battlefield: [creature('ai3_bear', 'ai3', 'AI3 Bear', 3, 3, { rulesText: 'Trample', keywords: ['Trample'] }), solRing('ai3_ring', 'ai3')]
    });
    // the +1 on ai3's Sol Ring (any seat's battlefield is offered)
    expect(triggerTargetSpec(plus1).legal(find(s, 'ai3_ring'))).toBe(true);
    const p1 = abilityItem(walker, plus1, 'player', { targetCardId: 'ai3_ring' });
    const r1 = resolveScriptedItem({ ...s, stack: [p1] }, p1, {});
    expect(r1.state.ai3Battlefield.find(c => c.instanceId === 'ai3_ring')).toMatchObject({ typeLine: 'Creature — Elk', power: 3, toughness: 3, owner: 'ai3' });
    // the −5: ai3's bear is "their creature" from the human's seat; ai's 2/2 too, ai2's ring is not a creature
    const [give, take] = sequencedTargetSpecs(minus5);
    expect(legalSequencedTargets(r1.state, give, walker, 'player').map(x => x.card.instanceId)).toEqual(['p_food']);
    expect(legalSequencedTargets(r1.state, take, walker, 'player').map(x => `${x.seat}:${x.card.instanceId}`))
      .toEqual(['ai:ai_bear', 'ai3:ai3_bear', 'ai3:ai3_ring']);
    const m5 = abilityItem(walker, minus5, 'player', { targetCardIds: ['p_food', 'ai3_bear'] });
    const r2 = resolveScriptedItem({ ...r1.state, stack: [m5] }, m5, {});
    expect(names(r2.state.playerBattlefield)).toEqual(['Oko, Thief of Crowns', 'AI3 Bear']);
    expect(names(r2.state.ai3Battlefield)).toEqual(['Sol Ring', 'Food']);
    expect(log(r2.state)).toMatch(/^PLAYER and AI3 exchange control of "Food" and "AI3 Bear"\.$/m);
    // ai3's Elk dies: restored in ai3's graveyard, not anyone else's
    const r3 = applyMutations(r2.state, [{ type: 'MOVE_CARD', cardId: 'ai3_ring', to: 'graveyard' }], 'player', {});
    expect(r3.ai3Graveyard.find(c => c.instanceId === 'ai3_ring')).toMatchObject({ typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.' });
    expect(r3.ai3Graveyard[0]).not.toHaveProperty('vanillaOf');
  });

  it('the AI-played human chair (seats.player.kind === "ai") takes the policy arm in the rung when its item carries no ids', () => {
    const walker = oko('p_oko', 'player');
    const { minus5 } = abilitiesOf(walker);
    const s = fourSeat({
      seats: { player: { kind: 'ai', personaId: 'jace' }, ai: { kind: 'ai', personaId: null }, ai2: { kind: 'ai', personaId: null }, ai3: { kind: 'ai', personaId: null } },
      playerBattlefield: [walker, food('p_food', 'player')],
      ai3Battlefield: [creature('ai3_bear', 'ai3', 'AI3 Bear', 3, 3, { rulesText: 'Trample', keywords: ['Trample'] })]
    });
    const item = abilityItem(walker, minus5, 'player');
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(names(r.state.playerBattlefield)).toEqual(['Oko, Thief of Crowns', 'AI3 Bear']);
    expect(names(r.state.ai3Battlefield)).toEqual(['Food']);
    // a HUMAN chair's item with no ids is an honest nothing, never the enactor's guess
    const human = { ...s, seats: { ...s.seats, player: { kind: 'human', personaId: null } }, stack: [item] };
    const h = resolveScriptedItem(human, item, {});
    expect(h.handled).toBe(true);
    expect(names(h.state.playerBattlefield)).toEqual(['Oko, Thief of Crowns', 'Food']);
    expect(log(h.state)).toMatch(/\[Fizzle\] "Oko, Thief of Crowns": no targets were chosen — no exchange, it does nothing\./);
  });
});


// ---------------------------------------------------------------------------
// The verifier's three findings on the first cut, pinned.
// ---------------------------------------------------------------------------
describe('S19 — an elkified Equipment is unattached as a state-based action (CR 704.5p, 301.5c)', () => {
  const equipment = (id, owner, host, over = {}) => ({
    instanceId: id, name: 'Bonesplitter', typeLine: 'Artifact — Equipment', owner, cmc: 1, counters: {}, tapped: false,
    rulesText: 'Equipped creature gets +2/+0.\nEquip {1}', keywords: ['Equip'],
    attachedTo: host.instanceId, attachedToName: host.name, ...over
  });

  it('two seats: the Elk leaves its host, the host loses the grant, the sweep names the rule; a second SBA pass is a no-op', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const host = creature('ai_host', 'ai', 'Host', 2, 2);
    const s0 = twoSeat({ playerBattlefield: [walker], aiBattlefield: [host, equipment('ai_split', 'ai', host)] });
    expect(effectiveStats(s0, s0.aiBattlefield[0])).toEqual({ power: 4, toughness: 2 });
    const s1 = applyMutations(s0, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_split' }), 'player', {});
    const elk = s1.aiBattlefield.find(c => c.instanceId === 'ai_split');
    expect(elk).toMatchObject({ typeLine: 'Creature — Elk', rulesText: '' });
    expect(elk).not.toHaveProperty('attachedTo');
    expect(elk).not.toHaveProperty('attachedToName');
    expect(effectiveStats(s1, s1.aiBattlefield[0])).toEqual({ power: 2, toughness: 2 });
    expect(log(s1)).toMatch(/"Bonesplitter" loses all abilities and becomes a green Elk creature/);
    expect(log(s1)).toMatch(/\[Equipment\] "Bonesplitter" detaches — it is neither an Aura, an Equipment nor a Fortification, so it can't be attached \(CR 704\.5p\)\./);
    // Already unattached: the sweep has nothing to say and returns the same state.
    expect(sweepOrphanedEquipment(s1)).toBe(s1);
    expect(runStateBasedActions(s1).aiBattlefield.find(c => c.instanceId === 'ai_split')).not.toHaveProperty('attachedTo');
  });

  it('the rule itself: an Equipment that is also a creature detaches unless it has reconfigure; a bestowed Aura creature and an Equipment on a live host stay', () => {
    const host = creature('p_host', 'player', 'Host', 2, 2);
    const hostIds = new Set(['p_host']);
    expect(unattachReason(equipment('e1', 'player', host), hostIds)).toBeNull();
    expect(unattachReason(equipment('e2', 'player', host, { typeLine: 'Artifact Creature — Equipment', power: '2', toughness: '2' }), hostIds))
      .toBe("an Equipment that is also a creature can't equip (CR 301.5c)");
    expect(unattachReason(equipment('e3', 'player', host, {
      name: 'Lizard Blades', typeLine: 'Artifact Creature — Equipment Lizard', power: '1', toughness: '1',
      rulesText: 'Double strike\nEquipped creature has double strike.\nReconfigure {2}', keywords: ['Double strike', 'Reconfigure']
    }), hostIds)).toBeNull();
    expect(unattachReason(equipment('e4', 'player', host, { typeLine: 'Enchantment Creature — Aura', rulesText: 'Bestow {2}{B}{B}', keywords: ['Bestow'] }), hostIds)).toBeNull();
    expect(unattachReason(equipment('e5', 'player', host), new Set())).toBe('the creature it equipped left the battlefield');
    expect(unattachReason(creature('c1', 'player', 'Loose', 1, 1), hostIds)).toBeNull();
    // Through the sweep: the animated Equipment detaches and its log names the rule.
    const s = twoSeat({ playerBattlefield: [host, equipment('e2', 'player', host, { typeLine: 'Artifact Creature — Equipment', power: '2', toughness: '2' })] });
    const out = sweepOrphanedEquipment(s);
    expect(out.playerBattlefield[1]).not.toHaveProperty('attachedTo');
    expect(out.logHistory).toEqual(['[Equipment] "Bonesplitter" detaches — an Equipment that is also a creature can\'t equip (CR 301.5c).']);
  });

  it("four seats: ai2's Oko elkifies ai3's Equipment through the rung; it detaches on ai3's field and ai3's host loses the grant", () => {
    const walker = oko('ai2_oko', 'ai2');
    const { plus1 } = abilitiesOf(walker);
    const host = creature('ai3_host', 'ai3', 'Host', 2, 2);
    const s = fourSeat({ activePlayer: 'ai2', priorityPlayer: 'ai2',
      ai2Battlefield: [walker], ai3Battlefield: [host, equipment('ai3_split', 'ai3', host)] });
    const item = abilityItem(walker, plus1, 'ai2', { targetCardId: 'ai3_split' });
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    const elk = r.state.ai3Battlefield.find(c => c.instanceId === 'ai3_split');
    expect(elk).toMatchObject({ typeLine: 'Creature — Elk', owner: 'ai3' });
    expect(elk).not.toHaveProperty('attachedTo');
    expect(effectiveStats(r.state, r.state.ai3Battlefield[0])).toEqual({ power: 2, toughness: 2 });
    expect(log(r.state)).toMatch(/\[Equipment\] "Bonesplitter" detaches — it is neither an Aura, an Equipment nor a Fortification/);
  });
});

describe('S19 — a granted keyword flag does not survive "loses all abilities"', () => {
  it('a creature taken with haste (GAIN_CONTROL) and then elkified has no haste and is summoning sick; a grant AFTER the stamp still applies', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const s0 = twoSeat({ activePlayer: 'player', playerBattlefield: [walker],
      aiBattlefield: [creature('ai_bear', 'ai', 'Their Bear', 2, 2, { keywords: [], rulesText: '' })] });
    // Act of Treason: untap, haste, until end of turn.
    const taken = applyMutations(s0, [{ type: 'GAIN_CONTROL', cardId: 'ai_bear', controller: 'player', untap: true, haste: true, duration: 'endOfTurn' }], 'player', {});
    const bear = taken.playerBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(bear).toMatchObject({ haste: true, summoningSickness: false, controlUntilEndOfTurn: true });
    expect(hasKeyword(bear, 'haste')).toBe(true);
    expect(canDeclareAttacker(bear).ok).toBe(true);
    // A pre-stamp grant, too: flying and protection from red until end of turn.
    const pumped = applyMutations(taken, [{ type: 'GRANT_TEMP', cardIds: ['ai_bear'], tempPower: 1, tempToughness: 1, flags: ['flying'], protection: ['red'] }], 'player', {});
    expect(pumped.playerBattlefield.find(c => c.instanceId === 'ai_bear')).toMatchObject({ flying: true, tempGrants: ['flying'], tempProtection: ['red'] });
    // The stamp: every granted ability goes with the printed ones (all earlier timestamps).
    const s1 = applyMutations(pumped, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_bear' }), 'player', {});
    const elk = s1.playerBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(elk.typeLine).toBe('Creature — Elk');
    expect(elk).not.toHaveProperty('haste');
    expect(elk).not.toHaveProperty('flying');
    expect(elk).not.toHaveProperty('tempGrants');
    expect(elk).not.toHaveProperty('tempProtection');
    expect(hasKeyword(elk, 'haste')).toBe(false);
    expect(hasKeywordWithStatics(elk, 'haste', computeStatics(s1))).toBe(false);
    expect(hasKeyword(elk, 'flying')).toBe(false);
    // Without the haste it is a creature that changed control this turn (CR 302.6).
    expect(elk.summoningSickness).toBe(true);
    expect(canDeclareAttacker(elk).ok).toBe(false);
    expect(getStats(elk)).toEqual({ power: 4, toughness: 4 });   // the +1/+1 pump is not an ability and stays
    expect(elk.controlUntilEndOfTurn).toBe(true);                 // the control effect itself is untouched
    // A later grant has a later timestamp and applies to the Elk.
    const s2 = applyMutations(s1, [{ type: 'GRANT_TEMP', cardIds: ['ai_bear'], flags: ['haste'] }], 'player', {});
    const hasty = s2.playerBattlefield.find(c => c.instanceId === 'ai_bear');
    expect(hasKeyword(hasty, 'haste')).toBe(true);
    expect(canDeclareAttacker(hasty).ok).toBe(true);
  });

  it('a creature the controller has had all along keeps attacking after its granted haste is stripped: only the take is summoning sick', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const own = creature('ai_bear', 'ai', 'Their Bear', 2, 2, { haste: true, tempGrants: ['haste'] });
    const s1 = applyMutations(twoSeat({ playerBattlefield: [walker], aiBattlefield: [own] }),
      toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_bear' }), 'player', {});
    const elk = s1.aiBattlefield[0];
    expect(elk).not.toHaveProperty('haste');
    expect(elk.summoningSickness).toBe(false);
    expect(canDeclareAttacker(elk).ok).toBe(true);
  });

  it('four seats: ai3\'s creature taken by ai2 with haste, elkified by the human — no haste, summoning sick on ai2\'s field', () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const s0 = fourSeat({ playerBattlefield: [walker], ai3Battlefield: [creature('ai3_bear', 'ai3', 'Bear', 2, 2)] });
    const taken = applyMutations(s0, [{ type: 'GAIN_CONTROL', cardId: 'ai3_bear', controller: 'ai2', haste: true, duration: 'endOfTurn' }], 'ai2', {});
    expect(taken.ai2Battlefield[0]).toMatchObject({ haste: true, summoningSickness: false });
    const s1 = applyMutations(taken, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai3_bear' }), 'player', {});
    const elk = s1.ai2Battlefield[0];
    expect(elk).toMatchObject({ typeLine: 'Creature — Elk', owner: 'ai3', summoningSickness: true });
    expect(elk).not.toHaveProperty('haste');
    expect(hasKeyword(elk, 'haste')).toBe(false);
  });
});

describe('S19 — the practice opponent\'s loyalty floor', () => {
  const board = (loyalty) => twoSeat({
    activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', landsPlayedThisTurn: 1,
    aiBattlefield: [oko('ai_oko', 'ai', { counters: { loyalty } }), food('ai_food', 'ai')],
    playerBattlefield: [creature('p_bear', 'player', 'Best', 3, 3, { isToken: true, typeLine: 'Token Creature — Bear', cmc: 0 })]
  });

  it('at exactly 5 loyalty the gainful −5 is held (it would kill Oko) and the +2 is taken; at 6 the −5 fires', () => {
    const walker = oko('ai_oko', 'ai');
    const { plus2, minus5 } = abilitiesOf(walker);
    const atFive = generateDummyActions(board(5)).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(atFive).toMatchObject({ cardId: 'ai_oko', abilityId: plus2.id });
    expect(atFive).not.toHaveProperty('targetCardIds');
    const atSix = generateDummyActions(board(6)).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(atSix).toMatchObject({ cardId: 'ai_oko', abilityId: minus5.id, targetCardIds: ['ai_food', 'p_bear'] });
    // Legality is not what holds it: the −5 at 5 loyalty is a legal activation.
    expect(validateAiAction(board(5), { type: 'ACTIVATE_ABILITY', cardId: 'ai_oko', abilityId: minus5.id, targetCardIds: ['ai_food', 'p_bear'] }).ok).toBe(true);
  });

  it('four seats: the floor holds for a walker on the practice seat with two opponents to take from', () => {
    const walker = oko('ai_oko', 'ai', { counters: { loyalty: 5 } });
    const s = fourSeat({
      activePlayer: 'ai', priorityPlayer: 'ai', landsPlayedThisTurn: 1,
      aiBattlefield: [walker, food('ai_food', 'ai')],
      ai3Battlefield: [creature('ai3_bear', 'ai3', 'Best', 3, 3, { isToken: true, typeLine: 'Token Creature — Bear', cmc: 0 })]
    });
    expect(aiSequencedTargets(s, 'ai', abilitiesOf(walker).minus5, walker)).toEqual(['ai_food', 'ai3_bear']);
    const activate = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_oko', abilityId: abilitiesOf(walker).plus2.id });
  });
});


// ---------------------------------------------------------------------------
// The second verifier's two findings, pinned.
// ---------------------------------------------------------------------------

describe('S19 — an Aura whose host is no longer what it enchants goes to the graveyard (CR 704.5m)', () => {
  // Relic Bind and Rancor: the printings in .scryfall-cache / Scryfall.
  const RELIC_BIND_TEXT = 'Enchant artifact an opponent controls\nWhenever enchanted artifact becomes tapped, choose one —\n' +
    '• This Aura deals 1 damage to target player or planeswalker.\n• Target player gains 1 life.';
  const RANCOR_TEXT = "Enchant creature\nEnchanted creature gets +2/+0 and has trample.\n" +
    "When this Aura is put into a graveyard from the battlefield, return it to its owner's hand.";
  const aura = (id, owner, name, host, text, over = {}) => ({
    instanceId: id, name, typeLine: 'Enchantment — Aura', rulesText: text, keywords: ['Enchant'],
    manaCost: '{2}{U}', cmc: 3, owner, counters: {}, tapped: false, attachedTo: host.instanceId, attachedToName: host.name, ...over
  });
  const relicBind = (id, owner, host) => aura(id, owner, 'Relic Bind', host, RELIC_BIND_TEXT);
  const rancor = (id, owner, host) => aura(id, owner, 'Rancor', host, RANCOR_TEXT, { manaCost: '{G}', cmc: 1 });
  const RELIC_LINE = /\[Aura\] "Relic Bind" is put into the graveyard — "Sol Ring" is no longer an artifact it can enchant \(CR 704\.5m\)\./;

  it("two seats: the human's Relic Bind on the AI's Sol Ring is binned when the Ring becomes an Elk; Rancor on an elkified bear stays and still pumps", () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const ring = solRing('ai_ring', 'ai');
    const bear = creature('ai_bear', 'ai', 'Bear', 2, 2, { rulesText: 'Trample', keywords: ['Trample'] });
    const s0 = twoSeat({ playerBattlefield: [walker, relicBind('p_bind', 'player', ring)], aiBattlefield: [ring, bear, rancor('ai_rancor', 'ai', bear)] });
    expect(sweepOrphanedAuras(s0)).toBe(s0);   // both legally attached: the sweep has nothing to say
    const s1 = applyMutations(s0, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_ring' }), 'player', {});
    expect(find(s1, 'ai_ring')).toMatchObject({ typeLine: 'Creature — Elk' });
    // The Aura went to ITS OWNER's graveyard (the human's), unattached, and the log names the rule.
    expect(names(s1.playerBattlefield)).toEqual(['Oko, Thief of Crowns']);
    expect(names(s1.playerGraveyard)).toEqual(['Relic Bind']);
    expect(s1.playerGraveyard[0]).not.toHaveProperty('attachedTo');
    expect(s1.playerGraveyard[0]).not.toHaveProperty('attachedToName');
    expect(log(s1)).toMatch(RELIC_LINE);
    expect(sweepOrphanedAuras(s1)).toBe(s1);   // a second pass is a no-op
    // Rancor's host is a creature still: it stays, and the Elk is a 5/3 under it.
    const s2 = applyMutations(s1, toMutations(plus1, { controller: 'player', sourceCard: walker, targetId: 'ai_bear' }), 'player', {});
    expect(find(s2, 'ai_bear')).toMatchObject({ typeLine: 'Creature — Elk' });
    expect(find(s2, 'ai_rancor')).toMatchObject({ attachedTo: 'ai_bear' });
    expect(effectiveStats(s2, find(s2, 'ai_bear'))).toEqual({ power: 5, toughness: 3 });
    expect(names(s2.aiGraveyard)).toEqual([]);
    expect(log(s2)).not.toMatch(/"Rancor" is put into the graveyard/);
  });

  it('the rule itself, through the sweep: "Enchant permanent" stays on an Elk, "Enchant creature" leaves a Vehicle whose crew ended, a Curse never orphans, a token Aura ceases to exist', () => {
    const elk = creature('ai_elk', 'ai', 'Sol Ring', 3, 3, { typeLine: 'Creature — Elk' });
    // Smuggler's Copter between crews: its OWN type line is the printed one again.
    const copter = { instanceId: 'ai_copter', name: "Smuggler's Copter", typeLine: 'Artifact — Vehicle', owner: 'ai', cmc: 2, counters: {}, tapped: false,
      rulesText: 'Flying\nWhenever this Vehicle attacks or blocks, you may draw a card. If you do, discard a card.\nCrew 1', keywords: ['Flying', 'Crew'] };
    const s = twoSeat({
      aiBattlefield: [elk, copter],
      playerBattlefield: [
        aura('p_perm', 'player', 'Blanchwood Armor', elk, 'Enchant permanent\nEnchanted permanent gets +1/+1.'),
        aura('p_flight', 'player', 'Flight', copter, 'Enchant creature\nEnchanted creature has flying.'),
        { ...aura('p_curse', 'player', 'Curse of Opulence', elk, 'Enchant player\n…'), attachedTo: undefined, attachedToName: 'AI', attachedToPlayer: 'ai' },
        aura('p_token', 'player', 'Relic Bind', elk, RELIC_BIND_TEXT, { isToken: true, typeLine: 'Token Enchantment — Aura' })
      ]
    });
    const out = sweepOrphanedAuras(s);
    expect(names(out.playerBattlefield)).toEqual(['Blanchwood Armor', 'Curse of Opulence']);
    expect(names(out.playerGraveyard)).toEqual(['Flight']);   // the token reached no pile (CR 704.5d)
    expect(out.logHistory).toEqual([
      '[Aura] "Flight" is put into the graveyard — "Smuggler\'s Copter" is no longer a creature it can enchant (CR 704.5m).',
      '[Aura] Token "Relic Bind" ceases to exist — "Sol Ring" is no longer an artifact it can enchant (CR 704.5m).'
    ]);
    expect(sweepOrphanedAuras(out)).toBe(out);
  });

  it("four seats: ai3's Relic Bind on ai2's Sol Ring — the human's +1 through the rung bins it into ai3's graveyard", () => {
    const walker = oko('p_oko', 'player');
    const { plus1 } = abilitiesOf(walker);
    const ring = solRing('ai2_ring', 'ai2');
    const s = fourSeat({ playerBattlefield: [walker], ai2Battlefield: [ring], ai3Battlefield: [relicBind('ai3_aura', 'ai3', ring)] });
    const item = abilityItem(walker, plus1, 'player', { targetCardId: 'ai2_ring' });
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(find(r.state, 'ai2_ring')).toMatchObject({ typeLine: 'Creature — Elk', owner: 'ai2' });
    expect(names(r.state.ai3Battlefield)).toEqual([]);
    expect(names(r.state.ai3Graveyard)).toEqual(['Relic Bind']);
    expect(r.state.ai3Graveyard[0]).not.toHaveProperty('attachedTo');
    expect(names(r.state.ai2Graveyard)).toEqual([]);
    expect(log(r.state)).toMatch(RELIC_LINE);
  });
});

describe("S19 — a warded creature is withheld from the practice AI's aims (ward is a tax it has no channel to pay)", () => {
  const warded = (id, owner, name, p, t, over = {}) =>
    creature(id, owner, name, p, t, { rulesText: 'Ward {2}\nDeathtouch', keywords: ['Ward', 'Deathtouch'], ...over });
  const unwarded = (id, owner, name, p, t) => creature(id, owner, name, p, t, { rulesText: 'Trample', keywords: ['Trample'] });

  it('two seats: the +1 is not aimed at a warded Titan (the +2 is proposed instead), goes to an unwarded creature beside it, and a GRANTED ward counts', () => {
    const walker = oko('ai_oko', 'ai');
    const { plus2, plus1 } = abilitiesOf(walker);
    const spec = triggerTargetSpec(plus1);
    const titan = warded('p_titan', 'player', 'Grave Titan', 6, 6);
    const s = twoSeat({ activePlayer: 'ai', priorityPlayer: 'ai', landsPlayedThisTurn: 1, aiBattlefield: [walker], playerBattlefield: [titan] });
    // A legal target — the human's session charges the {2} — that the AI may not aim at.
    expect(sequencedTargetLegal(s, spec, 'p_titan', walker, 'ai')).toBe(true);
    expect(aiMayAim(titan, 'player', 'ai', computeStatics(s))).toBe(false);
    expect(aiMayAim(titan, 'ai', 'ai', computeStatics(s))).toBe(true);   // its own: ward never triggers on its controller
    expect(aiVanillaTarget(s, 'ai', spec, walker)).toBeNull();
    expect(aiPolicyTargetsFor(s, 'ai', plus1, walker)).toBeNull();
    const activate = generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(activate).toMatchObject({ cardId: 'ai_oko', abilityId: plus2.id });
    expect(activate).not.toHaveProperty('targetCardId');
    // An unwarded, less valuable creature beside it: the +1 goes there, through the whole proposal.
    const withBear = { ...s, playerBattlefield: [titan, unwarded('p_bear', 'player', 'Bear', 3, 3)] };
    expect(aiVanillaTarget(withBear, 'ai', spec, walker)).toBe('p_bear');
    expect(generateDummyActions(withBear).actions.find(a => a.type === 'ACTIVATE_ABILITY')).toMatchObject({ abilityId: plus1.id, targetCardId: 'p_bear' });
    // Winged Boots' ward {4} arrives through the statics layer (0.7.0 P6): the Giant is withheld, the Boots themselves are the aim.
    const giant = creature('p_giant', 'player', 'Giant', 6, 6, { rulesText: 'Deathtouch', keywords: ['Deathtouch'] });
    const boots = { instanceId: 'p_boots', name: 'Winged Boots', typeLine: 'Artifact — Equipment', owner: 'player', manaCost: '{1}{U}', cmc: 2, counters: {}, tapped: false,
      rulesText: 'Equipped creature has flying and ward {4}. (Whenever equipped creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {4}.)\nEquip {1}',
      keywords: ['Equip'], attachedTo: 'p_giant', attachedToName: 'Giant' };
    const granted = { ...s, playerBattlefield: [giant, boots] };
    expect(wardCost(giant, computeStatics(granted))).toBe(4);
    expect(aiVanillaTarget(granted, 'ai', spec, walker)).toBe('p_boots');
  });

  it('the −5 never takes a warded creature: held when it is the only take, the unwarded one taken beside it; a warded OWN creature is still a give', () => {
    const walker = oko('ai_oko', 'ai');
    const { plus2, minus5 } = abilitiesOf(walker);
    const [giveSpec, takeSpec] = sequencedTargetSpecs(minus5);
    const wardedBear = warded('p_wbear', 'player', 'Warded Bear', 3, 3);
    const s = twoSeat({ activePlayer: 'ai', priorityPlayer: 'ai', landsPlayedThisTurn: 1,
      aiBattlefield: [walker, food('ai_food', 'ai'), warded('ai_wall', 'ai', 'Warded Wall', 0, 4)],
      playerBattlefield: [wardedBear] });
    // Legal per spec — the human would be charged — but not for the AI: held, and the +2 is proposed.
    expect(legalSequencedTargets(s, takeSpec, walker, 'ai').map(x => x.card.instanceId)).toEqual(['p_wbear']);
    expect(aiSequencedTargets(s, 'ai', minus5, walker)).toBeNull();
    expect(aiPolicyTargetsFor(s, 'ai', minus5, walker)).toBeNull();
    expect(generateDummyActions(s).actions.find(a => a.type === 'ACTIVATE_ABILITY')).toMatchObject({ abilityId: plus2.id });
    // An unwarded 2/2 with abilities beside the warded 3/3: the 2/2 is taken, the 3/3 left alone.
    const both = { ...s, playerBattlefield: [wardedBear, unwarded('p_bear', 'player', 'Bear', 2, 2)] };
    expect(aiSequencedTargets(both, 'ai', minus5, walker)).toEqual(['ai_food', 'p_bear']);
    // (The proposal itself ranks the aimed +1 at the same bear above the aimed −5 — pickAbility's
    // plus-over-minus order, not a ward matter; whichever it proposes, the warded bear is not in it.)
    const proposed = generateDummyActions(both).actions.find(a => a.type === 'ACTIVATE_ABILITY');
    expect(proposed).toMatchObject({ cardId: 'ai_oko' });
    expect([proposed.targetCardId, ...(proposed.targetCardIds || [])]).not.toContain('p_wbear');
    // Own side owes no ward: the warded Wall is a legal give, and IS the give once the Food is gone.
    expect(legalSequencedTargets(both, giveSpec, walker, 'ai').map(x => x.card.instanceId)).toEqual(['ai_food', 'ai_wall']);
    const noFood = { ...both, aiBattlefield: [walker, both.aiBattlefield[2]] };
    expect(aiSequencedTargets(noFood, 'ai', minus5, walker)).toEqual(['ai_wall', 'p_bear']);
  });

  it("four seats: ai2's policy passes over ai3's warded bear for ai's unwarded one on both aims, and the rung's policy arm agrees", () => {
    const walker = oko('ai2_oko', 'ai2');
    const { plus1, minus5 } = abilitiesOf(walker);
    const s = fourSeat({ activePlayer: 'ai2', priorityPlayer: 'ai2',
      ai2Battlefield: [walker, food('ai2_food', 'ai2')],
      ai3Battlefield: [warded('ai3_wbear', 'ai3', 'Warded Bear', 3, 3)],
      aiBattlefield: [unwarded('ai_bear', 'ai', 'AI Bear', 2, 2)] });
    expect(aiVanillaTarget(s, 'ai2', triggerTargetSpec(plus1), walker)).toBe('ai_bear');
    expect(aiSequencedTargets(s, 'ai2', minus5, walker)).toEqual(['ai2_food', 'ai_bear']);
    // The rung's policy arm, for an AI seat's item that carries no ids.
    const item = abilityItem(walker, minus5, 'ai2');
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(names(r.state.ai2Battlefield)).toEqual(['Oko, Thief of Crowns', 'AI Bear']);
    expect(names(r.state.aiBattlefield)).toEqual(['Food']);
    expect(names(r.state.ai3Battlefield)).toEqual(['Warded Bear']);
    // Only the warded bear to take: the policy arm holds — nothing moves, nothing is charged.
    const only = { ...s, aiBattlefield: [] };
    const h = resolveScriptedItem({ ...only, stack: [item] }, item, {});
    expect(h.handled).toBe(true);
    expect(names(h.state.ai3Battlefield)).toEqual(['Warded Bear']);
    expect(names(h.state.ai2Battlefield)).toEqual(['Oko, Thief of Crowns', 'Food']);
  });
});
