// 0.6.5 K2 — an as-enters NAMED mode, and the chapters it gates.
//
// Outpost Siege: "As this enchantment enters, choose Khans or Dragons." The
// answer decides which of its two chapters the permanent has at all.
//
// Two separate things were stopping this, and fixing either alone changes
// nothing. The choice was not recognised — `asEntersChoice` knew only "choose a
// creature type" and "choose a color", so nothing was ever asked and no mode was
// ever stored. And the chapters compiled as unparsed SPELL abilities, because
// the printed bullet broke the ability-word prefix strip: "• Dragons — Whenever
// a creature you control leaves the battlefield, this enchantment deals 1 damage
// to any target" has a correct damage atom sitting inside an ability of the
// wrong kind with no trigger classification. That is why 0.6.4 J3's any-target
// rung could never reach it, and why 0.6.4 deferred this as J3c.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, abilityIsLive } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { asEntersChoice, withAsEntersChoice, chosenValueOf, defaultAsEntersAnswer } from '../asEnters';

const SIEGE = 'As this enchantment enters, choose Khans or Dragons.\n• Khans — At the beginning of your upkeep, exile the top card of your library. Until end of turn, you may play that card.\n• Dragons — Whenever a creature you control leaves the battlefield, this enchantment deals 1 damage to any target.';
const PRISONERS = 'Choose one —\n• Break Their Chains — Destroy target artifact.\n• Interrogate Them — Exile the top three cards of target opponent\'s library.';

const siege = (mode) => ({
  instanceId: 'k2_siege', owner: 'player', name: 'Outpost Siege',
  typeLine: 'Enchantment', rulesText: SIEGE, manaCost: '{3}{R}', cmc: 4, counters: 0,
  ...(mode ? { chosenMode: mode } : {})
});

const state = (bf) => ({
  playerBattlefield: bf, aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: []
});

const SUBJECT = {
  name: 'Some Goblin', typeLine: 'Creature — Goblin', power: 2, toughness: 2,
  rulesText: '', manaCost: '{R}', cmc: 1, color: 'R'
};

const onLeave = (card) => matchTriggeredAbilities(card, 'leavesBattlefield', {
  controller: 'player', subjectController: 'player', subject: SUBJECT, state: state([card])
});

describe('K2 — the choice is recognised', () => {
  it('reads both printed option names off the card', () => {
    expect(asEntersChoice(siege())).toEqual({ kind: 'mode', options: ['Khans', 'Dragons'] });
  });

  it('stamps the answer as chosenMode, and chosenValueOf sees it', () => {
    const stamped = withAsEntersChoice(siege(), 'mode', 'Dragons');
    expect(stamped.chosenMode).toBe('Dragons');
    expect(chosenValueOf(stamped)).toBe('Dragons');
  });

  it('defaults to the first printed option — reproducible, and correctable', () => {
    // The two options are equal rules objects; the card gives no basis to
    // prefer either, so the answer has to be reproducible rather than clever.
    expect(defaultAsEntersAnswer(state([]), 'player', asEntersChoice(siege()))).toBe('Khans');
  });

  it('a bare kind string still works — the older call sites are unchanged', () => {
    expect(defaultAsEntersAnswer(state([]), 'player', 'color')).toBeTruthy();
  });
});

describe('K2 — the chapter is a real triggered ability now', () => {
  it('the Dragons chapter compiles as triggered, not as unparsed spell text', () => {
    const dragons = compileAbilities(siege()).find(a => a.stage?.name === 'dragons');
    expect(dragons.kind).toBe('triggered');
    expect(dragons.effects.map(e => e.kind)).toContain('damage');
  });

  it('the Khans chapter compiles as triggered too', () => {
    const khans = compileAbilities(siege()).find(a => a.stage?.name === 'khans');
    expect(khans.kind).toBe('triggered');
  });

  it('a modal SPELL\'s named bullets are NOT eaten by the same strip', () => {
    // The guard is the trailing trigger keyword. "• Break Their Chains —
    // Destroy target artifact." has the em-dash and is not followed by one.
    const prisoners = {
      instanceId: 'k2_p', owner: 'player', name: 'You Find Some Prisoners',
      typeLine: 'Instant', rulesText: PRISONERS, manaCost: '{2}{R}', cmc: 3, counters: 0
    };
    const kinds = compileAbilities(prisoners).map(a => a.kind);
    expect(kinds).not.toContain('triggered');
  });
});

describe('K2 — the mode gates which chapter the permanent has', () => {
  // The Khans chapter is the one that can actually be DRIVEN today: its
  // "At the beginning of your upkeep" classifies to the upkeep event, which the
  // bus delivers. The gate is proved on that one.
  const onUpkeep = (card) => matchTriggeredAbilities(card, 'upkeep', {
    controller: 'player', subjectController: 'player', subject: card, state: state([card])
  });

  it('with Khans chosen, the Khans trigger fires', () => {
    expect(onUpkeep(siege('Khans')).map(a => a.raw).join(' ')).toMatch(/Khans/);
  });

  it('with Dragons chosen, the Khans trigger does NOT', () => {
    expect(onUpkeep(siege('Dragons'))).toEqual([]);
  });

  it('with nothing chosen, it does NOT — no mode is not every mode', () => {
    expect(onUpkeep(siege())).toEqual([]);
  });

  it('the DRAGONS chapter fires once the bus can deliver it (0.6.6 L2)', () => {
    // At 0.6.5 this test asserted the OPPOSITE, and said why: the chapter
    // compiled correctly and "leaves the battlefield" was not an event this
    // engine had. 0.6.6 L2 added it. The test failing when that landed is the
    // property it was written for — a refusal pinned by a test announces itself
    // the moment something starts serving it.
    expect(onLeave(siege('Dragons')).map(a => a.raw).join(' ')).toMatch(/Dragons/);
  });

  it('and the mode still gates it — Khans chosen means no Dragons trigger', () => {
    expect(onLeave(siege('Khans'))).toEqual([]);
  });

  it('abilityIsLive agrees with the trigger rung, because it IS the answer', () => {
    const dragons = compileAbilities(siege()).find(a => a.stage?.name === 'dragons');
    expect(abilityIsLive(siege('Dragons'), dragons)).toBe(true);
    expect(abilityIsLive(siege('Khans'), dragons)).toBe(false);
  });
});
