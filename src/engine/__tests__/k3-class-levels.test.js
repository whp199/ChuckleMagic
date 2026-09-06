// 0.6.5 K3 — a Class gains levels, and each level's abilities arrive with it.
//
// The structure was already right before this: "{1}{R}: Level 2" compiled as an
// ACTIVATED ability with the correct cost. Only the atom was missing, so the
// effect read `unparsed` — the ability charged mana and did nothing.
//
// Two rules the cards state and this has to encode:
//
//   CR 716.2b  the level-up is sorcery-speed. The card says so ONCE, in
//              reminder text at the top ("Gain the next level as a sorcery to
//              add its ability"), never on the level lines themselves — so the
//              usual "activate only as a sorcery" rider test cannot see it.
//   CR 716.2c  one band at a time: a level-up to N needs the Class at exactly
//              N-1. Without it, "{2}{R}: Level 3" is activatable at level 1 and
//              the player pays one cost for two bands.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, activatableAbilities, canLevelUp, abilityIsLive, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { matchTriggeredAbilities } from '../abilityTriggers';

const BARBARIAN = '(Gain the next level as a sorcery to add its ability.)\nIf you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll.\n{1}{R}: Level 2\nWhenever you attack, target attacking creature gets +1/+0 until end of turn for each level this Class has.\n{2}{R}: Level 3\nWhenever a creature you control attacks alone, it gets +2/+2 until end of turn.';

const klass = (level) => ({
  instanceId: 'k3_class', owner: 'player', name: 'Barbarian Class',
  typeLine: 'Enchantment — Class', rulesText: BARBARIAN, manaCost: '{R}', cmc: 1,
  classLevel: level || 1, counters: 0
});

const baseState = (bf) => ({
  playerBattlefield: bf, aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: []
});

const levelStep = (card, to) =>
  compileAbilities(card).find(a => (a.effects || []).some(e => e.kind === 'levelUp' && e.to === to));

describe('K3 — the level-up compiles', () => {
  it('"{1}{R}: Level 2" is an activated ability with a levelUp atom', () => {
    const step = levelStep(klass(), 2);
    expect(step.kind).toBe('activated');
    expect(step.effects).toEqual([{ kind: 'levelUp', to: 2, raw: 'Level 2' }]);
  });

  it('it is SORCERY speed, from reminder text the rider test cannot see', () => {
    expect(levelStep(klass(), 2).timing).toBe('sorcery');
    expect(levelStep(klass(), 3).timing).toBe('sorcery');
  });

  it('it emits a LEVEL_UP mutation', () => {
    const muts = toMutations(levelStep(klass(), 2), { controller: 'player', sourceCard: klass(), state: baseState([]) });
    expect(muts).toEqual([{ type: 'LEVEL_UP', cardId: 'k3_class', to: 2, sourceEnteredAt:null }]);
  });
});

describe('K3 — CR 716.2c, one band at a time', () => {
  it('Level 2 is activatable at level 1, Level 3 is not', () => {
    expect(canLevelUp(klass(), levelStep(klass(), 2))).toBe(true);
    expect(canLevelUp(klass(), levelStep(klass(), 3))).toBe(false);
  });

  it('Level 3 becomes activatable only once the Class is level 2', () => {
    expect(canLevelUp(klass(2), levelStep(klass(), 3))).toBe(true);
    // …and Level 2 stops being offered, because it has already been bought.
    expect(canLevelUp(klass(2), levelStep(klass(), 2))).toBe(false);
  });

  it('activatableAbilities offers exactly one level step at a time', () => {
    const offered = (card) => activatableAbilities(card)
      .flatMap(a => (a.effects || []).filter(e => e.kind === 'levelUp').map(e => e.to));
    expect(offered(klass())).toEqual([2]);
    expect(offered(klass(2))).toEqual([3]);
    expect(offered(klass(3))).toEqual([]);
  });
});

describe('K3 — the mutation, and what arrives with the level', () => {
  const levelTo = (card, to) =>
    applyMutations(baseState([card]), [{ type: 'LEVEL_UP', cardId: card.instanceId, to }], 'player', {});

  it('raises the level and says so', () => {
    const next = levelTo(klass(), 2);
    expect(next.playerBattlefield[0].classLevel).toBe(2);
    expect(next.logHistory.join('\n')).toMatch(/is now level 2/);
  });

  it('never walks a level BACKWARDS', () => {
    // A level is never lost. An out-of-order mutation must not undo one.
    const next = levelTo(klass(3), 2);
    expect(next.playerBattlefield[0].classLevel).toBe(3);
  });

  it('the level-3 trigger arrives exactly when the level does', () => {
    const attacker = {
      name: 'Some Goblin', typeLine: 'Creature — Goblin', power: 2, toughness: 2,
      rulesText: '', manaCost: '{R}', cmc: 1, color: 'R'
    };
    const fires = (card) => matchTriggeredAbilities(card, 'attack', {
      controller: 'player', subjectController: 'player', subject: attacker, state: baseState([card])
    }).map(a => a.raw).join(' ');

    expect(fires(klass())).toBe('');                       // level 1 — nothing
    expect(fires(klass(2))).not.toMatch(/attacks alone/);   // level 2 — not yet
    expect(fires(klass(3))).toMatch(/attacks alone/);       // level 3 — now
  });

  it('a level band is live at that level and above', () => {
    const band3 = compileAbilities(klass()).find(a => a.stage?.n === 3);
    expect(abilityIsLive(klass(2), band3)).toBe(false);
    expect(abilityIsLive(klass(3), band3)).toBe(true);
  });
});
