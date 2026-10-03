// 0.7.19 — the INLINE dice cluster.
//
// 0.6.2 G3 gave the engine a roll, an outcome TABLE and the `diceRolled` event,
// and not one preset-deck dice card routed to it: every one of them prints its
// consequence as the NEXT SENTENCE of the same ability ("Roll a d6. Until end
// of turn, you may have this artifact become an X/X …") rather than as numbered
// rows, so `diceTable` returned null and the rung rolled nothing.
//
// This file pins the shape that reads those sentences, the replacement layer in
// front of every roll (Barbarian Class), and — at least as importantly — the
// cards that must STAY refused. Arming a rung is a widening; the fences here
// are the audit.
//
// Every oracle string below is verbatim Scryfall text (the cache is gitignored,
// so they are embedded rather than fetched).

import { describe, it, expect, vi, beforeEach } from 'vitest';

// One stub for the ONE source of randomness a roll uses. `rollDice` is what
// engine/dice.js calls; everything else in gameEngine (shuffle, drawCards,
// generateInstanceId) stays real, because the appliers under test use them.
const { queue } = vi.hoisted(() => ({ queue: [] }));
vi.mock('../../services/gameEngine', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    rollDice: (count = 1) => {
      const n = Math.max(1, parseInt(count, 10) || 1);
      return Array.from({ length: n }, () => (queue.length > 0 ? queue.shift() : 1));
    }
  };
});
const loadRolls = (...values) => { queue.length = 0; queue.push(...values); };

import {
  compileAbilities, parseEffectAtoms, diceTable, soleInlineDiceShape, soleRollTwoChoose,
  triggerTargetSpec, activatableAbilities, compiledSpellEffects, compiledSpellTargetSpec,
  toMutations, decisionServedActivated, decisionServedTrigger
} from '../abilities';
import { performRoll, diceModifiersFor, ownsDiceModifier, diceEntrySeed } from '../dice';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { applyMutations, enterBattlefield } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { triggerScopeOf, triggerMatches } from '../abilityTriggers';

// ------------------------------------------------------------ oracle fixtures

const EBONY_FLY = 'This artifact enters tapped.\n{T}: Add {C}.\n{4}: Roll a d6. Until end of turn, you may have this artifact become an X/X Insect artifact creature with flying, where X is the result.\nWhenever this artifact attacks, another target attacking creature gains flying until end of turn.';
const BAG_OF_TRICKS = '{4}{G}, {T}: Roll a d8. Reveal cards from the top of your library until you reveal a creature card with mana value equal to the result. Put that card onto the battlefield and the rest on the bottom of your library in a random order.';
const UNDERDARK_RIFT = "{T}: Add {C}.\n{5}, {T}, Exile this land: Roll a d10. Put target artifact, creature, or planeswalker into its owner's library just beneath the top X cards of that library, where X is the result. Activate only as a sorcery.";
const MADDENING_HEX = 'Enchant player\nWhenever enchanted player casts a noncreature spell, roll a d6. This Aura deals damage to that player equal to the result. Then attach this Aura to another one of your opponents chosen at random.';
const RECKLESS_ENDEAVOR = 'Roll two d12 and choose one result. Reckless Endeavor deals damage equal to that result to each creature. Then create a number of Treasure tokens equal to the other result.';
const WILD_ENDEAVOR = 'Roll two d4 and choose one result. Create a number of 3/3 green Beast creature tokens equal to that result. Then search your library for a number of basic land cards equal to the other result, put them onto the battlefield tapped, then shuffle.';
const NEVERWINTER_HYDRA = 'As this creature enters, roll X d6. It enters with a number of +1/+1 counters on it equal to the total of those results.\nTrample\nWard {4} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {4}.)';
const BARBARIAN_CLASS = '(Gain the next level as a sorcery to add its ability.)\nIf you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll.\n{1}{R}: Level 2\nWhenever you roll one or more dice, target creature you control gets +2/+0 and gains menace until end of turn.\n{2}{R}: Level 3\nCreatures you control have haste.';

// The DEFERRED four, kept here so their refusal is a test rather than a memory.
const BERSERKERS_FRENZY = 'Cast this spell only before combat or during combat before blockers are declared.\nRoll two d20 and ignore the lower roll.\n1—14 | Choose any number of creatures. They block this turn if able.\n15—20 | You choose which creatures block this turn and how those creatures block.';
const CHAOS_DRAGON = 'Flying, haste\nThis creature attacks each combat if able.\nAt the beginning of combat on your turn, each player rolls a d20. If one or more opponents had the highest result, this creature can\'t attack those players or planeswalkers they control this combat.';
const BAG_OF_DEVOURING = "Whenever you sacrifice another nontoken artifact or creature, exile it.\n{2}, {T}, Sacrifice another artifact or creature: Draw a card.\n{3}, {T}, Sacrifice this artifact: Roll a d10. Return up to X cards from among cards exiled with this artifact to their owners' hands, where X is the result.";
const SWORD_OF_HOURS = 'Whenever equipped creature attacks, put a +1/+1 counter on it.\nWhenever equipped creature deals combat damage, roll a d12. If the result is greater than the damage dealt or the result is 12, double the number of +1/+1 counters on that creature.\nEquip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)';
// Half a dice card is the partial claim this family exists to avoid: the roll
// reads, the control-pass sentence does not, so nothing may serve it.
const BUCKNARDS_PURSE = '{1}, {T}: Roll a d4 and create a number of Treasure tokens equal to the result. The player to your right gains control of this artifact.';
// Shares Bag of Tricks' second sentence verbatim and NOT its first.
const AUDACIOUS_RESHAPERS = '{T}, Sacrifice an artifact: Reveal cards from the top of your library until you reveal an artifact card. Put that card onto the battlefield and the rest on the bottom of your library in a random order. This creature deals damage to you equal to the number of cards revealed this way.';
// The 0.6.2 G3 table cards, which must keep taking the TABLE path.
const COMPONENT_POUCH = '{T}, Remove a component counter from this artifact: Add two mana of different colors.\n{T}: Roll a d20.\n1—9 | Put a component counter on this artifact.\n10—20 | Put two component counters on this artifact.';

