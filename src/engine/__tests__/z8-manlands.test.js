// 0.7.12 Z8 — manlands: the ability charged mana and did nothing.
//
// Asked live: "Are we handling manlands / earthbending at all yet?" Partly, and
// the gap was the worst possible shape — the ability COMPILED (`partial`), the
// Activate button rendered, `beginAbilityActivation` validated and CHARGED the
// cost, and then the compiled rung emitted nothing, because every clause of the
// activation read `unparsed` and `toMutations` refuses whole on any unparsed
// sibling. In Practice Mode, which has no enactor at all, that is mana spent
// and a land unchanged with a log line that reads like success.
//
// The verb had existed since 0.7.10 Y1 (ANIMATE_PERMANENT) and the teardown
// since 0.7.9 W8 (stripUntilEndOfTurn). Only the ENACTOR could reach it: no
// compiled template emitted one. Everything else about manlands was already
// right — summoning sickness (CR 302.6, for free, off the normal entry path),
// tapping for mana while animated, and the mutual exclusion between tapping for
// mana and attacking.
//
// Three parts here:
//   1. the template, and the six shapes it must REFUSE;
//   2. the honesty guard, which was blinded in BOTH directions for exactly
//      this card class;
//   3. the Practice-Mode log line for an ability no rung can read.

import { describe, it, expect } from 'vitest';
import { compileAbilities, activatableAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { stripUntilEndOfTurn } from '../temporary';
import { resolveWithFallback } from '../resolution';
import { unappliedClauseNotes } from '../../services/aiValidation';
import { canDeclareAttacker } from '../../services/rules';
import { isUnblockableAttacker } from '../../services/combat';

const land = (name, rulesText) => ({
  instanceId: `z8_${name.replace(/\W/g, '')}`, owner: 'player', name,
  typeLine: 'Land', rulesText, tapped: false, power: null, toughness: null
});

// Real Scryfall text, all of it.
const COLONNADE = "This land enters tapped.\n{T}: Add {W} or {U}.\n{3}{W}{U}: Until end of turn, this land becomes a 4/4 white and blue Elemental creature with flying and vigilance. It's still a land.";
const VENT = "This land enters tapped.\n{T}: Add {W} or {B}.\n{1}{W}{B}: Until end of turn, this land becomes a 2/3 white and black Elemental creature with lifelink. It's still a land.";
const MUTAVAULT = "{T}: Add {C}.\n{1}: This land becomes a 2/2 creature with all creature types until end of turn. It's still a land.";
const HYDRA = "{T}: Add {G}.\n{X}{G}: Until end of turn, this land becomes an X/X green Hydra creature. It's still a land.";
const BUGBEAR = '{T}: Add {R}.\n{3}{R}: Until end of turn, this land becomes a 3/2 red Goblin creature with "Whenever this creature attacks, create a 1/1 red Goblin creature token." It\'s still a land.';
const GIANTS = "{T}: Add {U}.\n{5}{U}: Until end of turn, this land becomes a 7/7 blue Giant creature with ward {3}. It's still a land.";
const INKMOTH = "{T}: Add {C}.\n{1}: This land becomes a 1/1 Phyrexian Blinkmoth artifact creature with flying and infect until end of turn. It's still a land.";
const TARPIT = "{T}: Add {U} or {B}.\n{1}{U}{B}: Until end of turn, this land becomes a 3/2 blue and black Elemental creature. It's still a land. It can't be blocked this turn.";

const animationOf = (card) => compileAbilities(card).find(a => a.kind === 'activated');
const mutationsOf = (card) => {
  const ability = animationOf(card);
  return ability ? toMutations(ability, { controller: 'player', sourceCard: card, state: {} }) : [];
};

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  ...over
});

describe('Z8 — the animation reaches the compiled rung', () => {
  it('Celestial Colonnade emits a 4/4 flying, vigilant Elemental', () => {
    const colonnade = land('Celestial Colonnade', COLONNADE);
    expect(mutationsOf(colonnade)).toEqual([{
      type: 'ANIMATE_PERMANENT', cardIds: [colonnade.instanceId],
      power: 4, toughness: 4, subtypes: ['Elemental'], colors:['W','U'], flags: ['flying', 'vigilance']
    }]);
  });

  it('Shambling Vent emits a 2/3 lifelinker', () => {
    const vent = land('Shambling Vent', VENT);
    expect(mutationsOf(vent)[0]).toMatchObject({
      power: 2, toughness: 3, flags: ['lifelink']
    });
  });

  it('the ability is still offered to the player', () => {
    expect(activatableAbilities(land('Celestial Colonnade', COLONNADE))).toHaveLength(1);
  });

  it('"It\'s still a land." is read as the no-op it is', () => {
    // ANIMATE_PERMANENT adds Creature without removing Land, so the sentence is
    // honoured structurally. Reading it is what lets the animation clause reach
    // the rung at all — an ability refuses whole on any unparsed sibling.
    const ability = animationOf(land('Celestial Colonnade', COLONNADE));
    expect(ability.confidence).toBe('parsed');
    expect(ability.effects.map(e => e.kind)).toEqual(['animateSelf', 'noop']);
  });
});

