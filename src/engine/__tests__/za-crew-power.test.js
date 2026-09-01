// 0.7.20 ZA — the crew picker shows the power the validator counts.
//
// Reported live (debug-2026-09-01T14-17-56): "Could not select Scrapyard
// Recombiner to crew Demonic Junker". The Recombiner is a printed 0/0 that
// enters with two +1/+1 counters (modular 2), so it crews for 2 — and
// `validateCosts` said so, through `effectiveStats`. CostChoiceModal summed
// the PRINTED `power` field instead, so ticking the Recombiner showed "0/2
// power chosen" and Confirm never enabled. Two answers to one question; the
// player saw the wrong one.
//
// `crewPowerOf` is the modal's read now, and it is the validator's own
// `statPower`. Both oracle strings are real Scryfall text.

import { describe, it, expect } from 'vitest';
import { activatableAbilities } from '../abilities';
import { validateCosts, candidatesFor, crewPowerOf, costNeeds } from '../abilityCosts';

const RECOMBINER = {
  instanceId: 'za_rec', owner: 'player', name: 'Scrapyard Recombiner',
  typeLine: 'Artifact Creature — Construct',
  rulesText: 'Modular 2 (This creature enters with two +1/+1 counters on it. When it dies, you may put its +1/+1 counters on target artifact creature.)\n{T}, Sacrifice an artifact: Search your library for a Construct card, reveal it, put it into your hand, then shuffle.',
  power: '0', toughness: '0', counters: 2, tapped: false, summoningSickness: false
};

const JUNKER = {
  instanceId: 'za_junker', owner: 'player', name: 'Demonic Junker',
  typeLine: 'Artifact — Vehicle',
  rulesText: 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)\nWhen this Vehicle enters, for each player, destroy up to one target creature that player controls. If a creature you controlled was destroyed this way, put two +1/+1 counters on this Vehicle.\nCrew 2',
  power: '4', toughness: '3', counters: 0, tapped: false, summoningSickness: false
};

const state = (field) => ({
  playerBattlefield: field, aiBattlefield: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

const crew = () => activatableAbilities(JUNKER).find(a => a.keyword === 'crew');

describe('ZA — Scrapyard Recombiner crews Demonic Junker', () => {
  it('the validator already counted the counters: Crew 2 is payable with the Recombiner alone', () => {
    const v = validateCosts(crew(), JUNKER, state([JUNKER, RECOMBINER]), 'player');
    expect(v.ok).toBe(true);
  });

  it('the Recombiner is offered as a crew candidate', () => {
    const need = costNeeds(crew(), JUNKER)[0];
    expect(need).toMatchObject({ metric: 'power', threshold: 2 });
    const ids = candidatesFor(state([JUNKER, RECOMBINER]), 'player', need.atom, JUNKER).map(c => c.instanceId);
    expect(ids).toEqual(['za_rec']);
  });

  it('crewPowerOf reads 2 for the printed 0/0 — the number the picker must show', () => {
    const st = state([JUNKER, RECOMBINER]);
    expect(crewPowerOf(st, RECOMBINER)).toBe(2);
    // and the printed field, which the modal used to sum, is the wrong answer
    expect(Number(RECOMBINER.power)).toBe(0);
  });

  it('crewPowerOf is the same read the validator threshold uses (an anthem counts in both)', () => {
    const anthem = {
      instanceId: 'za_anthem', owner: 'player', name: 'Glorious Anthem', typeLine: 'Enchantment',
      rulesText: 'Creatures you control get +1/+1.', counters: 0
    };
    const bear = {
      instanceId: 'za_bear', owner: 'player', name: 'Grizzly Bears', typeLine: 'Creature — Bear',
      rulesText: '', power: '2', toughness: '2', counters: 0, tapped: false, summoningSickness: false
    };
    const big = { ...JUNKER, rulesText: JUNKER.rulesText.replace('Crew 2', 'Crew 3') };
    const st = state([big, bear, anthem]);
    const ability = activatableAbilities(big).find(a => a.keyword === 'crew');
    expect(validateCosts(ability, big, st, 'player').ok).toBe(true);
    expect(crewPowerOf(st, bear)).toBe(3);
  });

  it('answers 0, not NaN, for a card with no power at all', () => {
    expect(crewPowerOf(state([]), { instanceId: 'x', name: 'Rock', typeLine: 'Artifact', rulesText: '' })).toBe(0);
  });
});