// ------------------------------------------------------------------- fixtures

const card = (name, typeLine, over = {}) => ({
  instanceId: over.instanceId || `dx_${name.replace(/\W/g, '')}`,
  owner: over.owner || 'player',
  name, typeLine, rulesText: over.rulesText || '', manaCost: over.manaCost || '',
  power: over.power ?? null, toughness: over.toughness ?? null,
  counters: over.counters ?? 0, tapped: false, cmc: over.cmc ?? 4, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerCommandZone: { commander: null, taxCount: 0, inZone: false },
  aiCommandZone: { commander: null, taxCount: 0, inZone: false },
  playerLife: 40, aiLife: 40,
  playerManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  aiManaPool: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  stack: [], logHistory: [], currentPhase: 'main1',
  activePlayer: 'player', turnNumber: 3,
  ...over
});

/** The stack item Tabletop/aiExecutor build for an activated ability. */
const abilityItem = (source, ability, controller = 'player', over = {}) => ({
  instanceId: 'dx_item',
  card: {
    name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0,
    rulesText: ability.effectText || ability.raw,
    instanceId: `${source.instanceId}_ability`,
    isAbility: true, originalCard: source, ability
  },
  controller, targetCardId: null, countered: false, isAbility: true, ...over
});

const spellItem = (spell, controller = 'player', over = {}) => ({
  instanceId: 'dx_spell', card: spell, controller, targetCardId: null, countered: false, ...over
});

const abilityOf = (c, re) => compileAbilities(c).find(a => re.test(a.raw || ''));

beforeEach(() => { queue.length = 0; });

// ===========================================================================
describe('0.7.19 dice — the roll itself (engine/dice.js)', () => {
  const barbarian = () => card('Barbarian Class', 'Enchantment — Class',
    { rulesText: BARBARIAN_CLASS, instanceId: 'dx_barb', counters: { level: 2 } });

  it('rolls exactly what was asked for when nothing replaces it', () => {
    loadRolls(7);
    const roll = performRoll(baseState(), 'player', 20, 1);
    expect(roll.results).toEqual([7]);
    expect(roll.kept).toEqual([7]);
    expect(roll.dropped).toEqual([]);
    expect(roll.extra).toBe(0);
  });

  it('Barbarian Class level 1 rolls one more and ignores the lowest', () => {
    const state = baseState({ playerBattlefield: [barbarian()] });
    expect(ownsDiceModifier(barbarian())).toBe(true);
    expect(diceModifiersFor(state, 'player')).toBe(1);
    loadRolls(3, 11);
    const roll = performRoll(state, 'player', 20, 1);
    expect(roll.results).toEqual([3, 11]);
    expect(roll.kept).toEqual([11]);
    expect(roll.dropped).toEqual([3]);
  });

  it('narrows to the roller: the OPPONENT’s Class changes nothing', () => {
    const state = baseState({ aiBattlefield: [barbarian()] });
    expect(diceModifiersFor(state, 'player')).toBe(0);
    loadRolls(2, 19);
    expect(performRoll(state, 'player', 20, 1).kept).toEqual([2]);
  });

  it('rolls two and keeps two, with the replacement dropping the lowest of three', () => {
    const state = baseState({ playerBattlefield: [barbarian()] });
    loadRolls(1, 4, 9);
    const roll = performRoll(state, 'player', 12, 2);
    expect(roll.results).toEqual([1, 4, 9]);
    expect(roll.kept).toEqual([4, 9]);
  });

  // CR: "roll X d6" with X = 0 is zero dice. rollDice() floors its count at 1,
  // so this branch is the only thing between an X=0 Hydra and a free counter.
  it('a count of zero rolls NOTHING, replacement included', () => {
    const state = baseState({ playerBattlefield: [barbarian()] });
    loadRolls(6, 6, 6);
    const roll = performRoll(state, 'player', 6, 0);
    expect(roll.results).toEqual([]);
    expect(roll.kept).toEqual([]);
    expect(queue, 'no die was consumed').toHaveLength(3);
  });

  it('reads Neverwinter Hydra’s entry clause and refuses anything else', () => {
    expect(diceEntrySeed(card('Neverwinter Hydra', 'Creature — Hydra', { rulesText: NEVERWINTER_HYDRA })))
      .toEqual({ countFrom: 'x', sides: 6 });
    expect(diceEntrySeed(card('Chaos Dragon', 'Creature — Dragon', { rulesText: CHAOS_DRAGON }))).toBeNull();
    expect(diceEntrySeed(card('Ebony Fly', 'Artifact', { rulesText: EBONY_FLY }))).toBeNull();
  });
});

