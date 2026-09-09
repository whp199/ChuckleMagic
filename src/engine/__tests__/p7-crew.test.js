// 0.7.0 P7 — crew, through the one keyword-cost seam.
//
// `KEYWORD_COST_RE` and `CREW_RE` have parsed NINE keyword-cost abilities to
// `confidence: 'exact'` with fully parsed costs since 0.3.0, and the only
// consumers of `ability.keyword` in the whole non-test tree are three sites,
// all of which test `=== 'equip'`. One seam, nine keywords, one served. This is
// 0.3.2's inverse: a whole rung absent rather than a template unfed.
//
// What crew looked like before, and why it is a rules violation independent of
// the missing effect: `validateCosts` returned `{ok: true}` for "Crew 3" with
// ZERO creatures on the battlefield. Clicking it paid nothing, tapped nothing,
// pushed an ability on the stack and resolved to nothing — and every Vehicle on
// the board therefore looked like a live response to `canRespond`, buying a
// model round-trip for a play that could not do anything.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, activatableAbilities, toMutations } from '../abilities';
import { validateCosts, costNeeds, candidatesFor, autoCostChoices, payNonManaCosts } from '../abilityCosts';
import { applyMutations, addCreatureType } from '../mutations';
import { canDeclareAttacker } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';

const WEATHERLIGHT = {
  instanceId: 'p7_ship', owner: 'player', name: 'Weatherlight',
  typeLine: 'Legendary Artifact — Vehicle',
  rulesText: 'Flying\nWhenever Weatherlight deals combat damage to a player, look at the top six cards of your library. You may reveal a Historic card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.\nCrew 3',
  power: '4', toughness: '5', counters: 0, tapped: false, summoningSickness: false
};

const bear = (id, power) => ({
  instanceId: id, owner: 'player', name: `Bear ${power}`, typeLine: 'Creature — Bear',
  rulesText: '', power: String(power), toughness: '2', counters: 0,
  tapped: false, summoningSickness: false
});

