// 0.6.3 H5 — declaration and resolution agree about what a legal block is.
//
// combat.js's own header has said since 0.4.2: "These predicates exist so
// DECLARATION and RESOLUTION cannot disagree about what is legal. Two checks
// that mean the same thing drift, and the drift is a bug this project has paid
// for more than once." The AI's blocker declaration was the last caller that
// never asked them — it decided legality with three raw substring tests on
// rules text and nothing else.
//
// That was survivable while the damage step was wrong in the SAME direction.
// 0.6.3 H1 gave the damage step the statics map and left this behind, and the
// halves immediately disagreed into a HARD STALL in a shipped precon:
//
//   Golgari Elves, Eldrazi Monument out ("Creatures you control get +1/+1 and
//   have flying and indestructible"). The player attacks with two Elves. The
//   heuristic saw no "flying" in a mana dork's rules text and blocked both with
//   ground Bears. The damage step read the statics layer, refused both, and
//   alerted "Please correct the blocks before resolving combat damage" — blocks
//   the PLAYER never made. Combat could not be resolved at all.
//
// Reproduced in the running app before the fix, and again after it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { computeStatics } from '../statics';
import { assignAiBlocks, blockPairError, menaceError } from '../../services/combat';

const card = (name, typeLine, rulesText, over = {}) => ({
  instanceId: `h5_${name.replace(/\W/g, '')}`, owner: 'player',
  name, typeLine, rulesText, counters: 0, tapped: false, keywords: [], ...over
});

const creature = (name, p, t, rulesText = '', over = {}) =>
  card(name, 'Creature — Bear', rulesText, { power: p, toughness: t, ...over });

const MONUMENT = card('Eldrazi Monument', 'Artifact',
  'Creatures you control get +1/+1 and have flying and indestructible.\nAt the beginning of your upkeep, sacrifice a creature.');

/** Does every block the AI declared survive the damage step's re-check? */
const agrees = (attackers, blockers, staticsMap) => {
  const { assignments } = assignAiBlocks({ attackers, blockers, aiLife: 40, staticsMap });
  const complaints = [];
  Object.entries(assignments).forEach(([attackerId, blockerIds]) => {
    const attacker = attackers.find(a => a.instanceId === attackerId);
    const menace = menaceError(attacker, blockerIds.length, staticsMap);
    if (menace) complaints.push(menace);
    blockerIds.forEach(id => {
      const pair = blockPairError(attacker, blockers.find(b => b.instanceId === id), staticsMap);
      if (pair) complaints.push(pair);
    });
  });
  return { assignments, complaints };
};

describe('0.6.3 H5 — the Eldrazi Monument stall', () => {
  it('the AI does not declare blocks the damage step will refuse', () => {
    const elves = creature('Llanowar Elves', 1, 1, '{T}: Add {G}.', { typeLine: 'Creature — Elf Druid' });
    const mystic = creature('Elvish Mystic', 1, 1, '{T}: Add {G}.', { typeLine: 'Creature — Elf Druid' });
    const attackers = [{ ...elves, attacking: true }, { ...mystic, attacking: true }];
    const blockers = [creature('Grizzly Bears', 2, 2, '', { owner: 'ai' }),
      creature('Runeclaw Bear', 2, 2, '', { owner: 'ai' })];
    const statics = computeStatics({
      playerBattlefield: [MONUMENT, ...attackers], aiBattlefield: blockers
    });

    // The Monument really does make them fliers…
    expect(statics.get(elves.instanceId).grantedKeywords).toContain('flying');
    // …so no ground Bear may block, and the AI must not say otherwise.
    const { assignments, complaints } = agrees(attackers, blockers, statics);
    expect(complaints).toEqual([]);
    expect(assignments).toEqual({});
  });

  it('and still blocks normally when nothing grants evasion', () => {
    const attackers = [{ ...creature('Grizzly Bears', 2, 2), attacking: true }];
    const blockers = [creature('Wall of Blossoms', 0, 4, '', { owner: 'ai' })];
    const statics = computeStatics({ playerBattlefield: attackers, aiBattlefield: blockers });
    const { assignments, complaints } = agrees(attackers, blockers, statics);
    expect(complaints).toEqual([]);
    expect(Object.keys(assignments)).toHaveLength(1);
  });
});