// ===========================================================================
describe('0.7.19 dice — the compiled atoms', () => {
  it('Ebony Fly: the roll and its animate consequence', () => {
    const fly = card('Ebony Fly', 'Artifact', { rulesText: EBONY_FLY });
    const ability = abilityOf(fly, /^\{4\}:/);
    expect(ability.kind).toBe('activated');
    expect(ability.effects.map(e => e.kind)).toEqual(['rollDice', 'resultAnimateSelf']);
    expect(ability.effects[0].sides).toBe(6);
    expect(ability.effects[1]).toMatchObject({ subtypes: ['Insect'], keywords: ['flying'], optional: true });
    expect(soleInlineDiceShape(ability)).toMatchObject({ sides: 6 });
    expect(decisionServedActivated(ability)).toBe(true);
  });

  it('Bag of Tricks: roll, hunt, route', () => {
    const bag = card('Bag of Tricks', 'Artifact', { rulesText: BAG_OF_TRICKS });
    const ability = compileAbilities(bag)[0];
    expect(ability.effects.map(e => e.kind))
      .toEqual(['rollDice', 'resultRevealHunt', 'huntedToBattlefieldRestBottom']);
    expect(soleInlineDiceShape(ability)).toMatchObject({ sides: 8 });
  });

  it('Underdark Rift: an exile-self cost, sorcery timing, and an aimed tuck', () => {
    const rift = card('Underdark Rift', 'Land', { rulesText: UNDERDARK_RIFT });
    const ability = abilityOf(rift, /^\{5\}/);
    expect(ability.kind).toBe('activated');
    expect(ability.timing).toBe('sorcery');
    expect(ability.costs.map(c => c.kind)).toEqual(['mana', 'tap', 'exileSelf']);
    expect(ability.effects.map(e => e.kind)).toEqual(['rollDice', 'resultTuckTarget']);
    expect(activatableAbilities(rift).map(a => a.raw)).toHaveLength(1);
    const spec = triggerTargetSpec(ability);
    expect(spec).toBeTruthy();
    expect(spec.hint).toBe('target artifact, creature, or planeswalker');
    // The compound filter is an OR-list: all three types are legal, a land is not.
    expect(spec.legal({ typeLine: 'Creature — Elf' })).toBe(true);
    expect(spec.legal({ typeLine: 'Artifact' })).toBe(true);
    expect(spec.legal({ typeLine: 'Legendary Planeswalker — Chandra' })).toBe(true);
    expect(spec.legal({ typeLine: 'Land' })).toBe(false);
  });

  it('Maddening Hex: roll, burn, and the random hop', () => {
    const hex = card('Maddening Hex', 'Enchantment — Aura Curse', { rulesText: MADDENING_HEX });
    const trigger = compileAbilities(hex).find(a => a.kind === 'triggered');
    expect(trigger.effects.map(e => e.kind))
      .toEqual(['rollDice', 'resultDamageEnchanted', 'curseHopRandom']);
    expect(soleInlineDiceShape(trigger)).toMatchObject({ sides: 6 });
    expect(decisionServedTrigger(trigger)).toBe(true);
    expect(triggerScopeOf(trigger.trigger, hex)).toBe('enchantedPlayer');
  });

  it('Reckless Endeavor and Wild Endeavor: roll-two-choose spells', () => {
    const reckless = card('Reckless Endeavor', 'Sorcery', { rulesText: RECKLESS_ENDEAVOR });
    const compiled = compiledSpellEffects(reckless);
    expect(compiled).toHaveLength(1);
    expect(compiled[0].effects.map(e => e.kind))
      .toEqual(['rollTwoChoose', 'resultDamageEachCreature', 'resultTokens']);
    expect(soleRollTwoChoose(compiled[0])).toMatchObject({ sides: 12 });
    expect(soleRollTwoChoose(compiled[0]).otherEffect.spec.subtype).toBe('Treasure');

    const wild = card('Wild Endeavor', 'Sorcery', { rulesText: WILD_ENDEAVOR });
    const w = compiledSpellEffects(wild);
    expect(w[0].effects.map(e => e.kind))
      .toEqual(['rollTwoChoose', 'resultTokens', 'resultBasicLands']);
    expect(soleRollTwoChoose(w[0])).toMatchObject({ sides: 4 });
    expect(soleRollTwoChoose(w[0]).chosenEffect.spec.subtype).toBe('Beast');
  });

  it('Barbarian Class level 2 carries its own filter, own side only', () => {
    const cls = card('Barbarian Class', 'Enchantment — Class',
      { rulesText: BARBARIAN_CLASS, counters: { level: 2 } });
    const l2 = compileAbilities(cls).find(a => a.kind === 'triggered');
    expect(l2.effects[0]).toMatchObject({ kind: 'targetPumpGrant', target: 'creature you control' });
    const spec = triggerTargetSpec(l2);
    expect(spec.ownSideOnly).toBe(true);
    expect(spec.opponentOnly).toBe(false);
  });

  // EVERY new atom is rung-only: handed to a generic emitter it produces
  // nothing at all, so a shape the rung does not recognise stays silent rather
  // than half-resolving.
  it('every inline dice atom emits NOTHING through toMutations', () => {
    const kinds = [
      'rollTwoChoose', 'resultDamageEachCreature', 'resultTokens', 'resultBasicLands',
      'resultAnimateSelf', 'resultTuckTarget', 'resultRevealHunt',
      'huntedToBattlefieldRestBottom', 'resultDamageEnchanted', 'curseHopRandom'
    ];
    for (const kind of kinds) {
      expect(toMutations({ effects: [{ kind, raw: 'probe' }] },
        { controller: 'player', sourceCard: card('Probe', 'Artifact'), state: baseState() }),
      `${kind} must emit nothing`).toEqual([]);
      // …and a readable sibling beside it refuses the WHOLE list, never half.
      expect(toMutations({ effects: [{ kind: 'draw', amount: 1, who: 'you' }, { kind, raw: 'probe' }] },
        { controller: 'player', sourceCard: card('Probe', 'Artifact'), state: baseState() })).toEqual([]);
    }
  });
});