describe('Z8 — applied, it is a creature that can attack, and it wears off', () => {
  const colonnade = land('Celestial Colonnade', COLONNADE);

  const animate = () => applyMutations(
    baseState({ playerBattlefield: [{ ...colonnade, summoningSickness: false }] }),
    mutationsOf(colonnade), 'player', {}
  );

  it('becomes a 4/4 creature that is STILL a land', () => {
    const after = animate().playerBattlefield[0];
    expect(after.typeLine.toLowerCase()).toContain('creature');
    expect(after.typeLine.toLowerCase()).toContain('land');
    expect(after.power).toBe(4);
    expect(after.toughness).toBe(4);
    expect(after.flying).toBe(true);
  });

  it('and can be declared as an attacker', () => {
    expect(canDeclareAttacker(animate().playerBattlefield[0]).ok).toBe(true);
  });

  it('a land that came down THIS turn still cannot attack (CR 302.6)', () => {
    const sick = applyMutations(
      baseState({ playerBattlefield: [{ ...colonnade, summoningSickness: true }] }),
      mutationsOf(colonnade), 'player', {}
    ).playerBattlefield[0];
    expect(canDeclareAttacker(sick).ok).toBe(false);
  });

  it('end of turn hands back a plain, powerless land', () => {
    const cleaned = stripUntilEndOfTurn(animate().playerBattlefield[0]);
    expect(cleaned.typeLine).toBe('Land');
    expect(cleaned.power).toBeUndefined();
    expect(cleaned.toughness).toBeUndefined();
    expect(cleaned.flying).toBeUndefined();
  });
});

// EDHREC cluster 172 — Mutavault's "all creature types" is served now (the
// animation grants changeling, which creatureTypeNames reads as every type).
it('Mutavault animates with all creature types', () => {
  const card = land('Mutavault', MUTAVAULT);
  expect(animationOf(card).confidence).toBe('parsed');
  expect(mutationsOf(card)).not.toEqual([]);
});

describe('Z8 — what it must REFUSE, so the enactor still gets its turn', () => {
  const refuses = [
    ['Den of the Bugbear — a QUOTED granted ability', BUGBEAR],
    ['Hall of Storm Giants — ward {3} has no room for its cost (0.6.3 H4)', GIANTS]
  ];
  it.each(refuses)('%s', (_label, text) => {
    const card = land('Refused', text);
    expect(animationOf(card).confidence).not.toBe('parsed');
    expect(mutationsOf(card)).toEqual([]);
  });
});

// EDHREC cluster 344 — Lair of the Hydra left the refusals: its X/X is the
// activation's X, and with no X there is still nothing to set.
describe('Z8 — Lair of the Hydra sizes itself by the activation', () => {
  it('becomes an X/X for X, and nothing without one', () => {
    const card = land('Lair of the Hydra', HYDRA), ability = animationOf(card);
    expect(ability.confidence).toBe('parsed');
    expect(toMutations(ability, { controller: 'player', sourceCard: card, state: {}, xValue: 3 })).toMatchObject([{ type: 'ANIMATE_PERMANENT', power: 3, toughness: 3 }]);
    expect(mutationsOf(card)).toEqual([]);
  });
});

// EDHREC cluster 123 — Inkmoth Nexus left the refusals: its artifact card type
// is carried (`cardTypes`) and infect is a grantable keyword now, enforced on
// every damage path since clusters 47–48.
describe('Z8 — Inkmoth Nexus animates with flying and infect', () => {
  it('compiles whole and emits the animation', () => {
    const card = land('Inkmoth Nexus', INKMOTH);
    expect(animationOf(card).confidence).toBe('parsed');
    expect(animationOf(card).effects[0]).toMatchObject({ kind: 'animateSelf', keywords: ['flying', 'infect'], cardTypes: ['Artifact'] });
    expect(mutationsOf(card).length).toBeGreaterThan(0);
  });
});