describe('0.6.3 H5 — the whole disagreement census, both directions', () => {
  const statics = (playerField, aiField) =>
    computeStatics({ playerBattlefield: playerField, aiBattlefield: aiField });

  it('a GRANTED flier is not blocked by a ground creature', () => {
    const bear = { ...creature('Grizzly Bears', 2, 2), attacking: true };
    const aura = card('Aqueous Form', 'Enchantment — Aura',
      "Enchant creature\nEnchanted creature can't be blocked.", { attachedTo: bear.instanceId });
    const blockers = [creature('Runeclaw Bear', 2, 2, '', { owner: 'ai' })];
    const map = statics([bear, aura], blockers);
    const { assignments, complaints } = agrees([bear], blockers, map);
    expect(complaints).toEqual([]);
    expect(assignments).toEqual({});
  });

  it('a GRANTED menace demands two blockers, and gets them when it can', () => {
    const bear = { ...creature('Grizzly Bears', 2, 2), attacking: true };
    const cloak = card('Menace Cloak', 'Artifact — Equipment',
      'Equipped creature has menace.\nEquip {1}', { attachedTo: bear.instanceId });
    const two = [creature('B1', 2, 2, '', { owner: 'ai', instanceId: 'ai_b1' }),
      creature('B2', 2, 2, '', { owner: 'ai', instanceId: 'ai_b2' })];
    const map = statics([bear, cloak], two);
    const got = agrees([bear], two, map);
    expect(got.complaints).toEqual([]);
    expect(got.assignments[bear.instanceId]).toHaveLength(2);

    // …and declines rather than declaring an illegal single block.
    const one = [two[0]];
    const solo = agrees([bear], one, statics([bear, cloak], one));
    expect(solo.complaints).toEqual([]);
    expect(solo.assignments).toEqual({});
  });

  it('a REACH creature may block a flier — the reminder-text read said it could not', () => {
    // Dwynen's Reach reminder says "can block creatures with flying", which the
    // substring check read as the ATTACKER having flying and the blocker not.
    // A 2/2 flier, so the block is also FAVOURABLE — the heuristic declines an
    // unwinnable block at 40 life, and that is not the question here.
    const flier = { ...creature('Wind Drake', 2, 2, 'Flying',
      { typeLine: 'Creature — Drake', keywords: ['Flying'] }), attacking: true };
    const dwynen = creature('Dwynen, Gilt-Leaf Daen', 3, 4,
      'Reach (This creature can block creatures with flying.)\nOther Elf creatures you control get +1/+1.',
      { typeLine: 'Legendary Creature — Elf Archer', keywords: ['Reach'], owner: 'ai' });
    const map = statics([flier], [dwynen]);
    expect(blockPairError(flier, dwynen, map)).toBeNull();
    const { assignments } = agrees([flier], [dwynen], map);
    expect(assignments[flier.instanceId]).toEqual([dwynen.instanceId]);
  });

  it('a creature that merely GRANTS menace is not itself hard to block', () => {
    // Piper of the Swarm grants menace to Rats. It is not a Rat.
    const piper = { ...creature('Piper of the Swarm', 1, 3,
      'Rats you control have menace.\n{T}: Create a 1/1 black Rat creature token.',
      { typeLine: 'Creature — Human Rogue' }), attacking: true };
    const blockers = [creature('Grizzly Bears', 2, 2, '', { owner: 'ai' })];
    const map = statics([piper], blockers);
    expect(menaceError(piper, 1, map)).toBeNull();
    const { assignments, complaints } = agrees([piper], blockers, map);
    expect(complaints).toEqual([]);
    expect(assignments[piper.instanceId]).toEqual([blockers[0].instanceId]);
  });
});