// ===========================================================================
describe('0.7.19 dice — what must STAY refused', () => {
  const refuses = (name, typeLine, rulesText) => {
    const c = card(name, typeLine, { rulesText });
    for (const a of compileAbilities(c)) {
      expect(soleInlineDiceShape(a), `${name}: no inline shape`).toBeNull();
      expect(soleRollTwoChoose(a), `${name}: no roll-two shape`).toBeNull();
    }
    return c;
  };

  it("Berserker's Frenzy — both outcome rows are block control", () => {
    const c = refuses("Berserker's Frenzy", 'Instant', BERSERKERS_FRENZY);
    // The roll template deliberately does NOT read "and ignore the lower roll".
    expect(parseEffectAtoms('Roll two d20 and ignore the lower roll.')[0].kind).toBe('unparsed');
    expect(compiledSpellEffects(c).every(a=>a.frenzy)).toBe(true);
    expect(diceTable(c)).toBeNull();
  });

  it('Chaos Dragon — no beginning-of-combat event and no attack restriction', () => {
    const c = refuses('Chaos Dragon', 'Creature — Dragon', CHAOS_DRAGON);
    expect(parseEffectAtoms('Each player rolls a d20.')[0].kind).toBe('unparsed');
    expect(diceTable(c)).toBeNull();
  });

  it('Bag of Devouring uses the linked sacrifice archive resolver', () => {
    const c = refuses('Bag of Devouring', 'Artifact', BAG_OF_DEVOURING);
    const ability = compileAbilities(c).find(a => /Roll a d10/.test(a.raw || ''));
    expect(ability.effects.map(e => e.kind)).toEqual(['rollArchiveReturn']);
    expect(decisionServedTrigger(ability)).toBe(true);
  });

  it("Sword of Hours — its d12 trigger uses the combat damage outcome resolver", () => {
    const c = card('Sword of Hours', 'Artifact — Equipment', { rulesText: SWORD_OF_HOURS });
    const trigger = compileAbilities(c).find(a => /d12/.test(a.raw || ''));
    expect(trigger.effects.map(e => e.kind)).toEqual(['rollDice', 'resultDoubleSubjectCounters']);
    expect(decisionServedTrigger(trigger)).toBe(true);
  });

  it("Bucknard's Everfull Purse — the full roll and control pass stays out of the generic emitter", () => {
    const c = refuses("Bucknard's Everfull Purse", 'Artifact', BUCKNARDS_PURSE);
    const ability = compileAbilities(c)[0];
    // Resolution owns the single roll and its control pass. A generic
    // emitter cannot mint the tokens without also passing the artifact.
    expect(ability.effects).toHaveLength(1);
    expect(ability.effects[0].kind).toBe('rollTokensPass');
    expect(toMutations(ability,{controller:'player',sourceCard:c})).toEqual([]);
  });

  it('Audacious Reshapers — the complete reveal and damage sequence uses a resolution branch', () => {
    const c = card('Audacious Reshapers', 'Creature — Human Artificer', { rulesText: AUDACIOUS_RESHAPERS });
    const ability = compileAbilities(c)[0];
    // The generic emitter cannot reveal, enter, or damage in isolation.
    expect(ability.effects.map(e => e.kind))
      .toEqual(['revealEntrySelfDamage']);
    expect(soleInlineDiceShape(ability)).toBeNull();
    expect(decisionServedActivated(ability)).toBe(true);
    expect(toMutations(ability, { controller: 'player', sourceCard: c, state: baseState() })).toEqual([]);
  });

  // 0.6.7 M2b's guard, restated for the new kinds: a table ROW resolves as
  // plain mutations, so a row carrying a rung-only atom would parse perfectly
  // and do nothing while the card reported success.
  it('a dice TABLE whose row carries an inline dice atom refuses whole', () => {
    const synthetic = card('Probe Table', 'Artifact', {
      rulesText: '{T}: Roll a d20.\n1—9 | Put a component counter on this artifact.\n10—20 | Then create a number of Treasure tokens equal to the other result.'
    });
    expect(diceTable(synthetic)).toBeNull();
  });

  it('the TABLE path still owns Component Pouch — the inline shape is never consulted', () => {
    const pouch = card('Component Pouch', 'Artifact', { rulesText: COMPONENT_POUCH });
    const table = diceTable(pouch);
    expect(table).toBeTruthy();
    expect(table.rows.map(r => [r.min, r.max])).toEqual([[1, 9], [10, 20]]);
    expect(compileAbilities(pouch).every(a => soleInlineDiceShape(a) === null)).toBe(true);
  });
});

// ===========================================================================
describe('0.7.19 dice — the exile-self cost', () => {
  const rift = () => card('Underdark Rift', 'Land',
    { rulesText: UNDERDARK_RIFT, instanceId: 'player_rift', owner: 'player' });

  it('is always payable and moves the source to exile through the one applier', () => {
    const source = rift();
    const ability = abilityOf(source, /^\{5\}/);
    const state = baseState({ playerBattlefield: [source] });
    expect(validateCosts(ability, source, state, 'player', { manaSolvable: true }).ok).toBe(true);
    const paid = payNonManaCosts(state, ability, source, 'player', {});
    expect(paid.mutations).toContainEqual(
      { type: 'MOVE_CARD', cardId: 'player_rift', to: 'exile', controller: 'player' });
    const after = applyMutations(paid.state, paid.mutations, 'player', {});
    expect(after.playerBattlefield).toHaveLength(0);
    expect(after.playerExile.map(c => c.name)).toEqual(['Underdark Rift']);
  });

  // Narrowing fence: only the SOURCE. "Exile a creature you control" is a
  // different cost with a different payer and must not read as this one.
  it('reads only a self-reference, never a filtered exile', () => {
    const probe = card('Probe', 'Artifact', {
      rulesText: '{2}, Exile a creature you control: Draw a card.'
    });
    const ability = compileAbilities(probe)[0];
    // EDHREC cluster 269 — it is now a cost of its own: a PICKED creature
    // (The Soul Stone's harness), still never the source's self-exile.
    expect((ability.costs || []).some(c => c.kind === 'exileSelf')).toBe(false);
    expect(ability.costs).toContainEqual({ kind: 'exile', zone: 'battlefield', filter: 'creature', count: 1 });
  });
});

