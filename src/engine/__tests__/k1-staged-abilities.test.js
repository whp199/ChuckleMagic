// 0.6.5 K1 — a permanent does not have an ability it has not reached yet.
//
// Three printed families put several abilities on one permanent and let the
// permanent's state decide which exist: a Class's levels, a Saga's chapters,
// and an as-enters named mode. 0.6.3 recorded the machinery as missing (item
// 2c) and closed the STATICS half in H3. This is the other half.
//
// THE BUG, measured before the gate existed: Barbarian Class's LEVEL 3 ability
// — "Whenever a creature you control attacks alone, it gets +2/+2" — was
// classified, matched by matchTriggeredAbilities on the attack event, and
// triggerReachable returned true, while the Class sat at level 1 with no level
// counters at all. Practice Mode was saved only by accident: the effect is
// unparsed, so it emitted nothing and dropped to the enactor — which, with an
// LLM configured, is handed a trigger the card does not have yet.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, abilityIsLive, activatableAbilities } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';

const BARBARIAN = '(Gain the next level as a sorcery to add its ability.)\nIf you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll.\n{1}{R}: Level 2\nWhenever you attack, target attacking creature gets +1/+0 until end of turn for each level this Class has.\n{2}{R}: Level 3\nWhenever a creature you control attacks alone, it gets +2/+2 until end of turn.';
const KIORA = '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Create an 8/8 blue Kraken creature token with hexproof.\nII — Tap all nonland permanents target opponent controls. They don\'t untap during their controller\'s next untap step.\nIII — Gain control of target creature. Untap it. It gains hexproof.';
const SIEGE = 'As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.';
const PLAIN_ANTHEM = 'Creatures you control get +1/+1.';

const perm = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `k1_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, manaCost: '{R}', cmc: 1, counters: 0, ...over
});

const state = (battlefield) => ({
  playerBattlefield: battlefield, aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: []
});

const ATTACKER = {
  name: 'Some Goblin', typeLine: 'Creature — Goblin', power: 2, toughness: 2,
  rulesText: '', manaCost: '{R}', cmc: 1, color: 'R'
};

const matchOnAttack = (card) => matchTriggeredAbilities(card, 'attack', {
  controller: 'player', subjectController: 'player', subject: ATTACKER, state: state([card])
});

describe('K1 — the compiler tags each ability with the stage it belongs to', () => {
  it('a Class bands everything printed after a level marker', () => {
    const stages = compileAbilities(perm('Barbarian Class', 'Enchantment — Class', BARBARIAN))
      .map(a => a.stage || null);
    // level-1 text and the level-up abilities themselves are unstaged; the two
    // ability lines after each marker carry their level.
    expect(stages.filter(Boolean)).toEqual([{ kind: 'level', n: 2 }, { kind: 'level', n: 3 }]);
  });

  it('a Saga tags its chapters', () => {
    const stages = compileAbilities(perm('Kiora Bests the Sea God', 'Enchantment — Saga', KIORA))
      .map(a => a.stage || null).filter(Boolean);
    expect(stages).toEqual([
      { kind: 'chapter', n: 1 }, { kind: 'chapter', n: 2 }, { kind: 'chapter', n: 3 }
    ]);
  });

  it('an as-enters "choose X or Y" tags its named bullets', () => {
    const stages = compileAbilities(perm('Outpost Siege', 'Enchantment', SIEGE))
      .map(a => a.stage || null).filter(Boolean);
    expect(stages).toEqual([{ kind: 'mode', name: 'khans' }, { kind: 'mode', name: 'dragons' }]);
  });

  it('an ordinary permanent gets no stage at all', () => {
    const stages = compileAbilities(perm('Glorious Anthem', 'Enchantment', PLAIN_ANTHEM))
      .map(a => a.stage || null);
    expect(stages.every(s => s === null)).toBe(true);
  });
});

describe('K1 — abilityIsLive is the one answer', () => {
  const klass = (level) => perm('Barbarian Class', 'Enchantment — Class', BARBARIAN,
    level ? { counters: { level } } : {});

  it('unstaged is always live', () => {
    expect(abilityIsLive(perm('X', 'Enchantment', PLAIN_ANTHEM), { kind: 'static' })).toBe(true);
  });

  it('a level band is live at that level and above', () => {
    const ability = { stage: { kind: 'level', n: 3 } };
    expect(abilityIsLive(klass(null), ability)).toBe(false);
    expect(abilityIsLive(klass(2), ability)).toBe(false);
    expect(abilityIsLive(klass(3), ability)).toBe(true);
    expect(abilityIsLive(klass(4), ability)).toBe(true);
  });

  it('a chapter is live only at exactly its lore count', () => {
    const saga = (lore) => perm('Kiora Bests the Sea God', 'Enchantment — Saga', KIORA, { counters: { lore } });
    const ch2 = { stage: { kind: 'chapter', n: 2 } };
    expect(abilityIsLive(saga(1), ch2)).toBe(false);
    expect(abilityIsLive(saga(2), ch2)).toBe(true);
    expect(abilityIsLive(saga(3), ch2)).toBe(false);
  });

  it('a mode is live only when that mode was chosen', () => {
    const siege = (mode) => perm('Outpost Siege', 'Enchantment', SIEGE, { chosenMode: mode });
    const dragons = { stage: { kind: 'mode', name: 'dragons' } };
    expect(abilityIsLive(siege(undefined), dragons)).toBe(false);
    expect(abilityIsLive(siege('khans'), dragons)).toBe(false);
    expect(abilityIsLive(siege('Dragons'), dragons)).toBe(true);   // case-insensitive
  });
});

describe('K1 — the gate binds every consumer, not just one', () => {
  it('a level-3 TRIGGER does not fire at level 1', () => {
    const at1 = perm('Barbarian Class', 'Enchantment — Class', BARBARIAN);
    expect(matchOnAttack(at1).map(a => a.raw)).toEqual([]);
  });

  it('and does fire at level 3', () => {
    const at3 = perm('Barbarian Class', 'Enchantment — Class', BARBARIAN, { counters: { level: 3 } });
    expect(matchOnAttack(at3).map(a => a.raw).join(' '))
      .toMatch(/attacks alone/);
  });

  it('an unstaged trigger on an ordinary card is untouched', () => {
    const surge = perm('Warstorm Surge', 'Enchantment',
      'Whenever a creature you control enters, it deals damage equal to its power to any target.');
    const matched = matchTriggeredAbilities(surge, 'etb', {
      controller: 'player', subjectController: 'player', subject: ATTACKER, state: state([surge])
    });
    expect(matched.length).toBe(1);
  });

  it('activatableAbilities does not offer a level the Class has not reached', () => {
    // Both "{1}{R}: Level 2" and "{2}{R}: Level 3" are the level-up abilities
    // themselves and stay available — they are how you get there. What must not
    // appear is an activated ability printed INSIDE a band above the current
    // level, which is what the gate on this list is for.
    const at1 = perm('Barbarian Class', 'Enchantment — Class', BARBARIAN);
    const offered = activatableAbilities(at1);
    expect(offered.every(a => !a.stage)).toBe(true);
  });
});