describe('Z8 — Creeping Tar Pit, the one manland in the measured corpus', () => {
  // Its third sentence is the reason it would otherwise refuse. combat.js has
  // read a granted `unblockable` flag since 0.6.0 E6 and stripUntilEndOfTurn
  // has removed whatever tempGrants records since 0.3.4 V4 — the whole path
  // existed and nothing printed reached it.
  const tarpit = land('Creeping Tar Pit', TARPIT);

  it('compiles whole: animate, the still-a-land no-op, and the evasion', () => {
    const ability = animationOf(tarpit);
    expect(ability.confidence).toBe('parsed');
    expect(ability.effects.map(e => e.kind)).toEqual(['animateSelf', 'noop', 'grantUnblockable']);
  });

  it('becomes a 3/2 that cannot be blocked, and is still a land', () => {
    const after = applyMutations(
      baseState({ playerBattlefield: [{ ...tarpit, summoningSickness: false }] }),
      mutationsOf(tarpit), 'player', {}
    ).playerBattlefield[0];
    expect(after.power).toBe(3);
    expect(after.typeLine.toLowerCase()).toContain('land');
    expect(isUnblockableAttacker(after)).toBe(true);
  });

  it('and is blockable again at end of turn', () => {
    const animated = applyMutations(
      baseState({ playerBattlefield: [{ ...tarpit, summoningSickness: false }] }),
      mutationsOf(tarpit), 'player', {}
    ).playerBattlefield[0];
    expect(isUnblockableAttacker(stripUntilEndOfTurn(animated))).toBe(false);
  });
});

describe('Z8 — the honesty guard, blinded in BOTH directions', () => {
  const wrapper = (host, effectText, effects) => ({
    name: `${host.name} Ability`, typeLine: 'Activated Ability',
    rulesText: effectText, isAbility: true, originalCard: host,
    ability: { effects }
  });

  // Mutavault still refuses (changeling), so it always reaches the enactor —
  // which is exactly the population this guard exists for.
  const mutavault = land('Mutavault', MUTAVAULT);
  const mutavaultItem = () => wrapper(mutavault,
    '{1}: This land becomes a 2/2 creature with all creature types until end of turn.',
    [{ kind: 'unparsed' }]);

  it('FALSE NEGATIVE: an animation resolved with nothing is now reported', () => {
    // The clause under test is itself an activation line, so the strip deleted
    // it and the guard said nothing at all.
    expect(unappliedClauseNotes(mutavaultItem(), [{ type: 'LOG_MESSAGE', message: 'it becomes a creature' }]))
      .toEqual([expect.stringContaining('no permanent was animated')]);
  });

  it('...and stays quiet when the animation DID happen', () => {
    expect(unappliedClauseNotes(mutavaultItem(), [{ type: 'ANIMATE_PERMANENT', cardIds: ['x'] }])).toEqual([]);
  });

  it('FALSE POSITIVE: a PERFECT resolution no longer earns a bogus accusation', () => {
    // Den of the Bugbear's animation is refused, so it always reaches the
    // enactor. An enactor that animates it correctly was still told
    // '[Not applied] … no token was created' — from the card's unrelated
    // attack trigger, a clause it was never handed. No LLM misbehaviour
    // required, which makes this the more damaging half.
    const den = land('Den of the Bugbear', BUGBEAR);
    const item = wrapper(den,
      '{3}{R}: Until end of turn, this land becomes a 3/2 red Goblin creature.',
      [{ kind: 'unparsed' }]);
    expect(unappliedClauseNotes(item, [{ type: 'ANIMATE_PERMANENT', cardIds: [den.instanceId] }]))
      .toEqual([]);
  });

  it('a SPELL wrapper still reads the whole card, and still skips its activations', () => {
    const spell = {
      name: 'Some Sorcery', typeLine: 'Sorcery',
      rulesText: 'Create a 1/1 Soldier creature token.\n{2}: This creature becomes a 4/4 creature.'
    };
    // The token clause is unconditional and unsatisfied — reported.
    expect(unappliedClauseNotes(spell, [])).toEqual([expect.stringContaining('no token was created')]);
    // The activation line is not a promise this spell made — not reported.
    expect(unappliedClauseNotes(spell, [{ type: 'CREATE_TOKEN' }])).toEqual([]);
  });
});

describe('Z8 — Practice Mode stops paying for silence', () => {
  it('says so when no rung could read the ability', () => {
    const den = land('Den of the Bugbear', BUGBEAR);
    const item = {
      instanceId: 'z8_item', controller: 'player',
      card: {
        name: 'Den of the Bugbear Ability', typeLine: 'Activated Ability',
        isAbility: true, originalCard: den, ability: { effects: [{ kind: 'unparsed' }] }
      }
    };
    const after = resolveWithFallback(baseState({ stack: [item] }), item, {});
    expect(after.logHistory.join('\n')).toMatch(/cost was paid and nothing happened/);
  });

  it('stays quiet for an ability that legitimately emitted nothing', () => {
    const item = {
      instanceId: 'z8_item2', controller: 'player',
      card: {
        name: 'Something Ability', typeLine: 'Activated Ability', isAbility: true,
        originalCard: land('Something', '{1}: Do a readable thing.'),
        ability: { effects: [{ kind: 'conditional' }] }
      }
    };
    const after = resolveWithFallback(baseState({ stack: [item] }), item, {});
    expect(after.logHistory.join('\n')).not.toMatch(/cost was paid and nothing happened/);
  });
});