// ===========================================================================
describe('0.7.19 dice — Ebony Fly resolves its may', () => {
  const fly = (owner) => card('Ebony Fly', 'Artifact',
    { rulesText: EBONY_FLY, instanceId: `${owner}_fly`, owner });

  it('AI: rolls once, animates, and announces the roll', () => {
    const source = fly('ai');
    const ability = abilityOf(source, /^\{4\}:/);
    const item = abilityItem(source, ability, 'ai');
    loadRolls(4);
    const state = baseState({ aiBattlefield: [source], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(queue, 'exactly one die was consumed').toHaveLength(0);
    const log = res.state.logHistory.join('\n');
    expect(log).toMatch(/AI rolls a d6 for "Ebony Fly": 4\./);
    const after = res.state.aiBattlefield.find(c => c.instanceId === 'ai_fly');
    expect(after.power).toBe(4);
    expect(after.toughness).toBe(4);
    expect(after.typeLine).toMatch(/Creature/);
    expect(after.typeLine).toMatch(/Insect/);
    expect(after.flying).toBe(true);
  });

  it('PLAYER: one roll, one question, and the number is logged before the answer', () => {
    const source = fly('player');
    const ability = abilityOf(source, /^\{4\}:/);
    const item = abilityItem(source, ability, 'player');
    loadRolls(6);
    const state = baseState({ playerBattlefield: [source], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.requests).toHaveLength(1);
    const req = res.requests[0];
    expect(req.type).toBe('chooseOne');
    expect(req.min).toBe(1);
    expect(queue).toHaveLength(0);
    // The roll rides on the request, because the state of a request-returning
    // probe is discarded by the caller.
    expect(req.preMutations.map(m => m.message).join('\n'))
      .toMatch(/PLAYER rolls a d6 for "Ebony Fly": 6\./);
    expect(req.labels[0]).toMatch(/becomes a 6\/6 Insect artifact creature with flying/);

    const popped = { ...state, stack: [] };
    const taken = applyMutations(popped, req.optionMutations[0], 'player', {});
    expect(taken.playerBattlefield[0].power).toBe(6);
    expect(taken.playerBattlefield[0].flying).toBe(true);

    const declined = applyMutations(popped, req.optionMutations[1], 'player', {});
    expect(declined.playerBattlefield[0].power ?? null).toBeNull();
    expect(declined.playerBattlefield[0].typeLine).toBe('Artifact');
  });

  it('the roll is an EVENT either way — Barbarian Class level 2 sees it', () => {
    const source = fly('ai');
    const ability = abilityOf(source, /^\{4\}:/);
    const cls = card('Barbarian Class', 'Enchantment — Class',
      { rulesText: BARBARIAN_CLASS, instanceId: 'ai_barb', owner: 'ai', counters: { level: 2 } });
    const item = abilityItem(source, ability, 'ai');
    // The Class is on the battlefield, so its LEVEL 1 replacement applies to
    // this very roll: two dice, the lowest ignored.
    loadRolls(2, 5);
    const state = baseState({ aiBattlefield: [source, cls], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(queue).toHaveLength(0);
    expect(res.state.aiBattlefield.find(c => c.instanceId === 'ai_fly').power).toBe(5);
    expect(res.state.logHistory.join('\n')).toMatch(/Ignoring the lowest roll \(2\)/);
    expect(res.state.stack.some(i => /Barbarian Class/.test(i.card?.name || ''))).toBe(true);
  });
});

// ===========================================================================
describe('0.7.19 dice — Bag of Tricks hunts by mana value', () => {
  const bag = () => card('Bag of Tricks', 'Artifact',
    { rulesText: BAG_OF_TRICKS, instanceId: 'player_bag', owner: 'player' });
  const lib = () => [
    card('Wastes', 'Basic Land — Wastes', { instanceId: 'player_l1', cmc: 0 }),
    card('Grizzly Bears', 'Creature — Bear', { instanceId: 'player_c3', cmc: 3, power: '2', toughness: '2' }),
    card('Colossal Dreadmaw', 'Creature — Dinosaur', { instanceId: 'player_c6', cmc: 6, power: '6', toughness: '6' })
  ];

  it('puts the matching creature onto the battlefield and bottoms what was revealed', () => {
    const source = bag();
    const ability = compileAbilities(source)[0];
    const item = abilityItem(source, ability, 'player');
    loadRolls(3);
    const state = baseState({ playerBattlefield: [source], playerLibrary: lib(), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.playerBattlefield.map(c => c.instanceId)).toContain('player_c3');
    // The 6-drop was never revealed, so it is still on top; the land was.
    expect(res.state.playerLibrary.map(c => c.instanceId)).toEqual(['player_c6', 'player_l1']);
    expect(res.state.logHistory.join('\n')).toMatch(/rolls a d8 for "Bag of Tricks": 3\./);
  });

  it('a miss reveals the whole library and says so — it is not silence', () => {
    const source = bag();
    const ability = compileAbilities(source)[0];
    const item = abilityItem(source, ability, 'player');
    loadRolls(7);
    const state = baseState({ playerBattlefield: [source], playerLibrary: lib(), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.playerBattlefield.map(c => c.instanceId)).toEqual(['player_bag']);
    expect(res.state.playerLibrary).toHaveLength(3);
    expect(res.state.logHistory.join('\n'))
      .toMatch(/No creature card with mana value 7 — the whole library is revealed/);
  });
});

// ===========================================================================
describe('0.7.19 dice — Underdark Rift tucks its target', () => {
  const rift = () => card('Underdark Rift', 'Land',
    { rulesText: UNDERDARK_RIFT, instanceId: 'player_rift', owner: 'player' });
  const victim = () => card('Serra Angel', 'Creature — Angel',
    { instanceId: 'ai_angel', owner: 'ai', power: '4', toughness: '4' });
  const aiLib = (n) => Array.from({ length: n }, (_, i) =>
    card(`Deck ${i}`, 'Instant', { instanceId: `ai_lib${i}`, owner: 'ai' }));

  it('puts it beneath the top N of its OWNER’s library', () => {
    const source = rift();
    const ability = abilityOf(source, /^\{5\}/);
    const item = abilityItem(source, ability, 'player', { targetCardId: 'ai_angel' });
    loadRolls(3);
    const state = baseState({
      playerBattlefield: [source], aiBattlefield: [victim()],
      aiLibrary: aiLib(5), stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(res.state.aiBattlefield).toHaveLength(0);
    expect(res.state.aiLibrary.map(c => c.instanceId))
      .toEqual(['ai_lib0', 'ai_lib1', 'ai_lib2', 'ai_angel', 'ai_lib3', 'ai_lib4']);
    expect(res.state.logHistory.join('\n')).toMatch(/rolls a d10 for "Underdark Rift": 3\./);
  });

  it('a depth past the end of the library is the bottom, as printed', () => {
    const source = rift();
    const ability = abilityOf(source, /^\{5\}/);
    const item = abilityItem(source, ability, 'player', { targetCardId: 'ai_angel' });
    loadRolls(10);
    const state = baseState({
      playerBattlefield: [source], aiBattlefield: [victim()],
      aiLibrary: aiLib(4), stack: [item]
    });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.aiLibrary.map(c => c.instanceId).at(-1)).toBe('ai_angel');
  });

  // CR 608.2b: an ability whose only target is gone is countered on
  // resolution, and a countered ability never rolls.
  it('a vanished target fizzles BEFORE the die is thrown', () => {
    const source = rift();
    const ability = abilityOf(source, /^\{5\}/);
    const item = abilityItem(source, ability, 'player', { targetCardId: 'ai_angel' });
    loadRolls(9);
    const state = baseState({ playerBattlefield: [source], aiBattlefield: [], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(queue, 'no die was rolled for a countered ability').toHaveLength(1);
    expect(res.state.logHistory.join('\n')).toMatch(/target|fizzle/i);
  });
});

// ===========================================================================
describe('0.7.19 dice — Maddening Hex wakes on the cast bus', () => {
  const hex = (attachedToPlayer) => card('Maddening Hex', 'Enchantment — Aura Curse', {
    rulesText: MADDENING_HEX, instanceId: 'ai_hex', owner: 'ai', attachedToPlayer
  });
  const sorcery = card('Read the Bones', 'Sorcery', { instanceId: 'player_sorc', owner: 'player' });
  const creature = card('Grizzly Bears', 'Creature — Bear', { instanceId: 'player_bear', owner: 'player' });

  it('stacks when the ENCHANTED player casts a noncreature spell', () => {
    const res = emitEvent(baseState({ aiBattlefield: [hex('player')] }),
      { type: 'cast', controller: 'player', subject: sorcery }, {});
    expect(res.stacked).toContain('Maddening Hex');
  });

  it('stays silent for a creature spell, for the AI’s own casts, and unattached', () => {
    const creatureCast = emitEvent(baseState({ aiBattlefield: [hex('player')] }),
      { type: 'cast', controller: 'player', subject: creature }, {});
    expect(creatureCast.state.stack).toHaveLength(0);

    const ownCast = emitEvent(baseState({ aiBattlefield: [hex('player')] }),
      { type: 'cast', controller: 'ai', subject: { ...sorcery, instanceId: 'ai_sorc', owner: 'ai' } }, {});
    expect(ownCast.state.stack).toHaveLength(0);

    const unattached = emitEvent(baseState({ aiBattlefield: [hex(null)] }),
      { type: 'cast', controller: 'player', subject: sorcery }, {});
    expect(unattached.state.stack).toHaveLength(0);
  });

  // The bus (observesCast) is one gate and `triggerMatches` is the other. Both
  // are asserted, because the resolution rung re-matches the ability by hand
  // and would otherwise serve a trigger the bus would never have woken.
  it('triggerMatches binds the trigger to the enchanted player, not to anybody', () => {
    const listener = hex('player');
    const trigger = compileAbilities(listener).find(a => a.kind === 'triggered');
    const ask = (over) => triggerMatches(trigger, over.card || listener, 'cast', {
      controller: 'ai', subjectController: over.subjectController, subject: over.subject
    });
    expect(ask({ subjectController: 'player', subject: sorcery })).toBe(true);
    expect(ask({ subjectController: 'ai', subject: sorcery }), 'not the Aura controller’s casts').toBe(false);
    expect(ask({ card: hex(null), subjectController: 'player', subject: sorcery }),
      'an unattached Curse matches nothing').toBe(false);
    expect(ask({ subjectController: 'player', subject: creature }),
      'a CREATURE spell is not a noncreature spell').toBe(false);
  });

  it('resolves as damage to the enchanted player, and says the Aura stays put', () => {
    const res = emitEvent(baseState({ aiBattlefield: [hex('player')] }),
      { type: 'cast', controller: 'player', subject: sorcery }, {});
    const item = res.state.stack.at(-1);
    loadRolls(5);
    const rr = resolveScriptedItem(res.state, item, {});
    expect(rr.handled).toBe(true);
    expect(rr.state.playerLife).toBe(35);
    expect(rr.state.aiLife).toBe(40);
    const log = rr.state.logHistory.join('\n');
    expect(log).toMatch(/rolls a d6 for "Maddening Hex": 5\./);
    expect(log).toMatch(/no other opponent — the Aura stays attached/);
  });
});

// ===========================================================================
describe('0.7.19 dice — Reckless Endeavor chooses between two results', () => {
  const spell = (owner) => card('Reckless Endeavor', 'Sorcery',
    { rulesText: RECKLESS_ENDEAVOR, instanceId: `${owner}_reckless`, owner, cmc: 6 });
  const board = () => ({
    playerBattlefield: [card('Grizzly Bears', 'Creature — Bear',
      { instanceId: 'player_bear', owner: 'player', power: '2', toughness: '2' })],
    // A 6/6 on purpose: it survives the 4 and dies to the 9, which is what
    // makes the CHOICE observable rather than a coin flip between two wipes.
    aiBattlefield: [card('Colossal Dreadmaw', 'Creature — Dinosaur',
      { instanceId: 'ai_maw', owner: 'ai', power: '6', toughness: '6' })]
  });

  it('AI: the higher result goes to the first-printed effect', () => {
    const c = spell('ai');
    const item = spellItem(c, 'ai');
    loadRolls(4, 9);
    const state = baseState({ ...board(), stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    expect(queue).toHaveLength(0);
    // 9 to every creature on BOTH battlefields kills both; 4 Treasures for the
    // caster.
    expect(res.state.playerBattlefield).toHaveLength(0);
    expect(res.state.aiBattlefield.filter(x => /Treasure/.test(x.typeLine || ''))).toHaveLength(4);
    expect(res.state.aiGraveyard.map(x => x.name)).toContain('Reckless Endeavor');
  });

  it('PLAYER: pass one rolls and asks; pass two resolves the stamped numbers', () => {
    const c = spell('player');
    const item = spellItem(c, 'player');
    loadRolls(4, 9);
    const state = baseState({ ...board(), stack: [item] });
    const first = resolveScriptedItem(state, item, {});
    expect(first.requests[0]).toMatchObject({ type: 'modal', forAbility: true, min: 1, max: 1 });
    expect(first.requests[0].stampOnItem).toEqual({ diceRolls: [4, 9] });
    expect(first.requests[0].logs.join('\n')).toMatch(/rolls 2 d12 for "Reckless Endeavor": 4, 9\./);
    expect(first.requests[0].modes).toEqual([
      'Choose 4 — 4 damage to each creature, then 9 Treasure tokens',
      'Choose 9 — 9 damage to each creature, then 4 Treasure tokens'
    ]);
    expect(queue, 'the die is thrown once, not once per pass').toHaveLength(0);

    // The completion handler stamps both fields on the RETAINED item and
    // re-resolves; nothing may roll again.
    const answered = { ...item, diceRolls: [4, 9], chosenModes: [0] };
    const second = resolveScriptedItem(
      baseState({ ...board(), stack: [answered] }), answered, {});
    expect(queue).toHaveLength(0);
    // 4 damage kills the 2/2 and not the 4/4; 9 Treasures.
    expect(second.state.playerBattlefield.filter(x => /Treasure/.test(x.typeLine || ''))).toHaveLength(9);
    expect(second.state.playerBattlefield.some(x => x.instanceId === 'player_bear')).toBe(false);
    expect(second.state.aiBattlefield.map(x => x.instanceId)).toEqual(['ai_maw']);
    expect(second.state.aiBattlefield[0].damageMarked).toBe(4);
  });
});

// ===========================================================================
describe('0.7.19 dice — Wild Endeavor', () => {
  const spell = (owner) => card('Wild Endeavor', 'Sorcery',
    { rulesText: WILD_ENDEAVOR, instanceId: `${owner}_wild`, owner, cmc: 4 });
  const basics = (n) => Array.from({ length: n }, (_, i) =>
    card('Forest', 'Basic Land — Forest', { instanceId: `ai_forest${i}`, owner: 'ai', cmc: 0 }));

  it('AI: tokens for the chosen result, basic lands for the other', () => {
    const c = spell('ai');
    const item = spellItem(c, 'ai');
    loadRolls(1, 3);
    const state = baseState({ aiLibrary: [...basics(2)], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.handled).toBe(true);
    const beasts = res.state.aiBattlefield.filter(x => /Beast/.test(x.typeLine || ''));
    expect(beasts).toHaveLength(3);
    expect(beasts.every(b => b.power === 3 && b.toughness === 3)).toBe(true);
    const lands = res.state.aiBattlefield.filter(x => x.name === 'Forest');
    expect(lands).toHaveLength(1);
    expect(lands[0].tapped).toBe(true);
  });

  it('AI: an empty library is a logged decline, not a silent nothing', () => {
    const c = spell('ai');
    const item = spellItem(c, 'ai');
    loadRolls(2, 4);
    const state = baseState({ aiLibrary: [], stack: [item] });
    const res = resolveScriptedItem(state, item, {});
    expect(res.state.aiBattlefield.filter(x => /Beast/.test(x.typeLine || ''))).toHaveLength(4);
    expect(res.state.logHistory.join('\n')).toMatch(/AI finds no basic land/);
  });

  it('PLAYER: the second half is the ordinary library-search request', () => {
    const c = spell('player');
    const answered = { ...spellItem(c, 'player'), diceRolls: [1, 3], chosenModes: [1] };
    const res = resolveScriptedItem(baseState({ stack: [answered] }), answered, {});
    expect(res.requests[0]).toMatchObject({ type: 'search', who: 'player' });
    expect(res.requests[0].cardFilter).toEqual({ types: ['land'], basicOnly: true });
    // chosen = 3 Beasts, other = 1 land.
    expect(res.requests[0].slotConfig[0]).toMatchObject({ id: 'battlefield', count: 1, min: 0, tapped: true });
    expect(res.requests[0].preMutations.filter(m => m.type === 'CREATE_TOKEN')[0].amount).toBe(3);
    expect(res.requests[0].preMutations.some(m => m.type === 'DICE_ROLLED')).toBe(true);
  });
});

// ===========================================================================
describe('0.7.19 dice — Neverwinter Hydra rolls as it enters', () => {
  const hydra = (over = {}) => card('Neverwinter Hydra', 'Creature — Hydra', {
    rulesText: NEVERWINTER_HYDRA, instanceId: 'player_hydra', owner: 'player',
    power: '0', toughness: '0', cmc: 4, ...over
  });

  it('X dice, their total as +1/+1 counters, every number logged', () => {
    loadRolls(2, 5, 1);
    const res = enterBattlefield(baseState(), hydra({ xValue: 3 }), 'player', {});
    const inPlay = res.playerBattlefield.find(c => c.instanceId === 'player_hydra');
    expect(inPlay.counters['+1/+1']).toBe(8);
    const log = res.logHistory.join('\n');
    expect(log).toMatch(/rolls 3 d6 for "Neverwinter Hydra": 2, 5, 1\./);
    expect(log).toMatch(/the results total 8 — that many \+1\/\+1 counters as it enters/);
  });

  it('X = 0 rolls nothing, seeds nothing, and fires no dice event', () => {
    loadRolls(6, 6, 6);
    const cls = card('Barbarian Class', 'Enchantment — Class',
      { rulesText: BARBARIAN_CLASS, instanceId: 'player_barb', owner: 'player', counters: { level: 2 } });
    const res = enterBattlefield(baseState({ playerBattlefield: [cls] }), hydra({ xValue: 0 }), 'player', {});
    const inPlay = res.playerBattlefield.find(c => c.instanceId === 'player_hydra');
    expect(inPlay.counters['+1/+1'] ?? 0).toBe(0);
    expect(queue, 'no die was consumed').toHaveLength(3);
    expect(res.stack.some(i => /Barbarian Class/.test(i.card?.name || ''))).toBe(false);
    // 0.9.2 — and it says nothing. This assertion is new because the entry
    // roll joined the shared entry chain in 0.9.2, which handed the pair of
    // lines it used to write here ("rolls no dice", "the results total 0") to
    // every TOKEN copy of an entry-roll card as well. Nothing happened, on
    // either path, so nothing is reported. The it-title above already claimed
    // this ("rolls nothing, seeds nothing"); only the log was not asserted.
    expect(res.logHistory.join('\n')).not.toMatch(/\[Dice\]/);
  });

  it('a Barbarian Class on the same side rolls one more and drops the lowest', () => {
    const cls = card('Barbarian Class', 'Enchantment — Class',
      { rulesText: BARBARIAN_CLASS, instanceId: 'player_barb', owner: 'player', counters: { level: 2 } });
    loadRolls(1, 4, 6);
    const res = enterBattlefield(baseState({ playerBattlefield: [cls] }), hydra({ xValue: 2 }), 'player', {});
    const inPlay = res.playerBattlefield.find(c => c.instanceId === 'player_hydra');
    expect(inPlay.counters['+1/+1']).toBe(10);
    expect(res.logHistory.join('\n')).toMatch(/Ignoring the lowest roll \(1\)/);
    // …and the roll is an event the level-2 trigger can see.
    expect(res.stack.some(i => /Barbarian Class/.test(i.card?.name || ''))).toBe(true);
  });
});

// ===========================================================================
describe('0.7.19 dice — Barbarian Class level 2 finally has something to aim at', () => {
  const cls = (owner) => card('Barbarian Class', 'Enchantment — Class',
    { rulesText: BARBARIAN_CLASS, instanceId: `${owner}_barb`, owner, counters: { level: 2 } });

  it('the AI picks from its OWN battlefield, never the opponent’s', () => {
    const state = baseState({
      aiBattlefield: [
        cls('ai'),
        card('Serra Angel', 'Creature — Angel', { instanceId: 'ai_angel', owner: 'ai', power: '4', toughness: '4' })
      ],
      playerBattlefield: [
        card('Grizzly Bears', 'Creature — Bear', { instanceId: 'player_bear', owner: 'player', power: '2', toughness: '2' })
      ]
    });
    const res = emitEvent(state, { type: 'diceRolled', controller: 'ai' }, {});
    const item = res.state.stack.at(-1);
    expect(item).toBeTruthy();
    const rr = resolveScriptedItem(res.state, item, {});
    expect(rr.handled).toBe(true);
    const angel = rr.state.aiBattlefield.find(c => c.instanceId === 'ai_angel');
    const bear = rr.state.playerBattlefield.find(c => c.instanceId === 'player_bear');
    expect(angel.tempGrants || []).toContain('menace');
    expect(bear.tempGrants || []).toEqual([]);
  });

  it('does not fire for the other side’s roll', () => {
    const state = baseState({ aiBattlefield: [cls('ai')] });
    expect(emitEvent(state, { type: 'diceRolled', controller: 'player' }, {}).state.stack).toHaveLength(0);
  });

  // The 0.6.3 H7 lesson, restated for the atom that just learned to carry a
  // filter: the SPELL printing must gain a cast-time spec and nothing else.
  it('the pump-and-grant SPELL now asks for its target', () => {
    const overprotect = card('Overprotect', 'Instant', {
      rulesText: 'Target creature you control gets +3/+3 and gains trample, hexproof, and indestructible until end of turn.'
    });
    const spec = compiledSpellTargetSpec(overprotect);
    expect(spec).toBeTruthy();
    expect(spec.ownSideOnly).toBe(true);
  });
});