const state = (field) => ({
  playerBattlefield: field, aiBattlefield: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

const crewAbility = () => activatableAbilities(WEATHERLIGHT).find(a => a.keyword === 'crew');

describe('P7 — the cost half, which refused nothing before', () => {
  it('parses to an exact activated ability with a crew cost', () => {
    const a = crewAbility();
    expect(a).toMatchObject({ kind: 'activated', keyword: 'crew', confidence: 'exact' });
    expect(a.costs).toEqual([{ kind: 'crew', power: 3 }]);
  });

  it('REFUSES with no creatures — it used to answer ok:true', () => {
    const v = validateCosts(crewAbility(), WEATHERLIGHT, state([WEATHERLIGHT]), 'player');
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/total power 3; you have 0/);
  });

  it('refuses when the total power is short, and allows it when it is met', () => {
    expect(validateCosts(crewAbility(), WEATHERLIGHT,
      state([WEATHERLIGHT, bear('a', 2)]), 'player').ok).toBe(false);
    expect(validateCosts(crewAbility(), WEATHERLIGHT,
      state([WEATHERLIGHT, bear('a', 2), bear('b', 1)]), 'player').ok).toBe(true);
  });

  it('does not count a TAPPED creature toward the threshold', () => {
    const tapped = { ...bear('a', 5), tapped: true };
    expect(validateCosts(crewAbility(), WEATHERLIGHT,
      state([WEATHERLIGHT, tapped]), 'player').ok).toBe(false);
    expect(candidatesFor(state([WEATHERLIGHT, tapped]), 'player',
      crewAbility().costs[0], WEATHERLIGHT)).toEqual([]);
  });

  it('is a THRESHOLD need, not a count', () => {
    const [need] = costNeeds(crewAbility(), WEATHERLIGHT);
    expect(need).toMatchObject({ metric: 'power', threshold: 3 });
  });

  it('the auto-picker takes the FEWEST creatures that reach the threshold', () => {
    // Descending by power, deliberately: the count-based sort is ascending
    // (give up the least valuable permanent), and reusing it here would tap the
    // MOST creatures possible to crew — legal, and a terrible choice.
    const picks = autoCostChoices(
      state([WEATHERLIGHT, bear('small', 1), bear('big', 4)]),
      crewAbility(), WEATHERLIGHT, 'player');
    expect(picks[0]).toEqual(['big']);
  });

  it('the auto-picker gives up rather than paying a threshold it cannot reach', () => {
    const picks = autoCostChoices(state([WEATHERLIGHT, bear('a', 1)]),
      crewAbility(), WEATHERLIGHT, 'player');
    expect(picks[0]).toEqual([]);
  });

  it('paying taps the chosen creatures and logs which', () => {
    const s = state([WEATHERLIGHT, bear('a', 2), bear('b', 1)]);
    const picks = autoCostChoices(s, crewAbility(), WEATHERLIGHT, 'player');
    const paid = payNonManaCosts(s, crewAbility(), WEATHERLIGHT, 'player', picks);
    expect(paid.state.playerBattlefield.filter(c => c.tapped).map(c => c.instanceId).sort())
      .toEqual(['a', 'b']);
    expect(paid.logs.join('\n')).toMatch(/taps .* to crew "Weatherlight"/);
  });

  it('crew consumes exactly ONE needs slot, so a sibling cost is not shifted', () => {
    // `payNonManaCosts` walks `chosen` by an index it advances through
    // `takeChoice`. A crew branch that read `chosen` directly would leave the
    // index short and shift EVERY subsequent atom's picks by one. No Vehicle in
    // the corpus pairs crew with a second choice-requiring cost, so no card
    // would catch it — which is why the invariant is pinned here.
    const synthetic = {
      ...crewAbility(),
      costs: [{ kind: 'crew', power: 1 }, { kind: 'sacrifice', filter: 'creature' }]
    };
    const s = state([WEATHERLIGHT, bear('crewer', 2), bear('victim', 1)]);
    const paid = payNonManaCosts(s, synthetic, WEATHERLIGHT, 'player',
      { 0: ['crewer'], 1: ['victim'] });
    expect(paid.state.playerBattlefield.find(c => c.instanceId === 'crewer').tapped).toBe(true);
    expect(paid.mutations).toContainEqual(
      { type: 'MOVE_CARD', cardId: 'victim', to: 'graveyard', controller: 'player', sacrifice:true });
  });
});

describe('P7 — the effect half: an until-end-of-turn type change', () => {
  it('a crewed Vehicle becomes an artifact creature and can attack', () => {
    expect(canDeclareAttacker(WEATHERLIGHT).ok).toBe(false);
    const muts = toMutations(crewAbility(), {
      controller: 'player', sourceCard: WEATHERLIGHT, state: state([WEATHERLIGHT])
    });
    expect(muts).toEqual([{ type: 'BECOME_CREATURE', cardIds: ['p7_ship'], sourceName: 'Weatherlight' }]);
    const after = applyMutations(state([WEATHERLIGHT]), muts, 'player', {});
    const crewed = after.playerBattlefield.find(c => c.instanceId === 'p7_ship');
    expect(crewed.typeLine).toBe('Legendary Artifact Creature — Vehicle');
    expect(crewed.originalTypeLine).toBe('Legendary Artifact — Vehicle');
    expect(canDeclareAttacker(crewed).ok).toBe(true);
  });

  it('emits NOTHING without a source — silence is the safe answer', () => {
    expect(toMutations(crewAbility(), { controller: 'player', state: state([]) })).toEqual([]);
  });

  // 0.7.15 ZK — the claim a live report doubted, pinned so nobody "fixes" a
  // non-bug. Reported as "I crewed it in main 1 and was asked to crew again in
  // the attack phase". Crew persists exactly as printed; what stranded the
  // Vehicle was an attack declared a step early, which taps and is then
  // discarded at beginCombat without untapping (see zk-attack-step.test.js).
  // The only two callers of `stripUntilEndOfTurn` are the turn wrap and
  // `freshOnEntry` (battlefield ENTRY only), so nothing can strip it mid-turn.
  it('a crewed Vehicle is still a creature at DECLARE ATTACKERS, and stops being one at end of turn', () => {
    const muts = toMutations(crewAbility(), {
      controller: 'player', sourceCard: WEATHERLIGHT, state: state([WEATHERLIGHT])
    });
    let s = {
      ...applyMutations(state([WEATHERLIGHT]), muts, 'player', {}),
      currentPhase: 'main1', activePlayer: 'player', turnNumber: 3,
      playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
      playerExile: [], aiExile: []
    };
    const ship = () => s.playerBattlefield.find(c => c.instanceId === 'p7_ship');
    expect(ship().typeLine).toBe('Legendary Artifact Creature — Vehicle');

    for (let i = 0; i < 4 && s.currentPhase !== 'declareAttackers'; i++) s = progressPhase(s);
    expect(s.currentPhase).toBe('declareAttackers');
    expect(ship()).toMatchObject({
      typeLine: 'Legendary Artifact Creature — Vehicle',
      originalTypeLine: 'Legendary Artifact — Vehicle',
      crewedThisTurn: true
    });
    expect(canDeclareAttacker(ship()).ok).toBe(true);

    // …and it wears off when the turn does, not before.
    for (let i = 0; i < 20 && ship().crewedThisTurn; i++) s = progressPhase(s);
    expect(ship().typeLine).toBe('Legendary Artifact — Vehicle');
    expect(ship().crewedThisTurn).toBeUndefined();
    expect(canDeclareAttacker(ship()).ok).toBe(false);
  });

  it('crewing twice does not stack a second "Creature" or lose the original', () => {
    const muts = toMutations(crewAbility(), {
      controller: 'player', sourceCard: WEATHERLIGHT, state: state([WEATHERLIGHT])
    });
    const once = applyMutations(state([WEATHERLIGHT]), muts, 'player', {});
    const twice = applyMutations(once, muts, 'player', {});
    const c = twice.playerBattlefield.find(x => x.instanceId === 'p7_ship');
    expect(c.typeLine).toBe('Legendary Artifact Creature — Vehicle');
    expect(c.originalTypeLine).toBe('Legendary Artifact — Vehicle');
  });
});

describe('P7 — addCreatureType keeps supertypes and subtypes', () => {
  it('inserts before the em dash and leaves everything else alone', () => {
    expect(addCreatureType('Artifact — Vehicle')).toBe('Artifact Creature — Vehicle');
    expect(addCreatureType('Legendary Artifact — Vehicle')).toBe('Legendary Artifact Creature — Vehicle');
    expect(addCreatureType('Artifact')).toBe('Artifact Creature');
  });

  it('is idempotent on something already a creature', () => {
    expect(addCreatureType('Artifact Creature — Golem')).toBe('Artifact Creature — Golem');
  });
});

describe('P7 — CREW_RE stays strict', () => {
  it('reads only the bare numeric form', () => {
    const withClause = (text) => compileAbilities({
      instanceId: 'p7_x', name: 'Probe', typeLine: 'Artifact — Vehicle', rulesText: text
    }).find(a => a.keyword === 'crew');
    expect(withClause('Crew 2')).toBeTruthy();
    // Architecture rule 1 wearing a different keyword: loosening this to be
    // "more helpful" is how the substring-matcher bugs came back last time.
    expect(withClause('Crew 1—Sacrifice an artifact.')).toBeUndefined();
    expect(withClause('Crew two')).toBeUndefined();
  });
});
